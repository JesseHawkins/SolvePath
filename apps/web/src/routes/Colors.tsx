/**
 * Colors and wallpaper (M8.5): pick a theme or your own color, and a wallpaper. Every
 * choice shows a small preview, and is saved on this device.
 */
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { GuideLink } from "../guide/GuideLink";
import { useWallpaperStyle } from "../components/Wallpaper";
import { resolveTheme, useAppearance } from "../theme/appearance";
import { normalizeHex, wasAdjusted } from "../theme/custom";
import { RAINBOW_WASH, THEME_IDS, type ThemeId } from "../theme/tokens";
import { WALLPAPER_IDS, type WallpaperId } from "../theme/wallpapers";

function ThemeSwatch({ id }: { id: ThemeId }) {
  const customColor = useAppearance((s) => s.customColor);
  const { tokens } = resolveTheme(id, customColor);
  // A tiny page in that theme: the background, a card, a line of text, and a button.
  return (
    <span
      aria-hidden="true"
      className="relative block h-16 w-24 shrink-0 overflow-hidden rounded-lg"
      style={{
        backgroundColor: tokens.bg,
        backgroundImage: id === "rainbow" ? RAINBOW_WASH : "none",
        boxShadow: `inset 0 0 0 1px ${tokens.border}`,
      }}
    >
      <span
        className="absolute inset-x-2 top-2 bottom-2 rounded-md"
        style={{ backgroundColor: tokens.surface }}
      />
      <span
        className="absolute top-4 left-4 h-1.5 w-10 rounded-full"
        style={{ backgroundColor: tokens.text }}
      />
      <span
        className="absolute top-7 left-4 h-1.5 w-7 rounded-full"
        style={{ backgroundColor: tokens.muted }}
      />
      <span
        className="absolute bottom-4 left-4 h-3 w-9 rounded"
        style={{ backgroundColor: tokens.accent }}
      />
    </span>
  );
}

function WallpaperTile({
  id,
  chosen,
  onPick,
}: {
  id: WallpaperId;
  chosen: boolean;
  onPick: () => void;
}) {
  const { t } = useTranslation();
  const style = useWallpaperStyle(id);
  return (
    <button
      type="button"
      role="radio"
      aria-checked={chosen}
      onClick={onPick}
      data-testid="wallpaper-choice"
      className={`sp-card flex flex-col gap-2 p-2 text-left ${chosen ? "sp-picked" : "hover:border-accent"}`}
    >
      <span aria-hidden="true" className="block h-24 rounded-xl bg-bg" style={style} />
      <span className="px-1 pb-1 font-semibold">{t(`appearance.wallpapers.${id}`)}</span>
    </button>
  );
}

export function Colors() {
  const { t } = useTranslation();
  const theme = useAppearance((s) => s.theme);
  const customColor = useAppearance((s) => s.customColor);
  const wallpaper = useAppearance((s) => s.wallpaper);
  const { setTheme, setCustomColor, setWallpaper, shuffle } = useAppearance.getState();
  // What's typed in the hex box (it may be half typed); the color changes once it's a color.
  const [typed, setTyped] = useState<string | null>(null);
  const hexText = typed ?? customColor;
  const badHex = typed !== null && typed.trim() !== "" && normalizeHex(typed) === null;

  return (
    <section aria-labelledby="colors-heading" className="flex flex-col gap-8">
      <div className="flex flex-col gap-2">
        <h1 id="colors-heading" className="sp-title">
          <GuideLink anchor="feature.colors">{t("appearance.title")}</GuideLink>
        </h1>
        <p className="text-lg text-muted">{t("appearance.intro")}</p>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-8 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)]">
        <section aria-labelledby="theme-heading" className="flex flex-col gap-4">
          <h2 id="theme-heading" className="text-2xl font-bold">
            <GuideLink anchor="settings.appearance.theme">{t("theme.label")}</GuideLink>
          </h2>
          <div
            role="radiogroup"
            aria-labelledby="theme-heading"
            className="grid grid-cols-1 gap-3 sm:grid-cols-2"
          >
            {THEME_IDS.map((id) => (
              <button
                key={id}
                type="button"
                role="radio"
                aria-checked={theme === id}
                onClick={() => setTheme(id)}
                data-testid="theme-choice"
                data-theme-id={id}
                className={`sp-card flex items-center gap-4 p-3 text-left ${
                  theme === id ? "sp-picked" : "hover:border-accent"
                }`}
              >
                <ThemeSwatch id={id} />
                <span className="flex flex-col">
                  <span className="font-semibold">{t(`theme.${id}`)}</span>
                  <span className="text-sm text-muted">{t(`theme.about.${id}`)}</span>
                </span>
              </button>
            ))}
          </div>

          <div className="sp-card flex flex-col gap-3 p-4">
            <h3 className="text-lg font-semibold">
              <GuideLink anchor="settings.appearance.custom">
                {t("appearance.custom.title")}
              </GuideLink>
            </h3>
            <div className="flex flex-wrap items-end gap-4">
              <label className="flex flex-col gap-1 text-sm text-muted">
                {t("appearance.custom.pick")}
                <input
                  type="color"
                  value={customColor}
                  onChange={(e) => {
                    setTyped(null);
                    setCustomColor(e.target.value);
                  }}
                  className="h-11 w-20 cursor-pointer rounded-xl border-2 border-line bg-raised p-1"
                />
              </label>
              <label className="flex flex-col gap-1 text-sm text-muted">
                {t("appearance.custom.hex")}
                <input
                  type="text"
                  inputMode="text"
                  autoComplete="off"
                  spellCheck={false}
                  maxLength={7}
                  value={hexText}
                  aria-invalid={badHex}
                  aria-describedby="custom-note"
                  onChange={(e) => {
                    setTyped(e.target.value);
                    if (normalizeHex(e.target.value)) setCustomColor(e.target.value);
                  }}
                  onBlur={() => setTyped(null)}
                  className="sp-field w-32 font-mono text-base text-text"
                />
              </label>
            </div>
            <p id="custom-note" className="text-sm text-muted" aria-live="polite">
              {badHex
                ? t("appearance.custom.bad")
                : theme === "custom" && wasAdjusted(customColor)
                  ? t("appearance.custom.adjusted")
                  : t("appearance.custom.note")}
            </p>
          </div>
        </section>

        <section aria-labelledby="wallpaper-heading" className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="wallpaper-heading" className="text-2xl font-bold">
              <GuideLink anchor="settings.appearance.wallpaper">
                {t("appearance.wallpaper")}
              </GuideLink>
            </h2>
            <button type="button" onClick={shuffle} className="sp-btn">
              {t("appearance.shuffle")}
            </button>
          </div>
          <div
            role="radiogroup"
            aria-labelledby="wallpaper-heading"
            className="grid grid-cols-2 gap-3 sm:grid-cols-3 2xl:grid-cols-4"
          >
            {WALLPAPER_IDS.map((id) => (
              <WallpaperTile
                key={id}
                id={id}
                chosen={wallpaper === id}
                onPick={() => setWallpaper(id)}
              />
            ))}
          </div>
          <p className="text-sm text-muted">{t("appearance.wallpaperNote")}</p>
        </section>
      </div>
    </section>
  );
}
