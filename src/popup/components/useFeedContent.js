import { useEffect, useState } from "react";
import log from "loglevel";
import { fetchDailyFeaturedArticle } from "../../api/wikipediaApi";

const logDir = "popup/FeaturedArticle";

export function useFeedContent({ active, language }) {
    const [result, setResult] = useState(null);
    const [imageFailures, setImageFailures] = useState(null);
    const currentResult = result?.language === language ? result : null;
    const failedImages = imageFailures?.language === language ? imageFailures.images : {};
    const setFailedImages = (update) => {
        setImageFailures((current) => ({
            language,
            images: typeof update === "function"
                ? update(current?.language === language ? current.images : {})
                : update
        }));
    };

    useEffect(() => {
        if (!active || !language || currentResult) return undefined;

        const controller = new AbortController();

        const loadArticle = async () => {
            try {
                const featuredArticle = await fetchDailyFeaturedArticle(language, controller.signal);
                if (!controller.signal.aborted) {
                    setResult({ language, article: featuredArticle, hasError: false });
                }
            } catch (error) {
                if (!controller.signal.aborted) {
                    log.error(logDir, "Failed to load daily featured article", error);
                    setResult({ language, article: null, hasError: true });
                }
            }
        };

        void loadArticle();
        return () => controller.abort();
    }, [active, currentResult, language]);

    const retry = () => {
        setResult(null);
        setImageFailures(null);
    };

    return {
        article: currentResult?.article ?? null,
        isLoading: Boolean(active && language && !currentResult),
        hasError: currentResult?.hasError ?? false,
        failedImages,
        setFailedImages,
        retry
    };
}