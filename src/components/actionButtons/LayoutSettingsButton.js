import React from "react";
import { getLocaleMessage } from "../../common/i18n";
import FontIcon from "../../icons/font-solar.svg";

export function LayoutSettingsButton({ layoutSettingsVisible, setLayoutSettingsVisible }) {
    const label = getLocaleMessage("readingLayoutSettingsLabel");
    return (
        <button
            type="button"
            onClick={() => setLayoutSettingsVisible(!layoutSettingsVisible)}
            aria-label={label}
            title={label}
            aria-expanded={Boolean(layoutSettingsVisible)}
            aria-controls="fullArticleLayoutSettings"
        >
            <FontIcon className="resultFooterButtonIcon" />
        </button>
    );
}