# Publish Project 180

The release is published from the `main` branch with Pages configured to **main / (root)**. App files are served directly from the repository root.

## Simple upload from a computer

1. Unzip `project-180-ready.zip`.
2. Open https://github.com/TylerShep/project-180 and select the `main` branch.
3. Choose **Add file → Upload files**.
4. Drag the extracted **contents** into the upload area. `index.html`, `app.js`, `model.js`, `style.css`, `sw.js`, `manifest.webmanifest`, and the `icons` folder must be at the repository root. Do not upload the ZIP itself or put everything inside a second `project-180` folder.
5. Include the README, tests, package files, and documentation to retain the full codebase. Include `.nojekyll` and `.gitignore` if your file picker shows hidden files; this app also works without Jekyll processing of any special directories.
6. Commit to `main` with a message such as `Build mobile weight-loss tracker`.
7. Check the repository's **Actions** tab for a successful Pages deployment.
8. Visit https://tylershep.github.io/project-180/ and verify the Project 180 dashboard appears. GitHub Pages may take a few minutes to update.

## Install on iPhone

1. Open https://tylershep.github.io/project-180/ in **Safari**.
2. Tap **Share → Add to Home Screen**.
3. Turn on **Open as Web App** if shown; tap **Add**.
4. Open the new **180** icon while online to finish caching.
5. Check Settings, and use the installed app consistently for your entries.

Your profile starts at 220 lb, a 180 lb goal on June 1, 2027, male, age 28, 70 inches, sedentary. The initial adaptive target is 1,625 calories/day; turn adaptive mode off to use the editable 1,600 manual target. Activity can be changed whenever your routine changes.

Export a backup regularly to Files or iCloud Drive. There is no automatic cloud sync, and Safari and the installed app may have separate storage. To move records, export from the original app and restore in the destination.

## Future code updates

Update source files and increment the cache version in `sw.js` whenever runtime files change. Merge to `main`; Pages redeploys. Fully close and reopen existing app tabs after the new service worker installs. The update does not delete locally saved records. Keep regular JSON backups in Files or iCloud Drive.
