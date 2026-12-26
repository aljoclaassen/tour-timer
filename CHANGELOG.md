# Changelog

Newest first. Versions follow SemVer. Each entry records the live Apps Script deployment version.

## [2.3.0] - 2026-12-26
Pages live now. Service worker cache: tour-timer-v31. The new Apps Script code is in the repo but **not deployed yet** (still version 14): it needs a new Google permission first, see the runbook, "Connecting video upload". Until then the admin page looks and works as before.
- Fixed: a long message in the TV's bottom strip wrapped onto a second row and pushed the screen up. Each message now stays on one row; only one that is too long gets smaller. The normal size is 1 point smaller.
- **Videos from the admin page** (once connected): TV media, Add a video. The page checks the file (MP4, H.264, up to 10 MB and 60 seconds), takes the stills itself, and saves it with the site's files on GitHub. Videos sit in the same list as pictures, with dates, order, and show or hide.
- **Media code** for a stand-in: opens only the TV media part of the admin page, no reports, change log or settings. Made from the Tour Timer menu; what it changes is marked in the change log.
- The two TV switches (media panel, guide photos) are also at the top of TV media.
- A video that is not on the site yet leaves the pictures alone and joins them when it arrives. New `tests/upload.test.js` (8 checks), one more in `tests/video.test.js`.

## [2.2.1] - 2026-12-26
Pages only. Apps Script stays on version 14. Service worker cache: tour-timer-v30.
- The video did not show on the waiting-area TV, although it played on a laptop. The likely cause is that some TV browsers cannot play a saved copy of a video. Each video now has three ways to show, tried in order: the saved copy, straight from the site, then still pictures from the video. The TV remembers which one works.
- The stills also fill the slot while a video downloads, so it is never empty.
- Lighter copy of the adoption video for the TV: 1024 x 632, 3.1 MB (was 8.6 MB), an easier H.264 setting, square corners.
- `tv.html?check=1` shows what the video player is doing, for a TV that gives no other sign. Four more tests.

## [2.2.0] - 2026-12-26
Pages only. Apps Script stays on version 14. Service worker cache: tour-timer-v29.
- First video: BOA Foundation "Adopt an animal" (22 seconds, no sound, 1280 x 790, 8.6 MB). It shows once the media panel is switched on in admin, Settings.
- A video can have dates (`from`, `until`). This one stops by itself after 15 January 2027, the last day of the offer.
- With tours every half hour and the media panel on, the media stays large until the call, 5 minutes before a tour. Hourly and busy days are unchanged.
- Two more checks in the tests.

## [2.1.0] - 2026-12-26
Pages only. Apps Script stays on version 14. Service worker cache: tour-timer-v28.
- **The TV's media slot can play short videos.** Files go in `assets/media/` and are listed in `config.js` (`tvVideos`, empty for now, so nothing changes on the TV yet). Each video plays in full without sound, then the picture slides take their turns; one video on its own repeats.
- The whole picture always shows, large or small. The video rests while the timer has the whole screen and starts from the beginning afterwards.
- The TV downloads a video once and keeps its own copy, which survives releases and a lost signal. A broken or missing video is skipped and tried again after 5 minutes.
- New `tests/video.test.js` (8 checks, dummy clips).

## [2.0.2] - 2026-12-26
Pages only. Apps Script stays on version 14. Service worker cache: tour-timer-v27.
- Fixed: after saving on the admin Settings tab, the form refilled with the old values. "Show guide photos" looked unticked although it was on, and the next save of any setting then switched photos off. The form now keeps what was ticked while saving, after saving, after Refresh and after a failed save.
- Fixed: a Settings page left open can no longer undo a media or photo switch changed on another device.
- Saving settings is one request instead of two, and the button reads "Saving" meanwhile. Two tests added.

## [2.0.1] - 2026-12-25
Pages only. Apps Script stays on version 14. Service worker cache: tour-timer-v26.
- The next tour line shown just after a tour leaves is three quarters of its 2.0.0 size (one and a half times the original). It stays on one row, even with a long guide name. The join countdown keeps its full size when an extra tour is announced.

