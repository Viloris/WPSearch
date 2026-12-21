const assert = require("node:assert/strict");
const { readFileSync, readdirSync } = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");
const babel = require("@babel/core");
const React = require("react");

function getTestLocaleMessage(key) {
    const messages = {
        readingLayoutSettingsLabel: "Reading layout settings",
        readingLayoutLabel: "Reading layout",
        closeReadingLayoutSettingsLabel: "Close reading layout settings",
        fontTypeLabel: "Font type",
        fontSerifLabel: "Serif",
        fontSansSerifLabel: "Sans-serif",
        fontMonospaceLabel: "Monospace",
        fontSizeLabel: "Font size",
        lineHeightLabel: "Line height",
        paragraphSpacingLabel: "Paragraph spacing",
        letterSpacingLabel: "Letter spacing",
        articleThemeLabel: "Article theme",
        lightLabel: "Light",
        sepiaLabel: "Sepia",
        darkLabel: "Dark"
    };
    return messages[key] || key;
}

const rangeSource = readFileSync(
    path.join(__dirname, "../src/popup/components/fullArticleView/layoutRangeValues.js"),
    "utf8"
);
const rangeValues = {};
vm.runInNewContext(babel.transformSync(rangeSource, {
    presets: [["@babel/preset-env", { targets: { node: "current" } }]]
}).code, { exports: rangeValues });

const source = readFileSync(
    path.join(__dirname, "../src/popup/components/fullArticleView/LayoutSettings.js"),
    "utf8"
);
const compiled = babel.transformSync(source, {
    presets: [
        ["@babel/preset-env", { targets: { node: "current" } }],
        "@babel/preset-react"
    ]
}).code;

function loadSettings(storageValue, loggedErrors = []) {
    const exports = {};
    vm.runInNewContext(compiled, {
        exports,
        localStorage: { getItem: () => storageValue },
        require: (name) => {
            if (name === "react") return React;
            if (name === "../../../common/i18n") {
                return { getLocaleMessage: getTestLocaleMessage };
            }
            if (name === "./layoutRangeValues") return rangeValues;
            if (name === "./layoutConfig.json") {
                return require("../src/popup/components/fullArticleView/layoutConfig.json");
            }
            if (name === "loglevel") {
                return { error: (...args) => loggedErrors.push(args) };
            }
            throw new Error(`Unexpected dependency: ${name}`);
        }
    });
    return exports;
}

test("layout button uses the reader icon styling and toggles the settings", async () => {
    const { transform } = require("@svgr/core");
    const { renderToStaticMarkup } = require("react-dom/server");
    const filePath = path.join(__dirname, "../src/icons/font-solar.svg");
    const jsx = await transform(readFileSync(filePath, "utf8"), {
        plugins: ["@svgr/plugin-svgo", "@svgr/plugin-jsx"]
    }, { filePath });
    const iconCode = babel.transformSync(jsx, {
        presets: [["@babel/preset-env", { targets: { node: "current" } }], "@babel/preset-react"]
    }).code;
    const icon = {};
    vm.runInNewContext(iconCode, { exports: icon, require: () => React });
    const buttonSource = readFileSync(path.join(__dirname, "../src/components/actionButtons/LayoutSettingsButton.js"), "utf8");
    const buttonCode = babel.transformSync(buttonSource, {
        presets: [["@babel/preset-env", { targets: { node: "current" } }], "@babel/preset-react"]
    }).code;
    const exports = {};
    vm.runInNewContext(buttonCode, {
        exports,
        require: (name) => {
            if (name === "react") return React;
            if (name === "../../common/i18n") return { getLocaleMessage: getTestLocaleMessage };
            if (name === "../../icons/font-solar.svg") return { __esModule: true, default: icon.default };
            throw new Error(`Unexpected dependency: ${name}`);
        }
    });
    const changes = [];
    for (const visible of [false, true]) {
        const button = exports.LayoutSettingsButton({
            layoutSettingsVisible: visible,
            setLayoutSettingsVisible: (next) => changes.push(next)
        });
        const markup = renderToStaticMarkup(button);
        assert.match(markup, /<svg[^>]*fill="currentColor"/);
        assert.match(markup, /<svg[^>]*class="resultFooterButtonIcon"/);
        assert.match(markup, /aria-label="Reading layout settings"/);
        button.props.onClick();
    }
    assert.deepEqual(changes, [true, false]);
});

