import React from "react";
import { BackButton } from "./BackButton";
import { ArticleTitle } from "./ArticleTitle";
import { DownloadButton, ShareButton } from "../../../components/actionButtons/MediaButtons";
import { FullArticleFavoriteButton } from "../../../components/actionButtons/FullArticleFavoriteButton";
import { CloseButton } from "../../../components/actionButtons/CloseButton";
import "../../../styles/articleReaderActions.scss";
import { findFavorite } from "../../../common/favorites";
import { LayoutSettingsButton } from "../../../components/actionButtons/LayoutSettingsButton";
import { ExpandViewButton } from "../../../components/actionButtons/ExpandViewButton";

export function ArticleHeader({
    addToFavorites,
    canGoBack,
    expanded,
    favorites,
    fullArticleState,
    language,
    layoutSettingsVisible,
    onBack,
    onClose,
    onToggleExpanded,
    removeFromFavorites,
    setLayoutSettingsVisible,
    theme,
    text,
    title,
    wikipedia,
    url
}) {
    const canSave = typeof text === "string" && text.trim().length > 0;
    const savedFavorite = findFavorite(favorites, { summary: text, wikipedia, title, url });
    const handleToggleFavorite = () => {
        if (!canSave) return;

        if (savedFavorite) {
            removeFromFavorites(savedFavorite.summary);
        } else {
            addToFavorites(text, wikipedia, title, url);
        }
    };
    return (
        <header className="fullArticleView-header" data-theme={theme}>
            <div className="fullArticleView-header-controls">
                <div className="articleReaderActions">
                    {canGoBack && (
                        <BackButton
                            canGoBack={canGoBack}
                            onBack={onBack}
                        />
                    )}
                </div>
                <div className="articleReaderActions">
                    {!layoutSettingsVisible && (
                        <ExpandViewButton expanded={expanded} onToggle={onToggleExpanded} />
                    )}
                    <LayoutSettingsButton
                        layoutSettingsVisible={layoutSettingsVisible}
                        setLayoutSettingsVisible={setLayoutSettingsVisible}
                    />
                    <DownloadButton
                        iconOnly
                        disabled={!canSave}
                        summary={text}
                        title={title}
                        url={url}
                    />
                    <ShareButton
                        iconOnly
                        summary={text}
                        title={title}
                        url={url}
                    />
                    <FullArticleFavoriteButton
                        disabled={!canSave}
                        handleToggleFavorite={handleToggleFavorite}
                        isSaved={Boolean(savedFavorite)}
                    />
                    <CloseButton
                        onClose={onClose}
                    />
                </div>
            </div>
            <ArticleTitle
                fullArticleState={fullArticleState}
                language={language}
                title={title}
            />
        </header>
    )
}