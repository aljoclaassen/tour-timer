# Tour Timer setup

About 45 minutes the first time. The app has been live since 25 December 2026 on personal Google and GitHub accounts; the owner confirmed on 19 December 2026 that all approvals and sign-offs were met. For a new copy, use sample data until its own approvals are in place.

## Part A: the Google Sheet and script
1. In your Google account, create a new Google Sheet named `Tour Timer (test)`.
2. Open Extensions › Apps Script. Rename the project `Tour Timer`.
3. Project Settings (gear icon): tick "Show appsscript.json manifest file in editor", and set the time zone to (GMT+02:00) Johannesburg. Tour times depend on this.
4. In the Editor, create three script files with + › Script, named `Core`, `Api` and `Code`. Replace the starter text in each with the matching file from `platform/apps-script/` in this repo.
5. Open `appsscript.json` and replace its contents with `platform/apps-script/appsscript.json`.
6. Save. Close the Apps Script tab and reload the Sheet. A Tour Timer menu appears after a few seconds.
7. Tour Timer › 1. Set up this Sheet. Allow the permissions it asks for (Sheet, Gmail to send the report, Drive to file reports, triggers for the daily report). "Unsafe" on the warning only means Google has not reviewed a script you wrote yourself.
8. Check the new tabs: Ops, Guides, Settings, Promo, Tours, Change log. Guides has four sample guides; Settings has a random admin code and phone key, and reportEmail set to your own address.
9. Tour Timer › 2. Turn on the daily report.
10. Deploy › New deployment: type Web app, execute as Me, access Anyone. Deploy and copy the Web app URL (ends in `/exec`). This is the only time you choose New deployment.
11. Open the URL in a browser. You should see `{"ok":true,"app":"Tour Timer",...}`. A sign-in page means access is not set to Anyone.
12. Add the deployment version to `CHANGELOG.md`.

## Part B: the pages on GitHub Pages
A free GitHub account serves Pages only from a public repo. The pages hold no codes, names, emails or keys, so that is acceptable for the test.
1. Create a repository named `tour-timer` and add this repo's files.
2. Edit `assets/config.js`: replace `PASTE_YOUR_WEB_APP_URL_HERE` with the Web app URL. Commit.
3. Settings › Pages › Deploy from a branch › main › / (root). Save.
4. After a minute or two the address appears at the top of the Pages screen.
5. In the Sheet's Settings tab, put that address in `pagesUrl`, without a slash at the end.
6. Tour Timer › Show the TV, phone and admin links. Copy the four links.

## Part C: the devices
| Device | Link | Set-up |
| --- | --- | --- |
| TV or stand-in screen | TV link | Open in the TV's browser and bookmark. Press OK on the remote once for full screen |
| Start point phone | Start point phone link | Open, then Add to Home screen. Keep on charge |
| End point phone | End point phone link | Same as the start point phone |
| Admin | Admin link | Any computer. Sign in with the admin code from the Settings tab |

The TV theme is chosen on the phone (More, TV theme). To fix one theme on one TV, add it to that TV's link: `tv.html?scheme=sun` or `tv.html?scheme=forest`. Phone links contain the phone key: don't share them outside the team.