test("expand button changes its localized label, icon and pressed state", () => {
    const source = readFileSync(path.join(__dirname, "../src/components/actionButtons/ExpandViewButton.js"), "utf8");
    const code = babel.transformSync(source, {
        presets: [["@babel/preset-env", { targets: { node: "current" } }], "@babel/preset-react"]
    }).code;
    const maximize = () => null;
    const minimize = () => null;
    const exports = {};
    vm.runInNewContext(code, {
        exports,
        require: (name) => {
            if (name === "react") return React;
            if (name === "../../common/i18n") return { getLocaleMessage: (key) => key };
            if (name === "../../icons/maximize-svgrepo-com.svg") return { __esModule: true, default: maximize };
            if (name === "../../icons/minimize-svgrepo-com.svg") return { __esModule: true, default: minimize };
            throw new Error(`Unexpected dependency: ${name}`);
        }
    });
    let toggles = 0;
    for (const expanded of [false, true]) {
        const button = exports.ExpandViewButton({ expanded, onToggle: () => { toggles++; } });
        const label = expanded ? "collapseArticleViewLabel" : "expandArticleViewLabel";
        assert.equal(button.props["aria-label"], label);
        assert.equal(button.props.title, label);
        assert.equal(button.props["aria-pressed"], expanded);
        assert.equal(button.props.children.type, expanded ? minimize : maximize);
        button.props.onClick();
    }
    assert.equal(toggles, 2);
});

test("expand and reduce labels exist in every supported locale", () => {
    const localeDir = path.join(__dirname, "../src/_locales");
    for (const locale of readdirSync(localeDir)) {
        const messages = JSON.parse(readFileSync(path.join(localeDir, locale, "messages.json"), "utf8"));
        assert.ok(messages.expandArticleViewLabel?.message, `${locale}: missing expand label`);
        assert.ok(messages.collapseArticleViewLabel?.message, `${locale}: missing reduce label`);
    }
});

test("article header hides the expand button while reading settings are open", () => {
    const source = readFileSync(path.join(__dirname, "../src/popup/components/fullArticleView/ArticleHeader.js"), "utf8");
    const code = babel.transformSync(source, {
        presets: [["@babel/preset-env", { targets: { node: "current" } }], "@babel/preset-react"]
    }).code;
    const button = () => null;
    const stub = () => null;
    const exports = {};
    vm.runInNewContext(code, {
        exports,
        require: (name) => {
            if (name === "react") return React;
            if (name === "../../../common/favorites") return { findFavorite: () => undefined };
            if (name === "../../../components/actionButtons/ExpandViewButton") return { ExpandViewButton: button };
            if (name.endsWith(".scss")) return {};
            return {
                BackButton: stub, ArticleTitle: stub, DownloadButton: stub, ShareButton: stub,
                FullArticleFavoriteButton: stub, CloseButton: stub, LayoutSettingsButton: stub
            };
        }
    });
    for (const theme of ["sepia", "dark"]) {
        for (const visible of [false, true]) {
            const header = exports.ArticleHeader({ layoutSettingsVisible: visible, expanded: true, theme });
            assert.equal(header.props["data-theme"], theme);
            const controls = header.props.children[0].props.children[1].props.children;
            const expandButton = controls.find((child) => child?.type === button);
            assert.equal(Boolean(expandButton), !visible);
            if (expandButton) assert.equal(expandButton.props.expanded, true);
        }
    }
});

test("full article layout settings restore validated values from localStorage", () => {
    const { getStoredLayoutSettings } = loadSettings(JSON.stringify({
        fontSize: 9,
        fontType: "monospace",
        lineHeight: 11,
        paragraphSpacing: 2,
        letterSpacing: 4,
        theme: "sepia"
    }));

    const settings = getStoredLayoutSettings();
    assert.equal(settings.fontSize, 9);
    assert.equal(settings.fontType, "monospace");
    assert.equal(settings.lineHeight, 5);
    assert.equal(settings.paragraphSpacing, 2);
    assert.equal(settings.letterSpacing, 4);
    assert.equal(settings.theme, "sepia");
});

