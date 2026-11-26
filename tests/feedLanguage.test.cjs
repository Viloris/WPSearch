const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");
const babel = require("@babel/core");
const React = require("react");

function loadComponent(file, dependencies, storage = { getItem: () => null }) {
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

test("changing the feed language passes the selection to the feed and loads it", () => {
    let cleanup;
    const requests = [];
    const react = {
        ...React,
        useState: (initial) => [initial, () => {}],
        useEffect: (effect) => { cleanup = effect(); }
    };
    const { ArticleHeader } = loadComponent("popup/components/featuredArticle/Labels.js", {
        react,
        "../../../common/i18n": {
            getLocaleMessage: (key) => key === "selectLanguage" ? "selectLanguage" : "Feed language"
        },
        "../../../common/urlUtils": {
            getWikipediaName: (language) => `${language} Wikipedia`,
            getWikipediaLanguageCode: (name) => name === "French Wikipedia" ? "fr" : ""
        },
        "./feedSectionMessages": {},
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
                return new Promise(() => {});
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
        { value: "hu", label: "hu" },
        { value: "en", label: "en" },
        { value: "fr", label: "fr" },
        { value: "de", label: "de" },
        { value: "default", label: "selectLanguage" }
    ]);

    select.props.onChange({ target: { value: "default" } });
    assert.equal(selectingLanguage, true);
    assert.equal(selectedLanguage, "de");

    select.props.onChange({ target: { value: "en" } });
    assert.equal(selectedLanguage, "en");
    cleanup();
    assert.equal(requests[0].signal.aborted, true);

    const updatedFeed = FeaturedArticle({ active: true, language: selectedLanguage, setFeedLang });
    const updatedSelect = getLanguageSelect(ArticleHeader, updatedFeed.props.children[0].props);
    assert.equal(updatedSelect.props.value, "en");
    assert.deepEqual(requests.map((request) => request.language), ["de", "en"]);
    assert.equal(requests[1].signal.aborted, false);
    cleanup();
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
        useEffect: () => {},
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
                { value: "de", name: "Deutsch" },
                { value: "fr", name: "Francais" },
                { value: "it", name: "Italiano" }
            ]
        },
        "../../settings/defaultSettings": {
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
        react: { ...react, useState: (initial) => [initial, () => {}] },
        "../../common/i18n": { getLocaleMessage: (key) => key },
        "../icons/trash-solar.svg": { __esModule: true, default: () => null }
    });
    modules["./SelectLanguage"] = { SelectLanguage };
    const { default: PopupPage } = loadComponent("popup/components/PopupPage.js", modules, storage);
    const { ArticleHeader } = loadComponent("popup/components/featuredArticle/Labels.js", {
        react,
        "../../../common/i18n": { getLocaleMessage: () => "Language" },
        "../../../common/urlUtils": {
            getWikipediaName: (language) => language,
            getWikipediaLanguageCode: () => ""
        },
        "./feedSectionMessages": {},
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
    assert.deepEqual(texts(rows), ["en", "hu", "divider", "Deutsch", "Francais", "Italiano"]);
    assert.equal(rows[0].button, undefined);
    assert.equal(rows[1].button, undefined);
    press(rows, "Deutsch");
    children = render();
    assert.equal(children.some((child) => isPanel(child)), false);
    feed = children.find((child) => child.type === noop && child.props.setSelectLanguage);
    assert.equal(feed.props.language, "de");
    assert.deepEqual(JSON.parse(stored.popupFeedLanguageOptions), ["de"]);

    rows = openList();
    assert.deepEqual(texts(rows), ["en", "hu", "de", "divider", "Francais", "Italiano"]);
    press(rows, "de");
    assert.deepEqual(JSON.parse(stored.popupFeedLanguageOptions), []);
    children = render();
    feed = children.find((child) => child.type === noop && child.props.setSelectLanguage);
    assert.equal(feed.props.language, "en");
    assert.deepEqual(texts(panelRows(children)), ["en", "hu", "divider", "Deutsch", "Francais", "Italiano"]);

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
        onAdd: () => {},
        onRemove: () => {},
        onClose: () => {}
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
