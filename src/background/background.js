import browser from "webextension-polyfill";
import log from "loglevel";
import { initSettings, getSettings, handleSettingsChange, addSettingsChangeListener } from "src/settings/settings";
import { updateLogLevel, overWriteLogLevel } from "src/common/log";
import { fetchDailyFeaturedArticle } from "../api/wikipediaApi";
import onInstalledListener from "./onInstalledListener";
import {
  showMenus,
  onMenusShownListener,
  onMenusClickedListener
} from "./menus";
import { onCommandListener } from "./keyboardShortcuts";
import onMessageListener from "./onMessageListener";

const logDir = "background/background";

browser.runtime.onInstalled.addListener(onInstalledListener);
browser.commands.onCommand.addListener(onCommandListener);
browser.runtime.onMessage.addListener(onMessageListener);
addSettingsChangeListener((changes) => {
  handleSettingsChange(changes);
  updateLogLevel();
  showMenus();
});

if (browser.contextMenus?.onShown)
  browser.contextMenus.onShown.addListener(onMenusShownListener);
browser.contextMenus.onClicked.addListener(onMenusClickedListener);

const init = async () => {
  await initSettings();
  overWriteLogLevel();
  updateLogLevel();
  log.info(logDir, "init()");
  showMenus();
};
const initialization = init();
const preloadFeed = async () => {
  try {
    await initialization;
    await fetchDailyFeaturedArticle(getSettings("feedLang"));
  } catch (error) {
    log.warn(logDir, "Failed to preload feed", error);
  }
};

browser.runtime.onStartup.addListener(preloadFeed);
void preloadFeed();
