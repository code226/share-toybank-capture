import { describe, it, expect } from 'vitest';
import {
  DEFAULT_FONT_SCALE,
  FONT_SCALES,
  resolveFontScale,
  getFontScaleOption,
  getFontScalePercent,
  stepFontScale,
  canDecreaseFontScale,
  canIncreaseFontScale,
  isDefaultFontScale
} from '../../src/fontScale.js';

describe('Unit: font-size scale helpers', () => {
  it('resolves valid scale IDs and falls back to default for missing or invalid values', () => {
    for (const preset of FONT_SCALES) {
      expect(resolveFontScale(preset.id)).toBe(preset.id);
    }
    expect(resolveFontScale(null)).toBe(DEFAULT_FONT_SCALE);
    expect(resolveFontScale(undefined)).toBe(DEFAULT_FONT_SCALE);
    expect(resolveFontScale('')).toBe(DEFAULT_FONT_SCALE);
    expect(resolveFontScale('huge')).toBe(DEFAULT_FONT_SCALE);
  });

  it('returns matching percentage and metadata for each preset', () => {
    expect(getFontScalePercent('sm')).toBe('87.5%');
    expect(getFontScalePercent('md')).toBe('100%');
    expect(getFontScalePercent('lg')).toBe('112.5%');
    expect(getFontScalePercent('xl')).toBe('125%');
    expect(getFontScaleOption('invalid')).toEqual({
      id: 'md',
      label: 'Default',
      percent: '100%'
    });
  });

  it('steps up and down cleanly and clamps at minimum and maximum bounds', () => {
    expect(stepFontScale('md', 1)).toBe('lg');
    expect(stepFontScale('lg', 1)).toBe('xl');
    expect(stepFontScale('xl', 1)).toBe('xl');
    expect(stepFontScale('md', -1)).toBe('sm');
    expect(stepFontScale('sm', -1)).toBe('sm');
  });

  it('reports boundary and default states accurately', () => {
    expect(canDecreaseFontScale('sm')).toBe(false);
    expect(canIncreaseFontScale('sm')).toBe(true);
    expect(isDefaultFontScale('sm')).toBe(false);

    expect(canDecreaseFontScale('md')).toBe(true);
    expect(canIncreaseFontScale('md')).toBe(true);
    expect(isDefaultFontScale('md')).toBe(true);

    expect(canDecreaseFontScale('xl')).toBe(true);
    expect(canIncreaseFontScale('xl')).toBe(false);
    expect(isDefaultFontScale('xl')).toBe(false);
  });
});
