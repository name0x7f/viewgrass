# viewgrass

Your YouTube watch history as a 3D "contribution grass" calendar. Drop the file Google gives you, get a year of watching in one picture.

[한국어](README.ko.md)

- Shows every day of the last year as a block. Taller and greener means more videos watched that day.
- Top right: totals and per-day averages, counting only days you watched something.
- Bottom: your most watched videos and channels (click to open them on YouTube).
- Drag the slider to pick a date range. Everything on screen follows it.
- Save the picture as a PNG, or share it.

## Privacy

Your file never leaves your browser. The page is static HTML and JavaScript. It has no server, no analytics, no cookies, no third-party scripts, and makes no network requests while reading your file. Read it in `web/js/`. Save and Share build the PNG locally in your browser. Share hands the image to your device's share sheet (or the clipboard); nothing is uploaded by this project.

## Get your watch history

1. In YouTube settings, open Manage all history. If your account shows up under a temporary name like `mychannel-1234` (a brand account), use that account for the next step.
2. With that account, go to [takeout.google.com](https://takeout.google.com) and export only **YouTube and YouTube Music**. In the options, keep only **history** in HTML format.
3. Unzip it and take `watch-history.html` (`시청 기록.html` if your account is in Korean).
4. Drop it on the page.

Korean and English exports are supported. A 100 MB+ file takes a few seconds; it is read in chunks in a Web Worker, and the progress bar shows real bytes read.

## Run it

It is a static site. ES modules and workers need `http://`, so opening `index.html` by double-click will not work. From the repo root:

```
cd web
python -m http.server 8080
```

Then open <http://localhost:8080>. Any static host works (GitHub Pages, Netlify, an S3 bucket). The included workflow `.github/workflows/pages.yml` publishes `web/` to GitHub Pages.

## Limits

- Only entries that Google recorded. If you paused history, or deleted entries, they are not in the file.
- Dates are the local time written in the file.
- Tested with a Korean export of about 110,000 entries. English formats (US and UK date styles) are covered by tests with synthetic files.

## Credits

- The isometric block layout and season colors follow [github-profile-3d-contrib](https://github.com/yoshi389111/github-profile-3d-contrib) (MIT, (c) 2021 SATO, Yoshiyuki).
- Icons: [Lucide](https://lucide.dev) (ISC).
- See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

Not affiliated with YouTube or Google. YouTube is a trademark of Google LLC.

## License

MIT. See [LICENSE](LICENSE).
