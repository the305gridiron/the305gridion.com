# The 305 Gridiron
Welcome to The 305 Gridiron — your home for passionate, hilarious, and brutally honest Miami Dolphins fan takes. We’re not former players. We’re not reporters. We’re just two Dolfans who bleed aqua and orange, and we’ve got opinions you’re gonna want to hear.

Every week we break down the latest news, roster moves, game reactions, draft drama, and everything in between — all with that Miami flavor. Whether we’re hyping up the next breakout star or roasting a 3rd & 12 screen pass, we keep it real, keep it fun, and always keep it Dolphins. Fins up, baby. 🐬🔥

New episodes weekly. Subscribe and ride with us through every win, loss, and wild ride in between.

Check us out on [Youtube](www.youtube.com/@The305Gridiron) for all of our great content.

## The admin

Log in at `/login`. `/admin` opens on **Overview**: what needs a person, with a link to the page that fixes it (`src/hooks/useAdminTasks.js`). Each job has its own page in the menu, and everything saved there goes straight to the live site.

- **Homepage videos** reads the YouTube playlist again on demand. Uploading and scheduling videos will go here.

- **Schedule** lists every game, to edit in place. It's in Xano. The result comes from the score, and missing videos are suggested from our own YouTube playlist by air date (`src/admin/gameTasks.js`). Deploy previews edit the live schedule.
- **Mock drafts and draft results** from 2027 on are entered by hand and kept in Netlify Blobs (`netlify/functions/draft-room.js`). Deploy previews have their own copy. 2026 is still in Xano. To add a year, add its picks to `STARTING_PICKS` in `netlify/lib/draftRoom.js`.
- **The draft simulator** is public at `/simulator`, linked from Mock Drafts, whenever the Big Board is showing to visitors. A finished draft becomes a picture to share (`src/simulator/shareCard.js`). When you're logged in, the same page can also save a mock and load college stats, and works while the board is hidden. Each pick gets a letter grade (`gradePick` in `src/simulator/engine.js`). Trades are scored on the Jimmy Johnson chart, and fans can force one the other team rejects (`src/simulator/trades.js`). You make Miami's picks from Josh's board and the other teams pick for themselves (`src/simulator/engine.js`). A finished draft can be saved as an unpublished mock. The draft order, team needs, outside ranks and players who aren't on our board are a dated snapshot in `src/simulator/draft2027.js`, with their sources: replace the order when the season ends and again after compensatory picks are awarded. Each player's college seasons come from [CollegeFootballData](https://collegefootballdata.com/) through `netlify/functions/college-stats.js`: set its key as `CFBD_API_KEY` in Netlify, redeploy, then load them from Notes in the simulator. They're saved in Netlify's storage, and only read again when someone presses the button there.
- **Older screens** (`/admin/old`, by address only, nothing in the menu links there) are the previous table editors, for jobs the new ones don't do, such as adding a new season's games.

## Josh's workbook

`/time-machine` and the 2027 Big Board show data from Josh's draft workbook. The workbook lives in Google Drive and is the only source of truth: the site reads it and never writes to it.

- **Setup:** set `DRAFT_FILE` in Netlify's environment variables to the workbook's Google Drive link, shared as "Anyone with the link". Netlify only picks up a new or changed variable on the next deploy: push a commit, or open Deploys in Netlify and trigger one.
- **Updating:** Josh saves over the same Drive file (Manage versions, then Upload new version). The admin checks the file when it opens. Under **Big Board data**, review the changes and publish; "Refresh from Josh's file" reads it again. A file with a problem is rejected and the live version stays up.
- **Showing the 2027 Big Board** is its own switch, also under Big Board data. Publishing the file never makes it public; once it is public, publishing updates it. Hiding it closes the public simulator, and the Big Board page opens on 2026 instead of 2027.
- **Deploy previews** keep their own published copy, so testing there never changes the live site.
- `npm test` checks the workbook reader and the comparison rules.
