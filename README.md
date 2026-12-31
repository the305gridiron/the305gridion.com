# The 305 Gridiron
Welcome to The 305 Gridiron — your home for passionate, hilarious, and brutally honest Miami Dolphins fan takes. We’re not former players. We’re not reporters. We’re just two Dolfans who bleed aqua and orange, and we’ve got opinions you’re gonna want to hear.

Every week we break down the latest news, roster moves, game reactions, draft drama, and everything in between — all with that Miami flavor. Whether we’re hyping up the next breakout star or roasting a 3rd & 12 screen pass, we keep it real, keep it fun, and always keep it Dolphins. Fins up, baby. 🐬🔥

New episodes weekly. Subscribe and ride with us through every win, loss, and wild ride in between.

Check us out on [Youtube](www.youtube.com/@The305Gridiron) for all of our great content.

## Draft Time Machine

`/time-machine` shows data from Josh's draft workbook. The workbook lives in Google Drive and is the only source of truth: the site reads it and never writes to it.

- **Setup:** set `DRAFT_FILE` in Netlify's environment variables to the workbook's Google Drive link, shared as "Anyone with the link". Netlify only picks up a new or changed variable on the next deploy: push a commit, or open Deploys in Netlify and trigger one.
- **Updating:** Josh saves over the same Drive file (Manage versions, then Upload new version). In the admin, open the Time Machine tab, press Refresh, review the changes, and publish. A file with a problem is rejected and the live version stays up.
- **Deploy previews** keep their own published copy, so testing there never changes the live site.
- `npm test` checks the workbook reader and the comparison rules.
