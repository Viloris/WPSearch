const assert = require("node:assert/strict");
const { readFileSync, readdirSync } = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");
const babel = require("@babel/core");
const React = require("react");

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

function loadFeedDefaults(browser) {
    return loadComponent("settings/defaultSettings.js", {
        "webextension-polyfill": browser,
        "src/common/generateLangOptions": { getWikipediaLanguages: () => [{ value: "en" }] },
        "./defaultColors": {},
        "../common/constans": { CONFIG: require("../src/config.json") }
    });
}

const feedLayoutSettings = loadFeedDefaults({
    i18n: { getUILanguage: () => "en" }
}).FEED_LAYOUT_SETTINGS;
const feedDefaultOrder = Array.from(feedLayoutSettings, ({ key }) => key);

const feedArticleUtils = loadComponent("popup/components/featuredArticle/featuredArticleUtils.js", {
    "../../../common/textUtils": loadComponent("common/textUtils.js", { react: React })
});

const feedLayoutDependencies = {
    "../icons/arrow-up-solar.svg": { __esModule: true, default: () => null },
    "../icons/arrow-down-solar.svg": { __esModule: true, default: () => null },
    "./featuredArticle/featuredArticleUtils": feedArticleUtils
};

function getFeedLayoutControls(panel) {
    const form = React.Children.toArray(panel.props.children).find((child) => child.type === "form");
    return React.Children.toArray(form.props.children)
        .flatMap((fragment) => React.Children.toArray(fragment.props.children));
}

function installPopupModules(modules, storage, globals = {}) {
    modules["./useFeedContent"] = { useFeedContent: () => ({}) };
    const shared = {
        react: modules.react,
        loglevel: modules.loglevel,
        "src/settings/settings": modules["src/settings/settings"],
        "../common/constans": modules["../../common/constans"],
        "../common/urlUtils": modules["../../common/urlUtils"],
        "../common/i18n": modules["../../common/i18n"],
        "../common/generateLangOptions": modules["../../common/generateLangOptions"],
        "../settings/defaultSettings": modules["../../settings/defaultSettings"],
        "../api/wikipediaApi": modules["../../api/wikipediaApi"],
        "../common/favorites": modules["../../common/favorites"],
        "webextension-polyfill": modules["webextension-polyfill"],
        "src/common/log": modules["src/common/log"],
        "./handleSearchHistory": modules["../handleSearchHistory"],
        "./useWpSearch": modules["../useWpSearch"],
        "./useDebouncedValue": modules["../useDebouncedValue"]
    };
    const context = { clearTimeout, ...globals };
    const popupStorage = loadComponent("popup/popupStorage.js", shared, storage, context);
    shared["./popupStorage"] = popupStorage;
    modules["../popupStorage"] = popupStorage;
    modules["../usePopupSearch"] = loadComponent("popup/usePopupSearch.js", shared, storage, context);
    modules["../useFullArticles"] = loadComponent("popup/useFullArticles.js", shared, storage, context);
    modules["../useFeedSettings"] = loadComponent("popup/useFeedSettings.js", shared, storage, context);
    shared["./useFeedSettings"] = modules["../useFeedSettings"];
    modules["../usePopupInitialization"] = loadComponent("popup/usePopupInitialization.js", shared, storage, context);
    const viewDependencies = {
        react: modules.react,
        "../../components/resultArea/ResultArea": modules["../../components/resultArea/ResultArea"],
        "./LoadingCaption": modules["./LoadingCaption"],
        "./emptySearchCard": modules["./emptySearchCard"],
        "./NextResults": modules["./NextResults"]
    };
    modules["./SearchResultsView"] = loadComponent("popup/components/SearchResultsView.js", viewDependencies);
    modules["./NextResultsView"] = loadComponent("popup/components/NextResultsView.js", viewDependencies);
}

function getLanguageSelect(ArticleHeader, props) {
    const headings = React.Children.toArray(ArticleHeader(props).props.children);
    for (const heading of headings) {
        for (const child of React.Children.toArray(heading.props.children)) {
            const element = typeof child?.type === "function" ? child.type(child.props) : child;
            if (element?.type === "select") return element;
        }
    }
    throw new Error("Language selector not found");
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
        ...feedLayoutDependencies,
        react: React,
        "./featuredArticle/feedSectionMessages": messages,
        "../../common/i18n": { getLocaleMessage },
        "../../settings/defaultSettings": { FEED_LAYOUT_SETTINGS: feedLayoutSettings }
    });
    const labelsFor = (language) => {
        const panel = FeedLayoutSettings({ language, feedSettings: {}, feedSectionOrder: feedDefaultOrder, onSettingChange: () => { } });
        return Object.fromEntries(getFeedLayoutControls(panel)
            .filter((child) => child.type === "label")
            .map((label) => [label.props.htmlFor, label.props.children]));
    };

    const labels = labelsFor("hu");
    assert.equal(labels.featured, hungarian.featuredArticleLabel.message);
    assert.equal(labels.trending, hungarian.dailyTrendingArticleLabel.message);
    assert.equal(labels.dailyNews, hungarian.dailyNewsLabel.message);
});

