import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { contrastRatio } from "./contrast";
import {
  deriveTheme,
  DEFAULT_CUSTOM_COLOR,
  normalizeHex,
  readable,
  TEXT_PAIRS,
  UI_PAIRS,
  wasAdjusted,
} from "./custom";
import { FIXED_THEME_IDS, THEME_IDS, THEMES, themeStylesheet } from "./tokens";

// WCAG 2.2 AA: 4.5:1 for normal text, 3:1 for UI parts like focus rings.
// The high-contrast theme aims for AAA text (7:1).
describe.each(FIXED_THEME_IDS)("theme %s", (id) => {
  const theme = THEMES[id];
  const boost = id === "high-contrast" ? 7 / 4.5 : 1;

  it.each(TEXT_PAIRS)("%s on %s has enough contrast for text", (fg, bg, minimum) => {
    expect(contrastRatio(theme[fg], theme[bg])).toBeGreaterThanOrEqual(minimum * boost);
  });

  it.each(UI_PAIRS)("%s on %s has enough contrast for UI", (fg, bg, minimum) => {
    expect(contrastRatio(theme[fg], theme[bg])).toBeGreaterThanOrEqual(minimum);
  });
});

describe("custom theme", () => {
  const hexColor = fc
    .tuple(fc.nat(255), fc.nat(255), fc.nat(255))
    .map(([r, g, b]) => `#${[r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("")}`);

  it("is readable for any base color at all", () => {
    fc.assert(
      fc.property(hexColor, (color) => readable(deriveTheme(color).tokens)),
      {
        numRuns: 2000,
      },
    );
  });

  it("is readable at the hardest colors (the middle grays and pure colors)", () => {
    for (const color of ["#777777", "#808080", "#959595", "#ff0000", "#00ff00", "#0000ff"]) {
      expect(readable(deriveTheme(color).tokens)).toBe(true);
    }
  });

  it("keeps a dark or light color as picked", () => {
    expect(deriveTheme("#3b1f5c").tokens.bg).toBe("#3b1f5c");
    expect(deriveTheme("#f0e6d2").tokens.bg).toBe("#f0e6d2");
    expect(wasAdjusted("#3b1f5c")).toBe(false);
    expect(wasAdjusted("#808080")).toBe(true);
  });

  it("reads hex codes the way people type them", () => {
    expect(normalizeHex("#ABCDEF")).toBe("#abcdef");
    expect(normalizeHex("abcdef")).toBe("#abcdef");
    expect(normalizeHex(" #abc ")).toBe("#aabbcc");
    expect(normalizeHex("#abcd")).toBeNull();
    expect(normalizeHex("red")).toBeNull();
    expect(deriveTheme("not a color").tokens.bg).toBe(DEFAULT_CUSTOM_COLOR);
  });
});

describe("themeStylesheet", () => {
  it("defines every token for every fixed theme", () => {
    const css = themeStylesheet();
    for (const id of FIXED_THEME_IDS) {
      expect(css).toContain(`[data-theme="${id}"]`);
    }
    expect(css.match(/--sp-accent:/g)).toHaveLength(FIXED_THEME_IDS.length);
    expect(css.match(/--sp-glass:/g)).toHaveLength(FIXED_THEME_IDS.length);
    expect(THEME_IDS).toContain("custom");
  });
});

describe("contrastRatio", () => {
  it("matches known WCAG values", () => {
    expect(contrastRatio("#000000", "#ffffff")).toBeCloseTo(21, 5);
    expect(contrastRatio("#ffffff", "#ffffff")).toBeCloseTo(1, 5);
    expect(contrastRatio("#767676", "#ffffff")).toBeCloseTo(4.54, 2);
  });
});
