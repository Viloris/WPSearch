const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");
const babel = require("@babel/core");
const React = require("react");

const feedLayoutSettings = [
    { key: "featured", id: "feedFeatured" },
    { key: "trending", id: "feedTrending" },
    { key: "dailyDidYouKnow", id: "feedDidYouKnow" },
    { key: "dailyNews", id: "feedNews" },
    { key: "dailyOnThisDay", id: "feedOnThisDay" },
    { key: "imageOfDay", id: "feedImageOfDay" },
    { key: "dailyMostRead", id: "feedMostRead" }
];

function loadComponent(file, dependencies, storage = { getItem: () => null }, globals = {}) {
    const source = readFileSync(path.join(__dirname, "../src", file), "utf8");
    const code = babel.transformSync(source, {
        presets: [
            ["@babel/preset-env", { targets: { node: "current" } }],
            "@babel/preset-react"
        ]
    }).code;
    const exports = {};
    vm.runInNewContext(code, {
        exports,
        AbortController,
        localStorage: storage,
        ...globals,
        require: (name) => {
            if (name in dependencies) return dependencies[name];
            throw new Error(`Unexpected dependency: ${name}`);
        }
    });
    return exports;
}

function getLanguageSelect(ArticleHeader, props) {
    const headings = React.Children.toArray(ArticleHeader(props).props.children);
    const languageHeading = headings.find((heading) =>
        heading.type === "h1" &&
        React.Children.toArray(heading.props.children).some((child) => child?.type === "select")
    );
    return React.Children.toArray(languageHeading.props.children).find((child) => child.type === "select");
}

test("feed layout labels use valid message keys and the selected feed language", () => {
    const english = require("../src/_locales/en/messages.json");
    const hungarian = require("../src/_locales/hu/messages.json");
    const localeModules = {};
    for (const language of ["cs", "de", "en", "es", "fr", "hr", "hu", "it", "ja", "nl", "pl", "ru", "sk"]) {
        localeModules[`../../../_locales/${language}/messages.json`] =
            require(`../src/_locales/${language}/messages.json`);
    }
    const getLocaleMessage = (key) => {
        assert.equal(typeof key, "string");
        return english[key]?.message || "";
    };
    const messages = loadComponent("popup/components/featuredArticle/feedSectionMessages.js", {
        ...localeModules,
        "../../../common/i18n": { getLocaleMessage, getUILanguage: () => "en" }
    });
    const { FeedLayoutSettings } = loadComponent("popup/components/FeedLayout.js", {
        react: React,
        "./featuredArticle/feedSectionMessages": messages,
        "../../common/i18n": { getLocaleMessage }
    });
    const labelsFor = (language) => {
        const panel = FeedLayoutSettings({ language, feedSettings: {}, onSettingChange: () => { } });
        const form = React.Children.toArray(panel.props.children).find((child) => child.type === "form");
        return Object.fromEntries(React.Children.toArray(form.props.children)
            .filter((child) => child.type === "label")
            .map((label) => [label.props.htmlFor, label.props.children]));
    };

    const labels = labelsFor("hu");
    assert.equal(labels.featured, hungarian.featuredArticleLabel.message);
    assert.equal(labels.trending, hungarian.dailyTrendingArticleLabel.message);
    assert.equal(labels.dailyNews, hungarian.dailyNewsLabel.message);
});