test("feed section move labels are translated with a section placeholder in every locale", () => {
    const localeDirectory = path.join(__dirname, "../src/_locales");
    for (const language of readdirSync(localeDirectory)) {
        const messages = JSON.parse(readFileSync(path.join(localeDirectory, language, "messages.json"), "utf8"));
        for (const key of ["moveFeedSectionUp", "moveFeedSectionDown"]) {
            assert.equal(typeof messages[key]?.message, "string", `${language}: ${key}`);
            assert.equal(messages[key].message.match(/\$1/g)?.length, 1, `${language}: ${key}`);
        }
    }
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
    const defaults = loadFeedDefaults(browser);
    const feedCategory = defaults.default.find((category) => category.category === "feedLabel");
    const feedLayout = feedCategory.elements.find((element) => element.id === "feedLayout");
    const settings = loadComponent("settings/settings.js", {
        "webextension-polyfill": browser,
        loglevel: { info: () => { } },
        "./defaultSettings": { __esModule: true, ...defaults }
    });

    await settings.initSettings();
    assert.deepEqual(
        Array.from(feedLayout.childElements, (element) => element.id),
        Array.from(defaults.FEED_LAYOUT_SETTINGS, (element) => element.id)
    );
    for (const { id } of feedLayoutSettings) assert.equal(settings.getSettings(id), true);

    stored = { feedSettings: { featured: false, dailyNews: false, trending: true }, feedTrending: false };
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
        ...feedLayoutDependencies,
        react: React,
        "./featuredArticle/feedSectionMessages": { getFeedSectionMessage: (_, key) => key },
        "../../common/i18n": { getLocaleMessage: (key) => key },
        "../../settings/defaultSettings": { FEED_LAYOUT_SETTINGS: feedLayoutSettings }
    });
    const panel = FeedLayoutSettings({
        language: "en",
        feedSectionOrder: feedDefaultOrder,
        article: { articleUrl: "https://en.wikipedia.org/wiki/Example", news: [{}] },
        feedSettings: { featured: true, dailyNews: false },
        onSettingChange: (key, value) => changes.push([key, value])
    });
    const inputs = getFeedLayoutControls(panel).filter((child) => child.type === "input");
    const featured = inputs.find((input) => input.props.id === "featured");
    const news = inputs.find((input) => input.props.id === "dailyNews");
    assert.equal(featured.props.checked, true);
    assert.equal(news.props.checked, false);
    featured.props.onChange({ target: { checked: false } });
    news.props.onChange({ target: { checked: true } });
    assert.deepEqual(changes, [["featured", false], ["dailyNews", true]]);
});

test("feed layout disables only sections without displayable content", () => {
    const { FeedLayoutSettings } = loadComponent("popup/components/FeedLayout.js", {
        ...feedLayoutDependencies,
        react: React,
        "./featuredArticle/feedSectionMessages": { getFeedSectionMessage: (_, key) => key },
        "../../common/i18n": { getLocaleMessage: (key) => key },
        "../../settings/defaultSettings": { FEED_LAYOUT_SETTINGS: feedLayoutSettings }
    });
    const article = {
        articleUrl: "https://en.wikipedia.org/wiki/Example",
        title: "Example",
        trendingArticle: { title: "Example" },
        didYouKnow: [{}],
        news: [],
        onThisDay: [{}],
        imageOfDay: {},
        mostReadArticles: []
    };
    const inputsFor = (data, disabled = false) => {
        const panel = FeedLayoutSettings({
            article: data,
            disabled,
            language: "en",
            feedSectionOrder: feedDefaultOrder,
            feedSettings: Object.fromEntries(feedLayoutSettings.map(({ key }) => [key, true]))
        });
        return Object.fromEntries(getFeedLayoutControls(panel)
            .filter((child) => child.type === "input")
            .map((input) => [input.props.id, input]));
    };
    const inputs = inputsFor(article);
    for (const key of ["featured", "dailyDidYouKnow", "dailyOnThisDay", "imageOfDay"]) {
        assert.equal(inputs[key].props.disabled, false, key);
    }
    for (const key of ["trending", "dailyNews", "dailyMostRead"]) {
        assert.equal(inputs[key].props.disabled, true, key);
        assert.equal(inputs[key].props.checked, true, key);
    }
    const available = inputsFor({
        ...article, trendingArticle: { title: "Another" }, news: [{}], mostReadArticles: [{}]
    });
    for (const input of Object.values(available)) assert.equal(input.props.disabled, false);
    for (const input of Object.values(inputsFor(null))) assert.equal(input.props.disabled, true);
    for (const input of Object.values(inputsFor(article, true))) assert.equal(input.props.disabled, true);
    for (const [status, message] of [["isLoading", "feedLoadingLabel"], ["hasError", "dailyFeaturedArticleError"]]) {
        const panel = FeedLayoutSettings({ feedSettings: {}, feedSectionOrder: feedDefaultOrder, [status]: true });
        const statusMessage = React.Children.toArray(panel.props.children).find((child) => child.props.role === "status");
        assert.equal(statusMessage.props.children, message);
    }
});

