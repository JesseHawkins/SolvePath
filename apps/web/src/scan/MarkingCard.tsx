/** The offer to put dots on a color. */
import { colorWord, type CubeProfile, type StickerColor } from "@solvepath/cube-core";
import { dotFor, profileLooks } from "@solvepath/vision";
import { useTranslation } from "react-i18next";
import { GuideLink } from "../guide/GuideLink";

const button = "sp-btn";
const primaryButton = "sp-btn-primary";

/** Marking mode: two colors keep getting mixed up, so put dots on one of them. */
export function MarkingCard({
  profile,
  pair,
  onDone,
  onLater,
}: {
  profile: CubeProfile;
  pair: [StickerColor, StickerColor];
  onDone: (color: StickerColor) => void;
  onLater: () => void;
}) {
  const { t } = useTranslation();
  const [a, b] = pair;
  const looks = profileLooks(profile);
  const word = (c: StickerColor) => t(`colors.${colorWord(profile, c)}`);
  return (
    <div className="flex flex-col gap-2 sp-card p-4" data-testid="scan-marking-offer">
      <h2 className="text-lg font-bold">
        <GuideLink anchor="scan.marking">
          {t("scanPage.marking.title", { a: word(a), b: word(b) })}
        </GuideLink>
      </h2>
      <p className="text-sm">
        {t("scanPage.marking.text", {
          b: word(b),
          dot: t(`scanPage.marking.dot.${dotFor(looks[a], looks[b])}`),
        })}
      </p>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={primaryButton} onClick={() => onDone(b)}>
          {t("scanPage.marking.done")}
        </button>
        <button type="button" className={button} onClick={onLater}>
          {t("scanPage.marking.notNow")}
        </button>
      </div>
    </div>
  );
}