test("feed settings initialize, migrate saved choices, and reset to enabled defaults", async () => {
    let stored = {};
    const browser = {
        i18n: { getUILanguage: () => "en" }, storage: {
            local: {
                get: async () => ({ Settings: structuredClone(stored) }),
                set: async ({ Settings }) => { stored = structuredClone(Settings); }
            }
        }
    };
    const defaults = loadComponent("settings/defaultSettings.js", {
        "webextension-polyfill": browser,
        "src/common/generateLangOptions": { getWikipediaLanguages: () => [{ value: "en" }] },
        "./defaultColors": {},
        "../common/constans": { CONFIG: require("../src/config.json") }
    });
    const feedCategory = defaults.default.find((category) => category.category === "feedLabel");
    const settings = loadComponent("settings/settings.js", {
        "webextension-polyfill": browser,
        loglevel: { info: () => { } },
        "./defaultSettings": { __esModule: true, ...defaults }
    });

    await settings.initSettings();
    assert.equal(feedCategory.elements.length, 8);
    for (const { id } of feedLayoutSettings) assert.equal(settings.getSettings(id), true);

    stored = { feedSettings: { featured: false, dailyNews: false }, feedTrending: false };
    await settings.initSettings();
    assert.equal(settings.getSettings("feedFeatured"), false);
    assert.equal(settings.getSettings("feedNews"), false);
    assert.equal(settings.getSettings("feedTrending"), false);
    assert.equal(settings.getSettings("feedMostRead"), true);
    await settings.setSettings("feedNews", true);
    await settings.initSettings();
    assert.equal(settings.getSettings("feedNews"), true);
    await settings.resetAllSettings();
    for (const { id } of feedLayoutSettings) assert.equal(settings.getSettings(id), true);
});

test("feed layout checkboxes reflect saved values and report the new value", () => {
    const changes = [];
    const { FeedLayoutSettings } = loadComponent("popup/components/FeedLayout.js", {
        react: React,
        "./featuredArticle/feedSectionMessages": { getFeedSectionMessage: (_, key) => key },
        "../../common/i18n": { getLocaleMessage: (key) => key }
    });
    const panel = FeedLayoutSettings({
        language: "en",
        feedSettings: { featured: true, dailyNews: false },
        onSettingChange: (key, value) => changes.push([key, value])
    });
    const form = React.Children.toArray(panel.props.children).find((child) => child.type === "form");
    const inputs = React.Children.toArray(form.props.children).filter((child) => child.type === "input");
    const featured = inputs.find((input) => input.props.id === "featured");
    const news = inputs.find((input) => input.props.id === "dailyNews");
    assert.equal(featured.props.checked, true);
    assert.equal(news.props.checked, false);
    featured.props.onChange({ target: { checked: false } });
    news.props.onChange({ target: { checked: true } });
    assert.deepEqual(changes, [["featured", false], ["dailyNews", true]]);
});

test("the featured article respects its feed visibility setting", () => {
    const article = { articleUrl: "https://en.wikipedia.org/wiki/Example", title: "Example" };
    const react = {
        ...React,
        useState: (initial) => [initial === null ? article : initial, () => { }],
        useEffect: () => { }
    };
    const card = () => null;
    const { default: FeaturedArticle } = loadComponent("popup/components/FeaturedArticle.js", {
        react,
        loglevel: {},
        "../../api/wikipediaApi": {},
        "../styles/FeaturedArticle.scss": {},
        "./featuredArticle/mostReadArticleSection": {},
        "./featuredArticle/PictureOfTheDaySection": {},
        "./featuredArticle/TrendingArticleSection": {},
        "./featuredArticle/OnThisDaySection": {},
        "./featuredArticle/NewsSection": {},
        "./featuredArticle/DidYouKnowSection": {},
        "./featuredArticle/Alerts": {},
        "./featuredArticle/Labels": { ArticleHeader: () => null },
        "./featuredArticle/ArticleCard": { renderArticleCard: () => React.createElement(card) },
        "../../config.json": {},
        "../../common/textUtils": {},
        "./featuredArticle/feedSectionMessages": {
            getFeedSectionLanguage: (language) => language,
            getFeedSectionMessage: (_, key) => key
        }
    });
    const render = (featured) => React.Children.toArray(FeaturedArticle({
        active: true, language: "en", feedSettings: { featured }
    }).props.children);
    assert.ok(render(true).some((child) => child.type === card));
    assert.ok(!render(false).some((child) => child.type === card || child.type === "h3"));
});

