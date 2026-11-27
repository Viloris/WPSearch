import React from "react";
import AddIcon from "../../icons/full-article-bookmark-filled.svg"
import BlankIcon from "../../icons/full-article-bookmark-blank.svg"
import { getLocaleMessage } from "../../common/i18n";

/**
 *
 * @description Component to display a button that adds the given text to favorites
 * @param {string} text
 * @param {Function} addToFavorites
 * @returns {JSX.Element} Button that adds the given text to favorites
 */
export default function AddToFavoritesButton({
  className,
  text,
  addToFavorites,
  removeFromFavorites,
  wikipedia,
  title,
  url,
  savedFavorite,
  getMessage = getLocaleMessage
}) {
  const isSaved = Boolean(savedFavorite);
  const buttonClassName = [
    className,
    isSaved && "resultFooterButton--saved"
  ].filter(Boolean).join(" ");

  const handleToggleFavorite = () => {
    if (isSaved) {
      removeFromFavorites(savedFavorite.summary);
    } else {
      addToFavorites(text, wikipedia, title, url);
    }
  };

  const favoriteButtonLabel = getMessage(isSaved ? "addedToFavoritesLabel" : "addToFavoritesLabel");
  const favoriteIcon = isSaved ?
    <AddIcon className="resultFooterButtonIcon" /> :
    <BlankIcon className="resultFooterButtonIcon" />;

  return (
    <button
      type="button"
      className={buttonClassName}
      onClick={handleToggleFavorite}
    >
      {favoriteIcon}
      {favoriteButtonLabel}
    </button>
  );
}
