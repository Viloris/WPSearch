const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");
const babel = require("@babel/core");

function loadModule(file, dependencies, globals = {}) {
    const source = readFileSync(path.join(__dirname, "../src", file), "utf8");
    const code = babel.transformSync(source, {
        presets: [["@babel/preset-env", { targets: { node: "current" } }]]
    }).code;
    const exports = {};
    vm.runInNewContext(code, {
        exports,
        URL,
        URLSearchParams,
        ...globals,
        require: (name) => {
            if (name in dependencies) return dependencies[name];
            throw new Error(`Unexpected dependency: ${name}`);
        }
    });
    return exports;
}

function startBackground({ browser, api, initSettings, getSettings, log }) {
    const noop = () => {};
    loadModule("background/background.js", {
        "webextension-polyfill": browser,
        loglevel: log,
        "src/settings/settings": {
            initSettings, getSettings, handleSettingsChange: noop, addSettingsChangeListener: noop
        },
        "src/common/log": { updateLogLevel: noop, overWriteLogLevel: noop },
        "../api/wikipediaApi": api,
        "./onInstalledListener": noop,
        "./menus": { showMenus: noop, onMenusShownListener: noop, onMenusClickedListener: noop },
        "./keyboardShortcuts": { onCommandListener: noop },
        "./onMessageListener": noop
    });
}

function createBrowser(storage) {
    const event = () => ({ addListener: () => {} });
    let onStartup;
    return {
        storage: { local: storage },
        runtime: {
            onInstalled: event(),
            onMessage: event(),
            onStartup: { addListener: (listener) => { onStartup = listener; } }
        },
        commands: { onCommand: event() },
        contextMenus: { onClicked: event() },
        startup: () => onStartup()
    };
}

test("background preloads the configured feed and the popup can reuse its daily cache", async () => {
    const stored = {};
    const storage = {
        get: async (key) => ({ [key]: stored[key] }),
        set: async (values) => Object.assign(stored, values)
    };
    const browser = createBrowser(storage);
    const requests = [];
    const article = {
        title: "Test", extract: "Content",
        content_urls: { desktop: { page: "https://hu.wikipedia.org/wiki/Test" } }
    };
    const dependencies = {
        "webextension-polyfill": browser,
        loglevel: { warn: () => {}, error: () => {} },
        "../common/i18n": {},
        "../common/constans": { CONFIG: require("../src/config.json"), HTTP_CODES: {} },
        "../common/urlUtils": {}
    };
    const globals = {
        fetch: async (url) => {
            requests.push(url);
            return { ok: true, json: async () => ({ tfa: article, mostread: { articles: [article] } }) };
        }
    };
    const backgroundApi = loadModule("api/wikipediaApi.js", dependencies, globals);
    const popupApi = loadModule("api/wikipediaApi.js", dependencies, globals);
    let finishSettings;
    const settingsReady = new Promise((resolve) => { finishSettings = resolve; });
    startBackground({
        browser, api: backgroundApi, initSettings: () => settingsReady,
        getSettings: () => "hu", log: { info: () => {}, warn: () => {} }
    });

    const startup = browser.startup();
    assert.equal(requests.length, 0);
    finishSettings();
    await startup;
    assert.equal(requests.length, 1);
    assert.match(requests[0], /\/hu\/featured\//);
    assert.equal((await popupApi.fetchDailyFeaturedArticle("hu")).title, "Test");
    assert.equal(requests.length, 1);
});

test("a failed preload is logged and can be retried on startup", async () => {
    const browser = createBrowser({});
    const warnings = [];
    let requests = 0;
    startBackground({
        browser,
        api: {
            fetchDailyFeaturedArticle: async () => {
                requests += 1;
                if (requests === 1) throw new Error("offline");
            }
        },
        initSettings: async () => {},
        getSettings: () => "en",
        log: { info: () => {}, warn: (...args) => warnings.push(args) }
    });
    await new Promise((resolve) => setImmediate(resolve));
    assert.equal(warnings.length, 1);
    await browser.startup();
    assert.equal(requests, 2);
});