## [2.0.0] - 2026-12-25
**Live version.** Pages only. Apps Script stays on version 14. Service worker cache: tour-timer-v25.
- "Test: sample data only" is gone from the phone and admin pages. Status in the documents now reads live, still on personal accounts.
- The TV heading reads "Guided Tours".
- Just after a tour leaves, the "Next tour ... with ..." line is twice its old size. Its countdown stays in one piece if a long name pushes it to a second line. When an extra tour is announced as well, the join countdown shrinks so every line fits. Test added on both themes.

## [1.11.0] - 2026-12-25
Apps Script deployment: version 14 (25 December 2026, 13:50, `v1.11.0 two TV themes`), same deployment and web address. Pages: commit 09a7142. Code.gs and Core.gs loaded from 09a7142 and checked identical; Api.gs unchanged.
- **Two TV themes only.** Sun disc (always light) and Forest and mustard (always dark), under the same names. Light, Dark and Earth and spots are gone from the phone, which now has one choice: More, TV theme. A saved or linked look that no longer exists falls back to Sun disc. The two themes themselves look the same as before.
- `tvTheme` and `tvBright` are no longer used in `config.js` or the Settings tab; `tvScheme` holds the theme. The change log reads "Changed TV theme".
- Service worker cache: tour-timer-v24.

## [1.10.4] - 2026-12-24
Pages only. Apps Script stays on version 13. Service worker cache: tour-timer-v23.
- Fixed: the TV's self-update relied on the service worker, which some browsers do not run. The TV now also reads the release name itself (5 seconds after opening, then every 5 minutes), fetches the new files and reloads once. Test added with service workers blocked (`tests/update.test.js`, 5 checks).

## [1.10.3] - 2026-12-24
Pages only. Apps Script stays on version 13. Service worker cache: tour-timer-v22.
- On the "Please make your way to the waiting area" screen the guide's photo sits left of the arrow and is now the same size as on the Next tour screen (it grew from 22% to 24% of the width before). Test added for both.

## [1.10.2] - 2026-12-24
Pages only. Apps Script stays on version 13. Service worker cache: tour-timer-v21.
- Fixed: after a release, reloading a page could still show the old version for up to 10 minutes, because GitHub Pages lets browsers reuse their copy that long (`max-age=600`) and `sw.js` accepted it. It now always checks for a newer file.
- The TV checks for a new release every 5 minutes and reloads itself. Phones and the admin page switch to it when opened or reloaded, but never once someone has touched the page.
- New `tests/update.test.js` (4 checks, with the same 10-minute rule as GitHub Pages).

## [1.10.1] - 2026-12-24
Pages only. Apps Script stays on version 13. Service worker cache: tour-timer-v20.
- "Your Guide" shows above the guide's photo (or initial circle) on the TV.

## [1.10.0] - 2026-12-24
Pages only. Apps Script stays on version 13. Service worker cache: tour-timer-v19.
- **Guide photo shown for longer.** The next guide's photo (or initial circle) shows as soon as the last tour's join time is over, until their own tour starts. Before, only in the last 5 minutes (`guidePhotoMin`, now removed). A guide must have tapped their name for that tour.
- **Guide photo much bigger.** About a quarter of the screen wide with the media panel off, beside the time, with the name under it. With the media panel on it shrinks so the time stays the biggest item.
- New photos are saved up to 480 pixels square (was 240), so they stay sharp at the new size. Photos saved before this need adding again to gain the sharpness.
- Fixed: with no next time set, "You can still join" said "That was the last tour today". It now asks guests to ask a guide, unless a guide has ended the day.
- Tests: media 22 (three new: photo timing, photo size and nothing cut off, no false last-tour line).

## [1.9.0] - 2026-12-24
Pages only: commit e571014. Apps Script stays on version 13. Service worker cache: tour-timer-v18.
- **Bold by default; Bright removed.** The TV's big time is bold (700) and its main lines semi-bold (600) on every look and colour scheme. The Bright button is gone from the phone; an old Bright setting is ignored. Bright's other effects (hiding the spots, narrowing or hiding the media panel) go with it.
- **Guests are required.** The phone's guest box is "Number of guests", with "Needed before you start. 0 if nobody came." Start now and Start at this time refuse an empty box and move to it; 0 is accepted. Step 2 ticks when filled.
- **Crop window for guide photos.** On the admin page, choosing a guide photo opens "Line up the photo": drag to place the face in the circle, zoom with the slider (up to 4 times), Save photo or Cancel. Keyboard: arrows move, + and - zoom, Enter saves, Escape cancels. Saves a 240-pixel square JPEG as before.
- The phone's TV section reads "TV screen: light or dark" and "TV colour scheme"; More's label names it.
- Tests: simple phone 22, media 19. Service worker cache: tour-timer-v18. No Apps Script change.

