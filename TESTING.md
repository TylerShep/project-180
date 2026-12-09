# Validation report

Tested December 9, 2026, against the source in this package.

## Passed

- **11 model/validation tests** using Node 24: initial metabolism and goal pace, calendar/year/leap-day/DST boundaries, smoothing and regression, declining maintenance with weight, activity changes, separate food/workout totals, incomplete-log exclusion, calibration coverage thresholds, expired deadlines, maintenance mode, manual targets, calorie floor, and malformed backups.
- **48 route/viewport checks:** all four views at 320, 375, 390, 430, 844, and 1280 CSS pixels in both Chromium and WebKit. No horizontal document overflow; one correctly selected navigation item per route.
- **Core mobile workflows in both engines:** food logging, saved favorite reuse, workout logging, editing/deleting entries, marking a day complete, reopening it on edits, reload persistence, weigh-in/reflection submission, activity preference changes, export download, malformed-import rejection, valid backup restoration, and preserved corrupt-data recovery.
- **Chromium offline:** service worker activation, reload without network, viewing existing entries, adding another entry offline, and retaining it after another offline reload.
- **No uncaught page JavaScript errors** in the completed browser suites.
- Visual review of the mobile overview and Settings pages. Replaced font-dependent navigation glyphs with SVG. Fixed a WebKit-specific restore-file-input overflow uncovered at 320px.
- JavaScript syntax checks and Git whitespace checks.

## Limits

- These are automated mobile-browser viewports, not a physical iPhone. Native iPhone Home Screen installation, Safari storage behavior, device keyboard, and OS eviction behavior still need a device check.
- **WebKit offline reload is not verified.** Linux Playwright WebKit returned an internal navigation error with network offline; interception-based network denial also blocked navigation. Service worker registration/control and ordinary reload passed. The WebKit suite explicitly reports this excluded check; the equivalent Chromium offline test passed.
- No live deployment test: the connected GitHub integration rejected branch creation and file writes with HTTP 403. The user elected to handle GitHub access later. No app code was merged or published by this session.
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
