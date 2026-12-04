import React from "react";
import ResultArea from "../../components/resultArea/ResultArea";
import { LoadingCaption } from "./LoadingCaption";
import NextResults from "./NextResults";

export default function NextResultsView({
  visible, isLoading, pageId, page, searchRequest, onPrevious, onNext, onClose,
  dismissHint, favorites, addToFavorites, removeFromFavorites, loadFullArticle, fullArticles
}) {
  return (
    <NextResults
      visible={visible}
      isLoading={isLoading}
      pageId={pageId}
      rangeStart={(page?.offset ?? searchRequest?.offset ?? 0) + 1}
      rangeEnd={page
        ? page.offset + page.results.length
        : (searchRequest?.offset ?? 0) + (searchRequest?.limit ?? 0)}
      canGoPrevious={(page?.offset ?? searchRequest?.offset ?? 0) > 0}
      canGoNext={Boolean(page)}
      onPrevious={() => onPrevious(page)}
      onNext={() => page && onNext(page.language, 10, page.offset, page.limit)}
      onClose={onClose}
    >
      {page ? (
        <ResultArea
          dismissHint={dismissHint}
          results={page.results}
          hideInformationLabel
          addToFavorites={addToFavorites}
          removeFromFavorites={removeFromFavorites}
          favorites={favorites}
          loadFullArticle={loadFullArticle}
          fullArticles={fullArticles}
          pageOffset={page.offset}
          pageLimit={page.limit}
        />
      ) : (
        <LoadingCaption />
      )}
    </NextResults>
  );
}