## [1.8.0] - 2026-12-24
Apps Script deployment: version 13 (24 December 2026, 10:47, `v1.8.0 TV colour schemes`), same deployment and web address. Pages: commit f010ac0. Service worker cache: tour-timer-v17. Api.gs, Code.gs and Core.gs loaded from f010ac0 and checked identical.
- **TV colour schemes.** Two more looks from "Tour Timer Branding Options" (26 October), alongside the current Sun disc: **Forest and mustard** (forest panel, mustard countdown, bar and spots) and **Earth and spots** (sand, olive and copper). Each works in light and dark. Chosen on the phone: More, TV screen, "TV colours". Kept in the Settings tab (`tvScheme`) so it lasts from day to day; the TV stays on Sun disc until one is chosen. A test link with `?scheme=forest` (or `earth`, `sun`) and `&theme=dark` shows a look on one screen only.
- The spot colour now follows the scheme (`--spot`): black on Sun disc and Earth light, mustard on Forest, copper on Earth dark.
- Tests: simple phone 20 (two new: scheme saved and shown on the TV; six looks rendered from test links). Service worker cache: tour-timer-v17.

## [1.7.0] - 2026-12-22
Apps Script deployment: version 12 (22 December 2026, 11:24, `v1.7.0 end of day, tour full, time first`), same deployment and web address. Pages: commit e63792d. Service worker cache: tour-timer-v16. Api.gs and Core.gs loaded from e63792d and checked identical; Code.gs unchanged. Includes the learnable simple phone (pages only, merged 20 December).
- **No more tours is the guides' call.** The TV no longer says "No more tours today" by itself when no time is left or set; it says "Please ask a guide when the next tour leaves". A guide taps More, "No more tours today" (asks to confirm); the phone then shows a "Tours are running again" button, and taking a tour undoes it too. New change type `dayend`.
- **Tour full.** In the "Left at" box, during the join window, a **Tour full** button stops the TV's "you can still join" countdown. The TV shows "Tour full: the 10:00 tour left at 09:50 with Thandi and is full", then the next time, or "please ask a guide". The guide sets the next tour as usual. New change type `full`.
- **Time first, at the top.** With no time set (custom / busy), step 1 is "Set the tour time" with the time box inside the Next tour card, above the names. With a time set, a "Change time" button in the card opens the box there. The time box is no longer under More.
- Tests: patterns 32, simple phone 18. Service worker cache: tour-timer-v16.
- **Simple phone, easier to learn** (from the 20 December audit: can a new guide use it after 10 minutes):
  - Start now is a bar fixed to the bottom of the screen, always visible, and names the tour and guide ("3. Start now · 10:30 with Thandi"). Before, with 8 guides it sat below the screen on every phone size tested.
  - Three numbered steps at the top (Tap your name, Count guests, Start now); step 1 ticks when a name is tapped. The name list says "Tap your name to take the 10:30 tour".
  - The day's tour times are asked for first only until chosen, then move under More. Rarer actions (change the time, already left, cancel, tour times, TV screen) are under one "More" section.
  - Tapping a name now says what happened: "Thandi has the 10:30 tour", or after a change of guide "The 10:30 tour is now Pieter's (was Thandi). Tap Thandi to change it back." Messages stay 6 seconds and sit above the Start bar.
  - A typed time is kept if you tap away before Set time. The selection stays on the tapped button after each redraw (keyboard and screen readers keep their place).
  - Every control is at least 44 pixels tall; labels are 15 pixels or more; inputs 16 pixels (no zoom on iPhone).
  - Add to home screen: `simple.webmanifest` and two app icons (`assets/img/icon-192.png`, `icon-512.png`). The installed icon opens the simple phone full screen; the phone key is remembered from the first visit, so it is not in any public file.
