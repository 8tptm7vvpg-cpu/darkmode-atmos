# DARKMODE ATMOS 19.1 — NASA solar-system accuracy patch

## Already installed version 19? Only replace three files

The first GitHub run downloaded NASA data and reached the direction validation check, but the 30-minute interval produced 0.047088841184367035 degrees of sampled error, above the 0.01-degree limit. This patch increases Sun/Moon sample frequency to 10 minutes and retries at 5 minutes if required. The original validation limit remains unchanged and the browser accepts both finer cadences. The generated file will be larger than in v19.

Upload only index.html, darkmode-atmos-ephemeris.py and darkmode-atmos-solar.js to the repository root. Do not modify the two existing workflows or delete weather data. Commit to your default branch. Start a **new** ATMOS NASA ephemeris run using Run workflow (do not re-run the old failed job, which may use its original commit). After it passes, run ATMOS forecast to deploy. Open https://8tptm7vvpg-cpu.github.io/darkmode-atmos/?v=19.1 and check the footer.

## If upgrading from v18 (iPhone / Safari friendly)

### 1. Upload the app source files
Extract DARKMODE-ATMOS-19.1.zip in Files. Open your existing darkmode-atmos GitHub repository, on its default branch. Choose Add file → Upload files and replace these seven files at repository root:

- index.html
- darkmode-atmos-style.css
- darkmode-atmos-map.js
- darkmode-atmos-weather.js
- darkmode-atmos-celestial.js
- darkmode-atmos-solar.js (new)
- darkmode-atmos-ephemeris.py (new)

Commit the changes. Keep all existing weather data, history, regions, and the existing workflow. Do NOT upload a nested version folder. Do NOT delete any archived weather data.

### 2. Update the existing weather workflow
In the repository, open .github → workflows → darkmode-atmos-refresh.yml (the ATMOS forecast workflow). Tap the pencil/Edit button. Find this line under Prepare website:

```yaml
          cp -r darkmode-atmos-history /tmp/atmos-site/
```

Add exactly one line immediately below it, preserving indentation:

```yaml
          if [ -f darkmode-atmos-ephemeris.json ]; then cp darkmode-atmos-ephemeris.json /tmp/atmos-site/; fi
```

Commit changes to the default branch. This allows the existing website deployment to include the NASA data when available. Weather can still deploy without it.

