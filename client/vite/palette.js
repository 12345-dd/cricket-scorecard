// Works out every shade from the two colours in theme.js.
// Uses OKLCH, where equal lightness looks equally light in any hue, so any brand colour gives readable text.

const toLinear = (value) => (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
const toGamma = (value) => (value <= 0.0031308 ? value * 12.92 : 1.055 * value ** (1 / 2.4) - 0.055);

function parseHex(hex) {
  if (!/^#[0-9a-f]{6}$/i.test(hex)) throw new Error(`theme.js: "${hex}" is not a colour like #7a1f3d`);
  return [1, 3, 5].map((start) => toLinear(parseInt(hex.slice(start, start + 2), 16) / 255));
}

function toOklch(hex) {
  const [r, g, b] = parseHex(hex);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const a = 1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s;
  const bAxis = 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s;
  return {
    lightness: 0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s,
    chroma: Math.hypot(a, bAxis),
    hue: Math.atan2(bAxis, a),
  };
}

function toLinearRgb(lightness, chroma, hue) {
  const a = chroma * Math.cos(hue);
  const b = chroma * Math.sin(hue);
  const l = (lightness + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (lightness - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (lightness - 0.0894841775 * a - 1.2914855480 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s,
  ];
}

// Fades the colour until a screen can show it.
function toHex(lightness, chroma, hue) {
  let rgb = toLinearRgb(lightness, chroma, hue);
  while (chroma > 0 && rgb.some((value) => value < -0.0005 || value > 1.0005)) {
    chroma = Math.max(0, chroma - 0.002);
    rgb = toLinearRgb(lightness, chroma, hue);
  }
  const channel = (value) => Math.round(toGamma(Math.min(1, Math.max(0, value))) * 255);
  return `#${rgb.map((value) => channel(value).toString(16).padStart(2, '0')).join('')}`;
}

const LIGHTEST_BRAND = 0.48;
const DARKEST_ACCENT = 0.86;
const TEAM_COLOURS = 8;

// Colours for team crests, spread evenly around the wheel from the brand colour. All carry white text.
function teamColours(hue) {
  const shades = Array.from({ length: TEAM_COLOURS }, (_, index) => {
    const own = hue + (index * 2 * Math.PI) / TEAM_COLOURS;
    return [[`team-${index + 1}`, toHex(0.49, 0.16, own)], [`team-${index + 1}-deep`, toHex(0.37, 0.12, own)]];
  });
  return Object.fromEntries(shades.flat());
}

// The two lines of a chart on a dark panel: accent, and a lighter brand. They always differ, also for colour-blind people.
const CHART_APART = (100 * Math.PI) / 180;
function chartColours(main, light) {
  const apart = Math.abs(Math.atan2(Math.sin(main.hue - light.hue), Math.cos(main.hue - light.hue)));
  return { 'chart-1': toHex(0.69, 0.15, light.hue), 'chart-2': toHex(0.63, 0.16, apart < CHART_APART ? light.hue + Math.PI : main.hue) };
}

export function buildPalette({ brand, accent }) {
  const main = toOklch(brand);
  const light = toOklch(accent);
  const base = Math.min(main.lightness, LIGHTEST_BRAND);
  const glow = Math.max(light.lightness, DARKEST_ACCENT);
  const shade = (lightness, chroma = main.chroma) => toHex(Math.max(0.1, lightness), Math.min(chroma, main.chroma), main.hue);

  return {
    'primary-50': shade(0.975, 0.013),
    'primary-100': shade(0.94, 0.03),
    'primary-200': shade(0.85, 0.06),
    'primary-500': shade(base + 0.12),
    'primary-600': shade(base),
    'primary-700': shade(base - 0.06),
    'primary-800': shade(base - 0.13),
    'ink-900': shade(0.31, 0.02),
    'ink-950': shade(0.21, 0.015),
    'highlight-300': toHex(Math.min(0.97, glow + 0.03), light.chroma * 0.75, light.hue),
    'highlight-400': toHex(glow, light.chroma, light.hue),
    surface: shade(0.962, 0.009),
    ...chartColours(main, light),
    ...teamColours(main.hue),
  };
}
