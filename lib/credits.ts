import type { Fire, LiveResponse } from "./types";

/**
 * One data source in the credits. `name` is the credit name exactly as required (no logos).
 * Optional: `creditLines` (wording the source asks for, quoted), `sources` (pages the licence
 * wording comes from), `urlLabel` (link text for `url`).
 */
export type Credit = {
  name: string;
  what: string;
  url: string;
  licence: string;
  urlLabel?: string;
  creditLines?: string[];
  sources?: { label: string; url: string }[];
};

// Licence wording paraphrases or quotes the linked official pages (read 2026-12-06).
export const CREDITS: Credit[] = [
  {
    name: "USGS",
    what: "Earthquakes of magnitude 2.5 and above in the past day, from the USGS real-time GeoJSON feed.",
    url: "https://earthquake.usgs.gov/earthquakes/feed/v1.0/geojson.php",
    urlLabel: "USGS earthquake feeds",
    licence:
      "USGS-authored or produced data are in the U.S. public domain. USGS asks that proper credit be given.",
    creditLines: ["Earthquake data courtesy of the U.S. Geological Survey"],
    sources: [
      {
        label: "USGS: Copyrights and credits",
        url: "https://www.usgs.gov/information-policies-and-instructions/copyrights-and-credits",
      },
    ],
  },
  {
    name: "NASA FIRMS",
    what: "Active fires from VIIRS (375 m) near real-time data, past 24 hours; up to 4,000 with the highest fire power (FRP) are shown.",
    url: "https://firms.modaps.eosdis.nasa.gov/",
    urlLabel: "NASA FIRMS",
    licence:
      "NASA supports full and open sharing of data. FIRMS data are provided “as is”; users bear all responsibility and liability for their use.",
    creditLines: [
      "We acknowledge the use of data and/or imagery from NASA's Fire Information for Resource Management System (FIRMS) (https://earthdata.nasa.gov/firms), part of NASA's Land, Atmosphere Near real-time Capability for Earth observations (LANCE) (https://earthdata.nasa.gov/lance) and NASA's Earth Science Data and Information System (ESDIS).",
    ],
    sources: [
      { label: "Earthdata: FIRMS (acknowledgments, disclaimer)", url: "https://www.earthdata.nasa.gov/data/tools/firms" },
      { label: "Earthdata: FIRMS FAQ", url: "https://www.earthdata.nasa.gov/data/tools/firms/faq" },
    ],
  },
  {
    name: "NASA",
    what: "Globe textures: Blue Marble: Next Generation (day) and Black Marble 2016 (night lights). The still image shown without WebGL is made from both, with a decorative light.",
    url: "https://science.nasa.gov/earth/earth-observatory/blue-marble-next-generation/",
    urlLabel: "Blue Marble: Next Generation",
    licence:
      "NASA imagery is generally not subject to copyright in the United States and is used here for informational purposes, with NASA acknowledged as the source. No NASA insignia or logo is used.",
    creditLines: [
      "Blue Marble: Next Generation — NASA Earth Observatory",
      "Black Marble 2016 — NASA Earth Observatory images by Joshua Stevens, using Suomi NPP VIIRS data from Miguel Román, NASA GSFC.",
    ],
    sources: [
      {
        label: "Earth Observatory: Night light maps (Black Marble 2016)",
        url: "https://science.nasa.gov/earth/earth-observatory/night-light-maps-open-up-new-applications-90008/",
      },
      { label: "NASA: Images and media guidelines", url: "https://www.nasa.gov/nasa-brand-center/images-and-media/" },
    ],
  },
];

const SATELLITES: Record<string, string> = {
  VIIRS_NOAA20_NRT: "VIIRS NOAA-20",
  VIIRS_NOAA21_NRT: "VIIRS NOAA-21",
  VIIRS_SNPP_NRT: "VIIRS S-NPP",
};

/** FIRMS source code → display name. An unknown code is shown as it is (never guessed). */
export function formatSatellite(code: string): string {
  return SATELLITES[code] ?? code;
}

/**
 * Display name of the satellite in a /api/fires response (`FiresResponse.satellite`), or null when
 * there is no data or no usable field. Checked at runtime: the body comes over the network.
 */
export function satelliteOf(data: LiveResponse<Fire> | null): string | null {
  const satellite = (data as { satellite?: unknown } | null)?.satellite;
  return typeof satellite === "string" && satellite.trim() !== "" ? formatSatellite(satellite.trim()) : null;
}
