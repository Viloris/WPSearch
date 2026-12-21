import React, { useCallback, useEffect, useRef, useState } from "react";
import log from "loglevel";
import browser from "webextension-polyfill";
import { getSettings } from "src/settings/settings.js";
import { CONFIG } from "../../common/constans";
import {
  observeFavorites,
  addFavorite as addFavoriteToStorage,
  removeFavorite as removeFavoriteFromStorage
} from "../../common/favorites";
import SearchButton from "./SearchButton";
import ResultPanel from "./ResultPanel";
import "../styles/SearchContainer.scss";
import { getTargetLang } from "../../common/i18n";

const DEFAULT_POSITION = { x: 0, y: 0 };
const { requestMessages: { WIKIPEDIA_SEARCH, OPEN_POPUP_PAGE } } = CONFIG;

const wpSearchText = (expression) => {
  return browser.runtime.sendMessage({
    message: WIKIPEDIA_SEARCH,
    expression
  });
}

/**
 *
 * @description Component to display a search button and result panel for Wikipedia search,
 * @param {string} selectedText
 * @param {number} selectedPosition
 * @param {number} clickedPosition
 * @param {boolean} shouldWPSearch
 * @param {function()} removeContainer
 * @returns {JSX.Element} Component to display a search button and result panel for Wikipedia search,
 * which handles the logic for showing/hiding the button and panel based on user interactions and settings
 */
export default function SearchContainer({
  selectedText,
  selectedPosition,
  clickedPosition,
  shouldWPSearch,
  removeContainer
}) {
  const currentLang = getTargetLang();

  const [button, setButton] = useState({
    show: false,
    position: DEFAULT_POSITION
  });

  const [panel, setPanel] = useState({
    show: false,
    position: DEFAULT_POSITION
  });

  const [results, setResults] = useState([]);
  const [favorites, setFavorites] = useState([]);
  const searchRequestId = useRef(0);

  useEffect(() => {
    return observeFavorites(setFavorites);
  }, []);

  /* ---------------- CORE ACTIONS ---------------- */

  const addToFavorites = useCallback((summary, wikipedia, title, url) => {
    addFavoriteToStorage(summary, setFavorites, wikipedia, title, url);
  }, []);

  const removeFromFavorites = useCallback((summary) => {
    removeFavoriteFromStorage(summary, setFavorites);
  }, []);

  const openPopup = useCallback(async ({ expression, language, title }) => {
    try {
      await browser.runtime.sendMessage({
        message: OPEN_POPUP_PAGE,
        expression,
        language,
        title
      });
    } catch (error) {
      log.error("SearchContainer.openPopup failed", {
        expression,
        error
      });
    }
  }, []);

  const showPanel = useCallback(
    async (clickedPos = null) => {
      const useClicked =
        getSettings("panelReferencePoint") === "clickedPoint" &&
        clickedPos !== null;

      const position = useClicked ? clickedPos : selectedPosition;
      const requestId = ++searchRequestId.current;

      try {
        const res = await wpSearchText(selectedText);
        if (requestId !== searchRequestId.current) return;

        setPanel({ show: true, position });
        setButton((b) => ({ ...b, show: false }));
        setResults(res);
      } catch (error) {
        if (requestId !== searchRequestId.current) return;

        log.error("SearchContainer.showPanel failed", {
          selectedText,
          error
        });
      }
    },
    [selectedPosition, selectedText]
  );

  const showButton = useCallback((pos) => {
    setButton({ show: true, position: pos });
  }, []);

  const hidePanel = useCallback(() => {
    searchRequestId.current += 1;
    setPanel((p) => ({ ...p, show: false }));
  }, []);

  const handleTextSelect = useCallback(
    (pos) => {
      const behavior = getSettings("whenSelectText");
      if (behavior === "dontShowButton") return removeContainer();
      if (behavior === "showButton") return showButton(pos);
      if (behavior === "showPanel") return showPanel(pos);
    },
    [removeContainer, showButton, showPanel]
  );

  /* ---------------- INIT ---------------- */

  useEffect(() => {
    if (!selectedText) return;

    const initializeSearch = async () => {
      if (shouldWPSearch) {
        await showPanel();
      } else {
        handleTextSelect(clickedPosition);
      }
    };

    if (!panel.show && !button.show) {
      initializeSearch();
    }

    return () => {
      searchRequestId.current += 1;
    };
  }, [
    button.show,
    clickedPosition,
    handleTextSelect,
    panel.show,
    selectedText,
    shouldWPSearch,
    showPanel
  ]);

  const handleButtonClick = (e) => {
    showPanel({ x: e.clientX, y: e.clientY });
  };

  return (
    <div>
      <SearchButton
        shouldShow={button.show}
        position={button.position}
        handleButtonClick={handleButtonClick}
      />
      <ResultPanel
        shouldShow={panel.show}
        position={panel.position}
        selectedText={selectedText}
        currentLang={currentLang}
        results={results}
        favorites={favorites}
        addToFavorites={addToFavorites}
        removeFromFavorites={removeFromFavorites}
        hidePanel={hidePanel}
        openPopup={openPopup}
      />
    </div>
  );
}
