export const REPO_URL = "https://github.com/muhammadjarjis/living-earth";

/**
 * The author's portfolio (LinkedIn), linked as "LinkedIn" in the credits. If it is ever empty or not
 * a valid https URL, the credits render no link rather than a broken one.
 */
export const PORTFOLIO_URL = "https://www.linkedin.com/in/muhammadjarjis/";

/** The URL, normalised, if it parses and uses https; otherwise null. */
export function httpsUrlOrNull(value: string): string | null {
  try {
    const url = new URL(value);
    return url.protocol === "https:" ? url.href : null;
  } catch {
    return null;
  }
}
