import React from "react";
import { getLocaleMessage } from "../../common/i18n";
import MaximizeIcon from "../../icons/maximize-svgrepo-com.svg";
import MinimizeIcon from "../../icons/minimize-svgrepo-com.svg";

export function ExpandViewButton({ expanded, onToggle }) {
    const label = getLocaleMessage(expanded ? "collapseArticleViewLabel" : "expandArticleViewLabel");
    const Icon = expanded ? MinimizeIcon : MaximizeIcon;
    return (
        <button
            type="button"
            className="expandViewButton"
            onClick={onToggle}
            aria-label={label}
            title={label}
            aria-pressed={expanded}
        >
            <Icon className="resultFooterButtonIcon" />
        </button>
    );
}