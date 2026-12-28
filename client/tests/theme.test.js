import { describe, expect, it } from 'vitest';
import { theme } from '../theme.js';
import { buildPalette } from '../vite/palette.js';

function luminance(hex) {
  const [r, g, b] = [1, 3, 5]
    .map((start) => parseInt(hex.slice(start, start + 2), 16) / 255)
    .map((value) => (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(one, two) {
  const [light, dark] = [luminance(one), luminance(two)].sort((a, b) => b - a);
  return (light + 0.05) / (dark + 0.05);
}

const brands = [theme.brand, '#7a1f3d', '#0f766e', '#18181b', '#ff0000', '#00ff00', '#0000ff', '#ffff00', '#ff00ff', '#ffffff', '#000000'];

describe('buildPalette', () => {
  it.each(brands)('keeps text readable with %s as the brand', (brand) => {
    for (const accent of [theme.accent, '#000000', '#0000ff']) {
      const palette = buildPalette({ brand, accent });
      for (const shade of ['primary-600', 'primary-700', 'primary-800']) {
        expect(contrast('#ffffff', palette[shade])).toBeGreaterThan(4.5);
      }
      expect(contrast(palette['primary-600'], palette['primary-50'])).toBeGreaterThan(4.5);
      expect(contrast(palette['primary-700'], palette['primary-100'])).toBeGreaterThan(4.5);
      expect(contrast(palette['ink-950'], palette['highlight-400'])).toBeGreaterThan(7);
      expect(contrast(palette['highlight-400'], palette['primary-600'])).toBeGreaterThan(3);
      for (const [name, colour] of Object.entries(palette)) {
        if (name.startsWith('team-')) expect(contrast('#ffffff', colour)).toBeGreaterThan(4.5);
      }
    }
  });

  it('uses the chosen colours as they are when they are readable', () => {
    const palette = buildPalette({ brand: '#7a1f3d', accent: '#ffe066' });
    expect(palette['primary-600']).toBe('#7a1f3d');
    expect(palette['highlight-400']).toBe('#ffe066');
  });

  it('says what is wrong with a mistyped colour', () => {
    expect(() => buildPalette({ brand: 'maroon', accent: '#ffe066' })).toThrow('"maroon" is not a colour');
  });
});