- New `tests/learnable.test.js` (11 checks: Start now on screen at 360x640, 375x667 and 393x852 with 8 guides; 44-pixel controls; label sizes; typed time kept; guide-change message; selection kept; home-screen install). Simple phone tests updated for the More section (15). Service worker cache: tour-timer-v15. No Apps Script change.

## [1.6.1] - 2026-12-20
Apps Script deployment: version 11 (20 December 2026, 23:01, `v1.6.1 TV skips empty tour times`), same deployment and web address. Pages: commit 2505ada. Service worker cache: tour-timer-v14. Core.gs loaded from 2505ada and checked identical; Api.gs and Code.gs unchanged.
- Fixed: when nobody took a tour, the TV kept showing "Tour starting now" for that time for 15 minutes after it, so arriving guests thought a tour was leaving. Now an empty time is called only until it arrives; from then the TV counts down to the next time. A tour a guide has taken but not yet started still shows as starting. The phone still lets a guide take the passed time for the 15-minute join window, and the TV then shows that tour. Two tests (`tests/patterns.test.js`, 29 checks). Service worker cache: tour-timer-v14.

## [1.6.0] - 2026-12-20
Apps Script deployment: version 10 (20 December 2026, 09:47, `v1.6.0 start at an entered time`), same deployment and web address. Pages: commit 203775b. Service worker cache: tour-timer-v13. Api.gs and Core.gs loaded from 203775b and checked identical; Code.gs unchanged.
- New on the phone: **Already left? Enter the time they left**, under Start now (tap to open). For a tour that left without anyone tapping Start now: enter the time and tap **Start at this time**. The tour starts at that time, so the TV's "you can still join" 15 minutes counts from it, and Undo start works from it. A time in the future or more than 2 hours back is refused on the phone and on the server (`startBackMin`).
- Tests: patterns 27, simple phone 15. Service worker cache: tour-timer-v13.

## [1.5.0] - 2026-12-20
Apps Script deployment: version 9 (20 December 2026, 09:28, `v1.5.0 undo start and cancel tour`), same deployment and web address. Pages: commit 8a70306. Service worker cache: tour-timer-v12. Api.gs and Core.gs loaded from 8a70306 and checked identical; Code.gs unchanged.
- New on the phone: **Undo start**. For 30 minutes after a tour starts (`undoStartMin`), a box under Start now shows "Left at 09:20: 09:30 tour with …" with an Undo start button. It puts the tour back to waiting at its time with the same guide, so the time, guide or guests can be fixed. Found live on 20 December: a tour started by accident could not be put back to 09:30.
- New on the phone: **Cancel the 09:30 tour**, under Start now, for a tour that has not left. It removes the tour, so its time and guide are free and no name stays selected. Both ask to confirm and are written to the change log ("Undid start", "Cancelled tour").
- New change types `unstart` and `cancel` (core.js/Core.gs, Api.gs). Tests: patterns 26, simple phone 14. Service worker cache: tour-timer-v12.

## [1.4.1] - 2026-12-19
Apps Script deployment: version 8 (19 December 2026, 14:48, `v1.4.1 early start frees its time`), same deployment and web address. Pages: commit f698938. Service worker cache: tour-timer-v11. Core.gs loaded from f698938; Api.gs and Code.gs already identical. A first attempt at 14:47 relabelled version 7 without making a new version (the version list had moved on screen); no code changed then.
- Fixed: a tour that left more than 15 minutes before its booked time kept that time, so the time could not be used again ("That time is already used"). Found live: a tour moved to 15:30 and started at 14:41 blocked 15:30 for the next tour. Now a tour that leaves that early gives its time back (`holdsSlot` in `core.js`/`Core.gs`, using `startGraceMin`); a tour that leaves on time keeps it. Two regression tests (`tests/patterns.test.js`, 23 checks).
- The phone now says whose tour holds a time when it refuses one. Service worker cache: tour-timer-v11.