test("feed section order moves, persists, and restores without changing visibility", () => {
    let hooks = [];
    let index = 0;
    let failSave = false;
    const stored = {};
    const errors = [];
    const warnings = [];
    const storage = {
        getItem: (key) => stored[key] ?? null,
        setItem: (key, value) => {
            if (failSave) throw new Error("storage unavailable");
            stored[key] = value;
        }
    };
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
        }
    };
    const log = { error: (...args) => errors.push(args), warn: (...args) => warnings.push(args) };
    const defaults = {
        FEED_LAYOUT_SETTINGS: feedLayoutSettings,
        getDefaultLangs: () => ({ targetLang: "en", secondTargetLang: "hu" })
    };
    const popupStorage = loadComponent("popup/popupStorage.js", {
        loglevel: log,
        "../common/constans": { CONFIG: { navigationMenu: {} } },
        "../common/urlUtils": {},
        "../settings/defaultSettings": defaults
    }, storage);
    const { useFeedSettings } = loadComponent("popup/useFeedSettings.js", {
        react,
        loglevel: log,
        "src/settings/settings": { setSettings: async () => {} },
        "../common/generateLangOptions": { getWikipediaLanguages: () => [] },
        "../common/i18n": { fetchDefaultLanguages: () => ["en", "hu"] },
        "../settings/defaultSettings": defaults,
        "./popupStorage": popupStorage
    }, storage);
    const render = () => { index = 0; return useFeedSettings(); };
    let settings = render();
    assert.deepEqual(Array.from(settings.feedSectionOrder), feedDefaultOrder);
    settings.handleFeedSettingChange("dailyNews", false);
    settings = render();
    settings.handleMoveFeedSection("dailyNews", -1);
    settings.handleMoveFeedSection("dailyNews", -1);
    settings = render();
    const expected = ["dailyNews", "featured", "dailyDidYouKnow", ...feedDefaultOrder.slice(3)];
    assert.deepEqual(Array.from(settings.feedSectionOrder), expected);
    assert.equal(settings.feedSettings.dailyNews, false);
    assert.deepEqual(JSON.parse(stored.popupFeedSectionOrder), expected);
    settings.handleMoveFeedSection("dailyNews", -1);
    assert.deepEqual(JSON.parse(stored.popupFeedSectionOrder), expected);
    failSave = true;
    settings.handleMoveFeedSection("dailyNews", 1);
    assert.deepEqual(Array.from(render().feedSectionOrder), expected);
    assert.equal(errors.length, 1);
    failSave = false;
    hooks = [];
    assert.deepEqual(Array.from(render().feedSectionOrder), expected);

    stored.popupFeedSectionOrder = JSON.stringify(["dailyNews", "dailyNews", "removed"]);
    assert.deepEqual(Array.from(popupStorage.getStoredFeedSectionOrder()), [
        "dailyNews", ...feedDefaultOrder.filter((key) => key !== "dailyNews")
    ]);
    assert.equal(warnings.length, 1);
    stored.popupFeedSectionOrder = "{";
    assert.deepEqual(Array.from(popupStorage.getStoredFeedSectionOrder()), feedDefaultOrder);
    assert.equal(warnings.length, 2);
});

test("feed layout arrow buttons follow the order and do not toggle sections", () => {
    const moves = [];
    const changes = [];
    const { FeedLayoutSettings } = loadComponent("popup/components/FeedLayout.js", {
        ...feedLayoutDependencies,
        react: React,
        "./featuredArticle/feedSectionMessages": { getFeedSectionMessage: (_, key) => key },
        "../../common/i18n": { getLocaleMessage: (key, section) => `${key}:${section || ""}` },
        "../../settings/defaultSettings": { FEED_LAYOUT_SETTINGS: feedLayoutSettings }
    });
    const panel = FeedLayoutSettings({
        feedSectionOrder: feedDefaultOrder,
        feedSettings: {},
        onSettingChange: (...args) => changes.push(args),
        onMoveSection: (...args) => moves.push(args)
    });
    const form = React.Children.toArray(panel.props.children).find((child) => child.type === "form");
    const rows = React.Children.toArray(form.props.children);
    const buttons = (row) => React.Children.toArray(React.Children.toArray(row.props.children)[2].props.children);
    assert.equal(buttons(rows[0])[0].props.disabled, true);
    assert.equal(buttons(rows.at(-1))[1].props.disabled, true);
    assert.equal(buttons(rows[1])[0].props["aria-label"], "moveFeedSectionUp:dailyDidYouKnowLabel");
    buttons(rows[1])[0].props.onClick();
    buttons(rows[1])[1].props.onClick();
    assert.deepEqual(moves, [["dailyDidYouKnow", -1], ["dailyDidYouKnow", 1]]);
    assert.deepEqual(changes, []);
});

