import React, { useEffect, useLayoutEffect, useState, useCallback, useRef } from "react";
import { setSettings } from "src/settings/settings";
import Header from "./Header";
import InputArea from "./InputArea";
import SearchHistory from "./SearchHistory";
import "../styles/PopupPage.scss";
import { getUILanguage } from "../../common/i18n";
import { getWikipediaName } from "../../common/urlUtils";
import { handleToggleEnabledOnPage } from "../handleToggleEnabledOnPage";
import { clearSearchHistory } from "../handleSearchHistory";
import { addFavorite, removeFavorite } from "../../common/favorites";
import { getStoredPopupViewState, savePopupViewState } from "../popupStorage";
import { usePopupSearch } from "../usePopupSearch";
import { useFullArticles } from "../useFullArticles";
import { useFeedSettings } from "../useFeedSettings";
import { usePopupInitialization } from "../usePopupInitialization";
import FavoritesPage from "./FavoritesPage";
import MainNavigation from "./MainNavigation";
import FeedContentSection from "./FeaturedArticle";
import { SelectLanguage } from "./SelectLanguage";
import { FullArticleView } from "./fullArticleView";
import SearchResultsView from "./SearchResultsView";
import NextResultsView from "./NextResultsView";
import { CONFIG } from "../../common/constans";
import { extractTextFromHtml } from "../../common/htmlUtils";
import { RecentSearch } from "./RecentSearch";
import { FeedLayoutSettings } from "./FeedLayout";
import { useFeedContent } from "./useFeedContent";

const { HOME, SEARCH, FAVORITES, HISTORY } = CONFIG.navigationMenu;
const UILanguage = getUILanguage();
const rtlLanguageClassName = ["he", "ar"].includes(UILanguage)
  ? "popup-page-rtl-language"
  : "";

