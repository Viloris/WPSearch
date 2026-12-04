import React from "react";
import ResultArea from "../../components/resultArea/ResultArea";
import { EmptySearchCard } from "./emptySearchCard";
import { LoadingCaption } from "./LoadingCaption";

export default function SearchResultsView({
  inputText, resultPages, initialResultPage, isLoadingSearch, searchRequest,
  dismissHint, hideInformationLabel, favorites, addToFavorites, removeFromFavorites,
  loadFullArticle, fullArticles, fetchNextResults
}) {
  if (inputText.trim() === "") return <EmptySearchCard />;
  if (!resultPages.length && !isLoadingSearch) return null;

  return (
    <div
      id="resultArea"
      className={isLoadingSearch && resultPages.length > 0 ? "isRefreshing" : ""}
      aria-busy={isLoadingSearch}
    >
      {initialResultPage && (
        <ResultArea
          dismissHint={dismissHint}
          results={initialResultPage.results}
          hideInformationLabel={hideInformationLabel}
          addToFavorites={addToFavorites}
          removeFromFavorites={removeFromFavorites}
          favorites={favorites}
          loadFullArticle={loadFullArticle}
          fullArticles={fullArticles}
          fetchNextResults={fetchNextResults}
          pageOffset={0}
          pageLimit={searchRequest?.initialLimit ?? 5}
        />
      )}
      {isLoadingSearch && <LoadingCaption />}
    </div>
  );
}
