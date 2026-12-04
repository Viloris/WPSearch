import React from "react";
import { getFeedSectionLanguage, getFeedSectionMessage } from "./feedSectionMessages";
import { replaceUnderscoresWithSpaces } from "../../../common/textUtils";

export function OnThisDaySection({ onThisDay, handleArticleLinkClick, language }) {
    return (
        <section className="featuredArticleSupplement">
            <h3 lang={getFeedSectionLanguage(language)}>{getFeedSectionMessage(language, "dailyOnThisDayLabel")}</h3>
            <ul className="featuredArticleEntries">
                {onThisDay.map((item, index) => (
                    <ArticleItem
                        key={`${item.year}-${item.text}-${index}`}
                        item={item}
                        index={index}
                        handleArticleLinkClick={handleArticleLinkClick}
                    />
                ))}
            </ul>
        </section>
    );
}

function ArticleItem({ item, index, handleArticleLinkClick }) {
    return (
        <li key={`${item.year}-${item.text}-${index}`}>
            {item.year && <strong>{item.year}: </strong>}
            {item.text}
            {item.articles.length > 0 && (
                <ul className="featuredArticleFeedLinks" onClick={handleArticleLinkClick}>
                    {item.articles.map((linkedArticle) => (
                        <LinkedArticle key={`${linkedArticle.title}-${linkedArticle.articleUrl}`} linkedArticle={linkedArticle} />
                    ))}
                </ul>
            )}
        </li>
    );
}
function LinkedArticle({ linkedArticle }) {
    return (
        <li>
            {linkedArticle.articleUrl ? (
                <a
                    href={linkedArticle.articleUrl}
                    rel="noopener noreferrer"
                    target="_blank"
                >
                    {replaceUnderscoresWithSpaces(linkedArticle.title)}
                </a>
            ) : (
                replaceUnderscoresWithSpaces(linkedArticle.title)
            )}
            {linkedArticle.description && ` — ${linkedArticle.description}`}
        </li>
    );
}
