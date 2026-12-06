import React from "react";
import { getLocaleMessage } from "../../common/i18n";
import CloseIcon from "../../icons/close-solar.svg";

export function CloseButton({ onClose }) {
    const closeCaption = getLocaleMessage("closeFullArticleLabel");
    return (
        <button
            type="button"
            className="fullArticleView-close-button"
            onClick={onClose}
            aria-label={closeCaption}
            title={closeCaption}
        >
            <CloseIcon className="resultFooterButtonIcon" />
        </button>
    )
}