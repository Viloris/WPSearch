# <sub><img src="/src/icons/64.png" width=64px height=64px></sub> Wikipedia Preview

> **Quick Wikipedia Preview** – search the selected text or typing directly into the popup. A lightweight browser extension for Chrome/Firefox.

---

## 🚀 Overview

WPSearch is a small webextension that lets you look up Wikipedia articles in a floating popup or new tab without leaving the current page. It supports multiple languages, custom search modes, keyboard shortcuts, and works in both Chrome‑based and Firefox browsers.

## ✨ Features

- Instant search of selected text
- Configurable main/secondary language
- Keyboard shortcuts and context menu integration
- Popup result panel with copy/share tools
- Expand a search result to read the full Wikipedia article in the popup
- Localization in several languages (en, de, fr, hu, …)
- The feed is preloaded in the background using the selected feed language and cached for the day.
- Feed section headings follow the feed language when a translation is available; otherwise they use the interface language.
- Use the arrows in feed layout settings to reorder sections. The order is saved locally, including for hidden or currently unavailable sections.
- Build pipeline generating separate Chrome/Firefox packages

## 💻 Installation

### Requirements

- Node.js and npm; see the verified versions and installation instructions in
  [Building & Packaging](#-building--packaging).

### Quick start

```bash
git clone https://github.com/Viloris/WPSearch.git
cd WPSearch
npm install
```

### Load extension in browser

**Chrome / Chromium**

1. run `npm run watch-dev` to compile assets into `dev/chrome`.
2. Open `chrome://extensions/`, enable "Developer mode".
3. Click "Load unpacked" and select `dev/chrome`.

**Firefox**

1. run `npm run watch-dev` (builds `dev/firefox`).
2. Open `about:debugging#/runtime/this-firefox`.
3. Click "Load Temporary Add-on" and choose `dev/firefox/manifest.json`.

> The `watch-dev` script recompiles on file change and updates the `dev/` directories.

## 🛠️ Development

Directory highlights:

```
src/           # React components, background scripts, shared utilities
dev/           # intermediate build outputs for manual testing
temp/          # packaged output during build
dist/          # built ZIPs for publishing
```

Configuration files:

- `config.json` – paths and build options for Chrome/Firefox
- `webpack.*.js` – development and distribution webpack configs

### Useful scripts

```bash
npm run watch-dev      # development build with source maps
npm run build          # production build into temp/ and dist/
npm run open-analyzer  # open bundle analyzer on localhost
```

### Coding conventions

- React 18 with functional components and hooks
- ES6+ syntax via Babel, SCSS modules compiled by webpack
- Linting with ESLint (`npm run lint`)

## ✅ Testing & Linting

Automated tests use Node.js's built-in test runner; run them with `npm test`.
Run `npm run lint` to check the source with ESLint. Both checks run in GitHub
Actions for pushes and pull requests.

The tests are in `tests/` and use the `.test.cjs` suffix.

## 🧩 Building & Packaging

### Environment

The production build was verified on openSUSE Tumbleweed 20261123, Linux x86_64,
with Node.js **20.17.0** and npm **10.8.2**. Install Node.js 20.17.0 from the
[official Node.js distribution](https://nodejs.org/download/release/v20.17.0/);
it includes npm. Check both versions with `node --version` and `npm --version`.
If npm is not 10.8.2, install that version using `npm install -g npm@10.8.2`.
Internet access is needed to install dependencies from the npm registry.

The npm dependencies and build tools are pinned in `package-lock.json`; `npm ci`
installs them, including webpack 5.105.2, Babel 7.29.0 and Sass 1.97.3. No
separate installation of those tools is required.

### Rebuilding from the source archive

1. Extract the `copiedSource-wikipedia-search-<version>.zip` source archive and
   open a terminal in the extracted directory containing `package.json`.
   Alternatively, use the repository at the exact revision used for the release.
2. Verify that Node.js and npm match the versions above, then install the locked
   dependencies:

   ```bash
   npm ci
   ```

3. Build the production extension:

   ```bash
   npm run build
   ```

   This invokes `webpack --config webpack.config.dist.js`. It produces the
   unpacked extensions in `temp/firefox/` and `temp/chrome/`, the corresponding
   `dist/wikipedia-search-for-firefox-<version>.zip` and
   `dist/wikipedia-search-for-chrome-<version>.zip`, and a new source archive
   in `dist/`. The version comes from the respective source manifest. The
   `temp/firefox/` and `temp/chrome/` build directories are cleaned during the
   build.

4. To compare the rebuilt Firefox package with the unsigned package submitted
   for review, extract each into a separate empty directory and compare their
   contents. On Linux, with `unzip` and `diff` installed:

   ```bash
   original=$(mktemp -d)
   rebuilt=$(mktemp -d)
   unzip -q /absolute/path/to/submitted-firefox.zip -d "$original"
   unzip -q dist/wikipedia-search-for-firefox-<version>.zip -d "$rebuilt"
   diff -qr "$original" "$rebuilt"
   ```

   Replace both example paths, including `<version>`, with the actual filenames.
   No output from `diff` means the extracted files are identical. ZIP archives
   themselves may differ because their timestamps are generated at build time.
   Compare unsigned packages: store signing can add or change archive files.

The source archive contains the editable `src/` files, webpack configuration,
and dependency manifests. Webpack bundles and minifies the extension JavaScript,
Babel transforms JavaScript/JSX, Sass compiles SCSS, and HTML and CSS are emitted
as part of the build. `npm run build` is the build script; no additional manual
code generation is required. Signing, if needed, is a separate store step.

### Reviewing `innerHTML` warnings

The production bundles for content, options, and popup include React DOM.
The reported `innerHTML` assignments near the beginning of each bundle are
inside React DOM's generic HTML-setting implementation, rather than separate
assignments in each entry point. Their positions can change between builds.
The warning identifies an HTML sink; it does not by itself establish whether
the value reaching that sink is safe.

The application's `dangerouslySetInnerHTML` call sites pass their Wikipedia
HTML through [`sanitizeExtractHtml`](src/common/htmlUtils.js). It reconstructs
an allowlisted element tree, drops active elements and event attributes, and
restricts retained links and images to the configured HTTPS hosts. The full
article views also disable reference links. Changes to these call sites or the
sanitizer need security review; React does not sanitize HTML itself.

The sanitizer parses the input with `DOMParser` before filtering it. Such a
document is inert for scripts and event handlers, but parsing can still cause
resource downloads; see the
[DOMParser documentation](https://developer.mozilla.org/en-US/docs/Web/API/DOMParser/parseFromString#description).
The image-host restriction describes the reconstructed output, not a guarantee
that parsing untrusted input cannot initiate a request.

## 🤝 Contributing

Contributions are welcome! Please follow these steps:

1. Fork the repository.
2. Create a feature branch (`git checkout -b feature/your-name`).
3. Commit your changes with clear messages.
4. Submit a pull request describing the problem and your solution.

See [CONTRIBUTING.md](CONTRIBUTING.md) for local setup, test, lint, and
contribution guidance.

## 📜 License

This project is licensed under the **MPL‑2.0 License** – see [LICENSE](LICENSE) for details.

## 🙋 Support

Have questions? Open an issue on GitHub or contact the author at the address in `package.json`.

---

_Thank you for using WPSearch!_
