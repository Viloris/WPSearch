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
      <SelectLanguageHeader
        closeLabel={closeLabel}
        onClose={onClose}
      />
      <SelectLanguageSearch
        searchTerm={searchTerm}
        setSearchTerm={setSearchTerm}
      />
      <LanguageSelector
        pinnedLanguages={pinnedLanguages}
        languageNames={languageNames}
        defaultLanguages={defaultLanguages}
        onRemove={onRemove}
        filteredLanguages={filteredLanguages}
        onAdd={onAdd}
      />
    </div>
  );
}

function LanguageSelector({ pinnedLanguages, languageNames, defaultLanguages, onRemove, filteredLanguages, onAdd }) {
  return (
    <div className="select-language-body">
      {pinnedLanguages.length > 0 && (
        <>
          <ol>
            {pinnedLanguages.map((lang) => {
              const name = languageNames.get(lang) || lang;
              return (
                <PinnedLanguageItem
                  key={lang}
                  lang={lang}
                  name={name}
                  defaultLanguages={defaultLanguages}
                  onRemove={onRemove}
                />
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
            <LanguageItem
              key={lang.value}
              lang={lang}
              onAdd={onAdd}
            />
          ))}
      </ol>
    </div>
  );
}

function LanguageItem({ lang, onAdd }) {
  return (
    <li key={lang.value}>
      {lang.name}
      <AddLanguageButton
        lang={lang}
        onAdd={onAdd}
      />
    </li>
  );
}

function AddLanguageButton({ onAdd, lang }) {
  return <button
    type="button"
    onClick={() => onAdd(lang)}
  >
    +
  </button>;
}

function PinnedLanguageItem({ lang, name, defaultLanguages, onRemove }) {
  return (
    <li key={lang}>
      {name}
      {!defaultLanguages.includes(lang) && (
        <RemoveButton
          lang={lang}
          name={name}
          onRemove={onRemove}
        />
      )}
    </li>
  );
}

function RemoveButton({ name, onRemove, lang }) {
  return (
    <button
      type="button"
      aria-label={`${getLocaleMessage("clear")} ${name}`}
      onClick={() => onRemove(lang)}
    >
      <TrashIcon aria-hidden="true" />
    </button>
  );
}

function SelectLanguageSearch({ searchTerm, setSearchTerm }) {
  return (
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
  );
}

function SelectLanguageHeader({ closeLabel, onClose }) {
  return (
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
  );
}
