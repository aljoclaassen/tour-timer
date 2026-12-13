# Tour Timer: handover for the next chat (P4)

Written 10 December 2026 at the end of chat P3. Previous handovers: `tour-timer-handover.md` (P1, 16 October), `tour-timer-handover-p2.md` (P2, 29 October). Those still stand unless this file says otherwise.

**Status:** the full v1 system was built, set up on test accounts, fixed and updated in P3. A much simpler "placeholder" version is now wanted, to go live in about 10 days (aim: before the end of December 2026). The Brief for that is in section 3 and is waiting for Aljo's confirmation. No code has been written for it yet.

## 0. First thing in the new chat

1. Compare the repo's CHANGELOG with the last commit and tell Aljo if the project is behind (project rule 15). This chat could not see the repo after 13 November, and the repo now also has `docs/`, `platform/`, `AGENTS.md`, `CHANGELOG.md`, `CLAUDE.md` and `README.md`, which this chat did not create. Read them before planning.
2. Read this file, then section 3 (the Brief), then ask Aljo the open questions in section 5.
3. Work as Planner until the Brief is confirmed. Then Builder, Reviewer and Tester per the App Build SOP.

## 1. What exists (as of 13 November 2026, the last time this chat touched it)

| Part | Where | State |
| --- | --- | --- |
| Google Sheet "Tour Timer (test)" with Apps Script | Google account digitalsystemslead (the work-style Google account). Apps Script project id `1NM2lIEKgngpQ3x3izDsF76vIbfBwS-BDi1tsj74W9tuBlyML3O6WC99X` | Deployment "v1.0.0 test baseline" (formerly "Tour Timer v1 test"), same web address throughout. On version 3 on 13 November 2026. |
| Pages | GitHub repo `aljoclaassen/tour-timer` (public), published from the main branch root at `https://aljoclaassen.github.io/tour-timer` | Holds `tv.html`, `phone.html`, `admin.html`, `index.html`, `sw.js`, `assets/` and `apps-script/` |
| Test data | Four sample guides with sample codes, tour times 08:30 to 15:30 half-hourly, report email set to the digitalsystemslead address | Real names not yet entered as far as this chat knows |

How it works (details in P2 section 3): every change is one "op" appended to the Ops tab. `core.js` holds the rules and is identical to `Core.gs`. The TV polls every 20 seconds, the phone syncs every 15 seconds and keeps a queue when offline. A 15-minute trigger sends the daily report at 17:00 (HTML summary, CSV and PDF by email, filed in Drive).

### Changes made in P3 (all live on 13 November 2026)

1. **"No tour" on a gathering tour failed with "invalid slot".** Cause: the form sent the tour's id where the time slot belongs. Fixed in `app.js`, `Api.gs` (slot optional for `noTour`) and `core.js` (a no-tour with no slot and no existing tour is ignored and logged).
2. **Back button closed the whole page.** Fixed: opening a panel adds a history entry and Back closes the panel instead.
3. **Reasons were a hindrance.** `startGraceMin` raised from 5 to 15 minutes (same as the join window). A tour with booked guests never needs a reason and is never flagged early or late in the report. A booked or extra tour with a group name needs no reason. A public extra tour with no group name still asks for one.
4. **Forms lost what the guide typed after an error.** Fixed: times, counts and notes are kept (guide codes are not).
5. **Day close:** there is no end-of-day button on the phones, by design. The day closes automatically at 17:00 or from the admin page (Report tab, Close today and send report). Aljo was offered an "All tours done" button on the phone and has not asked for it.
6. Service-worker cache name is `tour-timer-v3`.

### How updates are made (lessons from P3)

- Script change: paste into Apps Script, save, then Deploy, Manage deployments, pencil, Version: New version, Deploy. Never "New deployment".
- `core.js` change: paste the same text into `Core.gs`.
- Page change: commit to GitHub and bump `CACHE` in `sw.js`.
- Two Google accounts are in play: check which one is signed in before opening the Sheet or Apps Script.
- The phone page was tested in a real browser against a mock back end (the real `Core.gs` and `Api.gs` run in Node with an in-memory store). That harness was not saved. Rebuild it before changing phone behaviour. It needs Playwright, a fake clock and a small server that runs `Api.gs`.
- Two private helper pages (copy buttons for pasting files) were published as artifacts: "Tour Timer Script Files" and "Tour Timer Site Files". Aljo may delete them.

## 2. What Aljo told us on 10 December 2026