test("invalid saved layout settings fall back to defaults and report malformed JSON", () => {
    const errors = [];
    const { getStoredLayoutSettings, DEFAULT_LAYOUT_SETTINGS } = loadSettings("{", errors);
    const settings = getStoredLayoutSettings();

    assert.equal(settings.fontSize, DEFAULT_LAYOUT_SETTINGS.fontSize);
    assert.equal(settings.fontType, DEFAULT_LAYOUT_SETTINGS.fontType);
    assert.equal(settings.theme, DEFAULT_LAYOUT_SETTINGS.theme);
    assert.equal(errors.length, 1);
});

test("unknown stored font families fall back to the default", () => {
    const { getStoredLayoutSettings, DEFAULT_LAYOUT_SETTINGS } = loadSettings(
        JSON.stringify({ fontType: "unknown-font" })
    );
    assert.equal(getStoredLayoutSettings().fontType, DEFAULT_LAYOUT_SETTINGS.fontType);
});

test("font and theme buttons indicate their selection and update the corresponding setting", () => {
    const { LayoutSettings, DEFAULT_LAYOUT_SETTINGS } = loadSettings(null);
    const changes = [];
    let reset = false;
    const panel = LayoutSettings({
        settings: { ...DEFAULT_LAYOUT_SETTINGS, fontType: "serif", theme: "sepia" },
        onSettingChange: (...args) => changes.push(args),
        onReset: () => { reset = true; }
    });
    const groups = panel.props.children.filter((child) => child?.props?.role === "group");
    const [fonts, themes] = groups.map((group) => group.props.children);
    assert.equal(fonts[0].props["aria-pressed"], true);
    assert.equal(fonts[2].props.style.fontFamily, "monospace");
    const georgia = fonts.find((button) => button.props.children === "Georgia");
    assert.equal(georgia.props.style.fontFamily, "Georgia, serif");
    assert.equal(themes[1].props["aria-pressed"], true);
    assert.equal(themes[2].props.className, "layoutSettings-theme layoutSettings-theme--dark");
    georgia.props.onClick();
    themes[2].props.onClick();
    panel.props.children.find((child) => child?.props?.className === "layoutSettings-reset").props.onClick();
    assert.deepEqual(changes, [["fontType", "Georgia, serif"], ["theme", "dark"]]);
    assert.equal(reset, true);
});

test("range controls show current, endpoint and default values and report changes", () => {
    const { LayoutSettings, DEFAULT_LAYOUT_SETTINGS } = loadSettings(null);
    const changes = [];
    const settings = {
        ...DEFAULT_LAYOUT_SETTINGS,
        fontSize: 0,
        lineHeight: 10,
        paragraphSpacing: 7,
        letterSpacing: 3
    };
    const panel = LayoutSettings({
        settings,
        onSettingChange: (...args) => changes.push(args)
    });
    const ranges = panel.props.children.filter((child) => child?.props?.setting);
    assert.equal(ranges.length, 4);
    const expected = {
        fontSize: { value: "10px", min: 10, max: 20, step: 1, default: "14px", next: 18 },
        lineHeight: { value: "2×", min: 1.2, max: 2, step: 0.08, default: "1.6×", next: 1.84 },
        paragraphSpacing: { value: "1.4em", min: 0, max: 2, step: 0.2, default: "1em", next: 1.6 },
        letterSpacing: { value: "-0.02em", min: -0.05, max: 0.05, step: 0.01, default: "0em", next: 0.03 }
    };
    for (const range of ranges) {
        const element = range.type(range.props);
        const [label, control, values] = element.props.children;
        const input = control.props.children;
        const { setting } = range.props;
        const expectedRange = expected[setting];
        assert.equal(label.props.htmlFor, input.props.id);
        assert.equal(label.props.children.join(""), `${range.props.label} (${expectedRange.value})`);
        assert.equal(input.props["aria-valuetext"], expectedRange.value);
        assert.equal(input.props["aria-description"], `readingLayoutDefaultValueLabel: ${expectedRange.default}`);
        assert.equal(input.props.value, parseFloat(expectedRange.value));
        assert.equal(input.props.min, expectedRange.min);
        assert.equal(input.props.max, expectedRange.max);
        assert.equal(input.props.step, expectedRange.step);
        assert.equal(
            values.props.style["--default-position"],
            setting === "fontSize" ? "40%" : "50%"
        );
        assert.equal(control.props.style["--default-fraction"], setting === "fontSize" ? 0.4 : 0.5);
        assert.deepEqual(Array.from(values.props.children, (child) => child.props.children), [
            `${expectedRange.min}${rangeValues.LAYOUT_RANGES[setting].unit}`,
            expectedRange.default,
            `${expectedRange.max}${rangeValues.LAYOUT_RANGES[setting].unit}`
        ]);
        input.props.onChange({ target: { value: String(expectedRange.next) } });
        assert.deepEqual(changes.pop(), [setting, 8]);
    }
});

