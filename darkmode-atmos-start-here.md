# DARKMODE ATMOS 21 — Observatory navigation

## Update your existing GitHub prototype

1. Unzip DARKMODE-ATMOS-21.zip. Open its matching parent folder.
2. In your existing darkmode-atmos repository, upload these five files at the repository root, replacing the existing files. Commit together:

   - index.html
   - darkmode-atmos-style.css
   - darkmode-atmos-map.js
   - darkmode-atmos-analysis.js
   - darkmode-atmos-views.js

3. Do not delete the weather manifest, forecast, archive, ephemeris or existing assets. The hidden .github workflows are unchanged; no new Action is required.
4. If your configured deployment publishes on the ATMOS forecast workflow, run **ATMOS forecast** once. Wait for Pages deployment to complete.
5. Open https://8tptm7vvpg-cpu.github.io/darkmode-atmos/?v=21 and look for version 21 in the footer.

## Changes

- Hamburger view selector with Earth & atmosphere, Near Earth and Beyond Earth groups; persistent standalone zoom buttons. View selection automatically closes the panel. Escape and outside click dismiss it.
- Separate Cloud cover shortcut. It selects the existing total cloud cover model layer and does not recenter the globe if already in weather view. The existing layer settings control overlays.
- Continuous cool-gray/white cloud coverage rendering, using observed model grid values (GFS modeled coverage, not satellite cloud imagery). Coarser detail during map movement, sharper interpolation when the camera settles. No additional meteorological data is inferred.
- Galaxy camera: smooth in-plane rotation and tilt of NASA's original annotated atlas; selectable pan mode, pinch/zoom and reset. It remains an atlas-plane visualization, not a volumetric or measured galactic structure. The original NASA source credits remain linked.
- Previously verified NASA and NOAA workflows, ephemeris data and existing cinematic startup safety logic preserved.

## Verification

The classic scripts pass both individual and combined global-scope syntax checks. Local logic tests cover menu visibility and active states, an interpolated 65% cloud-coverage pixel, motion/detail switching, atlas rotation/tilt/pan/reset, and switching between galaxy and weather. No real browser executable was available in the local environment, so live mobile Safari and desktop Chrome rendering still need testing after deployment. No new NOAA/NASA endpoints are added in this release.

## Next data integration

NOAA SWPC and OVATION aurora forecast, NASA DONKI event catalog and CME arrival models, NOAA coastal tides and observations. Add these to the new navigation only once the data pipelines are validated. Retain separate observed, forecast, calculation and illustrative labels.

## Existing astronomy credits

- NASA Scientific Visualization Studio, Deep Star Maps 2020, ID 4851, Ernie Wright; Gaia DR2 and associated stellar catalogs: https://svs.gsfc.nasa.gov/4851/
- NASA Milky Way and Our Location; NASA/JPL-Caltech, ESO, Robert Hurt: https://science.nasa.gov/asset/webb/milky-way-and-our-location/
- NASA/JPL DE440/DE441: https://ssd.jpl.nasa.gov/doc/de440_de441.html
