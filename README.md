# Wichita Wind Surge – Turf & Irrigation Portal

Created for the Wichita Wind Surge AAA Team Stadium (Equity Bank Park, Wichita, KS).

A one-stop, enclosed set of data sheets for irrigation maintenance and reference, water-usage audits, records, historical and predictive ET, and turf moisture test logs. It follows the checklist style of the Branch repos (Branch-367) and borrows the ideas behind WeatherTRAK and Baseline controller programming, applied to a ball field. **Every page can be exported to CSV or printed / saved as PDF.**

> **FIRST DRAFT.** Atlas asset locations are site-verified. Other site details, including turf, soil, water window, flow rates and targets, need confirmation. Starting values are planning numbers, not recommendations.

## Pages

| Page | What it holds |
| --- | --- |
| `index.html` – Home | Facility profile, "needs attention" list, live counts, backup / restore, optional sample data |
| `irrigation.html` | Equipment register with due dates; game-day, weekly, monthly, start-up and winterization checklists; quick troubleshooting |
| `programming.html` | Zone data sheet, turf blends with weighted Kc, program sheet, run-time / precip-rate / soil-water calculators, WeatherTRAK-Baseline feature crosswalk |
| `et-data.html` | Daily ET0 and rain (manual, CSV, or Open-Meteo fetch), monthly summary and climatology, predictive soil-depletion schedule per zone |
| `water-audit.html` | Meter reads, budget vs actual, catch-can distribution uniformity, flow checks, audit checklist |
| `moisture.html` | Turf moisture readings, targets per field area, trends |
| `records.html` | Maintenance log, program changes, weather and events, documents and due dates, completed checklist runs |
| `site-data.html` | Read-only Atlas asset-location diagram and inventory, original site files and equipment manuals |
| `reference.html` | Formulas with worked examples, glossary, contacts, links and sources |

Real sports turf is often a blend. On **Programming → Turf blends & Kc** a field area can mix up to four species; its Kc is the percentage-weighted average, and every zone using that blend picks it up.

## Using it

- Static site, no build step and no server code. Open `index.html`, or publish the repo root with GitHub Pages (`.nojekyll` is included).
- The Site Data page loads the GeoJSON over HTTP; for local use, serve the repository (for example `python3 -m http.server`) rather than opening it as a `file://` URL. Its diagram is a relative location view, not a surveyed basemap.
- The source documents and maps are downloadable by anyone who can access the published site; read-only does not make them private.
- Data is saved **only in this browser** (`localStorage`, keys prefixed `wws.v1.`). Nothing is sent anywhere except the optional Open-Meteo request. Use **Home → Backup & restore** to download a JSON copy and restore it on another machine or browser.
- Tables export with **Export CSV** and import with **Import CSV** (columns are matched by name). **Print / Save PDF** prints the current tab, or **Print all tabs**.
- To show the team logo in the upper-right corner of every page, save it as `assets/logo.png`.
- Home → **Load sample data** fills the pages with clearly labelled demo rows (`SAMPLE – not real data`) so you can see how everything fits together; **Remove sample data** deletes only those rows.

## Tests

The calculation core (`assets/js/core.js`: CSV, ET, water balance, DU, meter usage) is covered by Node's built-in runner:

```
node --test tests/
```

## Data sources and caveats

- **Open-Meteo** supplies ET0, rain and temperature on the ET page. It is modeled on a roughly 25 km grid (not a measured on-site value), the archive lags about 5 days, and the free tier is for **non-commercial use** only. Replace it with on-site weather-station readings when you have them.
- Kansas Mesonet ET page for local comparison: https://mesonet.k-state.edu/agriculture/et/
- Method references used in the app: HydroPoint WeatherTRAK Smart Yard manual (MAD, root depth, cycle defaults), Baseline BaseStation 3200 documentation (soak cycling, moisture limits, flow monitoring, water budgets), USGA Green Section articles on moisture-based and ET scheduling, and MAWEB sports-turf irrigation tips (Kc and DU figures). Each page cites the figures it uses.
- Kc starting values, the maximum-cycle estimate, the 100% effective-rain default and the 15% flow-deviation threshold are planning defaults, labelled as such in the app.
- Of the sibling repositories, only `Branch-367` was used as a model for layout and checklist conventions.
