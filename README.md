# Wichita Wind Surge – Turf & Irrigation Portal

Created for the Wichita Wind Surge AAA Team Stadium (Equity Bank Park, Wichita, KS).

A one-stop, enclosed set of data sheets for irrigation maintenance and reference, water-usage audits, records, historical and predictive ET, and turf moisture test logs. It follows the checklist style of the Branch repos (Branch-367) and borrows the ideas behind WeatherTRAK and Baseline controller programming, applied to a ball field. **Every page can be exported to CSV or printed / saved as PDF.**

> **FIRST DRAFT.** Atlas asset locations are site-verified. Other site details, including turf, soil, water window, flow rates and targets, need confirmation. Starting values are planning numbers, not recommendations.

## Pages

| Page | What it holds |
| --- | --- |
| `index.html` – Home | Facility profile (controller defaults to Hunter ACC2), "needs attention" list, live counts, backup / restore, optional sample data |
| `irrigation.html` | Equipment register (one-click load from the Atlas GeoJSON: Hunter ACC2, ICV valves, ICD-100 decoders, heads, couplers, municipal backflow and city meter); game-day, weekly, monthly, start-up and winterization checklists with a completed-runs history; quick troubleshooting |
| `programming.html` | Zone data sheet, turf blends with weighted Kc, program sheet, change log, run-time / precip-rate / soil-water calculators, WeatherTRAK-Baseline feature crosswalk |
| `et-data.html` | Daily ET0 and rain from NOAA at Wichita Eisenhower Airport (fetch, or Climate Data Online CSV import; Hargreaves-Samani ET0 estimated from the high and low), Open-Meteo as backup and forecast, local source and Weather Underground links, weather and events log, monthly summary, predictive soil-depletion schedule per zone |
| `water-audit.html` | Meter reads, GPM calculator built from the Wind Surge GPM workbook, budget vs actual, catch-can distribution uniformity, flow checks, standard audit, custom audit builder, audit history |
| `moisture.html` | Turf moisture readings, targets per field area, trends |
| `records.html` – Records & Site Data | Repairs log (physical repairs only), read-only Atlas asset-location diagram and inventory, original site files, equipment manuals and documents with due dates |
| `site-data.html` | Redirect to `records.html#site` so old links keep working |
| `reference.html` | Formulas with worked examples, glossary, SFMA bulletin reading list for the grounds crew and management, contacts, links and sources |

Audits and turf-moisture reports are submitted from their own pages (Water Audits and Turf Moisture); checklist runs are saved on the page that runs them (Irrigation → Completed runs, Water Audits → Audit history). Older checklist runs saved under Records are moved to those lists automatically the first time a page loads.

Real sports turf is often a blend. On **Programming → Turf blends & Kc** a field area can mix up to four species; its Kc is the percentage-weighted average, and every zone using that blend picks it up.

## Using it

- Static site, no build step and no server code. Open `index.html`, or publish the repo root with GitHub Pages (`.nojekyll` is included).
- The Records & Site Data page loads the GeoJSON over HTTP (and the Irrigation page does for its equipment load); for local use, serve the repository (for example `python3 -m http.server`) rather than opening it as a `file://` URL. Its diagram is a relative location view, not a surveyed basemap.
- The source documents and maps are downloadable by anyone who can access the published site; read-only does not make them private.
- Data is saved **only in this browser** (`localStorage`, keys prefixed `wws.v1.`). Nothing is sent anywhere except the optional NOAA and Open-Meteo requests. Use **Home → Backup & restore** to download a JSON copy and restore it on another machine or browser.
- Tables export with **Export CSV** and import with **Import CSV** (columns are matched by name). **Print / Save PDF** prints the current tab, or **Print all tabs**.
- To show the team logo in the upper-right corner of every page, save it as `assets/logo.png`.
- Home → **Load sample data** fills the pages with clearly labelled demo rows (`SAMPLE – not real data`) so you can see how everything fits together; **Remove sample data** deletes only those rows.

## Tests

The calculation core (`assets/js/core.js`: CSV, ET, Hargreaves-Samani, NOAA parsing, water balance, DU, meter usage, GPM, Atlas equipment rows) is covered by Node's built-in runner:

```
node --test tests/
```

## Data sources and caveats

- **NOAA** (Access Data Service, daily summaries) supplies rain and high/low temperature for Wichita Eisenhower Airport, station `USW00003928` (about 5 miles from the ballpark). It publishes no ET, so **ET0 is estimated with Hargreaves-Samani** from the high and low; this is an estimate, less exact than a measured Penman-Monteith value. The fetch runs in the browser and could not be tested against the live service here; if it fails, download a daily CSV from Climate Data Online in **Standard** units and use **Import CSV** then **Fill blank ET0**. A Wichita State University NOAA station could not be confirmed, so the ET page lets you enter another station ID. Weather Underground has no free keyless data service, so it is offered as links, and personal weather stations there are uncalibrated.
- **Open-Meteo** is the backup and forecast source on the ET page. It is modeled on a roughly 25 km grid (not a measured on-site value), the archive lags about 5 days, and the free tier is for **non-commercial use** only. Replace it with on-site weather-station readings when you have them.
- Kansas Mesonet ET page for local comparison: https://mesonet.k-state.edu/agriculture/et/
- **SFMA Technical Education Bulletins** (https://www.sportsfieldmanagement.org/knowledge_center/stmas-technical-education-bulletins/) are listed on the Reference page with our own short summaries; the bulletins themselves are not copied here.
- **Valve sizes:** the Atlas file lists five ICV valves as 1.5" and ten as 2". The equipment register uses 1.5" as stated by the site owner and flags the conflict as **Need Verified**.
- Method references used in the app: HydroPoint WeatherTRAK Smart Yard manual (MAD, root depth, cycle defaults), Baseline BaseStation 3200 documentation (soak cycling, moisture limits, flow monitoring, water budgets), USGA Green Section articles on moisture-based and ET scheduling, and MAWEB sports-turf irrigation tips (Kc and DU figures). Each page cites the figures it uses.
- Kc starting values, the maximum-cycle estimate, the 100% effective-rain default and the 15% flow-deviation threshold are planning defaults, labelled as such in the app.
- Of the sibling repositories, only `Branch-367` was used as a model for layout and checklist conventions.
