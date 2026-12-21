import React from "react";
import { fetchDefaultLanguages, getLocaleMessage } from "../../../common/i18n";
import { getWikipediaLanguageCode, getWikipediaName } from "../../../common/urlUtils";
import { getFeedSectionLanguage, getFeedSectionMessage } from "./feedSectionMessages";
import SettingsIcon from "../../icons/settings-solar.svg";

export function ArticleHeader({ language, feedLanguageOptions = [], setFeedLang, setSelectLanguage, onOpenFeedLayout }) {
    const feedLangSettingLabel = getLocaleMessage("feedLangSettingLabel");
    const feedLayoutSettingsLabel = getLocaleMessage("feedLayoutSettingsLabel");
    const defaultLangs = [...new Set([...fetchDefaultLanguages(), language].filter(Boolean))];

    const savedLanguageCodes = feedLanguageOptions.map(
        (option) => getWikipediaLanguageCode(option) || option
    );
    const options = [...new Set([...Object.values(defaultLangs), ...savedLanguageCodes])];

    return (
        <>
            {/*  <h1 className="featuredArticleTitle">
                Feed
            </h1> */}
            <h1>
                {getWikipediaName(language)}
                <FeedLayoutButton
                    feedLayoutSettingsLabel={feedLayoutSettingsLabel}
                    onOpenFeedLayout={onOpenFeedLayout}
                />
                <LanguageSelector
                    feedLangSettingLabel={feedLangSettingLabel}
                    language={language}
                    setSelectLanguage={setSelectLanguage}
                    setFeedLang={setFeedLang}
                    options={options}
                />
            </h1>
        </>
    );
}

function LanguageSelector({ feedLangSettingLabel, language, setSelectLanguage, setFeedLang, options }) {
    return (
        <select
            className="featuredArticleSettings"
            title={feedLangSettingLabel}
            aria-label={feedLangSettingLabel}
            value={language}
            onChange={(event) => {
                if (event.target.value === "default") {
                    setSelectLanguage(true);
                    return;
                }
                setFeedLang(event.target.value);
            }}
        >
            {options.map((lang) => (
                <option key={lang} value={lang}>{lang}</option>
            ))}
            <option disabled>──────────</option>
            <option key="default" value="default">{getLocaleMessage("selectLanguage")}</option>
        </select>
    );
}

function FeedLayoutButton({ feedLayoutSettingsLabel, onOpenFeedLayout }) {
    return (
        <button
            type="button"
            className="featuredArticleSettingsButton"
            title={feedLayoutSettingsLabel}
            aria-label={feedLayoutSettingsLabel}
            onClick={onOpenFeedLayout}
        >
            <SettingsIcon aria-hidden="true" />
        </button>
    );
}

export function ArticleLabel({ isLoading, hasFeaturedArticle, article, language }) {
    return (
        <h2 lang={getFeedSectionLanguage(language)}>
            {isLoading || !hasFeaturedArticle
                ? getFeedSectionMessage(language, "feedLoadingLabel")
                : getFeedSectionMessage(
                    language,
                    article.isFallback
                        ? "dailyTrendingArticleLabel"
                        : article.isLatestFeatured
                            ? "dailyLatestFeaturedArticleLabel"
                            : "featuredArticleLabel"
                )}
        </h2>
    );
}