test("the caption uses the stored value, while reset defaults to 14px", () => {
    const renderFontRange = (stored) => {
        const { LayoutSettings, getStoredLayoutSettings } = loadSettings(stored);
        const panel = LayoutSettings({ settings: getStoredLayoutSettings() });
        const range = panel.props.children.find((child) => child?.props?.setting === "fontSize");
        const [label, control, values] = range.type(range.props).props.children;
        return [label, control.props.children, values];
    };

    const [defaultLabel, defaultInput] = renderFontRange(null);
    assert.equal(defaultLabel.props.children.join(""), "Font size (14px)");
    assert.equal(defaultInput.props.value, 14);

    const [savedLabel, savedInput, savedValues] = renderFontRange(JSON.stringify({ fontSize: 5 }));
    assert.equal(savedLabel.props.children.join(""), "Font size (15px)");
    assert.equal(savedInput.props.value, 15);
    assert.equal(savedValues.props.children[1].props.children, "14px");
});

test("displayed values match the styles applied to the article", () => {
    const contentSource = readFileSync(
        path.join(__dirname, "../src/popup/components/fullArticleView/ArticleContent.js"),
        "utf8"
    );
    const contentCode = babel.transformSync(contentSource, {
        presets: [["@babel/preset-env", { targets: { node: "current" } }], "@babel/preset-react"]
    }).code;
    const exports = {};
    vm.runInNewContext(contentCode, {
        exports,
        require: (name) => {
            if (name === "react") return React;
            if (name === "../../../common/i18n") return { getLocaleMessage: getTestLocaleMessage };
            if (name === "../../../common/htmlUtils") return { sanitizeExtractHtml: () => "" };
            if (name === "./layoutRangeValues") return rangeValues;
            throw new Error(`Unexpected dependency: ${name}`);
        }
    });

    for (const position of [0, 3, 4, 5, 10]) {
        const settings = {
            fontSize: position,
            lineHeight: position,
            paragraphSpacing: position,
            letterSpacing: position,
            fontType: "Georgia, serif",
            theme: "light"
        };
        const content = exports.ArticleContent({ layoutSettings: settings });
        const style = content.props.style;
        assert.equal(style["--article-font-family"], "Georgia, serif");
        assert.equal(style["--article-font-size"], rangeValues.formatRangeValue("fontSize", position));
        assert.equal(`${style["--article-line-height"]}×`, rangeValues.formatRangeValue("lineHeight", position));
        assert.equal(style["--article-paragraph-spacing"], rangeValues.formatRangeValue("paragraphSpacing", position));
        assert.equal(style["--article-letter-spacing"], rangeValues.formatRangeValue("letterSpacing", position));
    }
});