test("feed content reloads for language changes and ignores aborted responses", async () => {
    const state = [];
    const effects = [];
    let index = 0;
    let pendingEffects = [];
    const requests = [];
    const errors = [];
    const react = {
        ...React,
        useState: (initial) => {
            const current = index++;
            if (!(current in state)) state[current] = initial;
            return [state[current], (value) => {
                state[current] = typeof value === "function" ? value(state[current]) : value;
            }];
        },
        useEffect: (effect, dependencies) => {
            const current = index++;
            const previous = effects[current];
            if (!previous || dependencies.some((value, i) => value !== previous.dependencies[i])) {
                pendingEffects.push(() => {
                    previous?.cleanup?.();
                    effects[current] = { dependencies, cleanup: effect() };
                });
            }
        }
    };
    const { useFeedContent } = loadComponent("popup/components/useFeedContent.js", {
        react,
        loglevel: { error: (...args) => errors.push(args) },
        "../../api/wikipediaApi": {
            fetchDailyFeaturedArticle: (language, signal) => new Promise((resolve, reject) => {
                requests.push({ language, signal, resolve, reject });
            })
        }
    });
    const render = (language, active = true) => {
        index = 0;
        pendingEffects = [];
        const result = useFeedContent({ active, language });
        pendingEffects.forEach((effect) => effect());
        return result;
    };

    assert.equal(render("en").isLoading, true);
    assert.equal(requests[0].language, "en");
    render("fr");
    assert.equal(requests[0].signal.aborted, true);
    assert.equal(requests[1].language, "fr");
    requests[0].resolve({ title: "stale" });
    requests[1].resolve({ title: "français" });
    await new Promise((resolve) => setImmediate(resolve));
    assert.equal(render("fr").article.title, "français");
    let feed = render("fr");
    feed.setFailedImages((images) => ({ ...images, image: true }));
    assert.equal(render("fr").failedImages.image, true);
    feed = render("en");
    assert.equal(feed.article, null);
    assert.equal(feed.failedImages.image, undefined);
    assert.equal(feed.isLoading, true);
    requests[2].reject(new Error("network"));
    await new Promise((resolve) => setImmediate(resolve));
    feed = render("en");
    assert.equal(feed.hasError, true);
    assert.equal(feed.isLoading, false);
    assert.equal(errors.length, 1);
    feed.retry();
    assert.equal(render("en").isLoading, true);
    assert.equal(requests.length, 4);
    render("en", false);
    assert.equal(requests[3].signal.aborted, true);
    assert.equal(render("en", true).isLoading, true);
    assert.equal(requests.length, 5);
});

test("the featured article respects its feed visibility setting", () => {
    const article = { articleUrl: "https://en.wikipedia.org/wiki/Example", title: "Example" };
    const card = () => null;
    const { default: FeaturedArticle } = loadComponent("popup/components/FeaturedArticle.js", {
        react: React,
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
        "./featuredArticle/featuredArticleUtils": feedArticleUtils,
        "./featuredArticle/feedSectionMessages": {
            getFeedSectionLanguage: (language) => language,
            getFeedSectionMessage: (_, key) => key
        }
    });
    const render = (featured) => React.Children.toArray(FeaturedArticle({
        active: true, language: "en", article, feedSettings: { featured }, feedSectionOrder: feedDefaultOrder
    }).props.children).flatMap((child) =>
        child.type === React.Fragment
            ? React.Children.toArray(React.Children.toArray(child.props.children)[0].props.children)
            : [child]
    );
    assert.ok(render(true).some((child) => child.type === card));
    assert.ok(!render(false).some((child) => child.type === card || child.type === "h3"));
});

test("feed renders available enabled sections in the chosen order", () => {
    const news = () => null;
    const didYouKnow = () => null;
    const card = () => null;
    const { default: FeaturedArticle } = loadComponent("popup/components/FeaturedArticle.js", {
        react: React,
        loglevel: {},
        "../styles/FeaturedArticle.scss": {},
        "./featuredArticle/mostReadArticleSection": {},
        "./featuredArticle/PictureOfTheDaySection": {},
        "./featuredArticle/TrendingArticleSection": {},
        "./featuredArticle/OnThisDaySection": {},
        "./featuredArticle/NewsSection": { NewsSection: news },
        "./featuredArticle/DidYouKnowSection": { DidYouKnowSection: didYouKnow },
        "./featuredArticle/Alerts": {},
        "./featuredArticle/Labels": { ArticleHeader: () => null },
        "./featuredArticle/ArticleCard": { renderArticleCard: () => React.createElement(card) },
        "../../config.json": {},
        "./featuredArticle/featuredArticleUtils": feedArticleUtils,
        "./featuredArticle/feedSectionMessages": {
            getFeedSectionLanguage: (language) => language,
            getFeedSectionMessage: (_, key) => key
        }
    });
    const page = FeaturedArticle({
        active: true,
        language: "en",
        article: { articleUrl: "https://en.wikipedia.org/wiki/Example", news: [{}], didYouKnow: [{}] },
        feedSettings: { featured: true, dailyNews: true, dailyDidYouKnow: false },
        feedSectionOrder: ["dailyDidYouKnow", "dailyNews", "featured"]
    });
    const sections = React.Children.toArray(page.props.children).filter((child) => child.type === React.Fragment);
    assert.equal(sections.length, 2);
    assert.equal(sections[0].props.children.type, news);
    const featuredChildren = React.Children.toArray(sections[1].props.children.props.children);
    assert.equal(featuredChildren[0].type, "h3");
    assert.equal(featuredChildren[1].type, card);
});

