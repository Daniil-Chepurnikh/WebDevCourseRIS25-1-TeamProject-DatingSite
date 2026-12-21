import { describe, expect, it } from "vitest";
import styles from "../styles.css?raw";

interface TokenBlock {
  conditions: Record<string, string>;
  declarations: Record<string, string>;
  order: number;
}

function parseHex(value: string): string | null {
  const hex = value.trim().replace("#", "");
  if (!/^[0-9a-f]{3}$|^[0-9a-f]{6}$/i.test(hex)) return null;
  return hex.length === 3
    ? hex
        .split("")
        .map((char) => char + char)
        .join("")
        .toLowerCase()
    : hex.toLowerCase();
}

function parseTokenBlocks(css: string): TokenBlock[] {
  const blocks: TokenBlock[] = [];
  const pattern = /:root((?:\[[^\]]+\])*)\s*\{([^}]*)\}/g;
  let order = 0;
  for (const match of css.matchAll(pattern)) {
    const conditions: Record<string, string> = {};
    for (const condition of match[1].matchAll(/\[data-([a-z-]+)="([^"]+)"\]/g)) {
      conditions[condition[1]] = condition[2];
    }
    const declarations: Record<string, string> = {};
    for (const line of match[2].replace(/\/\*[\s\S]*?\*\//g, "").split(";")) {
      const decl = /^\s*--([\w-]+)\s*:\s*(.+?)\s*$/.exec(line);
      if (decl) declarations[decl[1]] = decl[2];
    }
    blocks.push({ conditions, declarations, order: order++ });
  }
  return blocks;
}

function resolveTokens(
  blocks: TokenBlock[],
  state: Record<string, string>,
): Record<string, string> {
  const matching = blocks
    .filter((block) =>
      Object.entries(block.conditions).every(([key, value]) => state[key] === value),
    )
    .slice()
    .sort((a, b) => {
      const specificity = Object.keys(a.conditions).length - Object.keys(b.conditions).length;
      return specificity !== 0 ? specificity : a.order - b.order;
    });

  const tokens: Record<string, string> = {};
  for (const block of matching) {
    for (const [name, value] of Object.entries(block.declarations)) {
      const hex = parseHex(value);
      if (hex) tokens[name] = hex;
      else if (value === "transparent") tokens[name] = value;
    }
  }
  return tokens;
}

function luminance(hex: string): number {
  const value = parseHex(hex);
  if (!value) throw new Error(`Expected a hex color, got ${hex}`);
  const channels = [0, 2, 4].map((offset) => {
    const channel = Number.parseInt(value.slice(offset, offset + 2), 16) / 255;
    return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

function contrast(foreground: string, background: string): number {
  const first = luminance(foreground);
  const second = luminance(background);
  const lighter = Math.max(first, second);
  const darker = Math.min(first, second);
  return (lighter + 0.05) / (darker + 0.05);
}

const blocks = parseTokenBlocks(styles);
const states = ["light", "dark"].flatMap((theme) =>
  ["normal", "high"].flatMap((contrastMode) =>
    ["false", "true"].map((colorblind) => ({
      name: `${theme} / contrast:${contrastMode} / colorblind:${colorblind}`,
      state: {
        theme,
        contrast: contrastMode,
        colorblind,
        "low-vision": "false",
      },
    })),
  ),
);

const TEXT_PAIRS: Array<[string, string]> = [
  ["ink", "bg"],
  ["ink", "surface"],
  ["ink", "tint"],
  ["ink", "accent-soft"],
  ["ink", "field-bg"],
  ["muted", "bg"],
  ["muted", "surface"],
  ["muted", "tint"],
  ["muted", "accent-soft"],
  ["accent-text", "bg"],
  ["accent-text", "surface"],
  ["accent-text", "tint"],
  ["accent-text", "accent-soft"],
  ["accent-soft-text", "accent-soft"],
  ["accent-soft-text", "tint"],
  ["on-accent", "accent"],
  ["on-accent", "accent-hover"],
  ["on-gold", "gold"],
  ["danger-text", "surface"],
  ["danger-text", "bg"],
  ["danger-text", "tint"],
  ["overlay-ink", "overlay"],
  ["overlay-muted", "overlay"],
  ["tag-ink", "tag-bg"],
];

const NON_TEXT_PAIRS: Array<[string, string]> = [
  ["focus", "surface"],
  ["focus", "bg"],
  ["focus", "tint"],
  ["control-line", "surface"],
  ["control-line", "field-bg"],
  ["field-line", "field-bg"],
  ["field-line", "surface"],
  ["online-indicator", "surface"],
  ["online-indicator", "bg"],
  ["accent", "surface"],
  ["accent", "bg"],
  ["step-num", "surface"],
  ["avatar-ink", "avatar-1"],
  ["avatar-ink", "avatar-2"],
  ["avatar-ink", "avatar-3"],
  ["avatar-ink", "avatar-4"],
  ["avatar-ink", "avatar-5"],
];

describe("WCAG contrast across display modes", () => {
  it("parses all theme token blocks", () => {
    expect(blocks[0]?.declarations.bg).toBe("#fdf8f9");
    expect(styles.length).toBeGreaterThan(1000);
    expect(blocks.length).toBeGreaterThanOrEqual(6);
    expect(blocks.some((block) => block.conditions.contrast === "high")).toBe(true);
    expect(blocks.some((block) => block.conditions.theme === "dark")).toBe(true);
  });

  for (const { name, state } of states) {
    it(`meets AA contrast for ${name}`, () => {
      const tokens = resolveTokens(blocks, state);
      const failures: string[] = [];

      for (const [foreground, background] of TEXT_PAIRS) {
        const fg = tokens[foreground];
        const bg = tokens[background];
        if (!fg || !bg) {
          failures.push(`${foreground} on ${background}: missing token`);
          continue;
        }
        const ratio = contrast(fg, bg);
        if (ratio < 4.5) {
          failures.push(
            `${foreground} (${fg}) on ${background} (${bg}): ${ratio.toFixed(2)} < 4.5`,
          );
        }
      }

      for (const [foreground, background] of NON_TEXT_PAIRS) {
        const fg = tokens[foreground];
        const bg = tokens[background];
        if (!fg || !bg) {
          failures.push(`${foreground} on ${background}: missing token`);
          continue;
        }
        const ratio = contrast(fg, bg);
        if (ratio < 3) {
          failures.push(`${foreground} (${fg}) on ${background} (${bg}): ${ratio.toFixed(2)} < 3`);
        }
      }

      const chipBorder = tokens["chip-border"];
      if (chipBorder && chipBorder !== "transparent") {
        const ratio = contrast(chipBorder, tokens.surface);
        if (ratio < 3) {
          failures.push(`chip-border (${chipBorder}) on surface: ${ratio.toFixed(2)} < 3`);
        }
      }

      const onlineBorder = tokens["online-indicator-border"];
      const onlineIndicator = tokens["online-indicator"];
      if (onlineBorder && onlineIndicator) {
        const ratio = contrast(onlineBorder, onlineIndicator);
        if (ratio < 3) {
          failures.push(
            `online-indicator-border (${onlineBorder}) on online-indicator (${onlineIndicator}): ${ratio.toFixed(2)} < 3`,
          );
        }
      }

      expect(failures).toEqual([]);
    });
  }
});
