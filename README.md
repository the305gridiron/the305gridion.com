# The 305 Gridiron
Welcome to The 305 Gridiron — your home for passionate, hilarious, and brutally honest Miami Dolphins fan takes. We’re not former players. We’re not reporters. We’re just two Dolfans who bleed aqua and orange, and we’ve got opinions you’re gonna want to hear.

Every week we break down the latest news, roster moves, game reactions, draft drama, and everything in between — all with that Miami flavor. Whether we’re hyping up the next breakout star or roasting a 3rd & 12 screen pass, we keep it real, keep it fun, and always keep it Dolphins. Fins up, baby. 🐬🔥

New episodes weekly. Subscribe and ride with us through every win, loss, and wild ride in between.

Check us out on [Youtube](www.youtube.com/@The305Gridiron) for all of our great content.

## The admin

Log in at `/login`. `/admin` opens on **This week**: what needs a person, Josh's file, and the last and next games. Everything saved there goes straight to the live site. Any other game can be edited with its pencil on the schedule page.

- **Schedule** is in Xano. The result comes from the score, and missing videos are suggested from our own YouTube playlist by air date (`src/admin/gameTasks.js`). Deploy previews edit the live schedule.
- **Mock drafts and draft results** from 2027 on are entered by hand and kept in Netlify Blobs (`netlify/functions/draft-room.js`). Deploy previews have their own copy. 2026 is still in Xano. To add a year, add its picks to `STARTING_PICKS` in `netlify/lib/draftRoom.js`.
- **Timestamps** (`/admin/timestamps`) has Gemini write a show's timestamps from its captions, then puts them above the hashtags in the video's description on YouTube. Saving changes the real channel, on deploy previews too. Setup is below.
- **Older screens** (`/admin/old`) are the previous table editors, for jobs the new ones don't do, such as adding a new season's games.

### Setting up Timestamps

Set these in Netlify's environment variables, marked as secret, then redeploy. Never put them in this repository, which is public.

- `GEMINI_API_KEY`: a Gemini API key from aistudio.google.com. The free tier is enough, as long as its Google project has no billing account.
- `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`: a Google OAuth client of type "Web application", in a Google Cloud project with the YouTube Data API v3 turned on. Its authorized redirect URI is `https://the305gridiron.com/.netlify/functions/youtube-callback`. Create it in Personal mode, or publish the app; a project left in "Testing" signs out every seven days.

Then open the Timestamps screen and press Connect YouTube, signed in to Google as the channel's owner. The sign-in is kept in Netlify Blobs (`netlify/lib/youtubeAccount.js`).

## Josh's workbook

`/time-machine` and the 2027 Big Board show data from Josh's draft workbook. The workbook lives in Google Drive and is the only source of truth: the site reads it and never writes to it.

- **Setup:** set `DRAFT_FILE` in Netlify's environment variables to the workbook's Google Drive link, shared as "Anyone with the link". Netlify only picks up a new or changed variable on the next deploy: push a commit, or open Deploys in Netlify and trigger one.
- **Updating:** Josh saves over the same Drive file (Manage versions, then Upload new version). The admin checks the file when it opens; review the changes and publish. A file with a problem is rejected and the live version stays up.
- **The 2027 Big Board is hidden** until someone presses "Show it to visitors" in the admin. Publishing the file never makes it public; once it is public, publishing updates it.
- **Deploy previews** keep their own published copy, so testing there never changes the live site.
- `npm test` checks the workbook reader and the comparison rules.
