# DARKMODE ATMOS 16

## Update from version 15

1. Unzip DARKMODE-ATMOS-16.zip. Upload the **contents** of the matching folder to the existing repository root, replacing the following files:
   - index.html
   - darkmode-atmos-style.css
   - darkmode-atmos-weather.js
   - darkmode-atmos-history.js
   - darkmode-atmos-analysis.js (NEW)
   - darkmode-atmos-process.py
2. Leave existing generated forecast, manifest, regions and historical archive files in place. Do not delete the history directory. The hidden .github/workflows/darkmode-atmos-refresh.yml is unchanged; no YAML update is needed.
3. In GitHub Actions, select ATMOS forecast and Run workflow. The collector will attempt to republish the current GFS cycle once with the schema upgrade. A run may take longer because it requests additional fields. Wait for the deployment to finish.
4. Open https://8tptm7vvpg-cpu.github.io/darkmode-atmos/?v=16 and confirm DARKMODE ATMOS 16 in the footer.

If upgrading from versions older than 15, upload all named visible source files from this package without deleting generated files. The map and player from v15 remain.

## New tools

- Bright violet-to-white wintry mix; snow white and rain blue remain intensity-based. With old files, wintry mix is inferred from interpolated snow; with optional new fields, the app also checks rain, freezing rain, sleet and percent frozen.
- Scrollable selectable map layers: precipitation, temperature, wind speed, wind gusts, pressure (with approximate 4 hPa isobars and modeled H/L markers), cloud cover, humidity and visibility, plus optional dew point, feels-like, run precipitation total, snow depth, frozen precipitation, freezing rain, sleet, forecast composite reflectivity, CAPE, CIN, low/mid/high clouds and atmospheric water.
- Native local forecast chart and digital low/high summaries for the selected location. Charts always show the latest forecast, not the historical archive.
- Additional numerical readings, analysis-layer opacity and dynamically updated legends/availability. Select an analysis layer to disable precipitation by default; the player rain button can re-enable it. Wind stays independent.
- Forecast size monitoring and existing 30-day archive size/average projection.

## Data and limitations

Optional GFS data is encoded at documented quantization intervals using gzip-compressed signed 16-bit grids, embedded in the existing JSON format. The collector prioritizes the new winter-weather fields, limits the forecast file to 95,000,000 bytes, and leaves optional fields out when unavailable or too large. If the expanded HTTP request fails, the collector retries the original base request. Old archives remain readable; optional layers appear only in frames that have the fields. Browser gzip decompression is required for expanded data (already used for history). Core precipitation/wind data remains readable without the extension.

Run precipitation total is liquid-equivalent since model initialization, not rainfall alone or a continuous historical total. Snow depth is modeled depth on the ground, not new snowfall. Composite reflectivity is simulated forecast radar, not observational radar. Instability is modeled environmental guidance, not an official warning. All data remains native GFS 1-degree, 3-hour forecast output. No independent new weather feed was added.

Source tests used synthetic GRIB records and JavaScript fixtures. The live NOAA expanded request and browser rendering require deployment verification.