test("changing the feed language passes the selection to the feed and loads it", () => {
    let cleanup;
    const requests = [];
    const react = {
        ...React,
        useState: (initial) => [initial, () => { }],
        useEffect: (effect) => { cleanup = effect(); }
    };
    const { ArticleHeader } = loadComponent("popup/components/featuredArticle/Labels.js", {
        react,
        "../../../common/i18n": {
            fetchDefaultLanguages: () => ["cs", "hu", "en"],
            getUILanguage: () => "cs-CZ",
            getTargetLang: () => "hu",
            getSecondTargetLang: () => "en",
            getLocaleMessage: (key) => key === "selectLanguage" ? "selectLanguage" : "Feed language"
        },
        "../../../common/urlUtils": {
            getWikipediaName: (language) => `${language} Wikipedia`,
            getWikipediaLanguageCode: (name) => name === "French Wikipedia" ? "fr" : ""
        },
        "./feedSectionMessages": {},
        "../../icons/settings-solar.svg": { __esModule: true, default: () => null },
        "../../../settings/defaultSettings": {
            getDefaultLangs: () => ({ targetLang: "hu", secondTargetLang: "en" })
        }
    });
    const { default: FeaturedArticle } = loadComponent("popup/components/FeaturedArticle.js", {
        react,
        loglevel: {},
        "../../api/wikipediaApi": {
            fetchDailyFeaturedArticle: (language, signal) => {
                requests.push({ language, signal });
                return new Promise(() => { });
            }
        },
        "../styles/FeaturedArticle.scss": {},
        "./featuredArticle/mostReadArticleSection": {},
        "./featuredArticle/PictureOfTheDaySection": {},
        "./featuredArticle/TrendingArticleSection": {},
        "./featuredArticle/OnThisDaySection": {},
        "./featuredArticle/NewsSection": {},
        "./featuredArticle/DidYouKnowSection": {},
        "./featuredArticle/Alerts": {},
        "./featuredArticle/Labels": { ArticleHeader },
        "./featuredArticle/ArticleCard": {},
        "../../config.json": {},
        "../../common/textUtils": {},
        "./featuredArticle/feedSectionMessages": { getFeedSectionLanguage: (language) => language }
    });

    let selectedLanguage = "de";
    const setFeedLang = (language) => { selectedLanguage = language; };
    let selectingLanguage = false;
    const setSelectLanguage = (value) => { selectingLanguage = value; };
    const feed = FeaturedArticle({
        active: true,
        language: selectedLanguage,
        feedLanguageOptions: ["French Wikipedia"],
        feedSettings: {},
        setFeedLang,
        setSelectLanguage
    });
    const header = feed.props.children[0];
    assert.equal(header.props.setFeedLang, setFeedLang);
    assert.equal(header.props.setSelectLanguage, setSelectLanguage);
    const headings = React.Children.toArray(ArticleHeader(header.props).props.children);
    const languageHeading = headings.find((heading) =>
        heading.type === "h1" &&
        React.Children.toArray(heading.props.children).some((child) => child?.type === "select")
    );
    assert.equal(React.Children.toArray(languageHeading.props.children)[0], "de Wikipedia");
    const select = getLanguageSelect(ArticleHeader, header.props);
    assert.equal(select.props.value, "de");
    const options = React.Children.toArray(select.props.children)
        .filter((child) => child.type === "option")
        .map((option) => ({
            value: option.props.value,
            label: React.Children.toArray(option.props.children)[0]
        }));
    assert.deepEqual(options, [
        { value: "cs", label: "cs" },
        { value: "hu", label: "hu" },
        { value: "en", label: "en" },
        { value: "de", label: "de" },
        { value: "fr", label: "fr" },
        { value: "default", label: "selectLanguage" }
    ]);
    const repeatedDefaultOptions = React.Children.toArray(
        getLanguageSelect(ArticleHeader, { ...header.props, language: "hu" }).props.children
    )
        .filter((child) => child.type === "option")
        .map((option) => option.props.value);
    assert.deepEqual(repeatedDefaultOptions, ["cs", "hu", "en", "fr", "default"]);

    select.props.onChange({ target: { value: "default" } });
    assert.equal(selectingLanguage, true);
    assert.equal(selectedLanguage, "de");

    select.props.onChange({ target: { value: "en" } });
    assert.equal(selectedLanguage, "en");
    cleanup();
    assert.equal(requests[0].signal.aborted, true);

    const updatedFeed = FeaturedArticle({ active: true, language: selectedLanguage, setFeedLang, feedSettings: {} });
    const updatedSelect = getLanguageSelect(ArticleHeader, updatedFeed.props.children[0].props);
    assert.equal(updatedSelect.props.value, "en");
    assert.deepEqual(requests.map((request) => request.language), ["de", "en"]);
    assert.equal(requests[1].signal.aborted, false);
    cleanup();

    const hiddenFeed = FeaturedArticle({ active: false, language: selectedLanguage, feedSettings: {} });
    assert.equal(hiddenFeed.type, "section");
    assert.equal(hiddenFeed.props.hidden, true);
});

