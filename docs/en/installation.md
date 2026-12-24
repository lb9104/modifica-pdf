[🇮🇹 Italiano](../installazione.md) · 🇬🇧 English

# Installation and first start

Download the files only from [this repository's releases](https://github.com/lb9104/modifica-pdf/releases/latest). The apps are not signed with a paid certificate, so your system may ask you to confirm the first time.

## Browser

The online editor needs Chrome or Edge 125, Safari 18 (iPhone and iPad with iOS 18), Firefox ESR, or later versions.

## Windows

You need 64-bit Windows 10 or 11.

- `windows-portatile.exe`: the portable version. Double-click to start it, nothing is installed.
- `windows-installa.exe`: the installer. It installs for the current user only and adds "Open with" to PDFs.

If "Windows protected your PC" appears, choose **More info**, then **Run anyway**. On a work computer, company rules may block the app: ask your IT support.

## Mac

There are two files: `mac-apple-silicon.dmg` for Macs with an M1 chip or later, `mac-intel.dmg` for the others. To find out which one you have, open the Apple menu and choose **About This Mac**: "Chip" means Apple Silicon, "Processor" means Intel.

Open the file and drag the app to Applications. Try to open it once, then go to **System Settings > Privacy & Security** and choose **Open Anyway**.

## Linux

- Ubuntu, Debian and Mint: `sudo apt install ./Modifica-PDF-*-linux.deb`
- Other distributions: `chmod +x Modifica-PDF-*-linux.AppImage`, then start it. If it does not start, install the `fuse3` package.

## Android

You need Android 8 or later, with **Android System WebView** up to date from the Play Store. Open `android.apk` and allow installation from this source when the phone asks.

## iPhone and iPad

Open <https://lb9104.github.io/modifica-pdf/editor/> in Safari, then **Share > Add to Home Screen**.

## Updating

The apps do not update themselves. The version in use is shown in small print at the bottom of the start page. There, open **About and licences** and choose **Check for updates**: your browser opens the download page, where you can compare the version number. If there is a new one, download it and install it over the previous one. The app does not connect to the internet, only the browser does. The website updates itself when you open it again.

The online editor gets every change right away. The desktop and Android apps come out less often and gather several changes, so their version number may be lower.
