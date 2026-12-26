# Decisions log

Small decisions, one line each. Costly-to-reverse decisions get a full ADR in this folder.

| Date | Decision | Why |
| --- | --- | --- |
| 2026-10 | Public GitHub repo on a personal account for the test | Free GitHub Pages needs a public repo; the pages hold no codes, names or keys |
| 2026-10 | Guide codes are 4 digits; the admin code is 6 or more characters | Codes record who did what, not security; the admin code guards settings |
| 2026-10 | Phones queue changes offline and resend with original times | No reliable signal at the start and end points |
| 2026-10 | TV refreshes every 20 seconds, phones every 15 | Fresh enough for a waiting area; low mobile data use |
| 2026-11-03 | A "no tour" record no longer needs a time slot | Extra tours have no scheduled slot |
| 2026-11-10 | Apps Script code kept in `platform/apps-script/` | SOP v0.2 Platforms rule: the repo is the source of truth |
| 2026-12-17 | Tour patterns (hourly, every half hour, custom/busy) replace fixed preset times on the simple phone; patterns run 08:30 to 16:30 | Tour timing varies day to day; the last tour is between 16:00 and 17:00 |
| 2026-12-17 | Latest tour that can be set is 19:00 | Owner's instruction; leaves room for late and extra tours |
| 2026-12-19 | Guide photos and TV slides are kept as small pictures in the Sheet and managed on the admin page (ADR 0002) | The owner must change media himself after the build, with no GitHub steps |
| 2026-12-19 | The TV strip shows the pattern banner unless a day message is showing; the next guide shows from 5 minutes before the tour | Owner's brief: the banner follows the pattern and messages take over |
| 2026-12-19 | No guide codes for this build; TV media panel and guide photos switched off by default, switched on from admin Settings | Owner wants the bare minimum for go-live and to test media himself first |
| 2026-12-19 | TV look (light, dark, bright) chosen on the phone, kept in the Settings tab | Owner's choice: guides at the TV control glare; tucked away to avoid accidental taps |
| 2026-12-19 | Tours keep the fixed pattern after a moved or custom time; the TV strip says times may vary until an hour after such a tour | The guides confirmed tours fall back into the pattern once it is quiet |
| 2026-12-19 | Go-live approvals met: guide first names on the TV (Information Officer and Head of BOA Foundation, guides agreed), one simple phone with no codes (process owner plus Head of BOA Foundation or CEO), TV strip wording (social and marketing). Confirmed by the owner | Needed before real names go in |
| 2026-12-19 | TV strip takes turns: tour line, then the paths line, then admin messages; a message can be set to stand in for the tour line | Owner wants the timing and safety words always shown, with more control over messages |
| 2026-12-19 | A tour that leaves more than 15 minutes before its time gives that time back | It never left at that time; keeping it blocked the next tour |
| 2026-12-20 | Simple phone gets Undo start (30 minutes) and Cancel for a tour not yet left | A tour started by mistake could not be fixed on the phone |
| 2026-12-20 | Simple phone can start a tour at an entered time, up to 2 hours back | Guides sometimes leave before tapping Start now; the TV join window must count from the real departure |
| 2026-12-20 | An empty tour time is called on the TV only until it arrives, then the TV moves to the next time | "Starting now" for a tour nobody took confused arriving guests |
| 2026-12-20 | Simple phone reorganised for a 10-minute learn: three steps, Start bar always visible, rare actions under More, add to home screen | Audit: Start now was off-screen and daily and rare actions were mixed |
| 2026-12-22 | "No more tours today" only when a guide taps it; Tour full button stops the join countdown; time box at the top of the phone | The TV said no more tours wrongly; busy tours fill before 15 minutes; the phone asked for a time at the bottom |
| 2026-12-24 | TV colour schemes A (Forest and mustard) and C (Earth and spots) added beside B (Sun disc), chosen on the phone | Owner's branding options; lets the team try them on the real TV |
| 2026-12-24 | TV type bold on every look; Bright mode removed; guest count required on the phone; crop window for guide photos | Owner's go-live changes |
| 2026-12-24 | Next guide's photo shows from the end of the last tour's join time, at about a quarter of the TV's width | Owner: photos were too small and showed too briefly |
| 2026-12-25 | Only two TV themes: Sun disc (light) and Forest and mustard (dark); no separate light, dark or bright choice | Owner tested all six on the TV; these two suit the glare at different times of day |
| 2026-12-25 | Release 2.0.0 recorded as the live version, on the same Sheet, links and personal accounts | Real guides already use it; owner confirmed approvals on 19 December and go-live on 25 December |
| 2026-12-26 | Settings form edits a draft made on the first change and sends a TV switch only if it was changed | The old form refilled with stale values after a save, and the next save switched guide photos off |
| 2026-12-26 | Videos for the TV live in the repo (`assets/media/`) and are listed in `config.js`; the TV keeps its own copy | Media becomes a usual thing on the TV; a Sheet cell cannot hold a video, and a streamed one would need signal all day |
| 2026-12-26 | On half-hourly days with media on, the media stays large until 5 minutes before a tour; videos can have an end date | Owner's choice: the video would otherwise only ever be small on those days; an expired offer must not stay on the TV |
| 2026-12-26 | Each TV video has three ways to show: saved copy, direct file, stills | The video did not show on the waiting-area TV; TV browsers differ and the slot must never be empty |
| 2026-12-26 | Videos added on the admin page are saved to the repo with a limited key; a media code for stand-ins | ADR 0003 |
| 2026-12-26 | Strip messages stay on one row and shrink only if too long; normal size 1 point smaller | A second row pushed the screen above it up |
