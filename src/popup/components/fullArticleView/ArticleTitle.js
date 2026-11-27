import React from "react";
import { getWikipediaName } from "../../../common/urlUtils";
import { getLocaleMessage } from "../../../common/i18n";
import OpenInNewWindowIcon from "../../icons/open-in-new-window.svg";

export function ArticleTitle({ fullArticleState, language, title }) {
    const openInNewWindowLabel = getLocaleMessage("openInNewWindowLabel");
    const articleUrl = fullArticleState?.url;
    const articleLinkTooltip = `${openInNewWindowLabel}: ${title}`;

    return (
        <div className="fullArticleView-header-text">
            <div className="fullArticleView-title">
                <a className="fullArticleView-title-link"
                    href={articleUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    title={articleLinkTooltip}
                    aria-label={articleLinkTooltip}
                >
                    <h2>{title.replaceAll(/_/g, " ")}</h2>
                </a>
                <a
                    className="fullArticleView-open-link"
                    href={articleUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    title={articleLinkTooltip}
                    aria-label={articleLinkTooltip}
                >
                    <OpenInNewWindowIcon />
                </a>
            </div>
            <h5>{getWikipediaName(language)}</h5>
        </div>
    )
}