import log from "loglevel";
import { CONFIG } from "../common/constans";
import { getWikipediaLanguageCode } from "../common/urlUtils";
import { FEED_LAYOUT_SETTINGS } from "../settings/defaultSettings";

const logDir = "popup/PopupPage";
const { HOME, SEARCH, FAVORITES, HISTORY } = CONFIG.navigationMenu;
const POPUP_VIEW_STATE_KEY = "popupViewState";
const FEED_LANGUAGE_OPTIONS_KEY = "popupFeedLanguageOptions";
const FEED_SECTION_ORDER_KEY = "popupFeedSectionOrder";

export const getStoredFeedSectionOrder = () => {
  const defaultOrder = FEED_LAYOUT_SETTINGS.map(({ key }) => key);
  try {
    const stored = localStorage.getItem(FEED_SECTION_ORDER_KEY);
    if (!stored) return defaultOrder;
    const order = JSON.parse(stored);
    if (Array.isArray(order)) {
      const valid = order.filter((key, index) => defaultOrder.includes(key) && order.indexOf(key) === index);
      if (valid.length !== order.length) log.warn(logDir, "Stored feed section order contains invalid entries");
      return [...valid, ...defaultOrder.filter((key) => !valid.includes(key))];
    }
    log.warn(logDir, "Stored feed section order is invalid");
  } catch (error) {
    log.warn(logDir, "Failed to restore feed section order", error);
  }
  return defaultOrder;
};

export const saveFeedSectionOrder = (order) => {
  try {
    localStorage.setItem(FEED_SECTION_ORDER_KEY, JSON.stringify(order));
    return true;
  } catch (error) {
    log.error(logDir, "Failed to save feed section order", error);
    return false;
  }
};

export const getStoredFeedLanguageOptions = () => {
  try {
    const stored = localStorage.getItem(FEED_LANGUAGE_OPTIONS_KEY);
    if (!stored) return [];
    const options = JSON.parse(stored);
    if (Array.isArray(options) && options.every((option) => typeof option === "string" && option)) {
      return [...new Set(options.map((option) => getWikipediaLanguageCode(option) || option))];
    }
    log.warn(logDir, "Stored feed language options are invalid");
  } catch (error) {
    log.warn(logDir, "Failed to restore feed language options", error);
  }
  return [];
};

export const saveFeedLanguageOptions = (options) => {
  try {
    localStorage.setItem(FEED_LANGUAGE_OPTIONS_KEY, JSON.stringify(options));
    return true;
  } catch (error) {
    log.error(logDir, "Failed to save feed language options", error);
    return false;
  }
};

export const getStoredFullArticleHistory = () => {
  const storedHistory = localStorage.getItem("fullArticleHistory");
  if (!storedHistory) return [];

  try {
    const history = JSON.parse(storedHistory);
    if (Array.isArray(history)) {
      return history.filter((article) =>
        article &&
        typeof article.key === "string" &&
        typeof article.language === "string" &&
        typeof article.title === "string"
      );
    }
    log.warn(logDir, "Stored full article history is not an array");
  } catch (error) {
    log.warn(logDir, "Failed to parse stored full article history", error);
  }
  return [];
};

export const getStoredPopupViewState = () => {
  try {
    const storedState = JSON.parse(localStorage.getItem(POPUP_VIEW_STATE_KEY) || "null");
    if (!storedState || typeof storedState !== "object") return null;

    const resultPages = Array.isArray(storedState.resultPages)
      ? storedState.resultPages.filter((page) =>
        page &&
        ["number", "string"].includes(typeof page.id) &&
        typeof page.offset === "number" &&
        Array.isArray(page.results)
      )
      : [];
    const activeNextResultsId = storedState.activeNextResultsId;
    const hasActiveNextResults = resultPages.some((page) => page.id === activeNextResultsId);

    return {
      inputText: typeof storedState.inputText === "string" ? storedState.inputText : "",
      activeView: [HOME, SEARCH, FAVORITES, HISTORY].includes(storedState.activeView)
        ? storedState.activeView
        : localStorage.getItem("navigationView") || HOME,
      resultPages,
      activeNextResultsId: hasActiveNextResults ? activeNextResultsId : null,
      searchRequest: storedState.searchRequest &&
        typeof storedState.searchRequest === "object" &&
        typeof storedState.searchRequest.text === "string"
        ? storedState.searchRequest
        : null
    };
  } catch (error) {
    log.warn(logDir, "Failed to restore popup view state", error);
    return null;
  }
};

export const savePopupViewState = (viewState) => {
  try {
    localStorage.setItem(POPUP_VIEW_STATE_KEY, JSON.stringify(viewState));
  } catch (error) {
    log.warn(logDir, "Failed to save popup view state", error);
  }
};
