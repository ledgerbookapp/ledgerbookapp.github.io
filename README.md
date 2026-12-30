# ledgerbookapp.github.io

The marketing site for [LedgerBook](https://github.com/rayhan27bd/ledgerbook-releases), served
by GitHub Pages at <https://ledgerbookapp.github.io/>.

Four pages, a QR landing page and a 404 — all static, no build step, no framework, no tracker. Open `index.html` in a browser
and it works.

## What is where

| | |
|---|---|
| `index.html` | the pitch, and the download button |
| `features.html` | what the app does — only what it does today |
| `install.html` | the four steps, each with a photograph of the real Android screen |
| `privacy.html` | what is collected (nothing) and why that is checkable |
| `get.html` | where the QR code points: looks up the newest APK and starts the download |
| `404.html` | served for any unknown path |
| `assets/strings.js` | **every word on the site, in English and Bangla, one pair per line** |
| `assets/site.css` | both themes -- light from the app, dark from the owner's drawing of the site |
| `assets/site.js` | the language and theme switches, the release lookup, the full-size picture view, the galleries, the copy button, and the note shown once a download starts |
| `assets/logo.svg` | the mark: a wallet holding the ledger book and a taka note, for 40px and up; `favicon.svg` is its cut for 16–24px, and the PNG icons are drawn from these two |
| `assets/og-image.png` | the 1200×630 picture a shared link shows in WhatsApp, Messenger and the rest; rendered from HTML with the dark home picture (`app-home-dark.webp`), so render it again when that picture changes |
| `assets/screens/` | the app's own screens (features page, home page, install step 4) and the phone's install dialogs (steps 1–3), cropped to the dialog |
| `_tools/` | how those screens and the share picture are made again for a new app release (`_tools/README.md`); left out of the published site, as Jekyll leaves out any folder starting with `_` |
| `check.js` | run before publishing — see below |

## Before you publish

```sh
node check.js
```

It reads the pages and the catalogue and complains about the things that have actually
gone wrong here before: a header that drifted on one page, a `data-s` with no string behind
it, a string with only one of its two languages, two keys holding the same English, an
`<img>` with no size, a missing file, and English in the HTML that no longer matches the
catalogue — `node check.js --fix` writes the catalogue's English back into the pages. It caught a duplicate on its first run.
Since 2.21.0 it also checks that every inline script's hash is in its page's
Content-Security-Policy (change a byte of the theme script in a head and the browser
refuses it without a word), and that a picture's `alt` is the catalogue's English for its
`data-s-alt`.

## The two rules worth knowing

**Words live in `strings.js`, not in the HTML.** A page says `data-s="whyTitle"` and the
catalogue holds `['Why this one', 'কেন এটা']`. Writing a sentence straight into the HTML
gives you an English-only page for half your readers, and nothing will tell you.

**There are two accent colours and they are not interchangeable.** `--accent` is what you
fill with; `--accent-ink` is what you write with. On the dark theme they are the same
value. On light paper the fill measures 1.85 against the page, so a link in it cannot be
read — the ink is a step deeper for exactly that reason. The app hit this same wall and
`Color.kt` carries a long comment about the two commits that walked into it.

## The website's version

Every footer says "Website v2.26.10". `CHANGELOG.md` lists every version and what it was. The number lives once, as SITE_VERSION at the top of
`assets/site.js`, and is raised on every publish: the last part for a fix to what is
there, the middle part for a new page, section or feature. It is the site's own version and
has nothing to do with the app's.

## The app's version number

Nothing on this site names a version. `site.js` asks the GitHub releases API what the newest
one is and fills in the number, the size, the download link and the SHA-256 from the release
body. Cut a release and the site follows by itself; if the API is unreachable the download
button still downloads: it starts as releases/latest/download/LedgerBook.apk, the one name every
release carries from app 2.0.7, and the API only narrows it to that release's own copy.

## The screenshots in the install guide

Taken on a clean Android 16 emulator that had never seen the app, so the installer says
"Install this app?" and not "Update". Each is cropped to the dialog itself — a full phone
screen at a readable width came out over a thousand pixels tall and three quarters of it
was the dimmed page behind.

They are not decoration. Writing the guide from memory had it telling readers to choose
"Install anyway", a button that is not on that screen, and to set a PIN on first launch
without mentioning that it asks for a name first. Both were found by photographing the
real thing. If a step's wording changes, re-take its picture.

**Which app the pictures show is in `assets/screens/SOURCE`, not here.** This section is
the history of the question — when the first launch gained a screen, when the icon
changed, when the six were last redrawn — and a reader could not tell any of those
numbers from today's answer. One line in one file, read by `check.js`, rewritten in the
same commit that replaces the pictures.

**Step 4 and the features page are full size.** 1.1.65 split the first launch into
three screens — the name, the PIN, the PIN again — so step 4 has three pictures, in both
themes and both languages (`step4-*-light`, `step4-*-dark`, and their `-bn` twins). The features page has twenty-eight (seven
screens — the six in a row and the Invest tab beside the deposits — in two themes and two
languages), and since 2.21.0 thirty-two: Money Flow beside "Seeing where it went", where the
Analytics picture stood a second time. Since 2.18.0 they are the app's own gallery: the screens the app's GalleryTest
draws off the JVM, from the release tag named in `assets/screens/SOURCE`, the light
ones in Graphite (since 2.26.2; Rainbow 2.25.29–2.26.1) and the dark ones in Yellow, scaled into
764×1700 on a 780×1736 canvas — sharp on a high-density phone (since
2.14.4 they are not enlarged or offered for saving). Since 2.19.0 every picture in
`assets/screens/` is WebP at quality 0.9: the fifty weigh about 2.9 MB, where the
PNGs weighed 7.7 MB. To retake them, follow `_tools/README.md`: its test list draws only the scenes
the site uses. Not the whole gallery (the command at the top of `GalleryTest.kt`) — its
Analytics and Money Flow pages write the same file names as the site's scenes, without the
title bar, and overwrite them. What was changed
in the gallery before a render -- a fuller current month, a Bangla scene it lacks -- is
in SOURCE too.

In 2.17.0 they were the design canvas's own boards; before that, screenshots from the
sample ledger on LB_Clean at 1080×2259, with the owner's name set to Raahat and loan
numbers painted over as 01XXXXXXXXX.

Steps 1 to 3 were re-taken full size, and again for 1.1.67, the release that gave the app
the wallet icon the site already uses -- the installer shows the icon inside the APK, so
these pictures follow the app's icon, never the site's. That needed a genuine first install on LB_Clean: its app
data was copied off with run-as, the app uninstalled, the release downloaded through the
site's own get.html in the emulator's Chrome and walked up to Play Protect's "This app looks
safe", then declined; the debug build went back on and the data was restored, and the
ledger reads as it did (net 1,96,170). Do the same next time -- back the data up first.

Step 1 alone was taken again for app 2.2.6 (site 2.25.20), when it still showed
LedgerBook_v1.1.72.apk at 2.79 MB: Chrome's warning needs no install, so get.html was opened
in Pixel_10's Chrome, the dialog captured with the system set to light for the moment
(`cmd uimode night no`, then `yes` again) and cancelled. The dialog is cut with an 18px margin
filled in the dimmed page's grey. Chrome no longer draws the warning triangle.
