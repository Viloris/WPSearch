import { useEffect, useRef } from "react";
import log from "loglevel";
import browser from "webextension-polyfill";
import {
  initSettings, getSettings, addSettingsChangeListener, removeSettingsChangeListener
} from "src/settings/settings";
import { updateLogLevel, overWriteLogLevel } from "src/common/log";
import { CONFIG } from "../common/constans";
import { getTargetLang } from "../common/i18n";
import { getTabInfo } from "../common/urlUtils";
import { getFavorites } from "../common/favorites";
import { FEED_LAYOUT_SETTINGS } from "../settings/defaultSettings";
import { getSearchHistory } from "./handleSearchHistory";
import { getFeedSettings } from "./useFeedSettings";

const logDir = "popup/PopupPage";
const { POPUP_REQUEST_STORAGE_KEY } = CONFIG;

export const usePopupInitialization = ({
  setTargetLang, setTabInfo, setHideInformationLabel, setPopupViewStateReady,
  setFavorites, searchHistoryRef, setSearchHistory, fullArticleToRestore,
  setFeedLangState, setFeedSettings, setFeedSettingsReady, handleInputText, handleLoadFullArticle
}) => {
  const themeClass = useRef(null);

  useEffect(() => {
    let mounted = true;
    const handleFeedSettingsChange = (changes) => {
      if (mounted && changes.Settings?.newValue) {
        setFeedSettings(getFeedSettings(changes.Settings.newValue));
      }
    };
    addSettingsChangeListener(handleFeedSettingsChange);

    const init = async () => {
      await initSettings();
      overWriteLogLevel();
      updateLogLevel();

      themeClass.current = `${getSettings("theme")}-theme`;
      document.documentElement.classList.add(themeClass.current);
      document.body.classList.add(themeClass.current);
      document.body.style.width = "348px";
      if (!mounted) return;

      setFeedSettings(Object.fromEntries(
        FEED_LAYOUT_SETTINGS.map(({ key, id }) => [key, getSettings(id) ?? true])
      ));
      setFeedSettingsReady(true);
      await getSearchHistory(() => mounted, searchHistoryRef, setSearchHistory);
      await getFavorites(() => mounted, setFavorites);
      setTargetLang(getTargetLang());
      setFeedLangState(getSettings("feedLang"));
      setHideInformationLabel(!!getSettings("hidePopupInformationLabel"));

      try {
        const stored = await browser.storage.local.get(POPUP_REQUEST_STORAGE_KEY);
        const popupRequest = stored[POPUP_REQUEST_STORAGE_KEY];
        if (popupRequest) await browser.storage.local.remove(POPUP_REQUEST_STORAGE_KEY);

        const { isConnected, tabUrl, isEnabledOnPage, selectedText } = await getTabInfo();
        if (!mounted) return;
        setTabInfo({ isConnected, tabUrl, isEnabledOnPage });

        if (popupRequest?.expression) handleInputText(popupRequest.expression);
        if (popupRequest?.language && popupRequest?.title) {
          void handleLoadFullArticle(popupRequest.language, popupRequest.title);
        } else if (!popupRequest?.expression && selectedText) {
          handleInputText(selectedText);
        } else if (!popupRequest?.expression && fullArticleToRestore.current) {
          const article = fullArticleToRestore.current;
          fullArticleToRestore.current = null;
          void handleLoadFullArticle(article.language, article.title, article.scrollTop);
        }
      } catch (error) {
        log.warn(logDir, "getTabInfo failed", error);
      } finally {
        if (mounted) setPopupViewStateReady(true);
      }
    };
    void init();

    return () => {
      mounted = false;
      removeSettingsChangeListener(handleFeedSettingsChange);
      if (themeClass.current) {
        document.documentElement.classList.remove(themeClass.current);
        document.body.classList.remove(themeClass.current);
      }
    };
  }, [
    setTargetLang, setTabInfo, setHideInformationLabel, setPopupViewStateReady, setFavorites,
    searchHistoryRef, setSearchHistory, fullArticleToRestore, setFeedLangState, setFeedSettings,
    setFeedSettingsReady, handleInputText, handleLoadFullArticle
  ]);
};
