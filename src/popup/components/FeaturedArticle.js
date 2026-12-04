import React from "react";
import log from "loglevel";
import "../styles/FeaturedArticle.scss";
import { MostReadArticleSection } from "./featuredArticle/mostReadArticleSection";
import { PictureOfTheDaySection } from "./featuredArticle/PictureOfTheDaySection";
import { TrendingArticleSection } from "./featuredArticle/TrendingArticleSection";
import { OnThisDaySection } from "./featuredArticle/OnThisDaySection";
import { NewsSection } from "./featuredArticle/NewsSection";
import { DidYouKnowSection } from "./featuredArticle/DidYouKnowSection";
import { ErrorMessage } from "./featuredArticle/Alerts";
import { ArticleHeader, ArticleLabel } from "./featuredArticle/Labels";
import { renderArticleCard } from "./featuredArticle/ArticleCard";
import CONFIG from "../../config.json"
import { getFeedSectionLanguage, getFeedSectionMessage } from "./featuredArticle/feedSectionMessages";
import { getFeaturedArticleStructure } from "./featuredArticle/featuredArticleUtils";

const { ARTICLE_PATH, protocolHttps, WIKIPEDIA_DOMAIN } = CONFIG;

const logDir = "popup/FeaturedArticle";

export default function FeedContentSection({
  article,
  isLoading,
  hasError,
  failedImages,
  retry,
  onOpenArticle,
  language,
  removeFromFavorites,
  feedSettings,
  feedSectionOrder,
  setFailedImages,
  addToFavorites,
  favorites,
  fullArticles,
  feedLanguageOptions,
  setFeedLang,
  setSelectLanguage,
  onOpenFeedLayout,
  active
}) {
  const handleArticleLinkClick = (event) => {
    const anchor = event.target.closest("a[href]");
    if (!anchor) return;

    const articleUrl = new URL(anchor.href);
    const languageCode = language.toLowerCase();

    if (
      articleUrl.protocol !== protocolHttps ||
      articleUrl.hostname !== `${languageCode}${WIKIPEDIA_DOMAIN}` ||
      !articleUrl.pathname.startsWith(ARTICLE_PATH)
    ) {
      return;
    }

    const encodedTitle = articleUrl.pathname.slice(ARTICLE_PATH.length);
    let title;
    try {
      title = decodeURIComponent(encodedTitle).replace(/_/g, " ");
    } catch (error) {
      log.warn(logDir, "Ignored invalid article link in featured article", error);
      return;
    }

    if (!title) return;
    event.preventDefault();
    onOpenArticle(languageCode, title);
  };

  const featuredArticleStructure = getFeaturedArticleStructure(article);
  const {
    imageOfDay,
    hasFeaturedArticle,
    didYouKnow,
    news,
    onThisDay,
    trendingArticle,
    mostReadArticles,
    hasSupplementaryContent
  } = featuredArticleStructure;

  function createArticleCard(articleToRender = article) {
    return renderArticleCard(
      articleToRender,
      failedImages,
      setFailedImages,
      handleArticleLinkClick,
      addToFavorites,
      removeFromFavorites,
      favorites,
      onOpenArticle,
      fullArticles,
      language
    );
  }

  const sectionLanguage = getFeedSectionLanguage(language);
  const sections = {
    featured: feedSettings.featured && hasFeaturedArticle && (
      <>
        <h3 className="featuredArticleSectionTitle" lang={sectionLanguage}>
          {getFeedSectionMessage(language, "featuredArticleLabel")}
        </h3>
        {createArticleCard()}
      </>
    ),
    dailyDidYouKnow: feedSettings.dailyDidYouKnow && didYouKnow.length > 0 && (
      <DidYouKnowSection
        didYouKnow={didYouKnow}
        handleArticleLinkClick={handleArticleLinkClick}
        language={language}
      />
    ),
    dailyNews: feedSettings.dailyNews && news.length > 0 && (
      <NewsSection
        news={news}
        handleArticleLinkClick={handleArticleLinkClick}
        language={language}
      />
    ),
    dailyOnThisDay: feedSettings.dailyOnThisDay && onThisDay.length > 0 && (
      <OnThisDaySection
        onThisDay={onThisDay}
        handleArticleLinkClick={handleArticleLinkClick}
        language={language}
      />
    ),
    trending: feedSettings.trending && trendingArticle && (
      <TrendingArticleSection
        renderArticleCard={createArticleCard}
        trendingArticle={trendingArticle}
        language={language}
      />
    ),
    imageOfDay: feedSettings.imageOfDay && imageOfDay && (
      <PictureOfTheDaySection
        imageOfDay={imageOfDay}
        failedImages={failedImages}
        setFailedImages={setFailedImages}
        retry={retry}
        language={language}
      />
    ),
    dailyMostRead: feedSettings.dailyMostRead && mostReadArticles.length > 0 && (
      <MostReadArticleSection
        article={article}
        handleArticleLinkClick={handleArticleLinkClick}
        mostReadArticles={mostReadArticles}
        language={language}
      />
    )
  };
  return (
    <section className="featuredArticle" hidden={!active}>
      {language && (
        <ArticleHeader
          language={language}
          feedLanguageOptions={feedLanguageOptions}
          setFeedLang={setFeedLang}
          setSelectLanguage={setSelectLanguage}
          onOpenFeedLayout={onOpenFeedLayout}
        />
      )}
      {isLoading && (
        <ArticleLabel
          hasFeaturedArticle={hasFeaturedArticle}
          article={article}
          language={language}
        />
      )}
      {hasError && (
        <ErrorMessage retry={retry} language={language} />
      )}
      {article && !hasFeaturedArticle && !hasSupplementaryContent && (
        <ErrorMessage retry={retry} language={language} />
      )}
      {feedSectionOrder.map((key) => sections[key] && (
        <React.Fragment key={key}>{sections[key]}</React.Fragment>
      ))}
    </section>
  );
}
