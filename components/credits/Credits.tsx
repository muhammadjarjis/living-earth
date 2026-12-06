import { CREDITS, type Credit } from "../../lib/credits";
import { PORTFOLIO_URL, REPO_URL, httpsUrlOrNull } from "../../lib/site";
import { FiresSatellite } from "./FiresSatellite";

/**
 * Data & credits (DESIGN.md §10). Static server-rendered text; only the FIRMS satellite name comes
 * from the live data. Credit by name only, no logos. `credits` is for tests.
 */
export function Credits({
  portfolioUrl = PORTFOLIO_URL,
  credits = CREDITS,
}: {
  portfolioUrl?: string;
  credits?: Credit[];
}) {
  const portfolio = httpsUrlOrNull(portfolioUrl);
  return (
    <section
      id="credits"
      aria-labelledby="credits-title"
      className="hero-pad border-t border-[rgb(243_239_231/0.12)] bg-background py-16 lg:py-24"
    >
      <div className="max-w-[68ch]">
        <h2 id="credits-title" className="font-display text-[clamp(2rem,2vw+1.25rem,3rem)] leading-[1.05] font-normal">
          Data &amp; credits
        </h2>
        <p className="mt-4 text-base leading-[1.6] text-foreground">Not for emergency use. Data may be delayed.</p>

        <ul className="mt-10 flex flex-col gap-10">
          {credits.map((c) => (
            <li key={c.name}>
              <h3 className="font-mono text-base leading-[1.4] font-medium text-foreground">
                {c.name}
                {c.name === "NASA FIRMS" && <FiresSatellite />}
              </h3>
              <p className="mt-2 text-base leading-[1.6] text-foreground">{c.what}</p>
              <p className="mt-2 text-sm leading-[1.6] text-muted">Licence: {c.licence}</p>
              {c.creditLines?.map((line) => (
                <p key={line} className="mt-2 text-sm leading-[1.6] break-words text-muted">
                  Credit: {line}
                </p>
              ))}
              {c.fetchedAt && <p className="mt-2 text-sm leading-[1.6] text-muted">Data fetched: {c.fetchedAt}</p>}
              {c.doi && (
                <p className="mt-2 text-sm leading-[1.6] break-words text-muted">
                  {"DOI: "}
                  <a href={`https://doi.org/${c.doi}`} className="text-link">
                    {c.doi}
                  </a>
                </p>
              )}
              <p className="mt-1 flex flex-wrap gap-x-6 text-sm leading-[1.6] text-muted">
                <a href={c.url} className="text-link">
                  {c.urlLabel ?? c.name}
                </a>
                {c.sources?.map((s) => (
                  <a key={s.url} href={s.url} className="text-link">
                    {s.label}
                  </a>
                ))}
              </p>
            </li>
          ))}
        </ul>

        <div className="mt-12 flex flex-col gap-2 text-sm leading-[1.6] text-muted">
          <p>
            Fonts: Instrument Serif, Hanken Grotesk and JetBrains Mono, under the SIL Open Font License 1.1.
          </p>
          <p>Non-commercial project: no ads, no tracking, no paid features.</p>
          <p className="flex flex-wrap gap-x-6">
            <a href={REPO_URL} className="text-link">
              Source code on GitHub
            </a>
            {portfolio && (
              <a href={portfolio} className="text-link">
                LinkedIn
              </a>
            )}
          </p>
        </div>
      </div>
    </section>
  );
}