- The timer must go up sooner than planned because the busy season is coming.
- Guides should no longer juggle two phones. One phone controls the tour inputs. It lives at the **start point**. There is **no end point phone** in this version.
- **Go-live date:** about 10 days from 10 December. It depends on the maintenance team building an enclosure for the TV, which moves from a covered area to a place with much more sun and rain exposure. Aljo will ask for a little extra time if needed but wants it done before the end of the year.
- **First names on the TV are fine.** Aljo is also considering **a photo of the guide** on the TV, shown about 5 minutes before a tour, so guests can identify their guide.
- **Placeholder version:** it is just a timer. The phone needs only a time input and a guide input, so guests see when the next tour is and who the guide is.
- The phone needs: **preset tour times to tap**, a **custom time**, **shorter interval settings** for the busy season (tours start on a whim), and a **quick "start tour now" button**.
- **Guest numbers:** Aljo will confirm with everyone whether guests are entered. If yes, a report with only tour times and guest counts (how many tours, how many people) is wanted.
- The timer must be very easy. In an emergency, any manager, including the C-suite, may need to run it when a guide is unavailable. It must also be good for guests.
- The TV window must also carry **short, soft promotional headings** (specials, events, products), because people glance at it for a moment. Promotion is minimal for now.
- There is no ad copy and no product catalogue in the WhatsApp bot yet, except donations and the Donorbox campaigns.

### Decisions made by Aljo on 13 December 2026

- **Guide photos:** approved. Until all photos are collected, the TV shows a **coloured circle with the guide's initial**. A photo replaces the circle per guide as each photo is supplied. Photo files go in the repo, so they are publicly viewable at the site address; Aljo has accepted this.
- **Accounts:** stay on the personal GitHub and the digitalsystemslead Google account for now. Aljo keeps the code and will move to organisation accounts later (Part F of the setup guide, needing Carmen then Douglas). Not a go-live blocker.
- **Codes:** no code in simple mode. Tap a name. No extra admin on the phone: time, guide, guest count, nothing else.
- **Promo window:** wanted (headings from the Promo tab, shrinking as the next tour approaches).
- **Message strip:** Aljo also wants a line along the bottom of the TV for a message about the day (a news-ticker style strip that repeats). He is unsure it is needed given the promo window. Proposed answer: build it as a single "Today's message" cell in the Sheet, shown as a strip only when filled in, hidden when empty.

- **TV look from the phone (13 December):** Aljo wants Light, Dark and Bright to be a plain setting on the phone, so nobody has to use the TV remote or keep three bookmarks. Not an admin or security matter; keep it simple. The phone saves the choice in the Sheet and the TV picks it up on its normal 20 second check. Target: after the simple timer is complete.
- **TV facts (13 December):** the TV's built-in browser (just called "Browser") loaded the timer link and the timer displays, so the bookmark works. The About screen shows a Hisense-type software version and a Netflix ESN starting HISETV, so it appears to be a Hisense TV; the model number is only on the back label and is not needed yet. The device ID on the About screen is not needed and is not recorded here. Open check: the TV clock showed the wrong time. Likely cause is the TV's own clock or time zone (Settings > Date and time, set UTC+02:00 Johannesburg). Aljo to report by how much it is off; if the TV clock is right and the page is wrong, it is a bug to investigate first.

## 3. Brief (draft, to be confirmed by Aljo)

- **Problem:** Guides run two phones in busy periods, and a manager cannot easily cover for an absent guide.
- **Users:** guides, standby managers, guests looking at the TV.
- **What to build:** a "simple mode" on the existing system, not a new system. One start-point phone with big tap targets: next tour time (preset buttons, custom time, quick "start now"), guide picker, optional guest count. TV shows the next tour time, the guide's first name, and from 5 minutes before the tour the guide's picture if consent is in place. A promo window shows short headings from the Promo tab (each with start and end dates) and shrinks as the next tour approaches. An optional "Today's message" strip runs along the bottom of the TV and appears only when the Sheet cell has text.
- **Why reuse the existing system:** the Sheet, daily email report, trigger and TV are already built and tested. A second system would double the upkeep and delay go-live. The full mode stays available for later.
- **Success measure:** a manager who has never seen it can set the next tour in under 30 seconds without help. A guest can read the TV from the queue in a couple of seconds.
- **Appetite:** 10 days, target before 31 December 2026. If the appetite runs out, propose cuts, not extensions.
- **No-gos:** no guilt or pressure messaging; no prices the bot does not hold; no promises about animal experiences; no audio; no end point phone.

### Suggested slices

