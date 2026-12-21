/** The cube a scan belongs to. */
import { type CubeProfile } from "@solvepath/cube-core";
import { useTranslation } from "react-i18next";
import { GuideLink } from "../guide/GuideLink";
import { DRAFT_ID } from "./decide";
import { profileLabel } from "./profileLabel";
import { PROFILE_NAMES, type ProfileName } from "../settings/profiles";

/** Which of your cubes this is, or (for a new one) the name to save it under. */
export function ProfileNote({
  profile,
  draftName,
  onName,
}: {
  profile: CubeProfile;
  draftName: ProfileName;
  onName: (name: ProfileName) => void;
}) {
  const { t } = useTranslation();
  if (profile.id !== DRAFT_ID) {
    return (
      <p className="text-sm" data-testid="scan-profile">
        <GuideLink anchor="settings.cube-profiles">
          {t("scanPage.profile.known", { name: profileLabel(t, profile) })}
        </GuideLink>
      </p>
    );
  }
  return (
    <label className="flex flex-col gap-1 rounded-2xl bg-raised p-3" data-testid="scan-profile">
      <span className="text-sm font-semibold">{t("scanPage.profile.new")}</span>
      <select
        value={draftName}
        onChange={(e) => onName(e.target.value as ProfileName)}
        className="sp-field px-2"
      >
        {PROFILE_NAMES.map((n) => (
          <option key={n} value={n}>
            {t(`profiles.names.${n}`)}
          </option>
        ))}
      </select>
      <span className="text-xs text-muted">{t("scanPage.profile.saved")}</span>
    </label>
  );
}
