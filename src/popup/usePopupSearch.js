import { useCallback, useEffect, useRef, useState } from "react";
import log from "loglevel";
import { getSettings } from "src/settings/settings";
import { useDebouncedValue } from "./useDebouncedValue";
import { useWpSearch } from "./useWpSearch";

const logDir = "popup/PopupPage";

const hasResultsForSearchRequest = (viewState) => {
  const searchRequest = viewState?.searchRequest;
  return Boolean(searchRequest && viewState.resultPages.some((page) =>
    page.id === searchRequest.searchId &&
    page.offset === (searchRequest.offset ?? 0) &&
    page.language === searchRequest.language
  ));
};

const clearTimerRef = (timerRef) => {
  clearTimeout(timerRef.current);
  timerRef.current = null;
};

export const usePopupSearch = (storedPopupViewState) => {
  const [inputText, setInputText] = useState(storedPopupViewState?.inputText || "");
  const [resultPages, setResultPages] = useState(storedPopupViewState?.resultPages || []);
  const [activeNextResultsId, setActiveNextResultsId] = useState(
    storedPopupViewState?.activeNextResultsId ?? null
  );
  const restoredSearchHasResults = hasResultsForSearchRequest(storedPopupViewState);
  const [searchHistory, setSearchHistory] = useState([]);
  const [isLoadingSearch, setIsLoadingSearch] = useState(
    Boolean(storedPopupViewState?.searchRequest && !restoredSearchHasResults)
  );
  const [searchRequest, setSearchRequest] = useState(storedPopupViewState?.searchRequest || null);
  const initialResultPage = resultPages.find((page) => page.offset === 0 && !page.language);
  const activeNextResultPage = resultPages.find((page) => page.id === activeNextResultsId);
  const loadingTimer = useRef(null);
  const searchHistoryRef = useRef([]);
  const historySearchId = useRef(Math.max(
    0,
    Number(storedPopupViewState?.searchRequest?.searchId) || 0,
    ...(storedPopupViewState?.resultPages || [])
      .map((page) => typeof page.id === "number" ? page.id : 0)
  ));
  const restoredSearchRequestId = useRef(
    restoredSearchHasResults ? storedPopupViewState.searchRequest.searchId : null
  );
  const historySearchStartedAt = useRef(0);
  const wpSearchText = useWpSearch({
    searchHistoryRef,
    setSearchHistory,
    historySearchId,
    historySearchStartedAt,
    loadingTimer,
    setIsLoadingSearch,
    setResults: setResultPages
  });
  const debouncedSearchRequest = useDebouncedValue(searchRequest, searchRequest?.delay ?? 0);

  const startSearch = useCallback((text, isHistorySearch = false) => {
    setInputText(text);
    setResultPages([]);
    setActiveNextResultsId(null);
    clearTimeout(loadingTimer.current);
    const searchId = ++historySearchId.current;
    setIsLoadingSearch(true);
    if (isHistorySearch) {
      setResultPages([]);
      historySearchStartedAt.current = Date.now();
    }
    setSearchRequest({
      text,
      isHistorySearch,
      searchId,
      offset: 0,
      limit: 5,
      initialLimit: 5,
      languageOffsets: {},
      delay: isHistorySearch ? 0 : getSettings("waitTime")
    });
  }, []);

  const handleFetchNextResults = useCallback((language, nextLimit, pageOffset, pageLimit) => {
    if (!searchRequest || isLoadingSearch) return;
    const offset = pageOffset !== undefined
      ? pageOffset + pageLimit
      : searchRequest.languageOffsets?.[language] ?? searchRequest.initialLimit ?? 5;
    const cachedPage = resultPages.find((page) => page.language === language && page.offset === offset);
    if (cachedPage) {
      setActiveNextResultsId(cachedPage.id);
      return;
    }
    clearTimerRef(loadingTimer);
    const languageOffsets = {
      ...searchRequest.languageOffsets,
      [language]: Math.max(searchRequest.languageOffsets?.[language] ?? 0, offset + nextLimit)
    };
    const searchId = ++historySearchId.current;
    setActiveNextResultsId(searchId);
    setIsLoadingSearch(true);
    setSearchRequest({
      ...searchRequest,
      isHistorySearch: false,
      searchId,
      offset,
      limit: nextLimit,
      language,
      languageOffsets,
      delay: 0
    });
  }, [isLoadingSearch, resultPages, searchRequest]);

  const handlePreviousResults = useCallback((page) => {
    if (!page || page.offset === 0) return;
    const previousOffset = Math.max(0, page.offset - page.limit);
    const cachedPage = resultPages.find((resultPage) =>
      resultPage.language === page.language && resultPage.offset === previousOffset
    );
    if (cachedPage) {
      setActiveNextResultsId(cachedPage.id);
      return;
    }
    if (previousOffset === 0) {
      const initialPage = resultPages.find((resultPage) => resultPage.offset === 0 && !resultPage.language);
      if (!initialPage) return;
      const firstLanguagePage = {
        id: `${initialPage.id}:${page.language}:0`,
        offset: 0,
        limit: searchRequest?.initialLimit ?? 5,
        language: page.language,
        results: initialPage.results.filter((result) => result.lang === page.language)
      };
      setResultPages((current) => [...current, firstLanguagePage]);
      setActiveNextResultsId(firstLanguagePage.id);
      return;
    }
    clearTimerRef(loadingTimer);
    const searchId = ++historySearchId.current;
    setActiveNextResultsId(searchId);
    setIsLoadingSearch(true);
    setSearchRequest((current) => current ? {
      ...current,
      isHistorySearch: false,
      searchId,
      offset: previousOffset,
      limit: page.limit,
      language: page.language,
      delay: 0
    } : current);
  }, [resultPages, searchRequest]);

  const handleCloseNextResults = useCallback(() => {
    if (activeNextResultsId === null) return;
    if (historySearchId.current === activeNextResultsId) historySearchId.current += 1;
    setResultPages((current) => current.filter((page) => page.offset === 0 && !page.language));
    setActiveNextResultsId(null);
    setIsLoadingSearch(false);
  }, [activeNextResultsId]);

  useEffect(() => {
    if (!debouncedSearchRequest) return;
    const {
      text, isHistorySearch, searchId, offset = 0, limit = 5, language
    } = debouncedSearchRequest;
    if (restoredSearchRequestId.current === searchId) {
      restoredSearchRequestId.current = null;
      return;
    }
    const search = async () => {
      try {
        await wpSearchText(text, isHistorySearch, searchId, offset, limit, language);
      } catch (error) {
        log.error(logDir, "wpSearchText failed", error);
      }
    };
    void search();
  }, [debouncedSearchRequest, wpSearchText]);

  useEffect(() => () => clearTimerRef(loadingTimer), []);

  return {
    inputText, resultPages, activeNextResultsId, initialResultPage, activeNextResultPage,
    searchHistory, setSearchHistory, searchHistoryRef, isLoadingSearch, searchRequest,
    startSearch, handleFetchNextResults, handlePreviousResults, handleCloseNextResults
  };
};
