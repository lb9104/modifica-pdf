// Copyright (C) 2026 lb9104. SPDX-License-Identifier: GPL-3.0-only
package io.github.lb9104.modificapdf;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.ComponentName;
import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.database.Cursor;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.CancellationSignal;
import android.os.ParcelFileDescriptor;
import android.print.PageRange;
import android.print.PrintAttributes;
import android.print.PrintDocumentAdapter;
import android.print.PrintDocumentInfo;
import android.print.PrintManager;
import android.provider.OpenableColumns;
import android.util.Base64;
import android.view.WindowInsets;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.Toast;

import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.Collections;

/** Mostra le pagine incluse nell'app e fa da ponte per aprire e salvare i file. */
public class MainActivity extends Activity {
    private static final String HOST = "modifica-pdf.app", HOME = "https://" + HOST + "/index.html";
    private static final String UPDATES = "https://lb9104.github.io/modifica-pdf/#scarica";
    private static final int PICK = 1, SAVE = 2;
    private static final String PRINTED = "stampa.pdf";
    private WebView web;
    private ValueCallback<Uri[]> picking;
    private volatile Uri incoming;
    private boolean ready;
    private volatile boolean english; // la lingua la sceglie la pagina
    private File out;
    private OutputStream stream;
    private boolean failed;

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        if ((getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0) WebView.setWebContentsDebuggingEnabled(true);
        SharedFile.clean(this);
        new File(getCacheDir(), PRINTED).delete();
        web = new WebView(this);
        FrameLayout root = new FrameLayout(this);
        root.addView(web);
        setContentView(root);
        if (Build.VERSION.SDK_INT >= 30) root.setOnApplyWindowInsetsListener((v, w) -> {
            Insets i = w.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
            v.setPadding(i.left, i.top, i.right, i.bottom);
            return WindowInsets.CONSUMED;
        });
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setTextZoom(100);
        web.addJavascriptInterface(new Bridge(), "NativeApp");
        web.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) { return serve(r.getUrl()); }
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { return !HOST.equals(r.getUrl().getHost()); }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
                if (picking != null) picking.onReceiveValue(null);
                picking = cb;
                boolean images = false, pdf = false;
                for (String t : p.getAcceptTypes()) { if (t.contains("image")) images = true; if (t.contains("pdf")) pdf = true; }
                Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType(images ? pdf ? "*/*" : "image/*" : "application/pdf");
                if (images && pdf) i.putExtra(Intent.EXTRA_MIME_TYPES, new String[]{"application/pdf", "image/jpeg", "image/png", "image/webp"});
                i.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, p.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE);
                try { startActivityForResult(i, PICK); } catch (ActivityNotFoundException e) { picking = null; return false; }
                return true;
            }
        });
        incoming = uriOf(getIntent());
        web.loadUrl(HOME);
    }

    private static String mime(String p) {
        if (p.endsWith(".html")) return "text/html";
        if (p.endsWith(".js") || p.endsWith(".mjs")) return "text/javascript";
        if (p.endsWith(".wasm")) return "application/wasm";
        if (p.endsWith(".css")) return "text/css";
        if (p.endsWith(".woff2")) return "font/woff2";
        return "application/octet-stream";
    }

    private WebResourceResponse serve(Uri u) {
        String p = u.getPath() == null ? "" : u.getPath().replaceFirst("^/", "");
        try {
            if (HOST.equals(u.getHost())) {
                InputStream in = p.equals("_aperto") && incoming != null ? getContentResolver().openInputStream(incoming) : getAssets().open(p);
                return new WebResourceResponse(mime(p), mime(p).startsWith("text") ? "utf-8" : null, 200, "OK", Collections.singletonMap("Cache-Control", "no-store"), in);
            }
        } catch (IOException | SecurityException e) { /* risponde 404 */ }
        return new WebResourceResponse("text/plain", "utf-8", 404, "Not found", Collections.emptyMap(), new ByteArrayInputStream(new byte[0]));
    }

    // ---- file aperti da un'altra app ----
    @SuppressWarnings("deprecation")
    private Uri uriOf(Intent i) {
        if (i == null) return null;
        Uri u = Intent.ACTION_SEND.equals(i.getAction()) ? (Uri) i.getParcelableExtra(Intent.EXTRA_STREAM) : Intent.ACTION_VIEW.equals(i.getAction()) ? i.getData() : null;
        if (u == null) return null;
        boolean test = (getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0 && "file".equals(u.getScheme());
        return "content".equals(u.getScheme()) || test ? u : null;
    }

    @Override
    protected void onNewIntent(Intent i) {
        super.onNewIntent(i);
        Uri u = uriOf(i);
        if (u == null) return;
        if (!ready) { incoming = u; return; }
        web.evaluateJavascript("window.hasChanges()", v -> {
            Runnable go = () -> { incoming = u; deliver(); };
            if ("true".equals(v)) ask(t("Aprire un altro PDF?", "Open another PDF?"), t("Le modifiche a quello aperto andranno perse.", "Changes to the open one will be lost."), t("Apri", "Open"), go); else go.run();
        });
    }

    private void deliver() {
        if (incoming == null || !ready) return;
        String name = t("documento.pdf", "document.pdf");
        try (Cursor c = getContentResolver().query(incoming, new String[]{OpenableColumns.DISPLAY_NAME}, null, null, null)) {
            if (c != null && c.moveToFirst() && c.getString(0) != null) name = c.getString(0);
            else if (c == null && incoming.getLastPathSegment() != null) name = incoming.getLastPathSegment();
        } catch (RuntimeException e) { /* resta il nome generico */ }
        web.evaluateJavascript("window.receivePdf(" + JSONObject.quote(name) + ",'/_aperto')", null);
    }

    private String t(String it, String en) { return english ? en : it; }

    private void ask(String title, String text, String yes, Runnable go) {
        new AlertDialog.Builder(this).setTitle(title).setMessage(text).setNegativeButton(t("Annulla", "Cancel"), null).setPositiveButton(yes, (d, w) -> go.run()).show();
    }

    // ---- salvataggio ----
    private class Bridge {
        @JavascriptInterface public void ready() { runOnUiThread(() -> { ready = true; deliver(); }); }
        @JavascriptInterface public void language(String l) { english = !"it".equals(l); }
        /** Apre la pagina di download nel browser: l'app non ha il permesso di usare internet. */
        @JavascriptInterface public void updates() {
            runOnUiThread(() -> {
                try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(UPDATES))); }
                catch (ActivityNotFoundException e) { Toast.makeText(MainActivity.this, UPDATES, Toast.LENGTH_LONG).show(); }
            });
        }
        @JavascriptInterface public void begin(String name, String type) {
            failed = false; saveName = name; saveType = type; out = new File(getCacheDir(), "uscita");
            try { stream = new FileOutputStream(out); } catch (IOException e) { failed = true; }
        }
        @JavascriptInterface public void chunk(String b64) {
            if (!failed) try { stream.write(Base64.decode(b64, Base64.DEFAULT)); } catch (IOException e) { failed = true; }
        }
        @JavascriptInterface public void end() {
            try { if (stream != null) stream.close(); } catch (IOException e) { failed = true; }
            runOnUiThread(() -> {
                if (failed) { saved("errore"); return; }
                Intent i = new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType(saveType).putExtra(Intent.EXTRA_TITLE, saveName);
                try { startActivityForResult(i, SAVE); } catch (ActivityNotFoundException e) { saved("errore"); }
            });
        }
        /** Come end(), ma apre la finestra di stampa del sistema. */
        @JavascriptInterface public void print() {
            try { if (stream != null) stream.close(); } catch (IOException e) { failed = true; }
            File file = new File(getCacheDir(), PRINTED);
            if (!failed && !out.renameTo(file)) failed = true;
            runOnUiThread(() -> {
                PrintManager m = (PrintManager) getSystemService(PRINT_SERVICE);
                if (failed || m == null) { saved("errore"); return; }
                try { m.print(saveName, new Printed(file, saveName), null); saved("ok"); } catch (RuntimeException e) { saved("errore"); }
            });
        }
        /** Come end(), ma apre la finestra di condivisione: l'altra app riceve il permesso di leggere solo questo file. */
        @JavascriptInterface public void share() {
            try { if (stream != null) stream.close(); } catch (IOException e) { failed = true; }
            Uri u = failed ? null : SharedFile.keep(MainActivity.this, out, saveName);
            runOnUiThread(() -> {
                if (u == null) { saved("errore"); return; }
                Intent i = new Intent(Intent.ACTION_SEND).setType(saveType).putExtra(Intent.EXTRA_STREAM, u).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                i.setClipData(ClipData.newRawUri(saveName, u));
                Intent c = Intent.createChooser(i, null).putExtra(Intent.EXTRA_EXCLUDE_COMPONENTS, new ComponentName[]{getComponentName()});
                try { startActivity(c); saved("ok"); } catch (ActivityNotFoundException e) { saved("errore"); }
            });
        }
    }
    private String saveName, saveType;

    /** Consegna al servizio di stampa il PDF cosi' com'e', quindi il testo resta nitido. */
    private class Printed extends PrintDocumentAdapter {
        private final File file;
        private final String name;
        Printed(File file, String name) { this.file = file; this.name = name; }
        @Override public void onLayout(PrintAttributes was, PrintAttributes now, CancellationSignal stop, LayoutResultCallback done, Bundle extra) {
            if (stop.isCanceled()) { done.onLayoutCancelled(); return; }
            done.onLayoutFinished(new PrintDocumentInfo.Builder(name).setContentType(PrintDocumentInfo.CONTENT_TYPE_DOCUMENT).build(), !now.equals(was));
        }
        @Override public void onWrite(PageRange[] pages, ParcelFileDescriptor to, CancellationSignal stop, WriteResultCallback done) {
            new Thread(() -> {
                try (InputStream in = new FileInputStream(file); OutputStream o = new FileOutputStream(to.getFileDescriptor())) {
                    byte[] b = new byte[65536];
                    for (int n; (n = in.read(b)) > 0 && !stop.isCanceled(); ) o.write(b, 0, n);
                    if (stop.isCanceled()) done.onWriteCancelled(); else done.onWriteFinished(new PageRange[]{PageRange.ALL_PAGES});
                } catch (IOException e) { done.onWriteFailed(null); }
            }).start();
        }
        @Override public void onFinish() { file.delete(); }
    }

    private void saved(String esito) {
        if (out != null) out.delete();
        web.evaluateJavascript("window.nativeSaved('" + esito + "')", null);
    }

    @Override
    protected void onActivityResult(int code, int result, Intent data) {
        super.onActivityResult(code, result, data);
        if (code == PICK && picking != null) {
            Uri[] list = null;
            if (result == RESULT_OK && data != null) {
                if (data.getClipData() != null) {
                    list = new Uri[data.getClipData().getItemCount()];
                    for (int k = 0; k < list.length; k++) list[k] = data.getClipData().getItemAt(k).getUri();
                } else if (data.getData() != null) list = new Uri[]{data.getData()};
            }
            picking.onReceiveValue(list);
            picking = null;
        } else if (code == SAVE) {
            if (result != RESULT_OK || data == null || data.getData() == null) { saved("annullato"); return; }
            Uri to = data.getData();
            new Thread(() -> {
                String esito = "ok";
                try (InputStream in = new FileInputStream(out); OutputStream o = getContentResolver().openOutputStream(to, "wt")) {
                    byte[] b = new byte[65536];
                    for (int n; (n = in.read(b)) > 0; ) o.write(b, 0, n);
                } catch (IOException | RuntimeException e) { esito = "errore"; }
                String r = esito;
                runOnUiThread(() -> saved(r));
            }).start();
        }
    }

    @SuppressWarnings("deprecation")
    @SuppressLint("GestureBackNavigation")
    @Override
    public void onBackPressed() {
        if (!ready) { finish(); return; }
        web.evaluateJavascript("window.goBack()", v -> {
            if ("\"chiedi\"".equals(v)) ask(t("Chiudere senza salvare?", "Close without saving?"), t("Le modifiche andranno perse.", "Your changes will be lost."), t("Chiudi", "Close"), this::finish);
            else if (!"\"fatto\"".equals(v)) finish();
        });
    }

    @Override
    protected void onDestroy() { web.destroy(); super.onDestroy(); }
}
