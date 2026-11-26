import React from "react";
import { getLocaleMessage } from "../../../common/i18n";
import { getWikipediaLanguageCode, getWikipediaName } from "../../../common/urlUtils";
import { getFeedSectionLanguage, getFeedSectionMessage } from "./feedSectionMessages";
import { getDefaultLangs } from "../../../settings/defaultSettings";

export function ArticleHeader({ language, feedLanguageOptions = [], setFeedLang, setSelectLanguage }) {
    const feedLangSettingLabel = getLocaleMessage("feedLangSettingLabel");
    const langs = getDefaultLangs();
    const savedLanguageCodes = feedLanguageOptions.map(
        (option) => getWikipediaLanguageCode(option) || option
    );
    const options = [...new Set([...Object.values(langs), ...savedLanguageCodes, language])];

    return (
        <>
            <h1 className="featuredArticleTitle">
                Feed
            </h1>
            <h1>
                {getWikipediaName(language)}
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
                    <hr />
                    <option key="default" value="default">{getLocaleMessage("selectLanguage")}</option>
                </select>
            </h1>
        </>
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