1. Simple mode on the start phone: preset times, custom time, quick start, guide picker, guest count optional. Tests and evidence.
2. TV: next tour time and guide first name, then guide photo at 5 minutes before, then promo headings.
3. Report: tour times and guest counts only, by email at 17:00.
4. Bright conditions for the sun (this was "v10" in P2). **Do it after the TV is installed in its new spot.** The three sun photos from October (9am, 12pm and 3pm light) show the old spot, so new photos are needed from the new position.
5. Quick guide for managers (one page, large type, Cango brand) and update `docs/guide.md`.

## 4. Promo headings (draft, from the WhatsApp bot's knowledge, read on 10 December 2026)

The bot is "Veronica" and its knowledge base is "Cango Wildlife and BOA Foundation Knowledge v9". Real offers it holds:

- Children aged 5 to 13 enter free from 5 December 2026 to 14 January 2027, up to 4 children per adult. The bot must never offer it outside those dates.
- Christmas lunch on 25 December (pre-booking and pre-payment essential).
- Premium ticket: entrance plus one Ambassador Animal Connection. It saves R150 per adult and R50 per child against buying them separately.
- Annual Ticket, Animal Adoptions, Crocodile Cage Diving (November to April), BOA Pods stays, and three BOA Foundation campaigns (Seresto flea collars, Shield The Cheetahs of Greystone, Flood Relief).
- Pensioners enter free every Thursday.

Draft headings (four words or fewer where possible): Kids 5 to 13 enter free; Christmas lunch, 25 December; Premium ticket: save R150; Visit all year: Annual Ticket; Adopt an animal; Crocodile Cage Diving; Stay at the BOA Pods; Help protect our cheetahs.

Rules taken from the bot: calm and practical tone, no guilt or emotional appeals; never quote prices for groups, parties or functions; Animal Connections cannot be promised (weather and animal welfare); dated offers must stop on their end date. Keep rand amounts off the TV wherever possible so the TV and the bot cannot disagree. Anneke approves guest-facing wording.

## 5. Open questions and decisions for Aljo

Items 1 to 3 were settled on 13 December (see "Decisions made by Aljo" above). Still open: the Brief confirmation and items 4 to 7. Items 4 to 6 can be answered inside the new chat; none blocks the first slice.

1. **Photos of guides (POPIA): settled.** Approved; coloured initial circle until photos arrive. Remaining check for the new chat: ask Aljo to confirm which photos exist so far, and that each guide knows the photo will be public.
2. **Accounts: settled.** Personal accounts for now.
3. **Codes: settled.** No codes in simple mode. Managers are added as names in the Guides tab. The log records the name tapped, not a verified person.
4. **Guest numbers:** entered or not? Design it as an optional field until Aljo has confirmed with the team.
5. **Interval settings:** which shorter intervals for the busy season (every 15 minutes, every 20 minutes)? Which preset tour times apply on a normal day?
6. **TV hardware and position:** model, and the date the enclosure will be ready. This decides when Bright conditions can be tested.
7. Real guide first names to enter (never paste codes in chat; Aljo enters them in the Sheet himself).

## 6. Approvals to name in any plan

- Process change (one phone, no end point phone): process owner plus Carmen Jacobs or Douglas Eriksen.
- Guest-facing wording on the TV: Anneke, with Tammy and Douglas for joint public content.
- Guide names and photos: Annelize Greeff (POPIA) and Carmen Jacobs.
- Moving to organisation accounts: Carmen, then Douglas.

## 7. Known weak points (not changed since P3)

- 4-digit guide codes are attribution only and could be worked out by someone technical. The admin sign-in has no lockout.
- The TV endpoint is unauthenticated by design. It shows only first names and tour times.
- Only the guide who owns a gathering tour can cancel it. Another guide cannot.
- The start phone signs out after 2 minutes idle.
- Audio is parked. The proposal deck still has the old green look. The Sun disc rebrand is a separate chat.

## 8. Working rules to carry over

- South African English, UK spelling, no em dashes. Currency as R21,000, dates as 3 October 2026.
- No placeholders in write-ups. Ask Aljo for missing details.
- Aljo has no coding background: define every term, explain why this option and not the alternative, and say where to click and why. Put any irreversible warning at the very top.
- Every question Aljo asks goes into the Concepts handbook.
- Read the Cango Wildlife Brand Guide (https://claude.ai/artifact/VsDu7ksrybqbbXQJM63wJ8) before any visual output. Branded letters are built as Word documents on the real letterhead.
- Synthetic data only until approvals are in. Never ask for or repeat codes, keys or passwords.
