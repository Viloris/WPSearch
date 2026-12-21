import React from "react";
import log from "loglevel";
import { getLocaleMessage } from "../../../common/i18n";
import {
    formatRangeValue,
    getRangePosition,
    getRangeValue,
    LAYOUT_RANGES,
    RANGE_MAX,
    RANGE_MIN
} from "./layoutRangeValues";
import config from "./layoutConfig.json";

export const LAYOUT_STORAGE_KEY = "fullArticleLayoutSettings";
export const DEFAULT_LAYOUT_SETTINGS = Object.freeze({ ...config.DEFAULT_LAYOUT });

const { FONT_OPTIONS, THEME_OPTIONS } = config;
const isFontType = (value) => FONT_OPTIONS.some((option) => option.value === value);
const isTheme = (value) => ["light", "sepia", "dark"].includes(value);
const clampRangeValue = (value, fallback) => (
    Number.isInteger(value) && value >= RANGE_MIN && value <= RANGE_MAX ? value : fallback
);

export function normalizeLayoutSettings(parsed) {
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        return { ...DEFAULT_LAYOUT_SETTINGS };
    }

    return {
        fontSize: clampRangeValue(parsed.fontSize, DEFAULT_LAYOUT_SETTINGS.fontSize),
        fontType: isFontType(parsed.fontType) ? parsed.fontType : DEFAULT_LAYOUT_SETTINGS.fontType,
        lineHeight: clampRangeValue(parsed.lineHeight, DEFAULT_LAYOUT_SETTINGS.lineHeight),
        paragraphSpacing: clampRangeValue(parsed.paragraphSpacing, DEFAULT_LAYOUT_SETTINGS.paragraphSpacing),
        letterSpacing: clampRangeValue(parsed.letterSpacing, DEFAULT_LAYOUT_SETTINGS.letterSpacing),
        theme: isTheme(parsed.theme) ? parsed.theme : DEFAULT_LAYOUT_SETTINGS.theme
    };
}

export function getStoredLayoutSettings() {
    let storedSettings;
    try {
        storedSettings = localStorage.getItem(LAYOUT_STORAGE_KEY);
    } catch (error) {
        log.error("Could not read full article layout settings from localStorage", error);
        return { ...DEFAULT_LAYOUT_SETTINGS };
    }

    if (!storedSettings) return { ...DEFAULT_LAYOUT_SETTINGS };

    try {
        return normalizeLayoutSettings(JSON.parse(storedSettings));
    } catch (error) {
        log.error("Could not parse full article layout settings from localStorage", error);
        return { ...DEFAULT_LAYOUT_SETTINGS };
    }
}

function LayoutRange({ id, label, setting, value, onSettingChange }) {
    const defaultValue = DEFAULT_LAYOUT_SETTINGS[setting];
    const defaultText = formatRangeValue(setting, defaultValue);
    const defaultLabel = getLocaleMessage("readingLayoutDefaultValueLabel");
    const defaultPosition = (defaultValue - RANGE_MIN) / (RANGE_MAX - RANGE_MIN);
    const currentValue = formatRangeValue(setting, value);
    return (
        <div className="layoutSettings-range">
            <label htmlFor={id}>{label} ({currentValue})</label>
            <div className="layoutSettings-range-control" style={{ "--default-fraction": defaultPosition }}>
                <input
                    type="range"
                    id={id}
                    min={getRangeValue(setting, RANGE_MIN)}
                    max={getRangeValue(setting, RANGE_MAX)}
                    step={LAYOUT_RANGES[setting].step}
                    value={getRangeValue(setting, value)}
                    aria-valuetext={currentValue}
                    aria-description={`${defaultLabel}: ${defaultText}`}
                    onChange={(event) => onSettingChange(
                        setting,
                        getRangePosition(setting, Number(event.target.value))
                    )}
                />
            </div>
            <div
                className="layoutSettings-range-values"
                style={{ "--default-position": `${defaultPosition * 100}%` }}
                aria-hidden="true"
            >
                <span>{formatRangeValue(setting, RANGE_MIN)}</span>
                <span className="layoutSettings-range-default" title={defaultLabel}>{defaultText}</span>
                <span>{formatRangeValue(setting, RANGE_MAX)}</span>
            </div>
        </div>
    );
}

export function LayoutSettings({ settings, onSettingChange, onReset, onClose }) {
    return (
        <aside
            id="fullArticleLayoutSettings"
            className="layoutSettings"
            aria-label={getLocaleMessage("readingLayoutSettingsLabel")}
        >
            <div className="layoutSettings-header">
                <h3>{getLocaleMessage("readingLayoutLabel")}</h3>
                <button
                    type="button"
                    className="layoutSettings-close"
                    aria-label={getLocaleMessage("closeReadingLayoutSettingsLabel")}
                    title={getLocaleMessage("closeReadingLayoutSettingsLabel")}
                    onClick={onClose}
                >
                    ×
                </button>
            </div>
            <LayoutRange
                id="fullArticleFontSize"
                label={getLocaleMessage("fontSizeLabel")}
                setting="fontSize"
                value={settings.fontSize}
                onSettingChange={onSettingChange}
            />
            <span
                className="layoutSettings-label"
                id="fullArticleFontTypeLabel"
            >
                {getLocaleMessage("fontTypeLabel")}
            </span>
            <div
                aria-labelledby="fullArticleFontTypeLabel"
                className="layoutSettings-options"
                role="group"
            >
                {FONT_OPTIONS.map(({ label, labelKey, value }) => (
                    <button
                        key={value}
                        type="button"
                        className="layoutSettings-font"
                        style={{ fontFamily: value }}
                        aria-pressed={settings.fontType === value}
                        onClick={() => onSettingChange("fontType", value)}
                    >
                        {labelKey ? getLocaleMessage(labelKey) : label}
                    </button>
                ))}
            </div>
            <LayoutRange
                id="fullArticleLineHeight"
                label={getLocaleMessage("lineHeightLabel")}
                setting="lineHeight"
                value={settings.lineHeight}
                onSettingChange={onSettingChange}
            />
            <LayoutRange
                id="fullArticleParagraphSpacing"
                label={getLocaleMessage("paragraphSpacingLabel")}
                setting="paragraphSpacing"
                value={settings.paragraphSpacing}
                onSettingChange={onSettingChange}
            />
            <LayoutRange
                id="fullArticleLetterSpacing"
                label={getLocaleMessage("letterSpacingLabel")}
                setting="letterSpacing"
                value={settings.letterSpacing}
                onSettingChange={onSettingChange}
            />
            <span className="layoutSettings-label">{getLocaleMessage("themeLabel")}</span>
            <div
                className="layoutSettings-options"
                role="group"
                aria-label={getLocaleMessage("articleThemeLabel")}
            >
                {THEME_OPTIONS.map(([theme, labelKey]) => (
                    <button
                        key={theme}
                        type="button"
                        className={`layoutSettings-theme layoutSettings-theme--${theme}`}
                        aria-pressed={settings.theme === theme}
                        onClick={() => onSettingChange("theme", theme)}
                    >
                        {getLocaleMessage(labelKey)}
                    </button>
                ))}
            </div>
            <button type="button" className="layoutSettings-reset" onClick={onReset}>
                {getLocaleMessage("restoreArticleLayoutDefaultsLabel")}
            </button>
        </aside>
    );
}