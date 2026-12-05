# Texture credits

All textures are NASA imagery. Credit is by name only: no agency logos are used anywhere on the site.
Fetched 2026-12-05.

## earth-day-4096.webp, earth-day-2048.webp

- Image: Blue Marble: Next Generation, base map with topography and bathymetry, July 2004
  (`world.topo.bathy.200407.3x5400x2700.jpg`, 5400×2700).
- Credit line: **NASA Earth Observatory**. Blue Marble: Next Generation was produced by Reto Stöckli,
  NASA Earth Observatory (NASA Goddard Space Flight Center). The source page asks:
  "Anyone using or republishing Blue Marble: Next Generation please credit 'NASA Earth Observatory.'"
- Source page: https://science.nasa.gov/earth/earth-observatory/blue-marble-next-generation/base-topography-bathymetry/
- Credits page: https://science.nasa.gov/earth/earth-observatory/blue-marble-next-generation/
- File URL: https://assets.science.nasa.gov/content/dam/science/esd/eo/images/bmng/bmng-topography-bathymetry/july/world.topo.bathy.200407.3x5400x2700.jpg
- Source SHA-256: `4f4240673a3a1b173d61b92ca4b07bac5fd17059ea5f725ba6da5a9c5386b7ba`

## earth-night-4096.webp, earth-night-2048.webp

- Image: Earth at Night / Black Marble 2016, grayscale, 3 km (`BlackMarble_2016_3km_gray.jpg`, 13500×6750).
- Credit line: **NASA Earth Observatory images by Joshua Stevens, using Suomi NPP VIIRS data from
  Miguel Román, NASA GSFC.**
- Source page (flat maps): https://science.nasa.gov/earth/earth-observatory/earth-at-night/maps/
- Credit line source: https://science.nasa.gov/earth/earth-observatory/night-light-maps-open-up-new-applications-90008/
- File URL: https://assets.science.nasa.gov/content/dam/science/esd/eo/images/imagerecords/144000/144897/BlackMarble_2016_3km_gray.jpg
- Source SHA-256: `3fbc8aae3529dc1ebfcf3aa9361bd3dfc11d19950a6af6d8ed2df61bd8b0134d`
- Grayscale on purpose: the globe shader tints the lights a cool `#9FB3CC` so amber fire points stay distinct.

## ../fallback/earth.webp

- Still render (1200×1200, orthographic, centred on 5° N 110° E) made from the two images above,
  so the same credits apply. Its lighting is a fixed, decorative light, not the real sun position.

## Processing

- Resized with sharp (libvips, Lanczos3) to 4096×2048 and 2048×1024, equirectangular, exported as
  WebP (day quality 82, night quality 75, effort 6). Fallback: WebP quality 80.
- Full mode loads only the `-4096` pair; lite mode loads only the `-2048` pair (see `lib/textures.ts`).
- Size budget enforced by `tests/budget.test.ts`: everything in this folder < 2,000,000 bytes,
  every image ≤ 4096 px wide.
