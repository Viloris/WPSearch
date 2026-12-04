import React from "react";
import { getFeedSectionMessage } from "./featuredArticle/feedSectionMessages";
import { getLocaleMessage } from "../../common/i18n";
import { FEED_LAYOUT_SETTINGS } from "../../settings/defaultSettings";
import ArrUpIcon from "../icons/arrow-up-solar.svg";
import ArrDownIcon from "../icons/arrow-down-solar.svg";
import { getFeedSectionAvailability } from "./featuredArticle/featuredArticleUtils";

export function FeedLayoutSettings({
    article, isLoading, hasError, feedSettings, feedSectionOrder, onSettingChange,
    onMoveSection, language, onClose, disabled
}) {
    const closeLabel = getLocaleMessage("closeFeedLayoutSettingsLabel");
    const sectionAvailability = getFeedSectionAvailability(article);

    return (
        <div className="select-language-element feed-layout">
            <div className="select-language-header">
                <span>{getLocaleMessage("feedLayoutSettingsLabel")}</span>
                <button
                    type="button"
                    className="select-language-close"
                    aria-label={closeLabel}
                    title={closeLabel}
                    onClick={onClose}
                >
                    ×
                </button>
            </div>
            <p className="feed-layout-description">{getLocaleMessage("feedLayoutSettingsDescription")}</p>
            {(isLoading || hasError) && (
                <p className="feed-layout-description" role="status">
                    {getLocaleMessage(isLoading ? "feedLoadingLabel" : "dailyFeaturedArticleError")}
                </p>
            )}
            <form className="feed-layout-options">
                {feedSectionOrder.map((key, index) => {
                    const { id, title } = FEED_LAYOUT_SETTINGS.find((setting) => setting.key === key);
                    const sectionTitle = getFeedSectionMessage(language, title);
                    const moveUpLabel = getLocaleMessage("moveFeedSectionUp", sectionTitle);
                    const moveDownLabel = getLocaleMessage("moveFeedSectionDown", sectionTitle);
                    return <React.Fragment key={id}>
                        <input
                            type="checkbox"
                            id={key}
                            name={key}
                            checked={feedSettings[key]}
                            disabled={disabled || !sectionAvailability[key]}
                            onChange={(event) => onSettingChange(key, event.target.checked)}
                        />
                        <label htmlFor={key}>{sectionTitle}</label>
                        <div className="feed-layout-icons">
                            <button type="button" aria-label={moveUpLabel} title={moveUpLabel}
                                disabled={index === 0} onClick={() => onMoveSection(key, -1)}>
                                <ArrUpIcon className="feed-layout-icon" aria-hidden="true" />
                            </button>
                            <button type="button" aria-label={moveDownLabel} title={moveDownLabel}
                                disabled={index === feedSectionOrder.length - 1} onClick={() => onMoveSection(key, 1)}>
                                <ArrDownIcon className="feed-layout-icon" aria-hidden="true" />
                            </button>
                        </div>
                    </React.Fragment>;
                })}
            </form>
        </div>
    );
}