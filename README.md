# Wichita Wind Surge – Turf & Irrigation Portal

Created for the Wichita Wind Surge AAA Team Stadium (Equity Bank Park, Wichita, KS).

A one-stop, enclosed set of data sheets for irrigation maintenance and reference, water-usage audits, records, historical and predictive ET, and turf moisture test logs. It follows the checklist style of the Branch repos (Branch-367) and applies general ET-based irrigation scheduling practice to a ball field. **Every page can be exported to CSV or printed / saved as PDF.**

**Version 1.0.** The version shows in the upper-right corner of every page. Atlas asset locations are site-verified. Other site details, including turf, soil, water window, flow rates and targets, still need confirmation; starting values are planning numbers, not recommendations. Items marked **Need Verified** must be confirmed on site.

## Pages

| Page | What it holds |
| --- | --- |
| `index.html` – Home | "Turf & Irrigation Portal": overview, a tile per page with live counts, backup / restore, optional sample data |
| `irrigation.html` | Equipment register built automatically from the Atlas GeoJSON (Hunter ACC2, 2" ICV valves, one ICD-100 decoder per zone, heads, couplers, gate valves, the club-owned backflow preventer and city meter; no rain, flow or soil-moisture sensor; every item shows the 01/01/2020 install date, which cannot be edited); game-day, weekly, monthly, start-up and winterization checklists with a completed-runs history; quick troubleshooting |
| `programming.html` | Zone data sheet, turf blends with weighted Kc, program sheet, change log, run-time / precip-rate / soil-water calculators, scheduling concepts reference |
| `et-data.html` | National Weather Service Wichita first: the last 30 observed days at Eisenhower Airport (KICT) and the 7-day forecast for the ballpark, loaded automatically (Hargreaves-Samani ET0 estimated from the high and low); the NOAA archive for longer history (fetch, or Climate Data Online CSV import); local source links and the three nearest Weather Underground stations to the ballpark, weather and events log, monthly summary, predictive soil-depletion schedule per zone |
| `water-audit.html` | Meter reads, GPM calculator built from the Wind Surge GPM workbook, budget vs actual, catch-can distribution uniformity, flow checks, standard audit, custom audit builder, audit history |
| `agronomics.html` | Agronomics & Chemical Application: placeholder, "Under Development" |
| `moisture.html` | Turf moisture readings with optional sample latitude / longitude, load readings from a meter CSV or a file on a USB drive (previewed before anything is added), targets per field area, trends |
| `records.html` – Records & Site Data | Repairs log (physical repairs only), the read-only ballpark profile record, read-only Atlas asset-location diagram and inventory with a link to the live Atlas map, original site files, equipment manuals and documents with due dates |
| `site-data.html` | Redirect to `records.html#site` so old links keep working |
| `reference.html` | Formulas with worked examples, glossary, SFMA bulletin reading list for the grounds crew and management, contacts, links and sources |

Audits and turf-moisture reports are submitted from their own pages (Water Audits and Turf Moisture); checklist runs are saved on the page that runs them (Irrigation → Completed runs, Water Audits → Audit history). Older checklist runs saved under Records are moved to those lists automatically the first time a page loads.

Real sports turf is often a blend. On **Programming → Turf blends & Kc** a field area can mix up to four species; its Kc is the percentage-weighted average, and every zone using that blend picks it up.

## Using it

- **Quick Tutorial** is at the top right of the active tab, including Home and the Agronomics placeholder. Select it to show or hide instructions for that screen without leaving your work. Tutorials are omitted from printed sheets and PDFs.
- Static site, no build step and no server code. Open `index.html`, or publish the repo root with GitHub Pages (`.nojekyll` is included).
- The Records & Site Data page loads the GeoJSON over HTTP (and the Irrigation page does to build its equipment register); for local use, serve the repository (for example `python3 -m http.server`) rather than opening it as a `file://` URL. Its diagram is a relative location view, not a surveyed basemap.
- The source documents and maps are downloadable by anyone who can access the published site; read-only does not make them private.
- Data is saved **only in this browser** (`localStorage`, keys prefixed `wws.v1.`). Nothing is sent anywhere except the weather requests on the ET Data page (ACIS and api.weather.gov for the NWS data, which send only the station ID, dates and the ballpark latitude / longitude, and the optional NOAA archive request). Use **Home → Backup & restore** to download a JSON copy and restore it on another machine or browser.
- **Turf Moisture → Load a meter or USB file.** A web page cannot read a USB device directly, so plug the drive or meter in, then pick its `.csv`, `.tsv` or `.txt` export with the file chooser. Columns are matched by name (date, time or a combined timestamp, area, sample point, latitude, longitude, depth, up to three readings, method, notes); meter header lines before the column row are skipped; readings must be VWC percent (0–100); rows already in the log are not added twice. A CSV template can be downloaded from the same card. Type latitude and longitude (decimal degrees, west negative) by hand in the log; readings more than 2 km from the ballpark are flagged.
- Tables export with **Export CSV** and import with **Import CSV** (columns are matched by name). **Print / Save PDF** prints the current tab, or **Print all tabs**.
- To show the team logo in the upper-right corner of every page, save it as `assets/logo.png`.
- Home → **Load sample data** fills the pages with clearly labelled demo rows (`SAMPLE – not real data`) so you can see how everything fits together; **Remove sample data** deletes only those rows.

## Tests

The calculation core (`assets/js/core.js`: CSV, ET, Hargreaves-Samani, NWS / ACIS / NOAA parsing, water balance, DU, meter usage, GPM, Atlas equipment rows and backside sync, moisture file parsing and location checks) is covered by Node's built-in runner:

```
node --test tests/
```

## Data sources and caveats

- **NOAA** (Access Data Service, daily summaries) supplies rain and high/low temperature for Wichita Eisenhower Airport, station `USW00003928` (about 5 miles from the ballpark). It publishes no ET, so **ET0 is estimated with Hargreaves-Samani** from the high and low; this is an estimate, less exact than a measured Penman-Monteith value. The fetch runs in the browser and could not be tested against the live service here; if it fails, download a daily CSV from Climate Data Online in **Standard** units and use **Import CSV** then **Fill blank ET0**. A Wichita State University NOAA station could not be confirmed, so the ET page lets you enter another station ID. Weather Underground has no free keyless data service, so it is offered as links, and personal weather stations there are uncalibrated.
- **National Weather Service, Wichita** (https://www.weather.gov/ict/climate) is the first source on the ET page. Observed days come from ACIS (the NOAA Regional Climate Centers service behind NWS NOWData) for KICT; the forecast comes from the api.weather.gov gridpoint forecast for the ballpark (about 7 days). ET0 is estimated with Hargreaves-Samani for both. The page loads them on open, at most every 12 hours; rows typed or imported by hand are never overwritten. These requests run in the browser and could not be tested against the live services here (only their parsing is unit-tested); if they fail, the page says so and the NWS links, the NOAA archive and CSV import still work.
- Kansas Mesonet ET page for local comparison: https://mesonet.k-state.edu/agriculture/et/
- **SFMA Technical Education Bulletins** (https://www.sportsfieldmanagement.org/knowledge_center/stmas-technical-education-bulletins/) are listed on the Reference page with our own short summaries; the bulletins themselves are not copied here.
- **Valve sizes and install date:** per the site owner, every ICV valve is 2" and the whole irrigation system was installed 01/01/2020. The Atlas file lists five ICV valves as 1.5"; the register notes that difference on those rows but uses 2". Saved registers from earlier versions are converted to 2" once.
- **Equipment facts (site owner):** one ICD-100 decoder per zone (the quantity equals the zone count); no rain, flow or soil-moisture sensor; the backflow preventer is owned by the ball club, and testing is the responsibility of the club's responsible party, certified with the City of Wichita under the Cross Connection Permit.
- **Updating the Atlas data (backside):** replace `assets/site-data/heads.geojson` and/or `components.geojson`, and if the equipment rows should change in browsers that already have a register, raise `ATLAS_DATA_VERSION` in `assets/js/core.js`. On the next visit the Irrigation page updates type, zone, quantity, size, make/model and location (and notes it wrote itself), adds new items, and keeps the crew's serial numbers, service dates, condition and their own notes. There is no load button on the customer-facing pages.
- **Weather Underground stations:** the three personal stations closest to 275 S McLean Blvd (`KKSWICHI699`, `KKSWICHI1058`, `KKSWICHI1057`) were chosen from public station pages whose coordinates are rounded, so distances are approximate and a closer station may exist. Personal stations are not calibrated to a standard; use them to cross-check the NWS data, not replace it.
- Method references used in the app: USGA Green Section articles on moisture-based and ET scheduling, FAO-56 (Hargreaves-Samani), and MAWEB sports-turf irrigation tips (Kc and DU figures). Each page cites the figures it uses.
- Kc starting values, the maximum-cycle estimate, the 100% effective-rain default and the 15% flow-deviation threshold are planning defaults, labelled as such in the app.
- Of the sibling repositories, only `Branch-367` was used as a model for layout and checklist conventions.
