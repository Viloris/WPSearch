export const RANGE_MIN = 0;
export const RANGE_MAX = 10;

export const LAYOUT_RANGES = {
    fontSize: { min: 10, step: 1, unit: "px" },
    lineHeight: { min: 1.2, step: 0.08, unit: "×" },
    paragraphSpacing: { min: 0, step: 0.2, unit: "em" },
    letterSpacing: { min: -0.05, step: 0.01, unit: "em" }
};

export function getRangeValue(setting, position) {
    const { min, step } = LAYOUT_RANGES[setting];
    return Number((min + position * step).toFixed(2));
}

export function getRangePosition(setting, value) {
    const { min, step } = LAYOUT_RANGES[setting];
    return Math.round((value - min) / step);
}

export function formatRangeValue(setting, position) {
    return `${getRangeValue(setting, position)}${LAYOUT_RANGES[setting].unit}`;
}
