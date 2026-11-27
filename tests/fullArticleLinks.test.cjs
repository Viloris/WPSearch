const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");
const babel = require("@babel/core");
const React = require("react");
const config = require("../src/config.json");

class Element {
    constructor(href, isFileDescription = false) {
        this.href = href;
        this.classList = { contains: (name) => name === "mw-file-description" && isFileDescription };
    }

    closest() {
        return this;
    }
}

function loadComponent(file, dependencies) {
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
        Element,
        URL,
        require: (name) => {
            if (name in dependencies) return dependencies[name];
            throw new Error(`Unexpected dependency: ${name}`);
        }
    });
    return exports;
}

function click(handler, href, isFileDescription = false) {
    let prevented = false;
    handler({
        button: 0,
        target: new Element(href, isFileDescription),
        preventDefault: () => { prevented = true; }
    });
    return prevented;
}

test("popup opens file descriptions externally and keeps article navigation internal", () => {
    const navigations = [];
    const react = {
        ...React,
        useRef: () => ({ current: { scrollTop: 42 } }),
        useLayoutEffect: () => {}
    };
    const { FullArticleView } = loadComponent("popup/components/fullArticleView.js", {
        react,
        "../../config.json": config,
        "./fullArticleView/ArticleHeader": { ArticleHeader: () => null },
        "./fullArticleView/ArticleContent": { ArticleContent: () => null }
    });
    const view = FullArticleView({
        language: "hu",
        onNavigateArticle: (...args) => navigations.push(args)
    });
    const handler = view.props.children[1].props.handleContentClick;

    assert.equal(click(handler, "https://hu.wikipedia.org/wiki/F%C3%A1jl:Example.jpg", true), false);
    assert.equal(click(handler, "https://commons.wikimedia.org/wiki/File:Example.jpg", true), false);
    assert.equal(navigations.length, 0);
    assert.equal(click(handler, "https://hu.wikipedia.org/wiki/Budapest"), true);
    assert.deepEqual(navigations, [["hu", "Budapest", 42]]);
});

test("result panel opens file descriptions externally and keeps article navigation internal", () => {
    const requests = [];
    let stateIndex = 0;
    const react = {
        ...React,
        useRef: () => ({ current: null }),
        useEffect: () => {},
        useCallback: (callback) => callback,
        useState: (initial) => [
            stateIndex++ === 2 ? { language: "hu", title: "Test" } : initial,
            () => {}
        ]
    };
    const { default: ResultPanel } = loadComponent("content/components/ResultPanel.js", {
        react,
        "src/settings/settings": { getSettings: () => "400" },
        loglevel: {},
        "../styles/ResultPanel.scss": {},
        "../../settings/defaultColors": { getBackgroundColor: () => ({}) },
        "../../components/resultArea/ResultArea": {},
        "../../common/htmlUtils": {},
        "../../common/i18n": {},
        "../../common/urlUtils": {
            getWikipediaArticleUrl: (language) => `https://${language}.wikipedia.org/wiki/`,
            getWikipediaName: (language) => language
        },
        "../../common/constans": { CONFIG: config },
        "webextension-polyfill": {
            runtime: {
                sendMessage: (request) => {
                    requests.push(request);
                    return new Promise(() => {});
                }
            }
        },
        "../../styles/articleReaderActions.scss": {},
        "../../components/resultPanelFullArticleView/ResultPanelFullArticleView": {
            ResultPanelFullArticleView: () => null
        },
        "../../common/favorites": { findFavorite: () => null }
    });
    const view = ResultPanel({ favorites: [] });
    const handler = view.props.children.props.children[1].props.children.props.handleArticleClick;

    assert.equal(click(handler, "https://hu.wikipedia.org/wiki/F%C3%A1jl:Example.jpg", true), false);
    assert.equal(click(handler, "https://commons.wikimedia.org/wiki/File:Example.jpg", true), false);
    assert.equal(requests.length, 0);
    assert.equal(click(handler, "https://hu.wikipedia.org/wiki/Budapest"), true);
    assert.equal(requests.length, 1);
    assert.equal(requests[0].title, "Budapest");
});
