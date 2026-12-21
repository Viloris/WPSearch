const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");
const babel = require("@babel/core");

function deferred() {
    let resolve;
    const promise = new Promise((resolvePromise) => {
        resolve = resolvePromise;
    });
    return { promise, resolve };
}

function loadSearchContainer(requests) {
    const state = [];
    const effects = [];
    let stateIndex = 0;
    const react = {
        createElement: (type, props, ...children) => ({
            type,
            props: {
                ...props,
                ...(children.length > 0 && {
                    children: children.length === 1 ? children[0] : children
                })
            }
        }),
        useCallback: (callback) => callback,
        useEffect: (effect) => effects.push(effect),
        useRef: (current) => ({ current }),
        useState: (initialValue) => {
            const index = stateIndex++;
            state[index] = initialValue;
            return [
                state[index],
                (value) => {
                    state[index] = typeof value === "function" ? value(state[index]) : value;
                }
            ];
        }
    };
    const reactModule = { __esModule: true, default: react, ...react };
    const browser = {
        runtime: {
            sendMessage: () => requests.shift().promise
        }
    };
    const dependencies = {
        react: reactModule,
        loglevel: { error: (...args) => { throw new Error(args.join(" ")); } },
        "webextension-polyfill": browser,
        "src/settings/settings.js": {
            getSettings: (id) => id === "panelReferencePoint" ? "selectedText" : "showPanel"
        },
        "../../common/constans": {
            CONFIG: {
                requestMessages: {
                    WIKIPEDIA_SEARCH: "wikipediaSearch",
                    OPEN_POPUP_PAGE: "openPopupPage"
                }
            }
        },
        "../../common/favorites": {
            observeFavorites: () => () => {},
            addFavorite: () => {},
            removeFavorite: () => {}
        },
        "./SearchButton": () => null,
        "./ResultPanel": () => null,
        "../styles/SearchContainer.scss": {},
        "../../common/i18n": { getTargetLang: () => "en" }
    };
    const source = readFileSync(
        path.join(__dirname, "../src/content/components/SearchContainer.js"),
        "utf8"
    );
    const code = babel.transformSync(source, {
        presets: [
            ["@babel/preset-env", { targets: { node: "current" } }],
            "@babel/preset-react"
        ]
    }).code;
    const exports = {};
    vm.runInNewContext(code, {
        exports,
        require: (name) => {
            if (name in dependencies) return dependencies[name];
            throw new Error(`Unexpected dependency: ${name}`);
        }
    });

    const tree = exports.default({
        selectedText: "search term",
        selectedPosition: { x: 10, y: 20 },
        shouldWPSearch: true
    });
    const cleanups = effects.map((effect) => effect()).filter((cleanup) => typeof cleanup === "function");

    return { cleanups, state, tree };
}

test("ignores an older search response when a newer request finishes first", async () => {
    const oldRequest = deferred();
    const newRequest = deferred();
    const { state, tree } = loadSearchContainer([oldRequest, newRequest]);

    tree.props.children[0].props.handleButtonClick({ clientX: 30, clientY: 40 });
    const latestResults = [{ title: "Latest result" }];
    newRequest.resolve(latestResults);
    await new Promise(setImmediate);
    oldRequest.resolve([{ title: "Stale result" }]);
    await new Promise(setImmediate);

    assert.deepEqual(state[2], latestResults);
});

test("ignores a search response after the component unmounts", async () => {
    const request = deferred();
    const { cleanups, state } = loadSearchContainer([request]);

    cleanups.forEach((cleanup) => cleanup());
    request.resolve([{ title: "Late result" }]);
    await new Promise(setImmediate);

    assert.equal(state[1].show, false);
    assert.deepEqual(
        { x: state[1].position.x, y: state[1].position.y },
        { x: 0, y: 0 }
    );
    assert.equal(state[2].length, 0);
});