test("changing the feed language updates the selection", () => {
    const react = React;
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
        "./featuredArticle/featuredArticleUtils": feedArticleUtils,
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
        feedSectionOrder: feedDefaultOrder,
        setFeedLang,
        setSelectLanguage
    });
    const header = feed.props.children[0];
    assert.equal(header.props.setFeedLang, setFeedLang);
    assert.equal(header.props.setSelectLanguage, setSelectLanguage);
    const headings = React.Children.toArray(ArticleHeader(header.props).props.children);
    const languageHeading = headings.find((heading) =>
        heading.type === "h1" && React.Children.toArray(heading.props.children)[0] === "de Wikipedia"
    );
    assert.equal(React.Children.toArray(languageHeading.props.children)[0], "de Wikipedia");
    const select = getLanguageSelect(ArticleHeader, header.props);
    assert.equal(select.props.value, "de");
    const options = React.Children.toArray(select.props.children)
        .filter((child) => child.type === "option" && !child.props.disabled)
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
        .filter((child) => child.type === "option" && !child.props.disabled)
        .map((option) => option.props.value);
    assert.deepEqual(repeatedDefaultOptions, ["cs", "hu", "en", "fr", "default"]);

    select.props.onChange({ target: { value: "default" } });
    assert.equal(selectingLanguage, true);
    assert.equal(selectedLanguage, "de");

    select.props.onChange({ target: { value: "en" } });
    assert.equal(selectedLanguage, "en");
    const updatedFeed = FeaturedArticle({ active: true, language: selectedLanguage, setFeedLang, feedSettings: {}, feedSectionOrder: feedDefaultOrder });
    const updatedSelect = getLanguageSelect(ArticleHeader, updatedFeed.props.children[0].props);
    assert.equal(updatedSelect.props.value, "en");

    const hiddenFeed = FeaturedArticle({ active: false, language: selectedLanguage, feedSettings: {}, feedSectionOrder: feedDefaultOrder });
    assert.equal(hiddenFeed.type, "section");
    assert.equal(hiddenFeed.props.hidden, true);
});

test("pinned languages match the dropdown when configured and current languages differ", () => {
    const state = [];
    let index = 0;
    const react = {
        ...React,
        useState: (initial) => {
            const current = index++;
            if (!(current in state)) state[current] = typeof initial === "function" ? initial() : initial;
            return [state[current], (value) => { state[current] = value; }];
        },
        useRef: (value) => ({ current: value })
    };
    const defaults = ["cs", "hu", "en", null];
    const { useFeedSettings } = loadComponent("popup/useFeedSettings.js", {
        react,
        loglevel: { error: () => {} },
        "src/settings/settings": { setSettings: async () => {} },
        "../common/generateLangOptions": { getWikipediaLanguages: () => [] },
        "../common/i18n": { fetchDefaultLanguages: () => defaults },
        "../settings/defaultSettings": {
            FEED_LAYOUT_SETTINGS: feedLayoutSettings,
            getDefaultLangs: () => ({ targetLang: "cs", secondTargetLang: "en" })
        },
        "./popupStorage": {
            getStoredFeedLanguageOptions: () => ["fr", "hu"],
            getStoredFeedSectionOrder: () => [],
            saveFeedLanguageOptions: () => true
        }
    });
    const { ArticleHeader } = loadComponent("popup/components/featuredArticle/Labels.js", {
        react,
        "../../../common/i18n": { fetchDefaultLanguages: () => defaults, getLocaleMessage: (key) => key },
        "../../../common/urlUtils": { getWikipediaName: (language) => language, getWikipediaLanguageCode: () => "" },
        "./feedSectionMessages": {},
        "../../icons/settings-solar.svg": { __esModule: true, default: () => null }
    });
    const render = () => { index = 0; return useFeedSettings(); };
    let settings = render();
    settings.setFeedLangState("de");
    settings = render();
    const select = getLanguageSelect(ArticleHeader, {
        language: settings.feedLang, feedLanguageOptions: settings.feedLanguageOptions
    });
    const dropdownLanguages = React.Children.toArray(select.props.children)
        .filter((child) => !child.props.disabled && child.props.value !== "default")
        .map((child) => child.props.value);
    assert.deepEqual(Array.from(settings.pinnedLanguages), dropdownLanguages);
    assert.deepEqual(dropdownLanguages, ["cs", "hu", "en", "de", "fr"]);
    assert.deepEqual(Array.from(settings.defaultFeedLanguages), ["cs", "hu", "en"]);

    settings.handleRemoveFeedLanguage("de");
    settings = render();
    assert.deepEqual(Array.from(settings.pinnedLanguages), ["cs", "hu", "en", "fr"]);
});