## Part D: what to test
With two phones and the TV, using the sample guide codes in the Guides tab:
- [ ] TV shows the next tour and counts down.
- [ ] Start phone: sign in, take the next tour, add guests. The TV shows the guide's name within 20 seconds.
- [ ] Start the tour. The TV shows the join countdown for tours open to walk-ins.
- [ ] End phone: the tour appears under "Out on tour now". End it with the guide's code.
- [ ] A wrong code is refused on both phones.
- [ ] Flight mode on, log a change: the pill shows "No signal · 1 waiting". Flight mode off: it syncs, and the change log shows when.
- [ ] Flight mode on, close and reopen the phone page: it opens, and the waiting change is still there.
- [ ] Admin: the report, the change log, and a settings change reach the TV and phones within a minute.
- [ ] Tour Timer › Load two weeks of sample history, then check "Last 7 days" on the admin page.
- [ ] Close today and send the report: the email arrives with a CSV and PDF, filed in Drive; the Tours and Change log tabs fill in.
- [ ] Admin, Settings: with both TV switches off, the TV shows only the timer and the strip. Tick them, save: within a minute the media panel and guide circles appear. `tv.html?media=1` shows them on one screen even while they are off.
- [ ] Admin, TV media tab: add a photo for one guide, add a message, add a slide with a picture. Within a minute the TV shows them; hide or delete them and they go.
- [ ] A guide with no photo shows a coloured circle on the TV once the last tour's join time is over; the guide with a photo shows the photo.
- [ ] The bottom strip of the TV shows the banner for the pattern chosen on the phone; a message added on the admin page takes over until it is hidden.
- [ ] Start now with the guest box empty: refused and the box is highlighted. Enter 0: it starts.
- [ ] Admin, TV media: Add photo opens the crop window; drag and zoom, Save photo; the circle shows the lined-up face.
- [ ] Custom / busy with no time: step 1 "Set the tour time" is at the top. Set it, then tap a name.
- [ ] Start a tour, tap Tour full: the TV shows Tour full and the next tour, not the join countdown.
- [ ] With no time set, the TV says "Please ask a guide". More, No more tours today: the TV says No more tours. Tours are running again undoes it.
- [ ] Simple phone on the smallest phone in use: Start now is visible without scrolling; after tapping a name it reads "Start now · time with name".
- [ ] Add the simple phone to the home screen; the icon opens it full screen without asking for the key.
- [ ] Simple phone: open More, "Already left?", enter a time 10 minutes ago, tap Start at this time: the TV says it left at that time and you can still join.
- [ ] Simple phone: start a tour, tap Undo start: it waits again at its time with the same guide. Tap Cancel the tour: the time is free and no name is selected. The change log shows both.
- [ ] TV: open the TV link with `?media=1` added. Each video plays smoothly, without sound, and starts again; the timer stays correct beside it.
- [ ] Leave the start phone idle for 2 minutes: it signs out.
- [ ] Note the TV's mobile data use for a full day.

Write down anything slow, unclear or wrong, with the time it happened.

## Part E: changing the code later
See `docs/runbook.md`, "Updating the code". The repo changes first; the Apps Script editor second.

## Part F: moving to the organisation's accounts (later)
1. Make a copy of the test Sheet in the organisation's Google account (File › Make a copy copies the script too).
2. In the copy: delete all rows below the header in Ops, Tours and Change log; put the real guides and codes in Guides; set a new adminCode; set reportEmail to an organisational address; clear phoneKey, then run 1. Set up this Sheet to make a new one.
3. Run 2. Turn on the daily report, then make a new web app deployment (Part A, step 10). Put the new URL in `assets/config.js`.
4. Check `environmentLabel` is `''` in `assets/config.js` (it has been since release 2.0.0).
5. Transfer the GitHub repository to the organisation's account (Settings › Transfer), or create it there. Update pagesUrl in the Settings tab.
6. Release as its own version in the CHANGELOG.

## Security and POPIA
| Topic | Position |
| --- | --- |
| Stored | Guide first names and codes; every change with the guide who made it; guest counts; booked group names or booking references. No guest names, phone numbers or emails |
| Media code and GitHub key | The media code opens only TV media on the admin page. The GitHub key sits in the script's private properties, may change only this repository, and has an end date. Neither is ever in this repo or the Sheet's shared parts beyond the Settings tab |
| Who sees what | The TV shows tour times and guide first names only. Phones need the phone key; the admin page needs the admin code. Share the Sheet narrowly: it holds the codes |
| Codes | For attribution, not security. Someone with a phone link and technical skill could work out a 4-digit guide code. Keep the admin code to admin staff |
| Sample codes | The sample guide codes are written in `Code.gs`, which is public in this repo. Replace them in the Guides tab before go-live |
| Retention | The Ops tab grows by a few hundred rows a week. Agree an archive routine with the Information Officer, in line with the five-year retention rule |
| Approvals | The owner confirmed on 19 December 2026 that all approvals and sign-offs for going live were met |
