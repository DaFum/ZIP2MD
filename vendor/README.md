# Vendored libraries

Pinned, minified libraries for the single-file build (`scripts/build-single-file.js`).
No installation or network access is needed to rebuild `zip2md.html`.

| File | Version | Source (cdnjs) | License |
|------|---------|----------------|---------|
| `jszip-3.10.1.min.js` | 3.10.1 | `jszip/3.10.1/jszip.min.js` | MIT / GPLv3 (dual) |
| `marked-11.1.1.min.js` | 11.1.1 | `marked/11.1.1/marked.min.js` | MIT |
| `purify-3.5.2.min.js` | 3.5.2 | `dompurify/3.5.2/purify.min.js` | Apache-2.0 / MPL-2.0 |

`index.html` loads the same versions via CDN; the single-file build inlines the
copies above so it works fully offline. When upgrading a library, update both
the vendored file and the CDN URL in `index.html`, then regenerate
`zip2md.html` with `node scripts/build-single-file.js`.
