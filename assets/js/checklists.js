/* Checklist content for irrigation.html. Prefix "ADDED:" = recording/verification aid, "VERIFY:" = needs site confirmation.
   Steps are general practice written for a ballpark; none has been verified against the installed equipment. */
window.WWS_CHECKLISTS = (function () {
  const BASELINE = 'Baseline BaseStation 3200 owner’s manual (soak cycles, soil-moisture lower/upper limits, flow monitoring)';
  const WT = 'HydroPoint WeatherTRAK Smart Yard owner’s manual (root depth, 30-minute default between cycles, 50% MAD depletion model)';
  const job = [
    { k: 'date', label: 'Date', type: 'date' },
    { k: 'tech', label: 'Technician / crew' },
    { k: 'context', label: 'Day type', options: ['Home game day', 'Off day', 'Practice / BP', 'Event (non-baseball)', 'Maintenance window'] },
    { k: 'controller', label: 'Controller', options: ['WeatherTRAK', 'Baseline', 'Other / mixed'] },
    { k: 'forecast', label: 'Forecast / conditions' },
    { k: 'rain', label: 'Rain gauge, last 24 h (in)', type: 'number' },
    { k: 'meter', label: 'Water meter read (at start)' }
  ];
  return [
    {
      id: 'gameday', title: 'Game-day / daily walk', jobFields: job,
      desc: '<div class="added">Quick daily routine around batting practice, gates and first pitch. Log moisture on <a href="moisture.html">Turf Moisture</a> and anything you change on <a href="records.html">Records</a>.</div>',
      sections: [
        { id: 'gd0', title: '0. Pre-check', items: [
          { t: 'ADDED: Check the forecast for rain, lightning, wind and freeze; note it in Run info.' },
          { t: 'VERIFY: Confirm the day’s schedule (BP, gates, first pitch, other events) and the stadium’s water window. No program should run on the field while players or crew are on it.', n: 'The water window is not on file yet. Record it on the Programming page once confirmed.' },
          { t: 'ADDED: Read the controller / central-control status: active alarms, paused programs, rain-off, last run. Record alarm or fault text exactly as shown and do not clear it before logging.' },
          { t: 'ADDED: Record the rain gauge / weather-station reading for the last 24 hours (Run info and Records → Weather & events).' },
          { t: 'ADDED: Take moisture readings at the standard sample points (infield, outfield, berm) and log them on Turf Moisture.', s: 'USGA Green Section Record, “Site-Specific Irrigation Scheduling” – track readings over time to learn thresholds' }
        ] },
        { id: 'gd1', title: '1. Field walk', items: [
          { t: 'Walk infield, outfield, foul territory and the right-field berm for wet spots, geysers, sunken or tilted heads and overspray.' },
          { t: 'VERIFY: Check heads near the infield skin edge, bullpens and warning track for overspray onto skin, seating or walkways.', n: 'Head locations are not mapped yet. Mark problem heads in Records → Maintenance log.' },
          { t: 'Look for dry spots or stress (footprinting, blue-gray colour, wilt) and note the spot. Log it as an Observation on Turf Moisture.' },
          { t: 'Check quick couplers and hose bibs used for hand-watering: closed, capped, not leaking.' },
          { t: 'Check valve-box lids in walking and equipment paths (trip and vehicle hazard).' }
        ] },
        { id: 'gd2', title: '2. Post-game / end of day', items: [
          { t: 'Confirm the controller is back in automatic and no program was left paused or in rain-off by mistake.' },
          { t: 'ADDED: Log any manual runs, hand-watering, syringe or flush cycles (area, minutes) in Records → Maintenance log.' },
          { t: 'ADDED: Record open issues and who is following up.' }
        ] }
      ]
    },
    {
      id: 'weekly', title: 'Weekly check', jobFields: job,
      desc: '<div class="added">Weekly system health check. Water and flow numbers go to <a href="water-audit.html">Water Audits</a>; ET to <a href="et-data.html">ET Data</a>.</div>',
      sections: [
        { id: 'wk0', title: '0. Controller and programs', items: [
          { t: 'Compare each program’s start times, water days, water window and seasonal adjust / water budget % with the Programming sheet. Log any difference in Records → Program changes.' },
          { t: 'Check for open alarms, low batteries and communication faults. Record the text exactly.' },
          { t: 'ADDED: Update ET data (fetch recent ET on ET Data, or import the controller’s ET export).' }
        ] },
        { id: 'wk1', title: '1. Field operation', items: [
          { t: 'Run each zone for 1–2 minutes (manual start or program test) and watch the heads: arc, rotation, pop-up, clogged or missing nozzles, leaks. Log problem zones.' },
          { t: 'Check the master valve and flow sensor: flow reads zero with all zones off; compare zone flow with expected (Water Audits → Flow check).', s: BASELINE },
          { t: 'ADDED: Read the water meter and log it in Water Audits → Meter readings.' },
          { t: 'Clean the weather station / rain sensor and check that readings are plausible against the nearest NWS or Mesonet station.' },
          { t: 'ADDED: Review the last 7 days of moisture readings against the target limits.' }
        ] }
      ]
    },
    {
      id: 'monthly', title: 'Monthly / mid-season', jobFields: job,
      desc: '<div class="added">Monthly review. Records go to <a href="records.html">Records</a>; the audit tests are on <a href="water-audit.html">Water Audits</a>.</div>',
      sections: [
        { id: 'mo0', title: '0. Programs and data', items: [
          { t: 'ADDED: Back up / export the controller programs and store the file reference in Records → Documents.' },
          { t: 'Review soak / cycle settings against what you see on the field (puddling, runoff, dry spots). Adjust and log changes.', s: BASELINE + '; ' + WT },
          { t: 'ADDED: Review zone data (root depth, MAD, precipitation rate, efficiency, Kc) against observed performance. Update the zone sheet and log the reason.', s: WT },
          { t: 'ADDED: Compare this month’s water use with the budget and the ET estimate (Water Audits → Budget vs actual). Write down the reason for any large variance.' },
          { t: 'ADDED: If the grass blend changed (overseeding, sod), update the turf blend on Programming.' }
        ] },
        { id: 'mo1', title: '1. Hardware', items: [
          { t: 'ADDED: Catch-can (distribution uniformity) test on a rotating sample of zones, or a nozzle / arc / head-height check. Log results in Water Audits.', s: 'MAWEB, “Sports Turf Irrigation Tips” – DU ≥ 80% good, ≥ 85% for championship fields (general guidance, not a standard)' },
          { t: 'Check filters / strainers and the backflow assembly for leaks. Check the backflow test due date in Records → Documents.' },
          { t: 'VERIFY: Inspect valve boxes: lids, standing water, splice condition. If the field is 2-wire, check surge protection.', n: 'Wiring type and surge-protector locations are Need Verified.' },
          { t: 'Check soil-moisture sensors / handheld meter against a known reference and re-set limits if needed.', s: BASELINE + ' – set the lower limit at the maximum allowable depletion level, just before the turf begins to stress' }
        ] }
      ]
    },
    {
      id: 'startup', title: 'Spring start-up', jobFields: job,
      desc: '<div class="added">Return the system to service after winter. Do not start before the freeze risk has passed (VERIFY: Wichita freeze dates). Record each zone’s flow as a baseline for later flow checks.</div>',
      sections: [
        { id: 'su0', title: '0. Before pressurising', items: [
          { t: 'Check the NWS Wichita forecast. Do not pressurise the system while freezing temperatures are forecast.', s: 'weather.gov/ict (NWS Wichita)' },
          { t: 'Walk the site and open valve boxes: look for winter damage, cracked fittings, missing lids, rodent damage.' },
          { t: 'VERIFY: Close all drain valves and re-install any components that were removed at winterization (see the winterization record).', n: 'Drain-valve locations are not on file yet.' },
          { t: 'Confirm the backflow test certificate is current (Records → Documents).' }
        ] },
        { id: 'su1', title: '1. Pressurise and test', items: [
          { t: 'Open the supply valve slowly and fill the mainline slowly to avoid water hammer. Check for leaks at the backflow, mainline, valve boxes and couplers.' },
          { t: 'Run each zone one at a time. Check coverage, heads, pressure and leaks. Record each zone’s flow (GPM) in Water Audits → Flow check as the season baseline.', s: BASELINE + ' – flow monitoring compares actual flow with expected' },
          { t: 'Test the master valve, flow sensor and rain sensor.' },
          { t: 'ADDED: Read the water meter and record the start-of-season read.' }
        ] },
        { id: 'su2', title: '2. Controller and data', items: [
          { t: 'Verify controller date, time and season. Load or check the saved programs; confirm seasonal adjust / water budget and water window.' },
          { t: 'ADDED: Review the zone sheet for the new season: precipitation rate, root depth, MAD, efficiency, turf blend.', s: WT },
          { t: 'ADDED: Reset moisture target limits if the rootzone or turf changed. Log baseline moisture readings after the first full irrigation.' },
          { t: 'ADDED: Record unresolved issues, repairs needed and sign-off.' }
        ] }
      ]
    },
    {
      id: 'winterize', title: 'Fall winterization', jobFields: job,
      desc: '<div class="added">Drain the system before the first hard freeze. Compressed-air blow-out is for trained personnel only.</div>',
      sections: [
        { id: 'wn0', title: '0. Records and shutdown', items: [
          { t: 'ADDED: Take the final water meter read and finish the season water audit (Water Audits → Budget vs actual).' },
          { t: 'ADDED: Back up the controller programs (Records → Documents).' },
          { t: 'Check the NWS Wichita forecast and plan the work before the first hard freeze.', s: 'weather.gov/ict (NWS Wichita)' },
          { t: 'Shut off the water supply at the isolation valve and relieve system pressure.' }
        ] },
        { id: 'wn1', title: '1. Drain and blow out', items: [
          { t: 'VERIFY: Drain the backflow assembly according to its manufacturer’s instructions.', n: 'Make, model and location of the backflow assembly are Need Verified.' },
          { t: 'Trained personnel only: blow out zone by zone with eye protection, working from the farthest zone, until only mist comes from the heads. Repeat the sequence. Never exceed the pressure rating of the installed pipe, valves and heads.', n: 'Compressed air can burst components. Pipe, valve and head ratings are Need Verified. Never stand over pressurised pipe or fittings.' },
          { t: 'VERIFY: Open manual drain valves and low-point drains; leave them open.', n: 'Low-point drain locations are not on file yet.' },
          { t: 'Remove and store pressure gauges and any components the manufacturer says to remove for winter (VERIFY: flow sensor, weather station).' }
        ] },
        { id: 'wn2', title: '2. Controller and sign-off', items: [
          { t: 'Put the controller in rain-off / system-off after the blow-out is complete.' },
          { t: 'ADDED: List repairs and upgrades for next season in Records → Maintenance log.' },
          { t: 'ADDED: Complete sign-off.' }
        ] }
      ]
    }
  ];
})();
