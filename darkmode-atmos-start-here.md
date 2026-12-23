# DARKMODE ATMOS 17

## Update from v16
1. Unzip the archive and upload the contents of the matching folder to the existing repository root, replacing the visible source files. In particular, upload index.html, darkmode-atmos-map.js, darkmode-atmos-analysis.js, darkmode-atmos-celestial.js (new), darkmode-atmos-style.css, darkmode-atmos-weather.js, darkmode-atmos-process.py and darkmode-atmos-archive.py.
2. Keep existing generated forecast, manifest, regions and the entire history directory. The hidden .github/workflows/darkmode-atmos-refresh.yml is unchanged; do not replace it unless missing.
3. GitHub Actions → ATMOS forecast → Run workflow. The schema 17 change forces one recollection of the current model cycle. Wait for forecast and deployment to succeed.
4. Open https://8tptm7vvpg-cpu.github.io/darkmode-atmos/?v=17 and check the version in the footer.

## What changed
- Every selectable layer shows Ready, Other frame, or No data. The count reflects decoded data in the selected frame, not the geographic zoom.
- Available only filters the layer choices; Go to available forecast selects the nearest current forecast frame containing the selected variable.
- Missing fields are not rendered as zeros. A field can be Ready but have no nonzero values in the current geographic area (for example snow or CAPE).
- Manifest schema 17 includes a field-by-field frame count. The GitHub Actions collector also logs available base and optional fields per forecast hour, so missing variables are now diagnosable.
- GRIB2 field matching uses verified parameter identities and appropriate vertical levels in addition to the original ecCodes names. The previous 95 MB file cap and fallback remain.
- New archives retain their original schema metadata; old archives remain untouched.
- Sun & Moon mode: tap the labeled blue button below the globe. See Earth's day/night boundary, approximate Sun direction and Moon position, a schematic orbit and lunar illumination; local sunrise and sunset are for the selected map location and labeled UTC. Sync weather follows the weather player. Move the independent slider or tap its play button for a 31-day view. Weather view returns to the previous layer.
- Snow depth is already a land-snow layer, independent from falling precipitation. Use it with the available forecast/history timeline to view modeled changes in ground snow. No artificial melt or flooding is displayed.

## Data notes
The weather source remains NOAA GFS 1-degree, 3-hour forecast output. Historical files are archived model estimates, not measured observations. The Sun and Moon use offline approximate astronomical calculations, not a new feed or precision ephemeris; orbital scale and body sizes are illustrative, and eclipse predictions are not included. Sunrise/sunset uses a conventional horizon approximation and does not account for terrain or local refraction variation. Persistent fine-resolution snow coverage, actual flood extent, streamflow, tides, and eclipses are future integrations.

Tests: verified all JS syntax, Python syntax, optional gzip fixture decoding and availability, seasonal solar declinations and a Virginia Beach sunrise/sunset calculation. Browser runtime and live NOAA expanded-field collection could not be verified in this environment. Check the new interface and workflow after deployment.
