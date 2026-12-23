# DARKMODE ATMOS 20.1 — startup hotfix

## Already deployed version 20? Replace only three files

The live browser reported a duplicate global `skyKey` declaration (also `skyCanvas`) in the astronomy scripts, then `updateCelestial is not defined` during weather startup. This prevented the intro from starting and dismissing. Version 20.1 renames the celestial-only cache variables, isolates the intro in index.html, schedules independent teardown before canvas initialization, and delays the heavy forecast cache/fetch until the intro finishes. All script tags use the 20.1 cache-busting version.

At the root of your existing GitHub repository, replace **index.html**, **darkmode-atmos-celestial.js** and **darkmode-atmos-weather.js** from this folder. Commit all three together. Do not delete any other files. Leave the workflows and data untouched. Run **ATMOS forecast** once, wait for deploy, then open https://8tptm7vvpg-cpu.github.io/darkmode-atmos/?v=20.1 and verify the title/footer.

Validation: all eleven classic scripts passed a combined global-scope syntax check (the original 20 failed). Isolated intro tests passed with normal canvas, a throwing canvas and a null canvas: the overlay was dismissed and the forecast gate released in each case. Actual live rendering of 20.1 awaits deployment.

## Upgrade from the working version 19.1 (iPhone / GitHub)

1. Unzip DARKMODE-ATMOS-20.1.zip in the iPhone Files app. Open its DARKMODE-ATMOS-20.1 folder.
2. In your existing GitHub darkmode-atmos repository, choose Add file → Upload files. Replace/add these **nine** files at the repository root (not in a nested version folder):

   - index.html
   - darkmode-atmos-style.css
   - darkmode-atmos-map.js
   - darkmode-atmos-weather.js
   - darkmode-atmos-celestial.js
   - darkmode-atmos-solar.js
   - darkmode-atmos-sky-assets.js (new)
   - darkmode-atmos-sky.js (new)
   - darkmode-atmos-views.js (new)

3. Commit all nine files to the default branch, ideally in one commit.
4. Open Actions → ATMOS forecast → Run workflow. Wait for the forecast and Publish ATMOS/deploy jobs to finish.
5. Open https://8tptm7vvpg-cpu.github.io/darkmode-atmos/?v=20.1 and verify the page title/footer says DARKMODE ATMOS 20.1.

No additional Action, API key, external image request or NASA ephemeris rerun is required for this upgrade. The existing workflow copies darkmode-atmos-*.js and darkmode-atmos-*.css, so it will publish the packaged sky and galaxy images automatically. Keep the verified darkmode-atmos-ephemeris.json, the forecast and region JSON files and darkmode-atmos-history directory. Do not delete them. Keep .github hidden and leave both existing workflows unchanged. The full source bundle includes the two original workflows for reference/recovery only.

## Six upper-right controls

+ / −: zoom the current map or view; zooming no longer silently changes views.
Crosshair: Earth weather (returns to Virginia Beach).
Sun and crescent: Earth, Sun & Moon.
Orbital rings: Solar system (requires verified NASA ephemeris; requests it automatically).
Spiral: Milky Way atlas (NASA annotated external reconstruction).

The selected view has an illuminated outline. The panel buttons are removed. The visible panel corresponds to the selected view. Weather runs/refreshes in the background while browsing space.

## Solar system sky

NASA's Deep Star Maps 2020, Galactic-coordinate preview, is encoded as a local JS asset so GitHub Pages does not need a new asset rule. The source preview is 1000 × 500 pixels; no fictitious stars are inserted. The WebGL shader maps each viewing ray through the inverse solar camera orientation, then Ecliptic J2000 → equatorial J2000 → Galactic coordinates. Galactic longitudes increase to the left and galactic longitude 0 is centered in the panorama. The view is directional (not a 3D reconstruction of stellar distances). A lower-resolution Canvas 2D path supports devices without WebGL. Turn the sky or reference planes on/off below the solar playback controls. Blue = ecliptic plane; amber = Galactic plane.

The sky is stationary in inertial coordinates over the app's short ephemeris interval. It rotates with camera orientation, not with the user scrubbing time. Planet display remains derived from the validated DE440s positions and uses enlarged glyphs. The enhanced distance option is nonlinear.

## Milky Way view

The NASA/JPL-Caltech/ESO/Robert Hurt annotated 1000 × 1000 atlas is a scientifically informed illustration of the Milky Way with the Sun marked in the Orion Spur. Zoom and pan the atlas. This is deliberately not a simulated rotating 3D galaxy or a photograph from outside our galaxy. The atlas geometry and quoted galactic statistics are approximate.

## Added astronomical readings

- Heliocentric speed from the derivative of the existing cubic Hermite position interpolation, using the ephemeris' km/s velocity vectors.
- Instantaneous heliocentric orbit-plane tilt relative to J2000 ecliptic, from the position–velocity cross product.
- Geocentric geometric elongation from the Sun for the selected body (where defined).
- Earth-relative Moon speed.
- Earth–Moon and Earth–Sun distances, Sun–Moon geometric elongation and solar ecliptic longitude in the Sun & Moon panel.
- Reference planes for the solar view.

These are derived geometric quantities, not independent observed measurements. Outer objects continue to use the system barycenters described in version 19.1. No candidate eclipse dates, local eclipse paths, unsupported planetary moons, comets, asteroids or spacecraft positions are invented. No ephemeris validation threshold was relaxed.

## Sources and credits

- NASA Scientific Visualization Studio, Deep Star Maps 2020, ID 4851, Ernie Wright; Gaia DR2 (ESA/Gaia), Hipparcos-2, Tycho-2, Yale Bright Star Catalog, UCAC3 and XHIP: https://svs.gsfc.nasa.gov/4851/
- Source galactic map preview: https://assets.science.nasa.gov/content/dam/science/cds/svs/a000000/a004800/a004851/starmap_2020_4k_gal_print.jpg
- NASA Milky Way and Our Location (2017); NASA-JPL, Caltech, ESO, Robert Hurt: https://science.nasa.gov/asset/webb/milky-way-and-our-location/
- NASA/JPL planetary and lunar ephemerides: https://ssd.jpl.nasa.gov/doc/de440_de441.html
- NAIF SPICE frame reference: https://naif.jpl.nasa.gov/pub/naif/toolkit_docs/MATLAB/req/frames.html

## Validation / next live test

All JS passed Node syntax validation. HTML IDs, six-control layout structure, script ordering, source image decode and ZIP integrity checked locally. The coordinate transform placed the known galactic center at (0.499999, 0.500001) on the panorama; the Hermite derivative and direct view/menu state transitions passed isolated JavaScript logic tests. Test fixture data is NOT included in the release. A full headless visual test could not run because the local Chromium executable is missing. The GitHub Pages deployment and actual Safari/desktop rendering need live verification after upload. Existing NOAA weather and NASA workflows were not changed.

After deployment, test all six buttons, play solar timeline, drag/rotate the solar view, toggle reference planes and sky, select a body, then open the atlas and zoom/pan. Return to Earth and verify weather forecast and archive playback.
