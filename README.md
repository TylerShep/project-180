# Project 180

A mobile-first, local-first weight-loss journal, hosted on GitHub Pages.

**Deployment URL:** https://tylershep.github.io/project-180/

## Use on iPhone

1. Open the site in Safari.
2. Tap Share → Add to Home Screen. Enable **Open as Web App** if offered, then Add.
3. Open the installed app once online before relying on offline mode.
4. Use Settings to review the starting profile, activity level, target, and goal date.
5. Log food and workouts throughout the day. Mark the food log complete when finished.
6. Check in Sunday morning under Review, using similar weighing conditions.
7. Export a JSON backup regularly to Files/iCloud Drive. Restore it to move devices.

Install before logging and use the installed app consistently. Safari and installed web apps can use separate storage. There is **no automatic cross-device sync**. Clearing site data, uninstalling the app, or losing the device can lose entries. No food, workout, or weigh-in records are transmitted to a server. Default profile values are in the public source; your entered records remain local. Device backups contain personal data; keep them private.

## Features

- Overview: measured and smoothed weight chart, goal path, pounds lost/remaining, and recent pace.
- Daily log: food increments, saved favorite meals, workout burn, editing/deletion, date navigation, completion status.
- Weekly review: weigh-in and reflection journal, measured and smoothed change since your last weigh-in, seven-day logging coverage, complete-day intake average, workout count, adaptive plan, and a pace-based goal-date estimate after enough data.
- Copy yesterday’s food entries into today to make repeat logging faster.
- A weekly backup reminder, backup content preview, cancel-safe restore, and optional automatic pre-restore download.
- Light, dark, or System appearance, saved with your local profile.
- Settings: editable weight/date goals, age/height/sex formula, everyday activity, adaptive/manual targets, intake floor, and exercise credit.
- Offline app shell, iPhone icons, manifest, bottom navigation, keyboard-accessible forms, and reduced-motion support.
- Validated backup/restore, failed-save notification, corrupt-data recovery, and cross-tab updates.

## Calorie model and limitations

Initial defaults: 220 lb, 180 lb goal on June 1, 2027, 70 inches, age 28, male, sedentary. Activity can be changed in Settings and should exclude workouts logged separately.

Mifflin–St Jeor resting energy × everyday activity estimates maintenance. Weight uses an exponential trend (50% new measurement / 50% prior trend). Recent pace is a regression over up to six weigh-ins, requiring three observations spanning at least 14 days.

Adaptive mode subtracts the lesser of the estimated deficit needed for the remaining goal and 750 calories/day, with a default 1,600-calorie floor and targets rounded upward to 25 calories. Initial estimated maintenance is approximately 2,369 calories/day and adaptive target 1,625. The user can turn adaptive mode off to use the 1,600 manual target. A floor is a product guardrail, **not a personalized medical safety threshold**. The app flags deadlines that exceed its guardrails; it does not promise the goal date.

With at least four weigh-ins in the latest 42 days spanning at least 21 days, at least 85% completed food logs between first and last weigh-in, and a plausible measured pace, maintenance blends 70% formula with 30% observed estimate. The observed estimate uses average completed-day intake minus credited workout burn plus weight-loss pace × 500, bounded to ±20% of the formula. Missing days are excluded, never treated as zero intake. Workout burn defaults to 50% credit and never increases the food allowance. Calorie-to-weight conversion is a rough heuristic, not the NIH dynamic model or a guarantee. Incomplete logging and water fluctuations limit accuracy.

Daily food targets are captured when logging or completing a day. Historical food targets are retained; the current day's target updates with the plan. Historical deficit estimates can change with profile settings and should be treated as estimates. On goal attainment by trend, adaptive mode moves toward maintenance. Past goal dates prompt a date review rather than extreme cuts.

Sources:
- [CDC: Steps for Losing Weight](https://www.cdc.gov/healthy-weight-growth/losing-weight/)
- [NIDDK: Eating and Physical Activity](https://www.niddk.nih.gov/health-information/weight-management/adult-overweight-obesity/eating-physical-activity)
- [Mifflin–St Jeor original paper](https://pubmed.ncbi.nlm.nih.gov/2305711/)

## Development

Vanilla JavaScript modules, CSS, and SVG. No production dependencies, build step, API keys, or external runtime assets.

```sh
npm ci
npm test
# Serve the parent directory so the test URL retains the GitHub Pages subpath:
python3 -m http.server 4173 --directory ..
# In another terminal:
npx playwright install chromium webkit
npm run test:mobile
ENGINE=webkit npm run test:mobile
```

`TEST_URL` overrides the default `http://127.0.0.1:4173/project-180/`. `CHROMIUM_PATH` can select an installed Chromium. Tests use isolated browser contexts and never alter real user data. Model tests run with built-in Node test tools. Browser tests cover 320, 375, 390, 430, 844, and 1280 pixel widths, core CRUD, offline persistence, and backup recovery. See `TESTING.md` for observed results and physical-device limits.

## Publish and update

GitHub → Settings → Pages → Deploy from a branch → **main / (root)**. All assets use relative paths so `/project-180/` works. `.nojekyll` disables Jekyll processing. Merge changes to main to publish.

Theme preference is stored with the app’s local data; older backups default to System appearance. When changing cached runtime assets, increment `CACHE` in `sw.js`. A web app update only changes cached app files; it does not remove local progress. An update installs atomically in the background and activates after old tabs close. Fully close/reopen the app to use an installed update. Data lives separately from the app-shell cache.
