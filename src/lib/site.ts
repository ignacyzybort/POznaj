const configuredSiteUrl =
  process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.po-znaj.pl";

// Production is served from www; the apex 307s there. Keep canonical URLs,
// the sitemap and robots.txt on the host that actually returns 200.
export const SITE_URL = configuredSiteUrl
  .replace(/\/$/, "")
  .replace("://po-znaj.pl", "://www.po-znaj.pl");

export const SITE_NAME = "POznaj";
export const SITE_DESCRIPTION =
  "Wydarzenia w Poznaniu, które warto przeżyć. Nie śmietnik — kuratorowane.";
