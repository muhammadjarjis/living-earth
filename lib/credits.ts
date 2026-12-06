import type { Fire, LiveResponse } from "./types";

/**
 * One data source in the credits. `name` is the credit name exactly as required (no logos).
 * Optional: `creditLines` (wording the source asks for, quoted), `sources` (pages the licence
 * wording comes from), `urlLabel` (link text for `url`). Historical datasets add `fetchedAt`
 * (YYYY-MM-DD, equal to public/data/sources.json, tested) and `doi` (null when the source has none).
 */
export type Credit = {
  name: string;
  what: string;
  url: string;
  licence: string;
  urlLabel?: string;
  creditLines?: string[];
  sources?: { label: string; url: string }[];
  fetchedAt?: string;
  doi?: string | null;
};

/** Shown with the forest credit and reused by the Story's forest chapter. */
export const TREE_COVER_LOSS_CAVEAT =
  "Tree cover loss is the removal or death of tree cover from any cause, including plantation harvest and fire; it does not always mean permanent forest removal.";

/** The tree cover loss version named in the Story's forest note (part of sources.json's `version`, tested). */
export const FOREST_DATASET_VERSION = "UMD tree cover loss v1.13 (2001–2025)";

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
  // Historical data (v2b). Licence and credit wording copied from the data file's header and the
  // GML data page; `fetchedAt` must match public/data/sources.json (refresh both together).
  {
    name: "NOAA Global Monitoring Laboratory",
    what: "Monthly mean CO₂ at Mauna Loa, 1958 to now (December 2022 to July 2023 measured at Maunakea after the Mauna Loa eruption).",
    url: "https://gml.noaa.gov/ccgg/trends/",
    urlLabel: "NOAA GML: Trends in atmospheric CO₂",
    licence:
      "These data are made freely available to the public and the scientific community in the belief that their wide dissemination will lead to greater understanding and new scientific insights.",
    creditLines: [
      "Dr. Xin Lan, NOAA/GML (gml.noaa.gov/ccgg/trends/) and Dr. Ralph Keeling, Scripps Institution of Oceanography (scrippsco2.ucsd.edu/).",
    ],
    sources: [{ label: "NOAA GML: Mauna Loa CO₂ data", url: "https://gml.noaa.gov/ccgg/trends/data.html" }],
    fetchedAt: "2026-12-06",
    doi: null,
  },
  // Citation, licence and version copied from sources.json (GFW Data API metadata, 2026-12-06).
  {
    name: "Hansen/UMD/Google/USGS/NASA, via Global Forest Watch",
    what: `Annual tree cover loss in Indonesia since 2001, at 30 % canopy density (year-2000 tree cover). ${TREE_COVER_LOSS_CAVEAT}`,
    url: "https://www.globalforestwatch.org/dashboards/country/IDN/",
    urlLabel: "Global Forest Watch: Indonesia dashboard",
    licence: "CC BY 4.0",
    creditLines: [
      "Hansen, M. C., P. V. Potapov, R. Moore, M. Hancher, S. A. Turubanova, A. Tyukavina, D. Thau, S. V. Stehman, S. J. Goetz, T. R. Loveland, A. Kommareddy, A. Egorov, L. Chini, C. O. Justice, and J. R. G. Townshend. 2013. “High-Resolution Global Maps of 21st-Century Forest Cover Change.” Science 342 (15 November): 850–53. doi: 10.1126/science.1244693.",
      "Version: GFW gadm__tcl__iso_change v20260407; UMD tree cover loss v1.13 (2001–2025)",
    ],
    sources: [
      {
        label: "Hansen/UMD Global Forest Change 2000–2025 (v1.13)",
        url: "https://storage.googleapis.com/earthenginepartners-hansen/GFC-2025-v1.13/download.html",
      },
      { label: "CC BY 4.0", url: "https://creativecommons.org/licenses/by/4.0/" },
    ],
    fetchedAt: "2026-12-06",
    doi: "10.1126/science.1244693",
  },  // Citation and wording copied from "Citation and Image Credits" on data.giss.nasa.gov/gistemp/ (= sources.json).
  {
    name: "NASA GISS/GISTEMP",
    what: "Gridded global surface temperature anomalies (2° grid, decade means 1880s–2020s, vs 1951–1980)",
    url: "https://data.giss.nasa.gov/gistemp/",
    urlLabel: "NASA GISS: GISTEMP v4",
    licence:
      'Graphics from these GISTEMP pages are subject to NASA Image and Media guidance. Per those guidelines, graphics you may create using the website tools here do not require permission for you to use elsewhere, but acknowledgment of their source should be given. Please credit "NASA\'s Goddard Institute for Space Studies" or, if space is limited, "NASA GISS/GISTEMP".',
    creditLines: [
      "GISTEMP Team, 2026: GISS Surface Temperature Analysis (GISTEMP), version 4. NASA Goddard Institute for Space Studies. Dataset accessed 2026-12-06 at https://data.giss.nasa.gov/gistemp/. Lenssen, N., G.A. Schmidt, M. Hendrickson, P. Jacobs, M. Menne, and R. Ruedy, 2024: A GISTEMPv4 observational uncertainty ensemble. J. Geophys. Res. Atmos., 129, no. 17, e2023JD040179, doi:10.1029/2023JD040179.",
    ],
    sources: [{ label: "NASA: Images and media guidelines", url: "https://www.nasa.gov/nasa-brand-center/images-and-media/" }],
    fetchedAt: "2026-12-06",
    doi: "10.1029/2023JD040179",
  },
  // Citation copied from "Data Citation and Acknowledgment" on nsidc.org/data/g02135/versions/4 (= sources.json).
  {
    name: "NSIDC Sea Ice Index (G02135), Version 4",
    what: "September Arctic sea-ice extent outlines for 1979, 1990, 2000, 2012 and 2026, simplified to the outer edge on each meridian (open water and islands inside the edge are not shown)",
    url: "https://nsidc.org/data/g02135/versions/4",
    urlLabel: "NSIDC: Sea Ice Index, Version 4",
    licence:
      'Free to access (the dataset page marks it "isAccessibleForFree"). "As a condition of using these data, you must cite the use of this data set."',
    creditLines: [
      "Fetterer, F., Knowles, K., Meier, W. N., Savoie, M., Windnagel, A. K. & Stafford, T. (2025). Sea Ice Index. (G02135, Version 4). [Data Set]. Boulder, Colorado USA. National Snow and Ice Data Center. https://doi.org/10.7265/a98x-0f50. September Arctic extent polygons and monthly extents. Date Accessed 2026-12-06.",
    ],
    fetchedAt: "2026-12-06",
    doi: "10.7265/a98x-0f50",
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