test("an unsaved current language remains pinned when switching or editing other languages", () => {
    let state = [];
    let index = 0;
    let failSave = false;
    let defaultFeedLanguages = ["en", "hu"];
    const stored = {};
    const errors = [];
    const storage = {
        getItem: (key) => stored[key] ?? null,
        setItem: (key, value) => {
            if (failSave) throw new Error("Storage unavailable");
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
        useRef: (value) => ({ current: value })
    };
    const defaults = {
        FEED_LAYOUT_SETTINGS: feedLayoutSettings,
        getDefaultLangs: () => ({ targetLang: "en", secondTargetLang: "hu" })
    };
    const log = { error: (...args) => errors.push(args) };
    const popupStorage = loadComponent("popup/popupStorage.js", {
        loglevel: log,
        "../common/constans": { CONFIG: { navigationMenu: {} } },
        "../common/urlUtils": { getWikipediaLanguageCode: () => "" },
        "../settings/defaultSettings": defaults
    }, storage);
    const { useFeedSettings } = loadComponent("popup/useFeedSettings.js", {
        react,
        loglevel: log,
        "src/settings/settings": { setSettings: async () => {} },
        "../common/generateLangOptions": { getWikipediaLanguages: () => [] },
        "../common/i18n": { fetchDefaultLanguages: () => defaultFeedLanguages },
        "../settings/defaultSettings": defaults,
        "./popupStorage": popupStorage
    }, storage);
    const render = () => { index = 0; return useFeedSettings(); };
    let settings = render();
    settings.setFeedLangState("de");
    settings = render();
    settings.setFeedLang("en");
    settings = render();
    assert.deepEqual(JSON.parse(stored.popupFeedLanguageOptions), ["de"]);
    assert.deepEqual(Array.from(settings.pinnedLanguages), ["en", "hu", "de"]);

    state = [];
    settings = render();
    settings.setFeedLangState("en");
    settings = render();
    assert.deepEqual(Array.from(settings.pinnedLanguages), ["en", "hu", "de"]);
    settings.handleRemoveFeedLanguage("de");
    settings = render();
    assert.deepEqual(Array.from(settings.pinnedLanguages), ["en", "hu"]);

    settings.setFeedLangState("fr");
    settings = render();
    failSave = true;
    settings.setFeedLang("en");
    settings = render();
    assert.equal(settings.feedLang, "fr");
    assert.equal(errors.length, 1);
    failSave = false;
    settings.handleAddFeedLanguage({ value: "it" });
    settings = render();
    assert.deepEqual(JSON.parse(stored.popupFeedLanguageOptions), ["fr", "it"]);
    assert.equal(settings.feedLang, "it");

    settings.setFeedLangState("pt");
    settings = render();
    settings.handleRemoveFeedLanguage("it");
    settings = render();
    assert.deepEqual(JSON.parse(stored.popupFeedLanguageOptions), ["fr", "pt"]);
    settings.handleRemoveFeedLanguage("pt");
    settings = render();
    assert.deepEqual(JSON.parse(stored.popupFeedLanguageOptions), ["fr"]);

    defaultFeedLanguages = ["xx", "hu", "fr"];
    settings.setFeedLangState("en");
    settings = render();
    settings.handleRemoveFeedLanguage("en");
    settings = render();
    assert.equal(settings.feedLang, "hu");
    assert.equal(settings.pinnedLanguages.includes("en"), false);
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
        "../../common/i18n": {
            getUILanguage: () => "en", getLocaleMessage: (key) => key,
            fetchDefaultLanguages: () => ["en", "hu"]
        },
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
    installPopupModules(modules, storage);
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
            } else if (typeof node.type === "function") walk(node.type(node.props), rows);
            else walk(node.props.children, rows);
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
    const press = (rows, text) => {
        const button = rows.find((row) => row.text === text).button;
        const element = typeof button.type === "function" ? button.type(button.props) : button;
        element.props.onClick();
    };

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
        .filter((child) => child.type === "option" && !child.props.disabled)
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
        const bodyElement = React.Children.toArray(render().props.children)[2];
        const body = bodyElement.type(bodyElement.props);
        const list = React.Children.toArray(body.props.children)[0];
        return React.Children.toArray(list.props.children).map((row) => {
            const element = typeof row.type === "function" ? row.type(row.props) : row;
            return React.Children.toArray(element.props.children)[0];
        });
    };

    let children = React.Children.toArray(render().props.children);
    const search = children[1].type(children[1].props);
    const [input, clearButton] = React.Children.toArray(search.props.children);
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
        "../../common/i18n": {
            getUILanguage: () => "en", getTargetLang: () => "en",
            fetchDefaultLanguages: () => ["en", "hu"]
        },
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
    installPopupModules(modules, storage, {
        document: { documentElement: { classList }, body: { classList, style: {} } }
    });
    let feedRequest;
    const setFailedImages = () => { };
    modules["./useFeedContent"] = {
        useFeedContent: (request) => {
            feedRequest = request;
            return { setFailedImages };
        }
    };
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
    const find = (page, type) => {
        for (const child of React.Children.toArray(page.props.children)) {
            if (child.type === type) return child;
            if (child.type === modules["./NextResultsView"].default) {
                const nested = child.type(child.props);
                if (nested.type === type) return nested;
            }
        }
        return undefined;
    };
    let page = render();
    effects.at(-1)();
    await new Promise((resolve) => setImmediate(resolve));
    page = render();

    find(page, feed).props.onOpenFeedLayout();
    page = render();
    assert.equal(feedRequest.active, true);
    assert.equal(feedRequest.language, "en");
    assert.equal(find(page, feed).props.setFailedImages, setFailedImages);
    assert.equal(find(page, feedLayout).props.disabled, false);
    find(page, feedLayout).props.onMoveSection("dailyNews", -1);
    page = render();
    assert.deepEqual(Array.from(find(page, feed).props.feedSectionOrder), [
        "featured", "dailyNews", "dailyDidYouKnow", ...feedDefaultOrder.slice(3)
    ]);
    assert.deepEqual(Array.from(find(page, feedLayout).props.feedSectionOrder),
        Array.from(find(page, feed).props.feedSectionOrder));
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
    assert.equal(feedRequest.active, true);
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
        if (node.type === modules["./SearchResultsView"].default ||
            node.type === modules["./NextResultsView"].default) {
            const rendered = node.type(node.props);
            return rendered ? findDescendant(rendered, type) : null;
        }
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

test("popup storage validates restored state and normalizes feed languages", () => {
    const stored = {
        popupFeedLanguageOptions: JSON.stringify(["English", "en", "hu"]),
        navigationView: "history",
        popupViewState: JSON.stringify({
            inputText: "test",
            activeView: "invalid",
            resultPages: [
                { id: 1, offset: 0, results: [] },
                { id: 2, offset: "invalid", results: [] }
            ],
            activeNextResultsId: 2,
            searchRequest: { text: "test", searchId: 1 }
        })
    };
    const warnings = [];
    const storage = {
        getItem: (key) => stored[key] ?? null,
        setItem: (key, value) => { stored[key] = value; }
    };
    const popupStorage = loadComponent("popup/popupStorage.js", {
        loglevel: { warn: (...args) => warnings.push(args), error: () => {} },
        "../common/constans": {
            CONFIG: { navigationMenu: { HOME: "home", SEARCH: "search", FAVORITES: "favorites", HISTORY: "history" } }
        },
        "../settings/defaultSettings": { FEED_LAYOUT_SETTINGS: feedLayoutSettings },
        "../common/urlUtils": { getWikipediaLanguageCode: (value) => value === "English" ? "en" : "" }
    }, storage);
    assert.deepEqual(Array.from(popupStorage.getStoredFeedLanguageOptions()), ["en", "hu"]);
    const view = popupStorage.getStoredPopupViewState();
    assert.equal(view.activeView, "history");
    assert.equal(view.resultPages.length, 1);
    assert.equal(view.activeNextResultsId, null);
    assert.equal(view.searchRequest.text, "test");
    popupStorage.savePopupViewState(view);
    assert.equal(JSON.parse(stored.popupViewState).resultPages.length, 1);
    stored.popupViewState = "{";
    assert.equal(popupStorage.getStoredPopupViewState(), null);
    assert.equal(warnings.length, 1);
});

test("popup search reuses cached pages and invalidates a closed pending request", () => {
    const hooks = [];
    let index = 0;
    let searchControls;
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
        useEffect: () => {}
    };
    const { usePopupSearch } = loadComponent("popup/usePopupSearch.js", {
        react,
        loglevel: {},
        "src/settings/settings": { getSettings: () => 200 },
        "./useDebouncedValue": { useDebouncedValue: () => null },
        "./useWpSearch": { useWpSearch: (controls) => { searchControls = controls; return () => {}; } }
    }, undefined, { clearTimeout });
    const render = () => { index = 0; return usePopupSearch(null); };
    let search = render();
    search.startSearch("example");
    searchControls.setResults([{ id: 1, offset: 0, results: [{ lang: "en" }] }]);
    searchControls.setIsLoadingSearch(false);
    search = render();
    search.handleFetchNextResults("en", 10, 0, 5);
    search = render();
    assert.equal(search.searchRequest.offset, 5);
    assert.equal(search.activeNextResultsId, 2);
    searchControls.setResults((pages) => [...pages, {
        id: 2, offset: 5, limit: 10, language: "en", results: []
    }]);
    searchControls.setIsLoadingSearch(false);
    search = render();
    search.handlePreviousResults(search.activeNextResultPage);
    search = render();
    assert.equal(search.activeNextResultPage.offset, 0);
    search.handleFetchNextResults("en", 10, 0, 5);
    search = render();
    assert.equal(search.activeNextResultsId, 2);
    search.handleFetchNextResults("en", 10, 5, 10);
    search = render();
    const pendingId = search.activeNextResultsId;
    search.handleCloseNextResults();
    search = render();
    assert.equal(search.activeNextResultsId, null);
    assert.equal(search.resultPages.length, 1);
    assert.notEqual(searchControls.historySearchId.current, pendingId);
});

