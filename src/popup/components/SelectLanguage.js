import React, { useState } from "react";
import { getLocaleMessage } from "../../common/i18n";
import TrashIcon from "../icons/trash-solar.svg";

export function SelectLanguage({
  pinnedLanguages,
  defaultLanguages,
  languages,
  onAdd,
  onRemove,
  onClose,
}) {
  const closeLabel = getLocaleMessage("closeSelectLanguageLabel");
  const [searchTerm, setSearchTerm] = useState("");
  const normalizedSearchTerm = searchTerm.trim().toLocaleLowerCase();
  const languageNames = new Map(languages.map(({ value, name }) => [value, name]));
  const filteredLanguages = languages.filter((lang) =>
    `${lang.name} ${lang.value}`.toLocaleLowerCase().includes(normalizedSearchTerm)
  );

  return (
    <div className="select-language-element">
      <div className="select-language-header">
        <span>{getLocaleMessage("selectFeedSource")}</span>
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
      <div className="select-language-search">
        <input
          type="text"
          id="search"
          className="select-language-search-input"
          name="search"
          aria-label={getLocaleMessage("searchLabel")}
          value={searchTerm}
          onChange={(event) => setSearchTerm(event.target.value)}
        />
        <button
          type="button"
          className="select-language-search-clear"
          aria-label={getLocaleMessage("clear")}
          onClick={() => setSearchTerm("")}
        >
          ×
        </button>
      </div>
      <div className="select-language-body">
        {pinnedLanguages.length > 0 && (
          <>
            <ol>
              {pinnedLanguages.map((lang) => {
                const name = languageNames.get(lang) || lang;
                return (
                  <li key={lang}>
                    {name}
                    {!defaultLanguages.includes(lang) && (
                      <button
                        type="button"
                        aria-label={`${getLocaleMessage("clear")} ${name}`}
                        onClick={() => onRemove(lang)}
                      >
                        <TrashIcon aria-hidden="true" />
                      </button>
                    )}
                  </li>
                );
              })}
            </ol>
            <hr />
          </>
        )}
        <ol>
          {filteredLanguages
            .filter((lang) => !pinnedLanguages.includes(lang.value))
            .map((lang) => (
              <li key={lang.value}>
                {lang.name}
                <button type="button" onClick={() => onAdd(lang)}>
                  +
                </button>
              </li>
            ))}
        </ol>
      </div>
    </div>
  );
}
