import { normalizeString } from "../../../common/textUtils";

export function getFeaturedArticleStructure(article) {
    const imageOfDay = article?.imageOfDay;
    const hasFeaturedArticle = Boolean(article?.articleUrl);
    const didYouKnow = Array.isArray(article?.didYouKnow) ? article.didYouKnow : [];
    const news = Array.isArray(article?.news) ? article.news : [];
    const onThisDay = Array.isArray(article?.onThisDay) ? article.onThisDay : [];
    const trendingArticleData = article?.trendingArticle;
    const sameTrendingArticle = Boolean(
        (article?.articleUrl && trendingArticleData?.articleUrl === article.articleUrl) ||
        (article?.title && trendingArticleData?.title &&
            normalizeString(article.title) ===
            normalizeString(trendingArticleData.title))
    );
    const trendingArticle = sameTrendingArticle ? null : trendingArticleData;
    const mostReadArticles = Array.isArray(article?.mostReadArticles)
        ? article.mostReadArticles
        : [];
    const hasSupplementaryContent = Boolean(
        imageOfDay || trendingArticle || mostReadArticles.length ||
        didYouKnow.length || news.length || onThisDay.length
    );

    return {
        imageOfDay,
        hasFeaturedArticle,
        didYouKnow,
        news,
        onThisDay,
        trendingArticle,
        mostReadArticles,
        hasSupplementaryContent
    };
}

export function getFeedSectionAvailability(article) {
    const { imageOfDay, hasFeaturedArticle, didYouKnow, news, onThisDay, trendingArticle, mostReadArticles } =
        getFeaturedArticleStructure(article);

    return {
        featured: hasFeaturedArticle,
        trending: Boolean(trendingArticle),
        dailyDidYouKnow: didYouKnow.length > 0,
        dailyNews: news.length > 0,
        dailyOnThisDay: onThisDay.length > 0,
        imageOfDay: Boolean(imageOfDay),
        dailyMostRead: mostReadArticles.length > 0
    };
}