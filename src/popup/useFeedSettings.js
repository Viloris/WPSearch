import { useRef, useState } from "react";
import log from "loglevel";
import { setSettings } from "src/settings/settings";
import { getWikipediaLanguages } from "../common/generateLangOptions";
import { FEED_LAYOUT_SETTINGS, getDefaultLangs } from "../settings/defaultSettings";
import {
  getStoredFeedLanguageOptions, saveFeedLanguageOptions,
  getStoredFeedSectionOrder, saveFeedSectionOrder
} from "./popupStorage";

const logDir = "popup/PopupPage";

export const getFeedSettings = (settings) => Object.fromEntries(
  FEED_LAYOUT_SETTINGS.map(({ key, id }) => [key, settings[id] ?? true])
);

export const useFeedSettings = () => {
  const [feedLang, setFeedLangState] = useState("");
  const [selectLanguage, setSelectLanguage] = useState(false);
  const [feedLanguageOptions, setFeedLanguageOptions] = useState(getStoredFeedLanguageOptions);
  const [feedLayout, setFeedLayout] = useState(false);
  const [feedSettings, setFeedSettings] = useState(() => Object.fromEntries(
    FEED_LAYOUT_SETTINGS.map(({ key }) => [key, true])
  ));
  const [feedSettingsReady, setFeedSettingsReady] = useState(false);
  const [feedSectionOrder, setFeedSectionOrder] = useState(getStoredFeedSectionOrder);
  const feedSectionOrderRef = useRef(feedSectionOrder);
  const allWikipediaLanguages = getWikipediaLanguages();
  const defaultLanguages = getDefaultLangs();
  const defaultFeedLanguages = [...new Set([defaultLanguages.targetLang, defaultLanguages.secondTargetLang])];
  const pinnedLanguages = [...new Set([...defaultFeedLanguages, ...feedLanguageOptions])];

  const setFeedLang = (language) => {
    setFeedLangState(language);
    setSettings("feedLang", language).catch((error) => {
      log.error(logDir, "Failed to save feed language", error);
    });
  };

  const handleFeedSettingChange = (key, value) => {
    const setting = FEED_LAYOUT_SETTINGS.find((entry) => entry.key === key);
    setFeedSettings((current) => ({ ...current, [key]: value }));
    setSettings(setting.id, value).catch((error) => {
      log.error(logDir, "Failed to save feed setting", error);
    });
  };

  const handleMoveFeedSection = (key, direction) => {
    const current = feedSectionOrderRef.current;
    const index = current.indexOf(key);
    if (index < 0 || ![-1, 1].includes(direction)) {
      log.warn(logDir, "Invalid feed section move", key, direction);
      return;
    }
    const target = index + direction;
    if (target < 0 || target >= current.length) return;
    const order = [...current];
    [order[index], order[target]] = [order[target], order[index]];
    if (!saveFeedSectionOrder(order)) return;
    feedSectionOrderRef.current = order;
    setFeedSectionOrder(order);
  };

  const handleAddFeedLanguage = (language) => {
    const options = [...new Set([...feedLanguageOptions, language.value])];
    if (!saveFeedLanguageOptions(options)) return;
    setFeedLanguageOptions(options);
    setFeedLang(language.value);
    setSelectLanguage(false);
  };

  const handleRemoveFeedLanguage = (language) => {
    const options = feedLanguageOptions.filter((option) => option !== language);
    if (!saveFeedLanguageOptions(options)) return;
    setFeedLanguageOptions(options);
    setFeedLang(defaultFeedLanguages[0]);
  };

  return {
    feedLang, setFeedLangState, setFeedLang, selectLanguage, setSelectLanguage,
    feedLanguageOptions, feedLayout, setFeedLayout, feedSettings, setFeedSettings,
    feedSettingsReady, setFeedSettingsReady, allWikipediaLanguages, defaultFeedLanguages,
    pinnedLanguages, feedSectionOrder, handleMoveFeedSection, handleFeedSettingChange,
    handleAddFeedLanguage, handleRemoveFeedLanguage
  };
};
