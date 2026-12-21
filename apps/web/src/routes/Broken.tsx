import { useTranslation } from "react-i18next";
import { Link } from "react-router";

/** Shown in place of a page that crashed, so people always have a way on. */
export function Broken() {
  const { t } = useTranslation();
  return (
    <section role="alert" aria-labelledby="broken-heading">
      <h1 id="broken-heading" className="sp-title">
        {t("broken.heading")}
      </h1>
      <p className="mt-2 text-muted">{t("broken.body")}</p>
      <div className="mt-4 flex flex-wrap items-center gap-4">
        <button type="button" className="sp-btn-primary" onClick={() => window.location.reload()}>
          {t("broken.reload")}
        </button>
        <Link to="/" className="underline underline-offset-4">
          {t("notFound.goHome")}
        </Link>
      </div>
    </section>
  );
}
