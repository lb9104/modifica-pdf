[🇮🇹 Italiano](CHANGELOG.md) · 🇬🇧 English

# What's new

Versions follow the `major.minor.patch` scheme. The online editor gets all of them right away. The apps come out less often: each one also includes the changes of the versions before it.

## 1.9.0 - 28 December 2026

- **Signature:** in **Forms**, draw your signature with a finger, mouse or pen, or take it from a photo or image: the paper becomes transparent. Then tap where it should go, drag it and resize it. It stays on your device and is remembered only if you ask.
- **Print:** the new button next to Share prints the document with your changes. Ctrl+P works too.

## 1.8.1 - 28 December 2026

- **Fixed:** some flyers and graphic PDFs contain the same lettering twice, one copy on top of the other. The edit appeared in the list, but the page still showed the old text. Now what you see changes.
- **Fixed:** when moving quickly from one line to the next, the editing box could close while you were typing.

## 1.8.0 - 25 December 2026

- **Tools in categories:** Text, Forms, Pages and Document. On phones the bottom bar shows only these four, and **Text** has the icon of the tool in use. On computers the Text tools stay visible and **Recognise text** moves to Document.
- Fixed the **Rotate left** and **Rotate right** icons, which were swapped.

## 1.7.0 - 24 December 2026

- **Fill in with my details:** after **Detect fields**, the name, address, phone and email fields found in the PDF become a form that your browser or phone can complete with your saved details. You check them and add them all at once. Works in the online editor and the Android app, not in the desktop apps.
- **Forms on phones:** the field you are filling in moves to the top of the document, so the keyboard no longer covers it.

## 1.6.0 - 24 December 2026

- **New look for the editor:** tools on the left on computers and at the bottom on phones, each with its own colour. The document gets more room. Warm gradients, glass-like panels and a blue-grey dark theme.
- On phones Edit, Add, Highlight and Find are always one tap away; the other tools are in **More**.
- Tool options appear above the document only when needed. The list of changes opens from **Changes**.
- Hold Ctrl (Cmd on Mac) to see the shortcuts next to the commands.

## 1.5.4 - 24 December 2026

- The version number is shown in small print at the bottom of the editor's start page.

## 1.5.3 - 24 December 2026

- **Mac:** two separate files, one for Apple Silicon and one for Intel. Each is about half the size of the previous single file.

## 1.5.2 - 24 December 2026

- Lighter apps: on Windows they take about 25 MB less disk space and downloads are smaller, on Linux the AppImage is smaller and opens faster.

## 1.5.1 - 24 December 2026

- **Check for updates:** in the apps, under About and licences, a small link opens the download page in your browser. The app itself stays offline.

## 1.5.0 - 24 December 2026

- **Share:** the Download button is now two icons, one to share the PDF with another app and one to download it. Share is available on iPhone, Android, Mac and in browsers that support it.

## 1.4.2 - 23 December 2026

- **Fixed:** on iPhone, with the editor opened from the Home Screen, the top bar was dimmed and blurred.
- Undo, Redo and Download are easier to read when they are disabled.

## 1.4.1 - 23 December 2026

- **Fixed:** clicking a highlight did not show which one was selected. It now has a blue outline, which is not saved in the PDF.

## 1.4.0 - 23 December 2026

- **Italian and English:** the online editor, website, desktop apps and Android app are now in both languages. Switch with the flag button at the top right, even with a document open.
- The first time, the language follows the device's country, taken from its time zone: Italian in Italy, English elsewhere. Nothing is sent over the network and your choice is remembered.
- The documentation, licences and release notes are in English too, and the Windows installer follows the system language.
- In English, downloaded files end in `-edited`, `-compressed` and `-split`.

## 1.3.2 - 23 December 2026

- **Fixed:** a PDF chosen or dropped while the editor was still loading was ignored, or the browser showed it in place of the editor. It now waits and opens as soon as the editor is ready.

## 1.3.1 - 23 December 2026

- **Fixed:** in some PDFs the visible page is an image and the selectable text is hidden underneath. Changes appeared in the list but not on the page. The old text is now removed from the image and the new text shows in its place.
- **Fixed:** the online editor showed the previous version until the second load. It now updates itself, or tells you if a document is open.
- On scans, light text on a dark background is recognised and rewritten in the right colour.

## 1.3.0 - 23 December 2026

- **Detect fields:** finds the PDF's form fields and recognises blank spaces that are only drawn, even on scans: lines, dots, boxes, empty cells, tick boxes and one-character boxes.
- **Fill in fields:** tap a field, type and move to the next with Enter or Tab. Works with text, tick boxes, single choices and lists.
- Text adapts to the space and wraps in large boxes.

## 1.2.2 - 23 December 2026

- PDF.js, which displays the pages, moves from version 3.11 of 2023 to 6.5: this closes a known security flaw and displays more documents correctly.
- Asian text in fonts not included in the PDF can no longer be edited, because rewriting could damage it.
- **Browsers required:** Chrome or Edge 125, Safari 18 (iOS 18), Firefox ESR, or later versions. Desktop apps are unchanged; Android needs an up-to-date Android System WebView.

## 1.2.1 - 23 December 2026

- **Fixed:** when editing a line covered by a box, the text could reappear on top of the box. It now stays in place, underneath.
- Changes respect transparency, clipping and element order better. Checked on about 590 test PDFs from the PDF.js project.
- Faster: about half the time for a change in a 400-page document, a quarter for a replacement across thousands of lines.
- New About and licences window, with the full notices of all included components.

## 1.2.0 - 23 December 2026

- **Recognise text:** scans can be edited, searched and highlighted. Recognition happens on the device, in Italian and English.
- On scans, replaced words are removed from the image; untouched ones stay as in the original.
- The PDF downloaded after recognition contains the text, so it can be searched and copied in other programs too.
- **Fixed:** in earlier versions replaced text was no longer visible but could remain as a hidden leftover inside the file. To remove it from files you have already edited, open them and download them again after a change, or use Compress.

## 1.1.1 - 23 December 2026

- Modifica PDF is now free software under the GPL 3 licence. The licence text is included in every version.
- No changes to features.

## 1.1.0 - 23 December 2026

- Versions for Mac, Linux and Android, as well as Windows.
- Web editor, installable and usable offline.
- On Android, PDFs can also be opened from other apps and are saved in the folder you choose.
- Warning before closing with unsaved changes in every version.

## 1.0.0 - 23 December 2026

- First version, for Windows.
- Editing and adding text, find and replace, highlights.
- Rotating, ordering, adding and deleting pages; compressing and splitting.
