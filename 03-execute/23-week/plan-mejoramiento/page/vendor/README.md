# Public form phone validation bundle

`phone-validation.js` is the self-hosted browser bundle built from `libphonenumber-js/max`.
The country SVGs in `assets/flags/` are copied from `flag-icons`. Locked dependency versions
are pinned in `package.json`: `libphonenumber-js` 1.13.17, `flag-icons` 7.6.0, and `esbuild`
0.25.12. The packages are distributed under the included MIT licenses.

To rebuild, run `npm install` and `npm run build:phone` from this directory. Direct package
versions are pinned in `package.json`; the public website can serve the bundle and flags locally
without a CDN.