test("full article hook deduplicates loads and preserves previous scroll positions", async () => {
    const hooks = [];
    let index = 0;
    const requests = [];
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
        useEffect: () => {}
    };
    const { useFullArticles } = loadComponent("popup/useFullArticles.js", {
        react,
        loglevel: { error: () => {} },
        "../api/wikipediaApi": {
            fetchWikiFullArticle: (language, title) => {
                requests.push([language, title]);
                return Promise.resolve(`<p>${title}</p>`);
            }
        },
        "../common/i18n": { getLocaleMessage: (key) => key },
        "../common/urlUtils": { getWikipediaArticleUrl: () => "https://en.wikipedia.org/wiki/" },
        "./popupStorage": { getStoredFullArticleHistory: () => [] }
    }, { removeItem: () => {} });
    const render = () => { index = 0; return useFullArticles(); };
    let articles = render();
    const first = articles.handleLoadFullArticle("en", "First");
    await articles.handleLoadFullArticle("en", "First");
    await first;
    articles = render();
    await articles.handleLoadFullArticle("en", "Second", 42);
    articles = render();
    assert.equal(requests.length, 2);
    assert.equal(articles.fullArticleHistory[0].scrollTop, 42);
    articles.handleBackFullArticle();
    articles = render();
    assert.equal(articles.activeFullArticle.title, "First");
    assert.equal(articles.activeFullArticleState.html, "<p>First</p>");
});