## [1.4.0] - 2026-12-19
Apps Script deployment: version 7 (19 December 2026, 14:03, `v1.4.0 strip takes turns`), same deployment and web address. Pages: commit 692ea57. Service worker cache: tour-timer-v10. Api.gs and Code.gs loaded from 692ea57 and checked identical; Core.gs unchanged.
- The TV strip now takes turns instead of being taken over: the tour line (pattern, busy or "times may change"), then "Please stay on the paths and follow your guide" every time, then the admin messages in order. Each turn is 8 seconds (`tickerSec`).
- Each strip message has a choice on the admin page: "Take turns after the tour line" (the default) or "Show instead of the tour line", which stands in for the tour line while it shows (the paths line still follows). Kept in the Promo tab, new column G "Strip" (Rotate or Replace), which adds itself on the first save.
- The paths line is now in `config.js` (`tvBanners.always`); set it to '' to leave it out. New Sheets no longer get sample promo rows.
- Tests: media 18. Service worker cache: tour-timer-v10.

## [1.3.0] - 2026-12-19
Apps Script deployment: version 6 (19 December 2026, 13:21, `v1.3.0 switches, TV look on phone, varying times`), same deployment and web address. Pages: merge commit 1c6fc3d. Service worker cache: tour-timer-v9. Api.gs, Code.gs and Core.gs loaded into the editor from 1c6fc3d and checked identical before deploying.
- Fixed: moving a pattern tour to another time (for example 10:30 to 10:45 on hourly) left the old 10:30 as a tour time, so the TV showed 10:30 with no guide while the phone showed 10:45. The old time is now dropped for that day; the pattern carries on as before (11:30, 12:30). Change in `core.js`/`Core.gs` (`retime`, `dayTimes`) and `Api.gs` (the TV answer carries `movedFrom`). Regression test added (`tests/patterns.test.js`, 19 checks).
- Guide initial circles on the TV use Cango brand colours only: black with mustard, ink with white, slate with white.
- New: two switches in the admin page's Settings tab, "Show the media panel" and "Show guide photos and initial circles". Both start off, so the TV shows only the timer and the bottom strip. Kept in the Settings tab as `showMedia` and `showPhotos` (Yes/No); the rows add themselves on the first save. `tv.html?media=1` shows both on one screen only, for testing before guests see them.
- Guides need no code for this build: the simple phone never asks for one, so the Code column of the Guides tab can stay empty.
- `tests/media.test.js` now has 16 checks.
- New on the phone: "TV screen" at the bottom (tap to open): Light, Dark and Bright on or off. The choice is saved like any other change (works without signal) and kept in the Settings tab (`tvTheme`, `tvBright`), so it lasts from day to day. A TV link with `?theme=` or `?bright=` still wins on that one TV. New change type `look`.
- When a tour is set at a time outside the pattern, the TV strip changes to "Tour times may change at short notice today. Keep an eye on the timer and ask a guide", until an hour after that tour left; then it goes back to the pattern's wording, as the tours do. The guides confirmed that tours fall back into the pattern once it is quiet.
- The strip wording for each choice is now in `config.js` (`tvBanners`), so it can be changed without touching the code.
- Custom / busy: the TV strip now reads "Tours are moving quickly. Ask a guide when the next tour is, and keep an eye on the timer", and before a time is set the TV says to ask a guide instead of "No more tours today". Long strip messages wrap onto a second line.
- Tests: patterns 21, simple phone 13, media 16. Service worker cache: tour-timer-v9.

## [1.2.0] - 2026-12-19
Apps Script deployment: version 5 (19 December 2026, 12:32), same deployment and web address. Version 4 (18 December 2026, 22:52, `v1.1.0 simple phone`) carried slices 1a and 1b. Pages: merge commit 385c37f. Service worker cache: tour-timer-v6. Editor contents checked against the repo before deploying: Api.gs and Code.gs replaced from 385c37f, Core.gs already identical.

