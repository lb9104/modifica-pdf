[🇮🇹 Italiano](../guida.md) · 🇬🇧 English

# User guide

[Edit text](#edit-text) · [Add text](#add-text) · [Highlight](#highlight) · [Find and replace](#find-and-replace) · [Forms](#forms) · [Signing](#signing) · [Scans](#scans) · [Pages](#pages) · [Compress](#compress) · [Split](#split) · [Language](#language) · [Shortcuts](#shortcuts) · [Limits](#limits)

Open a PDF by dragging it into the window or with **Choose a file**. The tools are split into **Text**, **Forms**, **Pages** and **Document**. On a computer they are on the left, with the Text tools always visible. On a phone the categories are at the bottom: tap one to see its tools.

## Edit text

1. Choose **Edit** and click a line.
2. Rewrite it and press **Apply**. If you leave it empty, the text is deleted.
3. If the new line is longer or shorter, choose whether to align it left, centre or right.

## Add text

Choose **Add**, click where you want it and type. Font, size, style and colour are in the box above the document. Drag the text to move it, click it to change it.

## Highlight

Choose **Highlight** and drag over the text. On scans you draw a rectangle. Click a highlight to change its colour or remove it.

## Find and replace

**Find** searches all pages. Text broken across two lines is not found.

## Forms

1. In **Forms** choose **Detect fields**. The program finds the PDF's form fields and, on pages that have none, the blank spaces drawn on the page: lines, dots, boxes, empty cells, tick boxes and one-character boxes such as those used for codes.
2. With **Fill in fields**, tap a field and type. **Next**, Enter or Tab move to the following field. Tick boxes are ticked with a tap; another tap clears them.
3. **Fill in with my details** appears when the fields include a name, address, phone, email or similar. It opens a form: tap a box and, if your browser or phone has your details saved, it offers to complete it. Check them and press **Add to the PDF**. Place of birth, tax codes and other people's details must be typed by hand. If the same detail is needed more than once, the fields are split into groups.
4. The **Changes** list, opened from the bottom bar, shows what you wrote and lets you clear each field.

Detection also works on scans, but check it: it can miss a space or report one too many, for example in charts. Fields left empty do not change the PDF. Where a field is missing, use **Add**.

Saved details are managed by your browser or phone: if it offers nothing, check that autofill is on in its settings. The editor only sees what ends up in the boxes and does not keep it. The Windows, Mac and Linux apps do not have this feature.

## Signing

1. In **Forms** choose **Signature**. Draw it in the box with a finger, mouse or pen, or switch to **Image** and choose a photo or a JPG, PNG or WebP file.
2. With **Remove the paper background** only the writing is kept. It works best with a dark signature on light paper.
3. Press **Use signature** and tap the point on the page where it should go. Drag it to move it and use the dot to resize it. **Add another** places it somewhere else too, **Change** replaces it, **Remove** takes it away.

The signature is kept while the editor is open. With **Remember the signature on this device** you will find it next time; untick the box to delete it. Avoid this on a shared device.

It is a picture of your signature, as if you signed a sheet and scanned it: it is not a certificate-based digital signature. If you need a qualified signature, for example for some contracts or public offices, use your provider's service. The editor does not send documents to other people to sign.

## Scans

1. In **Document** choose **Recognise text**, then the pages and the language. If the page is turned, straighten it first with Rotate.
2. Recognised lines can be edited, searched and highlighted like any other. Check them: some characters may be wrong, especially on blurry scans.
3. When you change a line, only the words that differ become new text. If the chosen font does not look like the original, change it in the editing box.

In some PDFs the text is already there but hidden under an image or under drawn letters, as in many flyers: recognition is not needed and the lines can be edited straight away. As with scans, after a change that page becomes an image with the text on top.

Replaced words are removed from the image. Handwriting is usually not recognised. If the document is signed, keep the original: the edited copy is no longer the signed one.

## Pages

Click a thumbnail to select it; use Ctrl or Shift to select more than one, or **All** for the whole document. Rotate and Delete, in **Pages**, act on the selection. To reorder pages, drag the thumbnails or use the arrows.

**Add pages** inserts other PDFs, JPG, PNG and WebP images or a blank page where you choose.

## Compress

In **Document**, **Compress**: choose the quality, check the size before and after, then download. Mostly images are reduced: a text-only PDF may already be compact.

## Split

In **Document**, **Split**: one file per page, one every few pages, or ranges such as `1-3, 4, 5-8`. Files can be downloaded one by one or as a ZIP.

## Downloading, sharing and printing

There are three icons at the top right. The arrow pointing down downloads the PDF. The printer prints it with the changes made so far. The arrow leaving the box passes it to another app, such as mail or messages, through your device's share window. Downloading and sharing become active as soon as you change something.

To print, pages are first turned into images, so a long document takes a few seconds. The Android app prints the PDF directly. If pages have different sizes, they are fitted to the size of the first one.

Sharing is not the same as downloading: if you close without downloading, the editor still warns you. If the device or browser cannot share files, the icon is not shown: this is the case in the Windows and Linux apps and in some desktop browsers.

## Language

The flag button at the top right switches between Italian and English at any time, even with a document open: your changes stay in place. The choice is remembered on that device.

The first time, the language depends on the device's time zone: Italian if it is set to Italy, English for any other country. The PDF itself is never translated.

## Shortcuts

| Keys | Action |
| --- | --- |
| Ctrl+Z, Ctrl+Y | Undo, redo |
| Ctrl+F | Find |
| Ctrl+S | Download the PDF |
| Ctrl+P | Print |
| Esc | Close the tool |

On a Mac, use Cmd instead of Ctrl.

## Limits

- Each line is independent: longer text does not flow onto the next line.
- If the PDF font lacks a new letter, a similar font is used and the list of changes says so.
- Password-protected PDFs cannot be opened; digitally signed ones lose the validity of their signature.
- Automatic form calculations and checks are not run: totals and codes must be typed by hand. Read-only and digital signature fields cannot be filled in.
- In blank spaces drawn on the page, the value becomes page text, not a new form field.
- If you delete pages or split the file, bookmarks are lost and form fields can no longer be filled in.
- A highlight does not follow the text if the line later changes length.