test("the language list saves added languages and restores them in the dropdown", () => {
    const state = [];
    let index = 0;
    const noop = () => null;
    const stored = {};
    const errors = [];
    const savedSettings = [];
    let saveError = false;
    const storage = {
        getItem: (key) => stored[key] ?? null,
        setItem: (key, value) => {
            if (saveError) throw new Error("Storage unavailable");
            stored[key] = value;
        }
    };
    const react = {
        ...React,
        useState: (initial) => {
            const current = index++;
            if (!(current in state)) state[current] = typeof initial === "function" ? initial() : initial;
            return [state[current], (value) => { state[current] = value; }];
        },
        useRef: (value) => ({ current: value }),
        useEffect: () => { },
        useLayoutEffect: () => { },
        useCallback: (callback) => callback
    };
    const modules = new Proxy({
        react,
        loglevel: { error: (...args) => errors.push(args) },
        "../../common/i18n": { getUILanguage: () => "en", getLocaleMessage: (key) => key },
        "../../common/constans": {
            CONFIG: { navigationMenu: { HOME: "home", SEARCH: "search", FAVORITES: "favorites", HISTORY: "history" } }
        },
        "../../common/generateLangOptions": {
            getWikipediaLanguages: () => [
                { value: "en", name: "English" },
                { value: "hu", name: "Magyar Wikipédia" },
                { value: "de", name: "Deutsch" },
                { value: "fr", name: "Francais" },
                { value: "it", name: "Italiano" }
            ]
        },
        "../../settings/defaultSettings": {
            FEED_LAYOUT_SETTINGS: feedLayoutSettings,
            getDefaultLangs: () => ({ targetLang: "en", secondTargetLang: "hu" })
        },
        "src/settings/settings": {
            setSettings: async (id, value) => { savedSettings.push([id, value]); }
        },
        "../useDebouncedValue": { useDebouncedValue: () => null },
        "./FeaturedArticle": { __esModule: true, default: noop }
    }, {
        has: () => true,
        get: (target, name) => target[name] || new Proxy({ __esModule: true, default: noop }, {
            get: (module, key) => module[key] || noop
        })
    });
    const { SelectLanguage } = loadComponent("popup/components/SelectLanguage.js", {
        react: { ...react, useState: (initial) => [initial, () => { }] },
        "../../common/i18n": { getLocaleMessage: (key) => key },
        "../icons/trash-solar.svg": { __esModule: true, default: () => null }
    });
    modules["./SelectLanguage"] = { SelectLanguage };
    const { default: PopupPage } = loadComponent("popup/components/PopupPage.js", modules, storage);
    const { ArticleHeader } = loadComponent("popup/components/featuredArticle/Labels.js", {
        react,
        "../../../common/i18n": {
            fetchDefaultLanguages: () => ["en", "hu"],
            getUILanguage: () => "en",
            getTargetLang: () => "en",
            getSecondTargetLang: () => "hu",
            getLocaleMessage: () => "Language"
        },
        "../../../common/urlUtils": {
            getWikipediaName: (language) => language,
            getWikipediaLanguageCode: () => ""
        },
        "./feedSectionMessages": {},
        "../../icons/settings-solar.svg": { __esModule: true, default: () => null },
        "../../../settings/defaultSettings": {
            getDefaultLangs: () => ({ targetLang: "en", secondTargetLang: "hu" })
        }
    });
    const render = () => {
        index = 0;
        return React.Children.toArray(PopupPage().props.children);
    };
    let children = render();
    let feed = children.find((child) => child.type === noop && child.props.setSelectLanguage);
    feed.props.setFeedLang("en");
    children = render();
    feed = children.find((child) => child.type === noop && child.props.setSelectLanguage);
    const select = getLanguageSelect(ArticleHeader, feed.props);
    select.props.onChange({ target: { value: "default" } });

    const walk = (node, rows) => {
        if (Array.isArray(node)) node.forEach((child) => walk(child, rows));
        else if (node && node.props) {
            if (node.type === "hr") rows.push("divider");
            else if (node.type === "li") {
                const [text, button] = React.Children.toArray(node.props.children);
                rows.push({ text, button });
            } else walk(node.props.children, rows);
        }
        return rows;
    };
    const isPanel = (child) => child.type === SelectLanguage;
    const panelRows = (rendered) => walk(SelectLanguage(rendered.find(isPanel).props).props.children, []);
    const texts = (rows) => rows.map((row) => row === "divider" ? row : row.text);
    const openList = () => {
        children = render();
        feed = children.find((child) => child.type === noop && child.props.setSelectLanguage);
        getLanguageSelect(ArticleHeader, feed.props).props.onChange({ target: { value: "default" } });
        children = render();
        return panelRows(children);
    };
    const press = (rows, text) => rows.find((row) => row.text === text).button.props.onClick();

    children = render();
    feed = children.find((child) => child.type === noop && child.props.setSelectLanguage);
    feed.props.setFeedLang("en");
    assert.deepEqual(savedSettings.at(-1), ["feedLang", "en"]);

    let rows = openList();
    const listIndex = children.findIndex((child) => isPanel(child));
    const feedIndex = children.findIndex((child) => child.type === noop && child.props.setSelectLanguage);
    assert.ok(listIndex >= 0 && listIndex < feedIndex);
    assert.equal(children[feedIndex].props.active, false);
    assert.equal(typeof children[listIndex].props.onClose, "function");
    assert.deepEqual(texts(rows), ["English", "Magyar Wikipédia", "divider", "Deutsch", "Francais", "Italiano"]);
    assert.equal(rows[0].button, undefined);
    assert.equal(rows[1].button, undefined);
    press(rows, "Deutsch");
    children = render();
    assert.equal(children.some((child) => isPanel(child)), false);
    feed = children.find((child) => child.type === noop && child.props.setSelectLanguage);
    assert.equal(feed.props.language, "de");
    assert.deepEqual(JSON.parse(stored.popupFeedLanguageOptions), ["de"]);

    rows = openList();
    assert.deepEqual(texts(rows), ["English", "Magyar Wikipédia", "Deutsch", "divider", "Francais", "Italiano"]);
    press(rows, "Deutsch");
    assert.deepEqual(JSON.parse(stored.popupFeedLanguageOptions), []);
    children = render();
    feed = children.find((child) => child.type === noop && child.props.setSelectLanguage);
    assert.equal(feed.props.language, "en");
    assert.deepEqual(texts(panelRows(children)), ["English", "Magyar Wikipédia", "divider", "Deutsch", "Francais", "Italiano"]);

    rows = panelRows(render());
    press(rows, "Deutsch");
    rows = openList();
    press(rows, "Francais");
    assert.deepEqual(JSON.parse(stored.popupFeedLanguageOptions), ["de", "fr"]);

    state.length = 0;
    children = render();
    feed = children.find((child) => child.type === noop && child.props.setSelectLanguage);
    feed.props.setFeedLang("en");
    children = render();
    feed = children.find((child) => child.type === noop && child.props.setSelectLanguage);
    const restoredSelect = getLanguageSelect(ArticleHeader, feed.props);
    assert.deepEqual(React.Children.toArray(restoredSelect.props.children)
        .filter((child) => child.type === "option")
        .map((option) => option.props.value), [
        "en", "hu", "de", "fr", "default"
    ]);

    restoredSelect.props.onChange({ target: { value: "default" } });
    children = render();
    saveError = true;
    press(panelRows(children), "Italiano");
    children = render();
    assert.ok(children.some((child) => isPanel(child)));
    assert.equal(children.find((child) => child.type === noop && child.props.setSelectLanguage).props.language, "en");
    assert.equal(errors.length, 1);
    assert.deepEqual(JSON.parse(stored.popupFeedLanguageOptions), ["de", "fr"]);
});

