export const FONT_SCALE_STORAGE_KEY = 'share_toybank_font_scale_v1';
export const DEFAULT_FONT_SCALE = 'md';

export const FONT_SCALES = [
  { id: 'sm', label: 'Small', percent: '87.5%' },
  { id: 'md', label: 'Default', percent: '100%' },
  { id: 'lg', label: 'Large', percent: '112.5%' },
  { id: 'xl', label: 'Extra large', percent: '125%' }
];

const SCALE_IDS = FONT_SCALES.map((s) => s.id);

export function resolveFontScale(value) {
  return SCALE_IDS.includes(value) ? value : DEFAULT_FONT_SCALE;
}

export function getFontScaleOption(id) {
  const safeId = resolveFontScale(id);
  return FONT_SCALES.find((s) => s.id === safeId) || FONT_SCALES[1];
}

export function getFontScalePercent(id) {
  return getFontScaleOption(id).percent;
}

export function stepFontScale(currentId, delta) {
  const currentIdx = SCALE_IDS.indexOf(resolveFontScale(currentId));
  const nextIdx = Math.min(SCALE_IDS.length - 1, Math.max(0, currentIdx + delta));
  return SCALE_IDS[nextIdx];
}

export function canDecreaseFontScale(id) {
  return SCALE_IDS.indexOf(resolveFontScale(id)) > 0;
}

export function canIncreaseFontScale(id) {
  return SCALE_IDS.indexOf(resolveFontScale(id)) < SCALE_IDS.length - 1;
}

export function isDefaultFontScale(id) {
  return resolveFontScale(id) === DEFAULT_FONT_SCALE;
}
