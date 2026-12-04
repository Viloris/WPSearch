import React from "react";
import { getFeedSectionLanguage, getFeedSectionMessage } from "./feedSectionMessages";
import { sanitizeExtractHtml } from "../../../common/htmlUtils";
import { replaceUnderscoresWithSpaces } from "../../../common/textUtils";

export function NewsSection({ news, handleArticleLinkClick, language }) {
    return (
        <section className="featuredArticleSupplement">
            <h3 lang={getFeedSectionLanguage(language)}>
                {getFeedSectionMessage(language, "dailyNewsLabel")}
            </h3>
            <ul className="featuredArticleEntries">
                {news.map((item, index) => (
                    <NewsItem
                        key={`${item.story}-${index}`}
                        item={item}
                        index={index}
                        handleArticleLinkClick={handleArticleLinkClick}
                        language={language}
                    />
                ))}
            </ul>
        </section>
    );
}

function NewsItem({ item, index, handleArticleLinkClick, language }) {
    return (
        <li key={`${item.story}-${index}`}>
            <div
                className="featuredArticleFeedHtml"
                onClick={handleArticleLinkClick}
                dangerouslySetInnerHTML={{
                    __html: sanitizeExtractHtml(item.story, language.toLowerCase())
                }} />
            {item.links.length > 0 && (
                <ul className="featuredArticleFeedLinks" onClick={handleArticleLinkClick}>
                    {item.links.map((link) => (
                        <LinkItem
                            key={`${link.title}-${link.articleUrl}`}
                            link={link} />
                    ))}
                </ul>
            )}
        </li>
    );
}

function LinkItem({ link }) {
    return (
        <li>
            {link.articleUrl ? (
                <a href={link.articleUrl} rel="noopener noreferrer" target="_blank">
                    {replaceUnderscoresWithSpaces(link.title)}
                </a>
            ) : (
                replaceUnderscoresWithSpaces(link.title)
            )}
        </li>
    );
}
