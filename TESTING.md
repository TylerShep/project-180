# Validation report

Release validation in this file should reflect the current published feature release. Model and syntax checks were run December 10, 2026.

## Passed

- **16 model/validation tests** using Node 24: initial metabolism and goal pace, calendar/year/leap-day/DST boundaries, smoothing and regression, declining maintenance with weight, activity changes, separate food/workout totals, incomplete-log exclusion, calibration coverage thresholds, expired deadlines, maintenance mode, manual targets, calorie floor, and malformed backups.
- Prior baseline: **48 route/viewport checks** across 320, 375, 390, 430, 844, and 1280 CSS pixels in Chromium and WebKit. No horizontal document overflow; one correctly selected navigation item per route.
- Prior baseline core workflows and Chromium offline workflows passed on the previous code. New copy-yesterday, theme switching, backup reminder, and safer restore browser workflows have not yet completed in this environment.
- Prior baseline suite reported no uncaught page JavaScript errors. Updated mobile script syntax check passes, but its full browser run is blocked by unavailable browser executables.
- JavaScript syntax checks and Git whitespace checks.

## Limits

- These are automated mobile-browser viewports, not a physical iPhone. Native iPhone Home Screen installation, Safari storage behavior, device keyboard, and OS eviction behavior still need a device check.
- **WebKit offline reload is not verified.** Linux Playwright WebKit returned an internal navigation error with network offline; interception-based network denial also blocked navigation. Service worker registration/control and ordinary reload passed. The WebKit suite explicitly reports this excluded check; the equivalent Chromium offline test passed.
- The current browser automation environment lacks its expected Chromium and Playwright WebKit executables. The standard Chromium download was blocked (HTTP 403), so updated end-to-end browser workflows are not claimed as run in this environment. The prior viewport/browser results above document the previously tested baseline. A physical iPhone check is still recommended.
- No clinical validation is claimed for the calorie estimator. Estimates are bounded heuristics and may differ materially from actual energy expenditure.

## Reproduce

Run `npm ci`, `npm test`, install Playwright browsers, and follow the README to serve the app. `npm run test:mobile` tests Chromium; `ENGINE=webkit npm run test:mobile` tests WebKit. The repository's Playwright version is pinned to the tested 1.62.1 runtime. Chromium was supplied by @sparticuz/chromium 158.0.1 because the standard download was unavailable; WebKit was the Playwright-provided 26.5 build. Linux WebKit dependencies were provided locally for the test run.

The browser tests use isolated temporary contexts and synthetic records. Test logs/backups/screenshots are excluded from the delivery package. Real user records are never committed.

## Quick check on your iPhone after publishing

1. Install via Safari → Share → Add to Home Screen before entering real data.
2. Open online once. Add a temporary food entry, favorite, workout, and weigh-in; edit/remove them to confirm controls.
3. Fully close/reopen the app and check persistence.
4. Turn on Airplane Mode, reopen, and test viewing/logging. If Safari cannot reopen offline, reconnect and open the installed app again to finish caching.
5. Export a backup to Files, then restore it and confirm the data.
6. Remove test records before beginning your regular journal.
