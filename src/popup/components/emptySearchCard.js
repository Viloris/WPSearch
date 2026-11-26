import React from "react";
import { getLocaleMessage } from "../../common/i18n";
import SearchIcon from "../icons/search-solar.svg";

export function EmptySearchCard() {
    const searchLabelText = getLocaleMessage("searchLabel");
    const searchEmptyMessage = getLocaleMessage("searchEmptyMessage");

    return (
        <div className="search-empty">
            <span className="empty-icon" aria-hidden="true">
                <SearchIcon />
            </span>
            <h3>{searchLabelText}</h3>
            <p>{searchEmptyMessage}</p>
        </div>
    )
}