test("popup initialization preserves request, selection, and restored article priority", async () => {
    const cases = [
        { request: { expression: "request", language: "en", title: "Article" }, expected: ["search:request", "article:Article"] },
        { request: { expression: "request" }, expected: ["search:request"] },
        { request: { language: "en", title: "Article" }, expected: ["article:Article"] },
        { request: null, selectedText: "selection", expected: ["search:selection"] },
        { request: null, selectedText: "", expected: ["article:Restored"] }
    ];
    for (const scenario of cases) {
        let effect;
        let listener;
        let removed = false;
        const calls = [];
        const classList = { add: () => {}, remove: () => {} };
        const bodyStyle = { width: "688px" };
        const noop = () => {};
        const react = {
            ...React,
            useRef: (initial) => ({ current: initial }),
            useEffect: (callback) => { effect = callback; }
        };
        const { usePopupInitialization } = loadComponent("popup/usePopupInitialization.js", {
            react,
            loglevel: { warn: () => {} },
            "webextension-polyfill": {
                __esModule: true,
                default: {
                    storage: { local: {
                        get: async () => ({ request: scenario.request }),
                        remove: async () => { removed = true; }
                    } }
                }
            },
            "src/settings/settings": {
                initSettings: async () => {},
                getSettings: () => true,
                addSettingsChangeListener: (value) => { listener = value; },
                removeSettingsChangeListener: (value) => assert.equal(value, listener)
            },
            "src/common/log": { updateLogLevel: noop, overWriteLogLevel: noop },
            "../common/constans": { CONFIG: { POPUP_REQUEST_STORAGE_KEY: "request" } },
            "../common/i18n": { getTargetLang: () => "en" },
            "../common/urlUtils": { getTabInfo: async () => ({ selectedText: scenario.selectedText ?? "selection" }) },
            "../common/favorites": { getFavorites: async () => {} },
            "../settings/defaultSettings": { FEED_LAYOUT_SETTINGS: [] },
            "./handleSearchHistory": { getSearchHistory: async () => {} },
            "./useFeedSettings": { getFeedSettings: () => ({}) }
        }, undefined, {
            document: { documentElement: { classList }, body: { classList, style: bodyStyle } }
        });
        usePopupInitialization({
            setTargetLang: noop, setTabInfo: noop, setHideInformationLabel: noop,
            setPopupViewStateReady: noop, setFavorites: noop, searchHistoryRef: { current: [] },
            setSearchHistory: noop, fullArticleToRestore: {
                current: { language: "en", title: "Restored", scrollTop: 42 }
            },
            setFeedLangState: noop, setFeedSettings: noop, setFeedSettingsReady: noop,
            handleInputText: (text) => calls.push(`search:${text}`),
            handleLoadFullArticle: (language, title) => calls.push(`article:${title}`)
        });
        const cleanup = effect();
        await new Promise((resolve) => setImmediate(resolve));
        assert.deepEqual(calls, scenario.expected);
        assert.equal(bodyStyle.width, "688px");
        assert.equal(removed, Boolean(scenario.request));
        cleanup();
    }
});
