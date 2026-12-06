import React from "react";
import { sanitizeExtractHtml } from "../../../common/htmlUtils";
import { getLocaleMessage } from "../../../common/i18n";
import { getRangeValue, formatRangeValue } from "./layoutRangeValues";

export function ArticleContent({
    contentRef,
    handleContentClick,
    fullArticleState,
    language,
    layoutSettings
}) {
    const defaultErrorText = getLocaleMessage("unknownError");
    const loadingLabel = getLocaleMessage("loadingFullArticleLabel");
    const errorLabel = fullArticleState?.error || getLocaleMessage("unknownError");
    const articleStyle = {
        "--article-font-size": formatRangeValue("fontSize", layoutSettings.fontSize),
        "--article-font-family": layoutSettings.fontType,
        "--article-line-height": getRangeValue("lineHeight", layoutSettings.lineHeight),
        "--article-paragraph-spacing": formatRangeValue("paragraphSpacing", layoutSettings.paragraphSpacing),
        "--article-letter-spacing": formatRangeValue("letterSpacing", layoutSettings.letterSpacing)
    };
    return (
        <div
            className="fullArticleView-content"
            data-theme={layoutSettings.theme}
            style={articleStyle}
            ref={contentRef}
            onClick={handleContentClick}
        >
            {fullArticleState?.isLoading ? (
                <p>{loadingLabel}</p>
            ) : fullArticleState?.html ? (
                <div
                    dangerouslySetInnerHTML={{
                        __html: sanitizeExtractHtml(
                            fullArticleState.html,
                            language.toLowerCase(),
                            true
                        )
                    }}
                />
            ) : (
                <p role="alert">{errorLabel || defaultErrorText}</p>
            )}
        </div>
    )
}