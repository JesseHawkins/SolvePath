import type { CubeProfile } from "@solvepath/cube-core";
import type { TFunction } from "i18next";
import { PROFILE_NAMES, type ProfileName } from "../settings/profiles";

/** A cube's name for the screen: "Usual colors", "Speed cube", "Speed cube 2". */
export function profileLabel(t: TFunction, profile: CubeProfile): string {
  if (profile.id === "default") return t("profiles.standard");
  const [base, number] = profile.name.split(" ") as [string, string | undefined];
  if (!(PROFILE_NAMES as readonly string[]).includes(base)) return t("profiles.standard");
  const name = t(`profiles.names.${base as ProfileName}`);
  return number ? t("profiles.numbered", { name, number }) : name;
}
