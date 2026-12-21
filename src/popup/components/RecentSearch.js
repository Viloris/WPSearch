import React from "react";
import { getLocaleMessage } from "../../common/i18n";

export function RecentSearch({ searchHistory, handleHistorySelect }) {
    return (
        <div className="recent-search-terms">
            {getLocaleMessage("recentSearchTerms")}:&nbsp;&nbsp;
            {searchHistory.slice(0, 3).map((term, index) => (
                <SearchTerm
                    key={term}
                    term={term}
                    index={index}
                    handleHistorySelect={handleHistorySelect}
                />
            ))}
        </div>
    );
}

function SearchTerm({ term, index, handleHistorySelect }) {
    return (
        <span key={term}>
            {index > 0 && <Separator />}
            <TermLink
                handleHistorySelect={handleHistorySelect}
                term={term}
            />
        </span>
    );
}

function TermLink({ handleHistorySelect, term }) {
    return (
        <a
            onClick={() => handleHistorySelect(term)}
            type="button"
        >
            {term}
        </a>
    );
}

function Separator() {
    return (
        <span
            className="recent-search-separator"
            aria-hidden="true"
        >
            •
        </span>
    );
}