function createPopupReader({ legacySettings, pendingMigration, failSave = false, storage = new Map() } = {}) {
    const settingsExports = loadSettings(null);
    const classes = new Set();
    const viewSource = readFileSync(path.join(__dirname, "../src/popup/components/fullArticleView.js"), "utf8");
    const viewCode = babel.transformSync(viewSource, {
        presets: [["@babel/preset-env", { targets: { node: "current" } }], "@babel/preset-react"]
    }).code;
    const state = [];
    const refs = [];
    const layoutEffects = [];
    let effects = [];
    let stateIndex = 0;
    let refIndex = 0;
    let effectIndex = 0;
    const react = {
        ...React,
        useRef: (initial) => {
            const index = refIndex++;
            if (!refs[index]) refs[index] = { current: initial };
            return refs[index];
        },
        useLayoutEffect: (effect, dependencies) => {
            const index = effectIndex++;
            const previous = layoutEffects[index];
            if (!previous || dependencies.some((value, i) => value !== previous.dependencies[i])) {
                previous?.cleanup?.();
                layoutEffects[index] = { dependencies, cleanup: effect() };
            }
        },
        useEffect: (effect) => { effects.push(effect); },
        useState: (initial) => {
            const index = stateIndex++;
            if (!(index in state)) state[index] = typeof initial === "function" ? initial() : initial;
            return [state[index], (value) => {
                state[index] = typeof value === "function" ? value(state[index]) : value;
            }];
        }
    };
    const exports = {};
    vm.runInNewContext(viewCode, {
        exports,
        document: { body: { classList: {
            add: (value) => classes.add(value),
            remove: (value) => classes.delete(value)
        } } },
        localStorage: {
            getItem: (key) => storage.get(key) || null,
            setItem: (key, value) => {
                if (failSave) throw new Error("storage unavailable");
                storage.set(key, value);
            }
        },
        require: (name) => {
            if (name === "react") return react;
            if (name === "loglevel") return { error: () => {} };
            if (name === "webextension-polyfill") return {
                storage: { local: { get: () => pendingMigration || Promise.resolve({
                    fullArticleLayoutSettings: legacySettings
                }) } }
            };
            if (name === "../../common/articleNavigation") return {};
            if (name === "../../common/i18n") return { getLocaleMessage: (key) => key };
            if (name === "./fullArticleView/ArticleHeader") return { ArticleHeader: () => null };
            if (name === "./fullArticleView/ArticleContent") return { ArticleContent: () => null };
            if (name === "./fullArticleView/LayoutSettings") return {
                ...settingsExports,
                getStoredLayoutSettings: () => settingsExports.normalizeLayoutSettings(
                    JSON.parse(storage.get("fullArticleLayoutSettings") || "null")
                )
            };
            throw new Error(`Unexpected dependency: ${name}`);
        }
    });
    const render = () => {
        stateIndex = 0;
        refIndex = 0;
        effectIndex = 0;
        effects = [];
        return exports.FullArticleView({
            language: "en", title: "Test", fullArticleState: { html: "<p>Article</p>" }
        });
    };
    return {
        render, storage, classes, settingsExports,
        runEffects: () => effects.forEach((effect) => effect()),
        unmount: () => layoutEffects.forEach((effect) => effect?.cleanup?.())
    };
}

test("article expansion and settings share width and restore the previous article size", () => {
    const { render, classes, unmount } = createPopupReader();
    let view = render();
    let header = view.props.children[0].props.children[0];
    assert.equal(header.props.expanded, false);
    assert.equal(classes.has("popup-page-expanded-article"), false);
    header.props.onToggleExpanded();
    view = render();
    header = view.props.children[0].props.children[0];
    assert.equal(header.props.expanded, true);
    assert.equal(classes.has("popup-page-expanded-article"), true);

    header.props.setLayoutSettingsVisible(true);
    view = render();
    assert.equal(classes.has("popup-page-expanded-article"), false);
    assert.equal(classes.has("popup-page-layout-settings"), true);
    view.props.children[1].props.onClose();
    view = render();
    assert.equal(classes.has("popup-page-layout-settings"), false);
    assert.equal(classes.has("popup-page-expanded-article"), true);

    view.props.children[0].props.children[0].props.onToggleExpanded();
    view = render();
    assert.equal(classes.has("popup-page-expanded-article"), false);
    view.props.children[0].props.children[0].props.setLayoutSettingsVisible(true);
    view = render();
    view.props.children[1].props.onClose();
    view = render();
    assert.equal(classes.has("popup-page-layout-settings"), false);
    assert.equal(classes.has("popup-page-expanded-article"), false);

    view.props.children[0].props.children[0].props.onToggleExpanded();
    render();
    assert.equal(classes.has("popup-page-expanded-article"), true);
    unmount();
    assert.equal(classes.has("popup-page-expanded-article"), false);
});