export default function PopupPage() {
  const [storedPopupViewState] = useState(getStoredPopupViewState);
  const [targetLang, setTargetLang] = useState("");
  const [tabInfo, setTabInfo] = useState({
    isConnected: true,
    tabUrl: "",
    isEnabledOnPage: true
  });
  const [hideInformationLabel, setHideInformationLabel] = useState(false);
  const [activeView, setActiveView] = useState(
    storedPopupViewState?.activeView || localStorage.getItem("navigationView") || HOME
  );
  const [popupViewStateReady, setPopupViewStateReady] = useState(false);
  const [favorites, setFavorites] = useState([]);
  const {
    inputText, resultPages, activeNextResultsId, initialResultPage, activeNextResultPage,
    searchHistory, setSearchHistory, searchHistoryRef, isLoadingSearch, searchRequest,
    startSearch, handleFetchNextResults, handlePreviousResults, handleCloseNextResults
  } = usePopupSearch(storedPopupViewState);
  const {
    fullArticles, fullArticleHistory, activeFullArticle, activeFullArticleState,
    fullArticleToRestore, handleLoadFullArticle, handleBackFullArticle,
    handleCloseFullArticle, resetFullArticleHistory
  } = useFullArticles();
  const {
    feedLang, setFeedLangState, setFeedLang, selectLanguage, setSelectLanguage,
    feedLanguageOptions, feedLayout, setFeedLayout, feedSettings, setFeedSettings,
    feedSettingsReady, setFeedSettingsReady, allWikipediaLanguages, defaultFeedLanguages,
    pinnedLanguages, feedSectionOrder, handleMoveFeedSection, handleFeedSettingChange,
    handleAddFeedLanguage, handleRemoveFeedLanguage
  } = useFeedSettings();
  const results = initialResultPage?.results || [];
  const isFullArticleOpen = popupViewStateReady && Boolean(activeFullArticle);
  const isNextResultsOpen = popupViewStateReady && activeNextResultsId !== null;
  const isNextResultsVisible = isNextResultsOpen && !isFullArticleOpen;
  const inputRef = useRef(null);
  const popupRef = useRef(null);
  const feedScrollTop = useRef(0);
  const searchScrollTop = useRef(0);
  const isFeedVisible = activeView === HOME && !selectLanguage && !feedLayout &&
    !isFullArticleOpen && !isNextResultsOpen;
  const isSearchVisible = activeView === SEARCH && inputText.trim() !== "" &&
    !isFullArticleOpen && !isNextResultsOpen;

  useLayoutEffect(() => {
    if (popupRef.current) {
      if (isFeedVisible) popupRef.current.scrollTop = feedScrollTop.current;
      else if (isSearchVisible) popupRef.current.scrollTop = searchScrollTop.current;
    }
  }, [isFeedVisible, isSearchVisible, inputText]);

  useEffect(() => {
    localStorage.setItem("navigationView", activeView);
  }, [activeView]);

  useEffect(() => {
    if (!popupViewStateReady) return;

    savePopupViewState({ inputText, activeView, resultPages, activeNextResultsId, searchRequest });
  }, [popupViewStateReady, inputText, activeView, resultPages, activeNextResultsId, searchRequest]);

  useEffect(() => {
    if (!isFullArticleOpen) return undefined;

    document.body.classList.add("popup-page-full-article");
    return () => document.body.classList.remove("popup-page-full-article");
  }, [isFullArticleOpen]);

  useEffect(() => {
    if (!isNextResultsVisible) return undefined;

    document.body.classList.add("popup-page-next-results");
    return () => document.body.classList.remove("popup-page-next-results");
  }, [isNextResultsVisible]);

  const { article, isLoading, hasError, failedImages, setFailedImages, retry } = useFeedContent({
    active: activeView === HOME,
    language: feedLang
  });

  /* -------- handlers -------- */

  const dismissHint = () => {
    setSettings("hidePopupInformationLabel", true);
    setHideInformationLabel(true);
  };

  const handleInputText = useCallback((text, isHistorySearch = false) => {
    searchScrollTop.current = 0;
    setActiveView(SEARCH);
    resetFullArticleHistory();
    startSearch(text, isHistorySearch);
  }, [resetFullArticleHistory, startSearch]);

  const handleHistorySelect = useCallback((query) => {
    setActiveView(SEARCH);
    const currentQuery = inputText.replaceAll("\n", "").trim();
    if (query === currentQuery && results.length > 0 && !isLoadingSearch) {
      return;
    }
    handleInputText(query, true);
  }, [handleInputText, inputText, isLoadingSearch, results.length]);

  const onToggleEnabledOnPage = useCallback((event) => {
    handleToggleEnabledOnPage(event, setTabInfo);
  }, [setTabInfo]);

  const onClearSearchHistory = useCallback(() => {
    clearSearchHistory(searchHistoryRef, setSearchHistory);
  }, [searchHistoryRef, setSearchHistory]);

  const handleViewChange = useCallback((view) => {
    setActiveView(view);
    if (view === SEARCH) {
      inputRef.current?.focus();
    }
  }, []);

  const handleFavoriteSelect = useCallback((favorite) => {
    setActiveView(SEARCH);
    handleInputText(favorite);
  }, [handleInputText]);

  const handleAddFavorite = useCallback((favorite, wikipedia, title, url) => {
    addFavorite(favorite, setFavorites, wikipedia, title, url);
  }, []);

  const handleRemoveFavorite = useCallback((favorite) => {
    removeFavorite(favorite, setFavorites);
  }, []);

  usePopupInitialization({
    setTargetLang, setTabInfo, setHideInformationLabel, setPopupViewStateReady,
    setFavorites, searchHistoryRef, setSearchHistory, fullArticleToRestore,
    setFeedLangState, setFeedSettings, setFeedSettingsReady, handleInputText, handleLoadFullArticle
  });

  /* -------- render -------- */
  return (
    <div
      ref={popupRef}
      onScroll={(event) => {
        if (isFeedVisible) feedScrollTop.current = event.currentTarget.scrollTop;
        else if (isSearchVisible) searchScrollTop.current = event.currentTarget.scrollTop;
      }}
      className={[
        rtlLanguageClassName,
        (activeView === FAVORITES ||
          activeView === HISTORY ||
          (activeView === SEARCH && inputText.trim() === "")
        ) &&
        "popup-page-list",
        isFullArticleOpen && "popup-page-full-article",
        isNextResultsVisible && "popup-page-next-results"
      ].filter(Boolean).join(" ")}
    >
      <Header
        isConnected={tabInfo.isConnected}
        isEnabledOnPage={tabInfo.isEnabledOnPage}
        toggleEnabledOnPage={onToggleEnabledOnPage}
      />
      <InputArea
        inputText={inputText}
        handleInputText={handleInputText}
        inputRef={inputRef}
      />
      {!activeFullArticle &&
        !isNextResultsOpen &&
        searchHistory.length > 0 &&
        (
          <RecentSearch
            searchHistory={searchHistory}
            handleHistorySelect={handleHistorySelect}
          />
        )}
      <MainNavigation activeView={activeView} onChange={handleViewChange} />
      {selectLanguage && activeView === HOME && (
        <SelectLanguage
          pinnedLanguages={pinnedLanguages}
          defaultLanguages={defaultFeedLanguages}
          languages={allWikipediaLanguages}
          onAdd={handleAddFeedLanguage}
          onRemove={handleRemoveFeedLanguage}
          onClose={() => setSelectLanguage(false)}
        />
      )}
      {feedLayout && (
        <FeedLayoutSettings
          feedSettings={feedSettings}
          feedSectionOrder={feedSectionOrder}
          onSettingChange={handleFeedSettingChange}
          onMoveSection={handleMoveFeedSection}
          disabled={!feedSettingsReady}
          language={feedLang}
          onClose={() => setFeedLayout(false)}
          article={article}
          isLoading={isLoading}
          hasError={hasError}
        />
      )}
      <FeedContentSection
        active={activeView === HOME && !selectLanguage && !feedLayout}
        article={article}
        isLoading={isLoading}
        hasError={hasError}
        failedImages={failedImages}
        setFailedImages={setFailedImages}
        retry={retry}
        addToFavorites={handleAddFavorite}
        favorites={favorites}
        feedLanguageOptions={feedLanguageOptions}
        fullArticles={fullArticles}
        language={feedLang}
        onOpenArticle={handleLoadFullArticle}
        removeFromFavorites={handleRemoveFavorite}
        setFeedLang={setFeedLang}
        setSelectLanguage={setSelectLanguage}
        onOpenFeedLayout={() => setFeedLayout(true)}
        feedSettings={feedSettings}
        feedSectionOrder={feedSectionOrder}
      />
      {activeView === FAVORITES && (
        <FavoritesPage
          favorites={favorites}
          onSelect={handleFavoriteSelect}
          onRemove={handleRemoveFavorite}
          onAdd={handleAddFavorite}
          language={targetLang}
          loadFullArticle={handleLoadFullArticle}
        />
      )}
      {activeView === HISTORY && (
        <SearchHistory
          history={searchHistory}
          onSelect={handleHistorySelect}
          onClear={onClearSearchHistory}
          defaultOpen
        />
      )}
      {activeView === SEARCH && (
        <SearchResultsView
          inputText={inputText}
          resultPages={resultPages}
          initialResultPage={initialResultPage}
          isLoadingSearch={isLoadingSearch}
          searchRequest={searchRequest}
          dismissHint={dismissHint}
          hideInformationLabel={hideInformationLabel}
          addToFavorites={handleAddFavorite}
          removeFromFavorites={handleRemoveFavorite}
          favorites={favorites}
          loadFullArticle={handleLoadFullArticle}
          fullArticles={fullArticles}
          fetchNextResults={handleFetchNextResults}
        />
      )}
      {activeFullArticle && (
        <FullArticleView
          fullArticleState={activeFullArticleState}
          language={activeFullArticle.language}
          title={activeFullArticle.title}
          articleKey={activeFullArticle.key}
          scrollTop={activeFullArticle.scrollTop}
          canGoBack={fullArticleHistory.length > 1}
          onBack={handleBackFullArticle}
          onNavigateArticle={handleLoadFullArticle}
          onClose={handleCloseFullArticle}
          isSaved={favorites}
          addToFavorites={handleAddFavorite}
          removeFromFavorites={handleRemoveFavorite}
          wikipedia={getWikipediaName(activeFullArticle.language)}
          favorites={favorites}
          text={activeFullArticleState?.html
            ? extractTextFromHtml(activeFullArticleState.html, activeFullArticle.language.toLowerCase())
            : ""}
        />
      )}
      {isNextResultsOpen && (
        <NextResultsView
          visible={isNextResultsVisible}
          isLoading={isLoadingSearch}
          pageId={activeNextResultsId}
          page={activeNextResultPage}
          searchRequest={searchRequest}
          onPrevious={handlePreviousResults}
          onNext={handleFetchNextResults}
          onClose={handleCloseNextResults}
          dismissHint={dismissHint}
          addToFavorites={handleAddFavorite}
          removeFromFavorites={handleRemoveFavorite}
          favorites={favorites}
          loadFullArticle={handleLoadFullArticle}
          fullArticles={fullArticles}
        />
      )}
    </div>
  );
}
