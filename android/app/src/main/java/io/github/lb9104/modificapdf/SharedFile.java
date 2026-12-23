// Copyright (C) 2026 lb9104. SPDX-License-Identifier: GPL-3.0-only
package io.github.lb9104.modificapdf;

import android.content.ContentProvider;
import android.content.ContentValues;
import android.content.Context;
import android.database.Cursor;
import android.database.MatrixCursor;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import android.provider.OpenableColumns;

import java.io.File;
import java.io.FileNotFoundException;

/** Fa leggere il PDF condiviso all'app scelta. Non e' aperto alle altre: serve il permesso dato con la condivisione. */
public class SharedFile extends ContentProvider {
    private static final long DAY = 24 * 60 * 60 * 1000L;

    private static File dir(Context c) { return new File(c.getCacheDir(), "condivisi"); }

    /** Mette da parte il file e restituisce il suo indirizzo: content://.../numero/nome. */
    static Uri keep(Context c, File f, String name) {
        String id = String.valueOf(System.currentTimeMillis());
        File d = dir(c);
        if (!d.isDirectory() && !d.mkdirs() || !f.renameTo(new File(d, id))) return null;
        return new Uri.Builder().scheme("content").authority(c.getPackageName() + ".condivisi").appendPath(id).appendPath(name).build();
    }

    /** Toglie le copie piu' vecchie di un giorno: le altre app possono leggerle anche dopo la condivisione. */
    static void clean(Context c) {
        File[] l = dir(c).listFiles();
        if (l != null) for (File f : l) if (System.currentTimeMillis() - f.lastModified() > DAY) f.delete();
    }

    private File file(Uri u) throws FileNotFoundException {
        String id = u.getPathSegments().size() == 2 ? u.getPathSegments().get(0) : "";
        File f = new File(dir(getContext()), id);
        if (!id.matches("[0-9]+") || !f.isFile()) throw new FileNotFoundException();
        return f;
    }

    @Override public boolean onCreate() { return true; }
    @Override public String getType(Uri u) { return "application/pdf"; }

    @Override
    public ParcelFileDescriptor openFile(Uri u, String mode) throws FileNotFoundException {
        if (!"r".equals(mode)) throw new FileNotFoundException();
        return ParcelFileDescriptor.open(file(u), ParcelFileDescriptor.MODE_READ_ONLY);
    }

    @Override
    public Cursor query(Uri u, String[] cols, String where, String[] args, String order) {
        String[] k = cols != null ? cols : new String[]{OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE};
        MatrixCursor c = new MatrixCursor(k, 1);
        try {
            File f = file(u);
            Object[] row = new Object[k.length];
            for (int i = 0; i < k.length; i++) row[i] = OpenableColumns.DISPLAY_NAME.equals(k[i]) ? u.getLastPathSegment() : OpenableColumns.SIZE.equals(k[i]) ? (Object) f.length() : null;
            c.addRow(row);
        } catch (FileNotFoundException e) { /* nessuna riga */ }
        return c;
    }

    @Override public Uri insert(Uri u, ContentValues v) { throw new UnsupportedOperationException(); }
    @Override public int update(Uri u, ContentValues v, String w, String[] a) { throw new UnsupportedOperationException(); }
    @Override public int delete(Uri u, String w, String[] a) { throw new UnsupportedOperationException(); }
}