test("popup opens settings beside the article, applies changes and restores its width", () => {
    const { render, storage, classes, settingsExports } = createPopupReader();
    let view = render();
    assert.equal(view.props.children[1], false);
    assert.equal(view.props.children[0].props.children[0].props.theme, "light");
    view.props.children[0].props.children[0].props.setLayoutSettingsVisible(true);
    view = render();
    assert.equal(classes.has("popup-page-layout-settings"), true);
    view.props.children[1].props.onSettingChange("theme", "dark");
    view = render();
    assert.equal(view.props.children[0].props.children[0].props.theme, "dark");
    view.props.children[1].props.onSettingChange("fontType", "Georgia, serif");
    view = render();
    assert.equal(view.props.children[0].props.children[2].props.layoutSettings.fontType, "Georgia, serif");
    assert.equal(JSON.parse(storage.get("fullArticleLayoutSettings")).fontType, "Georgia, serif");
    view.props.children[1].props.onReset();
    view = render();
    const saved = JSON.parse(storage.get("fullArticleLayoutSettings"));
    assert.deepEqual(saved, JSON.parse(JSON.stringify(settingsExports.DEFAULT_LAYOUT_SETTINGS)));
    assert.deepEqual(
        JSON.parse(JSON.stringify(view.props.children[0].props.children[2].props.layoutSettings)),
        saved
    );
    view.props.children[1].props.onClose();
    view = render();
    assert.equal(view.props.children[1], false);
    assert.equal(classes.has("popup-page-layout-settings"), false);
});

test("previous overlay settings migrate without overwriting newer edits", async () => {
    const legacy = { fontSize: 9, theme: "dark" };
    const migrated = createPopupReader({ legacySettings: legacy });
    migrated.render();
    migrated.runEffects();
    await new Promise(setImmediate);
    assert.equal(migrated.render().props.children[0].props.children[2].props.layoutSettings.fontSize, 9);
    assert.equal(JSON.parse(migrated.storage.get("fullArticleLayoutSettings")).theme, "dark");

    let resolveMigration;
    const pendingMigration = new Promise((resolve) => { resolveMigration = resolve; });
    const edited = createPopupReader({ pendingMigration });
    let view = edited.render();
    edited.runEffects();
    view.props.children[0].props.children[0].props.setLayoutSettingsVisible(true);
    view = edited.render();
    view.props.children[1].props.onSettingChange("fontSize", 2);
    resolveMigration({ fullArticleLayoutSettings: legacy });
    await new Promise(setImmediate);
    assert.equal(edited.render().props.children[0].props.children[2].props.layoutSettings.fontSize, 2);
    assert.equal(JSON.parse(edited.storage.get("fullArticleLayoutSettings")).fontSize, 2);
    const reopened = createPopupReader({ storage: edited.storage, legacySettings: legacy });
    reopened.render();
    reopened.runEffects();
    await new Promise(setImmediate);
    assert.equal(reopened.render().props.children[0].props.children[2].props.layoutSettings.fontSize, 2);
});

test("popup reports settings save failures", () => {
    const { render } = createPopupReader({ failSave: true });
    let view = render();
    view.props.children[0].props.children[0].props.setLayoutSettingsVisible(true);
    view = render();
    view.props.children[1].props.onSettingChange("fontSize", 2);
    view = render();
    assert.equal(view.props.children[0].props.children[1].props.role, "alert");
    assert.equal(view.props.children[0].props.children[1].props.children, "readingLayoutSaveErrorLabel");
});
