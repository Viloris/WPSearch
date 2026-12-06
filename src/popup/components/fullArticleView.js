import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import log from "loglevel";
import browser from "webextension-polyfill";
import { getLocaleMessage } from "../../common/i18n";
import { getInternalArticleTitle } from "../../common/articleNavigation";
import { ArticleHeader } from "./fullArticleView/ArticleHeader";
import { ArticleContent } from "./fullArticleView/ArticleContent";
import {
    DEFAULT_LAYOUT_SETTINGS,
    getStoredLayoutSettings,
    LAYOUT_STORAGE_KEY,
    LayoutSettings,
    normalizeLayoutSettings
} from "./fullArticleView/LayoutSettings";

const MIGRATED_LAYOUT_KEY = `${LAYOUT_STORAGE_KEY}.migrated`;

export function FullArticleView({
    fullArticleState,
    language,
    title,
    articleKey,
    scrollTop,
    canGoBack,
    onBack,
    onNavigateArticle,
    onClose,
    favorites,
    removeFromFavorites,
    text,
    addToFavorites,
    wikipedia
}) {
    const contentRef = useRef(null);
    const settingsEdited = useRef(false);
    const [layoutSettings, setLayoutSettings] = useState(getStoredLayoutSettings);
    const [layoutSettingsVisible, setLayoutSettingsVisible] = useState(false);
    const [expanded, setExpanded] = useState(false);
    const [layoutError, setLayoutError] = useState("");

    useEffect(() => {
        let active = true;
        const migrateSettings = async () => {
            try {
                if (localStorage.getItem(MIGRATED_LAYOUT_KEY)) return;
                const saved = await browser.storage.local.get(LAYOUT_STORAGE_KEY);
                if (!active || settingsEdited.current) return;
                if (saved[LAYOUT_STORAGE_KEY] !== undefined) {
                    const settings = normalizeLayoutSettings(saved[LAYOUT_STORAGE_KEY]);
                    localStorage.setItem(LAYOUT_STORAGE_KEY, JSON.stringify(settings));
                    setLayoutSettings(settings);
                }
                localStorage.setItem(MIGRATED_LAYOUT_KEY, "1");
            } catch (error) {
                log.error("Could not migrate reading layout settings", error);
                if (active && !settingsEdited.current) setLayoutError(getLocaleMessage("unknownError"));
            }
        };
        void migrateSettings();
        return () => { active = false; };
    }, []);

    useLayoutEffect(() => {
        if (!layoutSettingsVisible) return undefined;
        document.body.classList.add("popup-page-layout-settings");
        return () => document.body.classList.remove("popup-page-layout-settings");
    }, [layoutSettingsVisible]);

    useLayoutEffect(() => {
        if (!expanded || layoutSettingsVisible) return undefined;
        document.body.classList.add("popup-page-expanded-article");
        return () => document.body.classList.remove("popup-page-expanded-article");
    }, [expanded, layoutSettingsVisible]);

    useLayoutEffect(() => {
        if (contentRef.current) {
            contentRef.current.scrollTop = scrollTop;
        }
    }, [articleKey, fullArticleState?.html, scrollTop]);

    const updateLayoutSettings = (settings) => {
        settingsEdited.current = true;
        setLayoutSettings(settings);
        try {
            localStorage.setItem(LAYOUT_STORAGE_KEY, JSON.stringify(settings));
            localStorage.setItem(MIGRATED_LAYOUT_KEY, "1");
            setLayoutError("");
        } catch (error) {
            log.error("Could not save reading layout settings", error);
            setLayoutError(getLocaleMessage("readingLayoutSaveErrorLabel"));
        }
    };

    const handleContentClick = (event) => {
        const linkedTitle = getInternalArticleTitle(event, language);
        if (!linkedTitle) return;
        const languageCode = language.toLowerCase();
        event.preventDefault();
        onNavigateArticle(languageCode, linkedTitle, contentRef.current?.scrollTop || 0);
    };

    return (
        <section className="fullArticleView" aria-label={title}>
            <div className="fullArticleView-article">
                <ArticleHeader
                    canGoBack={canGoBack}
                    fullArticleState={fullArticleState}
                    language={language}
                    theme={layoutSettings.theme}
                    onBack={onBack}
                    onClose={onClose}
                    title={title}
                    favorites={favorites}
                    removeFromFavorites={removeFromFavorites}
                    text={text}
                    addToFavorites={addToFavorites}
                    wikipedia={wikipedia}
                    url={fullArticleState?.url}
                    setLayoutSettingsVisible={setLayoutSettingsVisible}
                    layoutSettingsVisible={layoutSettingsVisible}
                    expanded={expanded}
                    onToggleExpanded={() => setExpanded((previous) => !previous)}
                />
                {layoutError && <p role="alert">{layoutError}</p>}
                <ArticleContent
                    contentRef={contentRef}
                    handleContentClick={handleContentClick}
                    fullArticleState={fullArticleState}
                    language={language}
                    layoutSettings={layoutSettings}
                />
            </div>
            {layoutSettingsVisible && (
                <LayoutSettings
                    settings={layoutSettings}
                    onSettingChange={(key, value) => updateLayoutSettings({ ...layoutSettings, [key]: value })}
                    onReset={() => updateLayoutSettings({ ...DEFAULT_LAYOUT_SETTINGS })}
                    onClose={() => setLayoutSettingsVisible(false)}
                />
            )}
        </section>
    );
}