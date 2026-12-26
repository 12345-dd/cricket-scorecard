import { buildPalette } from './palette.js';

const icon = (palette) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="16" fill="${palette['primary-600']}"/><path d="M11 12v12M16 12v12M21 12v12" stroke="#fff" stroke-width="2.5" stroke-linecap="round"/><path d="M10 8.5h5M17 8.5h5" stroke="${palette['highlight-400']}" stroke-width="2" stroke-linecap="round"/></svg>`;

// Puts the colours from theme.js into the page: as CSS variables (read by index.css),
// the phone browser's bar colour, and the tab icon.
export function themePlugin(theme) {
  const palette = buildPalette(theme);
  const variables = Object.entries(palette).map(([name, colour]) => `--${name}:${colour}`);

  return {
    name: 'app-theme',
    transformIndexHtml: () => [
      { tag: 'style', children: `:root{${variables.join(';')}}`, injectTo: 'head' },
      { tag: 'meta', attrs: { name: 'theme-color', content: palette['primary-600'] }, injectTo: 'head' },
      {
        tag: 'link',
        attrs: { rel: 'icon', type: 'image/svg+xml', href: `data:image/svg+xml,${encodeURIComponent(icon(palette))}` },
        injectTo: 'head',
      },
    ],
  };
}
