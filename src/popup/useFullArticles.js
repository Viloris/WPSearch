import { useCallback, useEffect, useRef, useState } from "react";
import log from "loglevel";
import { fetchWikiFullArticle } from "../api/wikipediaApi";
import { getLocaleMessage } from "../common/i18n";
import { getWikipediaArticleUrl } from "../common/urlUtils";
import { getStoredFullArticleHistory } from "./popupStorage";

const logDir = "popup/PopupPage";

export const useFullArticles = () => {
  const [fullArticles, setFullArticles] = useState({});
  const fullArticlesRef = useRef({});
  const [fullArticleHistory, setFullArticleHistory] = useState(getStoredFullArticleHistory);
  const activeFullArticle = fullArticleHistory.at(-1) || null;
  const fullArticleToRestore = useRef(activeFullArticle);
  const activeFullArticleState = activeFullArticle ? fullArticles[activeFullArticle.key] : null;

  useEffect(() => {
    localStorage.setItem("fullArticleHistory", JSON.stringify(fullArticleHistory));
  }, [fullArticleHistory]);

  const handleLoadFullArticle = useCallback(async (language, title, currentScrollTop = 0) => {
    const key = JSON.stringify([language, title]);
    const url = `${getWikipediaArticleUrl(language)}${encodeURIComponent(title.replace(/ /g, "_"))}`;
    setFullArticleHistory((current) => {
      if (current.at(-1)?.key === key) return current;
      const previous = current.map((article, index) =>
        index === current.length - 1 ? { ...article, scrollTop: currentScrollTop } : article
      );
      return [...previous, { key, language, title, scrollTop: 0 }];
    });

    if (fullArticlesRef.current[key]?.html || fullArticlesRef.current[key]?.isLoading) return;

    const loadingState = { isLoading: true, url };
    fullArticlesRef.current = { ...fullArticlesRef.current, [key]: loadingState };
    setFullArticles((current) => ({ ...current, [key]: loadingState }));
    try {
      const html = await fetchWikiFullArticle(language, title);
      const articleState = { html, url };
      fullArticlesRef.current = { ...fullArticlesRef.current, [key]: articleState };
      setFullArticles((current) => ({ ...current, [key]: articleState }));
    } catch (error) {
      log.error(logDir, `Failed to load full article "${title}" (${language})`, error);
      const articleState = { error: getLocaleMessage("unknownError"), url };
      fullArticlesRef.current = { ...fullArticlesRef.current, [key]: articleState };
      setFullArticles((current) => ({ ...current, [key]: articleState }));
    }
  }, []);

  const handleBackFullArticle = useCallback(() => {
    setFullArticleHistory((current) => current.length > 1 ? current.slice(0, -1) : current);
  }, []);

  const resetFullArticleHistory = useCallback(() => setFullArticleHistory([]), []);
  const handleCloseFullArticle = useCallback(() => {
    setFullArticleHistory([]);
    localStorage.removeItem("fullArticleHistory");
  }, []);

  return {
    fullArticles, fullArticleHistory, activeFullArticle, activeFullArticleState,
    fullArticleToRestore, handleLoadFullArticle, handleBackFullArticle,
    handleCloseFullArticle, resetFullArticleHistory
  };
};