test("language list can be searched and cleared", () => {
    let searchTerm = "";
    const react = {
        ...React,
        useState: () => [searchTerm, (value) => { searchTerm = value; }]
    };
    const { SelectLanguage } = loadComponent("popup/components/SelectLanguage.js", {
        react,
        "../../common/i18n": { getLocaleMessage: (key) => key },
        "../icons/trash-solar.svg": { __esModule: true, default: () => null }
    });
    const render = () => SelectLanguage({
        pinnedLanguages: [],
        defaultLanguages: [],
        languages: [
            { value: "en", name: "English" },
            { value: "de", name: "Deutsch" },
            { value: "fr", name: "Francais" }
        ],
        onAdd: () => { },
        onRemove: () => { },
        onClose: () => { }
    });
    const listNames = () => {
        const body = React.Children.toArray(render().props.children)[2];
        const list = React.Children.toArray(body.props.children)[0];
        return React.Children.toArray(list.props.children).map((row) =>
            React.Children.toArray(row.props.children)[0]
        );
    };

    let children = React.Children.toArray(render().props.children);
    const [input, clearButton] = React.Children.toArray(children[1].props.children);
    assert.equal(input.props["aria-label"], "searchLabel");

    input.props.onChange({ target: { value: " DEU " } });
    assert.deepEqual(listNames(), ["Deutsch"]);

    clearButton.props.onClick();
    assert.deepEqual(listNames(), ["English", "Deutsch", "Francais"]);
});