- Tour patterns: the day's tour times can come from a pattern (hourly on the half hour, every half hour, or custom/busy). New change type `pattern` in `core.js` and `Core.gs`; a change applies from the moment it is made. Nothing on the phone or TV uses it yet: that is slice 1b.
- No tour can be set for later than 19:00 (extra tours and the admin tour times).
- The TV answer now carries today's pattern changes.
- Added `tests/patterns.test.js` (15 checks).
- **Slice 1b, the simple phone** (`simple.html`, `assets/simple.js`): pick the day's pattern, tap a name, change the time, enter guests (optional), Start now. No codes. Works without signal.
- New change types `assign` (change the guide on a tour not yet started) and `retime` (change its time). A custom time is a tour time for that day. Pattern changes can come from the phone before anyone has tapped a name.
- The TV reads the day's pattern, so it shows the same next time as the phone.
- `tests/simple-phone.test.js`: 10 browser checks against the real page (Chromium), including no signal. `tests/patterns.test.js` now has 18.
- Service worker cache is now `tour-timer-v5`.
- **Slice 2, TV media and guide photos**: the admin page has a new first tab, TV media. There the admin adds, changes, hides and deletes TV messages and slides, and adds, changes or removes each guide's photo. Pictures are shrunk in the browser to a small JPEG and kept in the Sheet (Promo tab column F "Image", Guides tab column E "Photo"). See ADR 0002.
- The TV media panel shows slide pictures with their caption (the placeholder text is gone). The bottom strip shows the banner for the day's pattern, and the day's messages take over while any are showing. The next guide shows as a photo, or a coloured initial circle, from 5 minutes before the tour (`guidePhotoMin`).
- The TV asks for pictures only when the server's media stamp changes, so the normal 20-second answer stays small. The TV now redraws as soon as an answer arrives.
- New server actions: `media` (public, for the TV) and, behind the admin token, `mediaList`, `promoSave`, `promoDelete`, `photoSave`. Each change is written to the change log.
- Fixed: the admin tour-times check for 19:00 returned a bare text instead of an error, so the admin page could not show the reason.
- `tests/media.test.js`: 13 checks (server rules, admin page and TV in Chromium). Service worker cache is now `tour-timer-v6`.

### Earlier, documentation only
- `platform/apps-script/Core.gs` brought up to date with the live editor; it was not updated on 13 November.
- Added `docs/guide.md`, the plain-language App Guide.
- Completed `docs/brief.md`: how tours were tracked before, the success measure, the appetite, and the parked visitor-reminder idea.
- Public documents now name roles (Head of BOA Foundation, CEO, Information Officer) instead of colleagues' names.

## [1.0.1] - 2026-11-13
Apps Script deployment: version 3 (13 November 2026, 13:32), same deployment and web address. Pages: commits dd63244, 8b4353c, c013c48. Service worker cache: tour-timer-v3. Checked on 14 November 2026: the editor's Code.gs, Api.gs and Core.gs match the repo by checksum.

### Changed
- Leaving within 15 minutes of the slot now needs no reason (was 5), the same as the join window.
- A tour with booked guests is never flagged early or late, and needs no reason: booked groups always take the next tour.
- A form that shows an error keeps what the guide typed (times, counts, notes). Codes are still retyped.

## [1.0.0] - 2026-11-10
Apps Script deployment: version 2 (3 November 2026, 09:52), description "v1.0.0 test baseline". Pages: commit of 3 November 2026. Service worker cache: tour-timer-v2.

First tagged release. Records the build already in test use; no code changes.

### Changed
- Apps Script project renamed from "Untitled project" to "Tour Timer".
- Active deployment given the description "v1.0.0 test baseline". Same version and web address.

### Added
- `platform/apps-script/` with Code.gs, Api.gs, Core.gs and appsscript.json, copied from the live editor and checked by checksum.
- README, SETUP, AGENTS.md, CLAUDE.md, this changelog, the brief, ADR 0001, the decisions log and the runbook.

### Notes on earlier, unversioned builds
- 2026-10-28: setup guide version 1.
- 2026-10-30: first script files (Code.gs, Api.gs, Core.gs).
- 2026-11-02: pages uploaded to GitHub; `config.js` connected to the web app.
- 2026-11-03: updated Api.gs, Core.gs, app.js, core.js and sw.js. A "no tour" record no longer needs a time slot; the server skips one that has neither a tour nor a slot. Apps Script deployment version 2.
- 2026-10-30 to 2026-11-06: test use by sample guides. 2026-11-07 onwards: automatic daily report only.
