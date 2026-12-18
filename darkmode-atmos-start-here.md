# DARKMODE ATMOS 14

Upload index.html, darkmode-atmos-weather.js and darkmode-atmos-style.css over the existing files at the GitHub repository root. The other runtime files and hidden workflow are unchanged from build 13. Keep existing generated forecasts, history and regions; do not replace or delete forecast data. No YAML change or manual forecast workflow run is required for this visual-only update.

After GitHub Pages deploys, open the site with ?v=14. Confirm that the footer reads DARKMODE ATMOS 14.

- Player and date appear before Forecast / 24H / 7 days / 30 days at all viewport widths.
- Snow and wintry mix use pure white with intensity-dependent opacity, reaching 100% at 10 mm/h liquid-equivalent precipitation rate when the layer opacity is 100%. Rain stays blue with a matching intensity ramp. Snow and mix are inferred from the existing interpolated snow indicator, not measured precipitation type or snowfall depth.
- Default snow and mix layer opacity is 100%. Other settings are retained; the old default of 85% for snow/mix is migrated to 100%. Manual opacity controls still cap the intensity scale.
- The cinematic wind background adapts to the viewport and device pixel ratio; respects reduced motion.
