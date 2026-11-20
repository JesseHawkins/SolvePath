/** "Your cubes": pick the cube in use, rename one (from the list), or remove one. */
import { colorWord, DEFAULT_PROFILE, STICKER_COLORS, type CubeProfile } from "@solvepath/cube-core";
import { useTranslation } from "react-i18next";
import { GuideLink } from "../guide/GuideLink";
import { PROFILE_NAMES, useProfiles, type ProfileName } from "../settings/profiles";
import { profileLabel } from "./profileLabel";

const button =
  "min-h-11 rounded-xl bg-raised px-3 text-sm font-semibold hover:bg-border disabled:opacity-60";

export function ProfilesPanel() {
  const { t } = useTranslation();
  const { profiles, activeId, setActive, rename, remove, update } = useProfiles();
  // Nothing to pick until a cube with other colors (or dots) is saved.
  if (profiles.length === 0) return null;
  const all: CubeProfile[] = [DEFAULT_PROFILE, ...profiles];
  return (
    <details className="rounded-2xl border border-border bg-surface p-3" data-testid="profiles">
      <summary className="cursor-pointer font-semibold">{t("profiles.title")}</summary>
      <p className="mt-2 text-sm text-muted">
        {t("profiles.help")} <GuideLink anchor="settings.cube-profiles">{t("nav.guide")}</GuideLink>
      </p>
      <ul className="mt-2 flex flex-col gap-2">
        {all.map((p) => {
          const inUse = p.id === activeId;
          const base = p.name.split(" ")[0] as ProfileName;
          return (
            <li key={p.id} className="flex flex-col gap-2 rounded-xl bg-raised p-2">
              <div className="flex items-center gap-2">
                <span aria-hidden="true" className="flex gap-0.5">
                  {STICKER_COLORS.map((c) => (
                    <span
                      key={c}
                      className="size-3 rounded-sm"
                      style={{ backgroundColor: p.displayColors[c] }}
                    />
                  ))}
                </span>
                <span className="font-semibold">{profileLabel(t, p)}</span>
                {inUse && <span className="text-sm text-muted">({t("profiles.inUse")})</span>}
              </div>
              {p.marked && (
                <p className="text-sm">
                  {t("profiles.dots", { color: t(`colors.${colorWord(p, p.marked)}`) })}
                </p>
              )}
              <div className="flex flex-wrap gap-2">
                {!inUse && (
                  <button type="button" className={button} onClick={() => setActive(p.id)}>
                    {t("profiles.use")}
                  </button>
                )}
                {p.id !== "default" && (
                  <>
                    <label className="flex items-center gap-1 text-sm">
                      {t("profiles.rename")}
                      <select
                        value={base}
                        onChange={(e) => rename(p.id, e.target.value as ProfileName)}
                        className="min-h-11 rounded-xl border border-border bg-surface px-2"
                      >
                        {PROFILE_NAMES.map((n) => (
                          <option key={n} value={n}>
                            {t(`profiles.names.${n}`)}
                          </option>
                        ))}
                      </select>
                    </label>
                    {p.marked && (
                      <button
                        type="button"
                        className={button}
                        onClick={() => update({ ...p, marked: null })}
                      >
                        {t("profiles.dotsOff")}
                      </button>
                    )}
                    <button type="button" className={button} onClick={() => remove(p.id)}>
                      {t("profiles.remove")}
                    </button>
                  </>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </details>
  );
}