test("feed and search scroll positions survive navigation and article overlays", async () => {
    const hooks = [];
    let index = 0;
    let effects = [];
    let layoutEffects = [];
    const component = () => null;
    const navigation = () => null;
    const input = () => null;
    const feed = () => null;
    const feedLayout = () => null;
    const fullArticle = () => null;
    const resultArea = () => null;
    const nextResults = () => null;
    let updateSearch;
    let feedSettingsListener;
    const savedFeedSettings = [];
    const classList = { add: () => { }, remove: () => { } };
    const storage = { getItem: () => null, setItem: () => { }, removeItem: () => { } };
    const react = {
        ...React,
        useState: (initial) => {
            const current = index++;
            if (!(current in hooks)) hooks[current] = typeof initial === "function" ? initial() : initial;
            return [hooks[current], (value) => {
                hooks[current] = typeof value === "function" ? value(hooks[current]) : value;
            }];
        },
        useRef: (initial) => {
            const current = index++;
            if (!(current in hooks)) hooks[current] = { current: initial };
            return hooks[current];
        },
        useCallback: (callback) => callback,
        useEffect: (effect) => { effects.push(effect); },
        useLayoutEffect: (effect, dependencies) => {
            const current = index++;
            if (!hooks[current] || dependencies.some((value, i) => value !== hooks[current][i])) {
                hooks[current] = dependencies;
                layoutEffects.push(effect);
            }
        }
    };
    const modules = new Proxy({
        react,
        loglevel: { warn: () => { }, error: () => { } },
        "webextension-polyfill": {
            __esModule: true, default: {
                storage: { local: { get: async () => ({}) } }
            }
        },
        "src/settings/settings": {
            initSettings: async () => { },
            getSettings: (key) => key === "feedLang" ? "en" : true,
            setSettings: async (id, value) => { savedFeedSettings.push([id, value]); },
            addSettingsChangeListener: (listener) => { feedSettingsListener = listener; },
            removeSettingsChangeListener: () => { }
        },
        "../../common/constans": {
            CONFIG: {
                navigationMenu: { HOME: "home", SEARCH: "search", FAVORITES: "favorites", HISTORY: "history" }
            }
        },
        "../../common/i18n": { getUILanguage: () => "en", getTargetLang: () => "en" },
        "../../common/urlUtils": {
            getTabInfo: async () => ({}),
            getWikipediaName: (language) => language,
            getWikipediaArticleUrl: () => "https://en.wikipedia.org/wiki/"
        },
        "../../api/wikipediaApi": { fetchWikiFullArticle: () => new Promise(() => { }) },
        "../../common/generateLangOptions": { getWikipediaLanguages: () => [] },
        "../../settings/defaultSettings": {
            FEED_LAYOUT_SETTINGS: feedLayoutSettings,
            getDefaultLangs: () => ({ targetLang: "en", secondTargetLang: "hu" })
        },
        "../handleSearchHistory": { getSearchHistory: async () => { } },
        "../../common/favorites": { getFavorites: async () => { } },
        "../useDebouncedValue": { useDebouncedValue: () => null },
        "../useWpSearch": { useWpSearch: (callbacks) => { updateSearch = callbacks; return () => { }; } },
        "./InputArea": { __esModule: true, default: input },
        "./MainNavigation": { __esModule: true, default: navigation },
        "./FeaturedArticle": { __esModule: true, default: feed },
        "./FeedLayout": { FeedLayoutSettings: feedLayout },
        "./fullArticleView": { FullArticleView: fullArticle },
        "../../components/resultArea/ResultArea": { __esModule: true, default: resultArea },
        "./NextResults": { __esModule: true, default: nextResults }
    }, {
        has: () => true,
        get: (target, name) => target[name] || new Proxy({ __esModule: true, default: component }, {
            get: (module, key) => module[key] || component
        })
    });
    const { default: PopupPage } = loadComponent("popup/components/PopupPage.js", modules, storage, {
        clearTimeout,
        document: { documentElement: { classList }, body: { classList, style: {} } }
    });
    const scroller = { scrollTop: 0 };
    const render = () => {
        index = 0;
        effects = [];
        layoutEffects = [];
        const page = PopupPage();
        page.ref.current = scroller;
        layoutEffects.forEach((effect) => effect());
        return page;
    };
    const find = (page, type) => React.Children.toArray(page.props.children).find((child) => child.type === type);
    let page = render();
    effects.at(-1)();
    await new Promise((resolve) => setImmediate(resolve));
    page = render();

    find(page, feed).props.onOpenFeedLayout();
    page = render();
    assert.equal(find(page, feedLayout).props.disabled, false);
    find(page, feedLayout).props.onSettingChange("dailyNews", false);
    page = render();
    assert.equal(find(page, feed).props.feedSettings.dailyNews, false);
    assert.deepEqual(savedFeedSettings.at(-1), ["feedNews", false]);
    feedSettingsListener({
        Settings: {
            newValue: Object.fromEntries(
                feedLayoutSettings.map(({ id }) => [id, true])
            )
        }
    });
    page = render();
    assert.equal(find(page, feedLayout).props.feedSettings.dailyNews, true);
    find(page, feedLayout).props.onClose();
    page = render();

    scroller.scrollTop = 470;
    page.props.onScroll({ currentTarget: scroller });
    find(page, navigation).props.onChange("favorites");
    scroller.scrollTop = 0;
    page = render();
    scroller.scrollTop = 90;
    page.props.onScroll({ currentTarget: scroller });
    find(page, navigation).props.onChange("home");
    scroller.scrollTop = 0;
    page = render();
    assert.equal(scroller.scrollTop, 470);

    find(page, feed).props.onOpenArticle("en", "Example");
    scroller.scrollTop = 0;
    page = render();
    assert.ok(find(page, fullArticle));
    page.props.onScroll({ currentTarget: scroller });
    find(page, fullArticle).props.onClose();
    page = render();
    assert.equal(scroller.scrollTop, 470);

    assert.equal(find(page, feed).props.active, true);
    find(page, feed).props.onOpenFeedLayout();
    page = render();
    assert.equal(find(page, feed).props.active, false);
    scroller.scrollTop = 0;
    page.props.onScroll({ currentTarget: scroller });
    find(page, feedLayout).props.onClose();
    page = render();
    assert.equal(find(page, feed).props.active, true);
    assert.equal(scroller.scrollTop, 470);

    find(page, feed).props.setSelectLanguage(true);
    scroller.scrollTop = 0;
    page = render();
    page.props.onScroll({ currentTarget: scroller });
    find(page, feed).props.setSelectLanguage(false);
    page = render();
    assert.equal(scroller.scrollTop, 470);

    scroller.scrollTop = 250;
    page.props.onScroll({ currentTarget: scroller });
    find(page, navigation).props.onChange("history");
    scroller.scrollTop = 0;
    page = render();
    find(page, navigation).props.onChange("home");
    page = render();
    assert.equal(scroller.scrollTop, 250);

    find(page, navigation).props.onChange("search");
    scroller.scrollTop = 0;
    page = render();
    find(page, navigation).props.onChange("home");
    page = render();
    assert.equal(scroller.scrollTop, 250);

    find(page, input).props.handleInputText("example");
    updateSearch.setResults([{ id: 1, offset: 0, results: [{ lang: "en" }] }]);
    updateSearch.setIsLoadingSearch(false);
    scroller.scrollTop = 0;
    page = render();
    const findDescendant = (node, type) => {
        if (node.type === type) return node;
        for (const child of React.Children.toArray(node.props?.children)) {
            if (React.isValidElement(child)) {
                const match = findDescendant(child, type);
                if (match) return match;
            }
        }
        return null;
    };
    const results = () => findDescendant(page, resultArea);
    assert.ok(results());
    scroller.scrollTop = 360;
    page.props.onScroll({ currentTarget: scroller });

    find(page, navigation).props.onChange("favorites");
    scroller.scrollTop = 0;
    page = render();
    page.props.onScroll({ currentTarget: scroller });
    find(page, navigation).props.onChange("search");
    page = render();
    assert.equal(scroller.scrollTop, 360);

    find(page, navigation).props.onChange("home");
    scroller.scrollTop = 0;
    page = render();
    assert.equal(scroller.scrollTop, 250);
    find(page, navigation).props.onChange("search");
    page = render();
    assert.equal(scroller.scrollTop, 360);

    results().props.loadFullArticle("en", "Example");
    scroller.scrollTop = 0;
    page = render();
    find(page, fullArticle).props.onClose();
    page = render();
    assert.equal(scroller.scrollTop, 360);

    results().props.fetchNextResults("en", 10, 0, 5);
    scroller.scrollTop = 0;
    page = render();
    assert.equal(find(page, nextResults).props.visible, true);
    find(page, nextResults).props.onClose();
    page = render();
    assert.equal(scroller.scrollTop, 360);

    find(page, input).props.handleInputText("another");
    page = render();
    assert.equal(scroller.scrollTop, 0);
});