### 3. Create the separate astronomy workflow
In the repository Code tab, select Add file → Create new file (on mobile, use the desktop site or the repository's Add file menu if needed). In the filename field enter this full path:

```text
.github/workflows/darkmode-atmos-ephemeris.yml
```

Paste the complete workflow below and commit it to the default branch:


```yaml
name: ATMOS NASA ephemeris
on:
  workflow_dispatch:
  schedule:
    - cron: '23 7 1 * *'
permissions:
  contents: write
concurrency:
  group: atmos-forecast
  cancel-in-progress: false
jobs:
  ephemeris:
    runs-on: ubuntu-latest
    timeout-minutes: 25
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-python@v5
        with:
          python-version: '3.11'
      - uses: actions/cache@v4
        with:
          path: ~/.cache/darkmode-atmos
          key: nasa-de440s-3917ee56769db332790c751e2168843d
      - run: pip install 'numpy<3' 'skyfield==1.53' requests
      - name: Download and validate NASA ephemeris
        run: python darkmode-atmos-ephemeris.py
      - name: Save validated coordinates
        run: |
          git config user.name 'ATMOS ephemeris'
          git config user.email 'atmos@users.noreply.github.com'
          git add darkmode-atmos-ephemeris.json
          git diff --cached --quiet || git commit -m 'Refresh validated JPL ephemeris'
          git push
```

The two YAML files are also included in the hidden .github folder of the ZIP. They are not required to be visible in iOS Files; the code above is the copy-and-paste alternative.

### 4. Run the NASA action
1. Open your repository's Actions tab.
2. Select ATMOS NASA ephemeris from the workflow list (on iPhone, open the workflow list first as in earlier versions).
3. Tap Run workflow → select the default branch → Run workflow.
4. Wait for it to complete (first run downloads the 31 MB kernel, installs dependencies and generates the validated data). Open the job and check the Download and validate NASA ephemeris log. It should show the Mars reference difference, verified coordinate sample counts, size and validation results.
5. Confirm darkmode-atmos-ephemeris.json appears at repository root. It is generated automatically; do not create, upload, or edit it manually.
6. Only after the NASA run succeeds, open ATMOS forecast → Run workflow to publish the current website (or let the next scheduled weather run publish). The ephemeris action does not independently deploy Pages; both actions share a concurrency group to avoid concurrent repository writes.
7. Open https://8tptm7vvpg-cpu.github.io/darkmode-atmos/?v=19.1 and check the footer.

The NASA workflow refreshes monthly on the first day of the month at 07:23 UTC. Existing weather refreshes remain unchanged. No NASA API key or new GitHub secret is required. The temporary NASA binary is cached on the runner, never committed to or served by the website. The compact generated JSON is the only new data file. If a workflow fails, check its log rather than bypassing the checks. If the Run workflow button is missing, confirm the workflow was committed on the default branch.

## Using version 19
- Open the Sun/Moon icon below the zoom and recenter controls. The new Solar system button becomes available after the verified data loads. At minimum globe zoom, pressing minus also enters the solar system if the data is ready.
- Begin in the inner solar system; pinch out or use minus to reveal outer planets. Drag to rotate the ecliptic view. Tap a visible body or use the body selector to get its real heliocentric and Earth-relative distances.
- The independent UTC timeline has 1 day / 7 days / 31 days / 1 year windows and adjustable playback speeds. The 440-day cache contains 40 days before generation and 400 days after, not indefinite historical data.
- True distance mode uses a linear AU scale; enhanced mode compresses distances radially while preserving directions. All body markers are deliberately enlarged for visibility, so neither mode claims true body sizes. Tracks show the cached time interval; outer planet orbits are not drawn as fictional closed rings.
- Moon visibility is best in Earth & Moon mode. The solar view's Moon selector still gives its real distances. Tap Earth & Moon to return; the Sun/Moon map icon returns to weather.
- When verified NASA data is available for the selected time, the lunar mode uses Earth-fixed apparent JPL sun/moon directions and illumination from the JPL vectors. The existing approximate calculations remain explicitly labeled if the NASA data is unavailable or out of coverage. Sunrise/sunset uses a model horizon, not site terrain. The lunar orbit track is schematic.
- The solar system does not display any fabricated planetary positions, including when the data has not yet been published or is invalid. It does not extrapolate outside the downloaded interval.

## Scientific source and validation
NASA/JPL DE440s binary: https://naif.jpl.nasa.gov/pub/naif/generic_kernels/spk/planets/de440s.bsp
Published checksum: https://naif.jpl.nasa.gov/pub/naif/generic_kernels/spk/planets/aa_checksums.txt
JPL Horizons: https://ssd.jpl.nasa.gov/horizons/
Skyfield uses the kernel offline to calculate geometric heliocentric states in the J2000 ecliptic reference frame and apparent Sun/Moon directions in Earth-fixed coordinates.
The collector verifies NASA's published checksum and compares the Mars-system barycenter with a previously retrieved Horizons Mars center reference at JD 2461397.5 TDB (Dec 23, 2026). Publication requires difference <=100 km; the actual difference is included in the generated metadata. Mars, Jupiter, Saturn, Uranus, Neptune and Pluto are represented by system barycenters, not exact planet centers. This distinction matters for precision astronomy and is disclosed in the interface.
Cubic Hermite interpolation uses six-hour position/velocity samples; publication is blocked if sampled quarter/midpoint interpolation errors exceed 5 km. Sun/Moon direction samples are every 10 minutes (automatic 5-minute retry if necessary); quarter/midpoint samples every 3 hours must stay within .01 degree. These checks are limited samples, not a universal accuracy guarantee. The browser verifies format, source identifiers, validation thresholds, coverage and finite values before drawing.

## Testing
Local tests passed JavaScript/Python syntax, fixture schema and failure gates, Hermite interpolation, range checks, apparent direction selection and both workflow YAML parses. The Horizons reference coordinate response and NASA download/checksum publication were verified, but the actual DE440s generation and live browser deployment have not yet been run in this environment. The first GitHub run reached and failed the original interpolation accuracy test. The patched GitHub NASA workflow is the next authoritative integration test. If any verification fails, it does not publish new planet data.
