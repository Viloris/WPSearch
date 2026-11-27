import React from "react";
import { getFeedSectionMessage } from "./featuredArticle/feedSectionMessages";
import { getLocaleMessage } from "../../common/i18n";
import { FEED_LAYOUT_SETTINGS } from "../../settings/defaultSettings";

export function FeedLayoutSettings({ feedSettings, onSettingChange, language, onClose, disabled }) {
    const closeLabel = getLocaleMessage("closeFeedLayoutSettingsLabel");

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
            <form className="feed-layout-options">
                {FEED_LAYOUT_SETTINGS.map(({ key, id, title }) => (
                    <React.Fragment key={id}>
                        <input
                            type="checkbox"
                            id={key}
                            name={key}
                            checked={feedSettings[key]}
                            disabled={disabled}
                            onChange={(event) => onSettingChange(key, event.target.checked)}
                        />
                        <label htmlFor={key}>{getFeedSectionMessage(language, title)}</label>
                    </React.Fragment>
                ))}
            </form>
        </div>
    );
}