test("additional results keep their scroll position behind a full article", () => {
    const hooks = [];
    let index = 0;
    let effects = [];
    let layoutEffects = [];
    const react = {
        ...React,
        useRef: (initial) => {
            const current = index++;
            if (!(current in hooks)) hooks[current] = { current: initial };
            return hooks[current];
        },
        useEffect: (effect, dependencies) => schedule(effect, dependencies, effects),
        useLayoutEffect: (effect, dependencies) => schedule(effect, dependencies, layoutEffects)
    };
    function schedule(effect, dependencies, queue) {
        const current = index++;
        if (!hooks[current] || dependencies.some((value, i) => value !== hooks[current][i])) {
            hooks[current] = dependencies;
            queue.push(effect);
        }
    }
    const { default: NextResults } = loadComponent("popup/components/NextResults.js", {
        react,
        "../../common/i18n": { getLocaleMessage: (key) => key }
    });
    const scroller = {
        scrollTop: 0,
        scrollTo: ({ top }) => { scroller.scrollTop = top; }
    };
    const render = (visible, pageId = 1, isLoading = false) => {
        index = 0;
        effects = [];
        layoutEffects = [];
        const section = NextResults({ visible, pageId, isLoading });
        const content = React.Children.toArray(section.props.children)[1];
        content.ref.current = scroller;
        layoutEffects.forEach((effect) => effect());
        effects.forEach((effect) => effect());
        return content;
    };
    let content = render(true);
    scroller.scrollTop = 320;
    content.props.onScroll({ currentTarget: scroller });
    scroller.scrollTop = 0;
    content = render(false);
    content.props.onScroll({ currentTarget: scroller });
    content = render(true);
    assert.equal(scroller.scrollTop, 320);

    content = render(true, 2, true);
    content = render(true, 2, false);
    assert.equal(scroller.scrollTop, 0);
    content.props.onScroll({ currentTarget: scroller });
    render(false, 2);
    render(true, 2);
    assert.equal(scroller.scrollTop, 0);
});
