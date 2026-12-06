import CONFIG from "../config.json";

const { ARTICLE_PATH, HTTPS, WIKIPEDIA_DOMAIN } = CONFIG;

export function getInternalArticleTitle(event, language) {
    if (
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey ||
        !(event.target instanceof Element)
    ) return null;

    const anchor = event.target.closest("a[href]");
    if (!anchor || anchor.classList.contains("mw-file-description")) return null;

    let url;
    try {
        url = new URL(anchor.href);
    } catch {
        return null;
    }
    if (
        url.origin !== `${HTTPS}${language.toLowerCase()}${WIKIPEDIA_DOMAIN}` ||
        !url.pathname.startsWith(ARTICLE_PATH)
    ) return null;

    try {
        return decodeURIComponent(url.pathname.slice(ARTICLE_PATH.length)).replaceAll("_", " ") || null;
    } catch {
        return null;
    }
}
