# Tour Timer: App Guide

What Tour Timer is, how it is built, and why, in plain language. For the general ideas (server, database, deployment, cache and so on) this guide links to the Concepts handbook in the `build-standards` repo instead of repeating them. Version 1, 14 November 2026, matching release v1.0.1.

**Status:** live since 25 December 2026 (release 2.0.0), with the real guides. Personal Google and GitHub accounts for now.

## 1. What it does, and for whom

| Who | What they see or do | Where |
| --- | --- | --- |
| Visitors in the waiting area | The next tour, its guide, a countdown, and how long they can still join a tour that has just left | The TV page |
| Guides at the tour start point | Take a tour, count guests, start it, split it, hand it over, log "no tour" | The start point phone |
| Guides at the tour end point | End tours, log tours that leave from there | The end point phone |
| Admin | Reports by day or range, the change log, settings, closing the day | The admin page, on any computer |
| Management | A daily email with a summary, a CSV file and a PDF, also filed in Google Drive | Email and Drive |

Tours run every hour on the half hour, from 08:30 to 15:30, all year. Admin can change the times.

## 2. How the parts fit together

```text
 TV page ──┐
 Start phone ──┼──> Apps Script web app ──> Google Sheet (the data)
 End phone ──┤      (the server)            Gmail (daily email)
 Admin page ──┘                             Drive (filed reports)

 The four pages are files on GitHub Pages. They hold no codes, names or keys.
```

| Part | Lives in | Job |
| --- | --- | --- |
| The pages: `tv.html`, `phone.html`, `admin.html` | GitHub Pages, from the public repo | What people see and tap: the front end (Concepts handbook, entry 2) |
| `assets/core.js` | The repo; an identical copy runs in Apps Script as `Core.gs` | The tour rules: what each tap does, how reports and the CSV are worked out |
| `assets/app.js` | The repo | Draws the three screens |
| `assets/config.js` | The repo | The server's web address and the TV's look. Public, so nothing secret |
| Apps Script (`Code.gs`, `Api.gs`, `Core.gs`) | Inside the Google Sheet; master copy in `platform/apps-script/` | The server: checks every change, stores it, answers the TV and phones, sends the report |
| The Google Sheet "Tour Timer (test)" | Google Drive | The data: every change ever made, guides and codes, settings, promo messages |
| `sw.js` | The repo | Keeps the pages opening without signal (Concepts handbook, entry 12) |

## 3. How tours work in the app (the subject)

These are the operating rules the app follows. They came from how tours actually run at the ranch, and can change as guides test it.

**A tour's life:** Unclaimed → **Take this tour** → **Gathering** (counting guests) → **On tour** → **Done**. Or **No tour**, with a reason and a count of visitors who chose to go self-guided.

| Rule | Setting now | Why |
| --- | --- | --- |
| A scheduled tour can be taken from | 60 minutes before | Lets a guide claim the next tour early without blocking later ones |
| Leaving early or late needs a reason after | 15 minutes either side; never for a tour with booked guests | Small delays are normal; bigger ones are worth knowing about. Booked groups always take the next tour. One-tap reasons: guests watching a cheetah walk, waiting for a booked group, waiting for late arrivals, or other with a note |
| TV calls guests to the waiting area | 5 minutes before | Time to gather without crowding |
| TV shows "you can still join" after departure | 15 minutes (admin can set 5 to 30) | Late arrivals can still catch up, but only on tours open to walk-ins that left from the start point |
| "No tour" can be logged | From 30 minutes before an unclaimed slot | Records why a slot did not run |
| Largest guest count accepted | 80 | Catches typing mistakes |
| Start phone signs out after | 2 minutes idle | The start phone is shared; a code is needed for anyone else's tour |

**Who's on the tour:** Public, Booked group, or Both. A booked group is recorded by a group or company name, or a booking reference for private bookings, never a surname. "Chose self-guided" is counted separately and left out of tour averages.

**Splits:** a guide can split a large tour in two while gathering. The second guide confirms with their code. The halves are shown as Split A and Split B with a shared colour; in the report a booked group appears once with both guides.

**Extra tours:** for groups that go at an unscheduled time. They can leave at any minute and do not use up the next scheduled slot.

**Finish details later:** a guide in a hurry can start a tour and fill in counts afterwards. The card turns amber, and the tour stays out of the report until the details are in.

**Handover:** passing a tour to another guide needs both guides' codes, or the admin code with a reason. Everything is logged.

**The TV never** says "delayed", and never shows codes, guest counts or group names. It shows tour times and guide first names only.

## 4. Why it is built this way

Each answer follows the six parts from the SOP.

### Why does Tour Timer have a server when the training tracker doesn't?

**Answer:** four devices share one set of tours, so something must hold it in the middle.

**Picture:** a whiteboard in the office that the two phones write on, the TV reads and admin checks. A notebook in one person's pocket would not work.

**Term:** *server*, see Concepts handbook, entry 3.

**Why not without one:** each phone would only know its own taps; the TV could not show who took the next tour.

**What would change it:** nothing while more than one device is involved.

### Why a Google Sheet as the database?

**Answer:** it is free, staff can read it like any spreadsheet, and Apps Script can use it directly.

**Picture:** a filing cabinet with a drawer per kind of record, where anyone with the key can open a drawer and read.

**Term:** *database*, see Concepts handbook, entry 4. The Sheet's tabs: **Ops** (every change ever made, never edited), **Guides**, **Settings**, **Promo** (ticker messages), **Tours** and **Change log** (readable versions, rewritten each day when the report sends).

**Turned down:** a hosted database such as Supabase: another account to approve and look after, and staff could not simply open it.

**What would change it:** many more devices, or the Ops tab growing very large. It grows by a few hundred rows a week, so an archive routine is needed before go-live.

### Why is every change saved as a separate entry in the Ops tab?

**Answer:** keeping every change, in order, means the current state can always be rebuilt and nothing is lost or overwritten.

**Picture:** a bank statement rather than a balance scribbled on a note. The balance can always be worked out from the statement, and every transaction can be traced.

**Term:** an *op* is one change: "Sam claimed the 10:30", "12 public guests", "started at 10:34". The Ops tab is *append-only*: rows are only ever added, never changed. `core.js` replays the ops to work out each tour.

**Turned down:** storing only each tour's current state. A late or repeated phone message could overwrite good information, and there would be no trail for the change log.

**What would change it:** nothing; this is what makes offline phones and the change log reliable.

### Why does the same `core.js` run on the phones and on the server?

**Answer:** so the phones and the server always apply exactly the same rules.

**Picture:** two referees using the same rulebook, page for page.

**Term:** `assets/core.js` (pages) and `Core.gs` (Apps Script) must be identical, byte for byte. A change to one is made to both in the same commit.

**Why:** the phones work out the tour state themselves when offline; the server checks and stores. If their rules differed, the phone would show one thing and the report another.

### Why Apps Script as the server?

**Answer:** it is free, already inside Google, can use the Sheet, Gmail and Drive, and needs no server of our own to look after.

**Term:** see Concepts handbook, entry 5. It also sends the daily report: a trigger checks every 15 minutes and sends once at or after 17:00.

**Turned down:** a rented server (monthly cost, maintenance). Make.com in the live path: the TV asks for updates every 20 seconds, which would use up Make's operations allowance quickly.

**What would change it:** more use than Google's daily quotas, or leaving Google Workspace.

### Why GitHub Pages, and why is the repo public?

**Answer:** GitHub Pages hosts the pages for free, but on a free account only from a public repo, so the pages were built to contain nothing secret.

**Term:** see Concepts handbook, entry 6 and Concepts handbook, entry 21.

**Turned down:** a private repo, which needs GitHub Pro (paid) and therefore approval.

**What is public:** the code, and the four sample guides' fake codes in `Code.gs`. **What is private:** everything real (codes, keys, report email), which lives only in the Sheet.

### Why do the phones keep working without signal?

**Answer:** the start and end points have unreliable signal, so every tap is saved on the phone with its time and sent when signal returns.

**Term:** *offline queue* and *sync*, see Concepts handbook, entry 11. Phones sync every 15 seconds and straight after a tap. A late change shows both times in the change log. The TV keeps counting down from its last update.

### Are guide codes secure?

**Answer:** they are for recording who did what, not for security.

**Picture:** initials on a delivery slip, not a bank PIN.

**Term:** see Concepts handbook, entry 22. Phones check codes offline against fingerprints (hashes), so plain codes never leave the server. Someone with a phone link and technical skill could work out a 4-digit code. This is accepted, and the Head of BOA Foundation is told before go-live.

**What would change it:** if codes ever controlled money or personal data, they would need to be real passwords on the server.

### Why does the phone link contain a key?

**Answer:** the key proves a change came from a team phone, so a stranger who finds the web address cannot log tours.

**What to do if a phone is lost or the link leaks:** see the runbook. Make the new link after the day's last tour, when both phones show "Online" with nothing waiting, because changes made with the old link are held until the phone opens the new one.

### What changed when the app went live?

**Question:** what is different between the test version and the live one?

**Answer:** only the label. "Test: sample data only" is gone from the phone and admin pages, because real guides now use them. The Sheet, the web addresses and the TV stay the same.

**Picture:** taking the "dress rehearsal" sign off the theatre door; the stage is the same.

**Term:** the *environment label* is a line of text at the top of the phone and admin pages that says which copy you are using. It is `environmentLabel` in `config.js`; empty means live.

**Why this and not the alternative:** a second, fresh copy would have meant new links on the TV and phone in the busiest week. The app stays on personal accounts for now.

**What would change the answer:** moving to the organisation's accounts (`SETUP.md`, Part F), which does make a new copy.

### Why does a "tour pattern" decide the day's tour times, and why 19:00?
**Question:** why can the phone choose hourly, every half hour or custom, and why can no tour be set later than 19:00?

**Answer:** tour timing changes from day to day, so the day's tour times come from a pattern chosen on the phone, and 19:00 is the latest time any tour can be set for.

**Everyday picture:** a bus timetable that the driver can swap for "every 30 minutes" when the crowd grows, but never past the last bus of the night.

**Terms:** a *pattern* is a rule that produces tour times (hourly on the half hour, every half hour, or none for custom/busy). A change is saved as one entry, like every other change, so it shows in the change log and works without signal (see "Why is every change saved as a separate entry").

**Why this and not the alternative:** a fixed list of times in the Settings tab would need the admin page open every time the day changes. A pattern is one tap, and a change applies from the moment it is made, so times already past are still judged by the earlier pattern and are not reported as missed.

**What would change the answer:** if the day's pattern should be set only by a manager, it would need a sign-in again. The patterns run from 08:30 to 16:30; the last tour varies from 16:00 to 17:00, and 19:00 leaves room for late and extra tours.

### Why a separate simple phone page, and not a change to the existing one?
**Question:** why is there a `simple.html` beside `phone.html`?

**Answer:** the simple page is a second front door to the same system, so the full phone page keeps working untouched.

**Everyday picture:** a side door with one big handle, while the main door with all its locks stays as it was.

**Term:** a *page* is one screen with its own web address. Both pages use the same shared rules (`core.js`), the same Sheet and the same TV.

**Why this and not the alternative:** rebuilding `phone.html` would have removed the full mode (sign-in, counts, splits, reasons) that may be wanted later, and it would have put the working system at risk in the busiest week.

**What would change the answer:** if the full phone is never used again, it can be retired and the simple page can become the only phone.

### Where are the guide photos and TV slides kept, and how do I change them?
**Question.** Where do the pictures live, and can I change them myself?

**One-line answer.** In the Google Sheet, and yes: the admin page has a "TV media" tab for it, so you never touch GitHub.

**Everyday picture.** A noticeboard with a drawing pin for each picture. You walk up to the board (the admin page), pin a picture up or take one down, and everyone looking at the board sees the change.

**Term.** A *data URL* is a picture written out as a long line of text so it can sit in one Sheet cell instead of being a separate file.

**Why this and not the alternative.** Picture files in GitHub would mean an upload and a version bump for every change, and guide photos would sit in a public place. A picture shrunk to a small JPEG in a Sheet cell is changed from one page. The cost is that the pictures are small, which is fine for a TV in a waiting area.

**What would change the answer.** If slides need to be sharp or there are many of them, the pictures would move to Google Drive or to the repo (ADR 0002).

### Can the TV play videos?
**Question.** Can the media slot show a short video as well as pictures, and how does it fit around the timer?

**One-line answer.** Yes, since release 2.1.0: each video plays in full without sound, then the pictures take their turns, then round again.

**Everyday picture.** The advert screen at an airport gate: it runs its loop while people wait, and gives way when boarding is called.

**Terms.** *H.264* is the most widely supported way of packing video into a file. A *loop* starts again by itself. The TV's *own copy* is the video saved in its browser, so it is downloaded once and keeps playing without signal.

**When guests see it.** Large when the next tour is more than 15 minutes away and on "Tour full"; small from 15 to 5 minutes before; hidden in the last 5 minutes and while guests can still join a tour. On half-hourly days it stays large until 5 minutes before, because otherwise it would only ever be small.

**When does an offer stop?** By itself, after the last day set for it in `config.js` (`until`). The adoption video ends after 15 January 2027.

**Why this and not the alternative.** Pictures live in a Google Sheet cell, which is far too small for a video. Files in the repo are free, quick and work with what is there. YouTube or Drive would need signal all day and can show their own buttons or adverts.

**What would change the answer.** If videos change every week, an upload button on the admin page would be worth building, with the files kept in Google Drive.

### Does media have to be added through Claude, and who can do it when the owner is off?
**Question.** Must all media go through Claude? Can the admin page not manage it?

**One-line answer.** Pictures, messages and guide photos never needed Claude: anyone with the admin code adds them on the admin page. Only a new video does, because the admin page has no video upload yet.

**Everyday picture.** The noticeboard has pins for photos and notes, so anyone with the key can change those. A film needs a projector, and only the projectionist has been shown how to load it.

**Terms.** *Upload* means sending a file from a phone or computer to the app. The *repo* is the app's own store of files on GitHub, which the website is served from.

**Why it is like this.** Pictures are shrunk to fit in a Google Sheet cell. A video is far too big for a cell, so it goes in the repo, and the admin page cannot write there yet. Going through Claude was the quickest way to get the first video up, not a better way for daily use. What it does add is resizing the video, taking clear stills and testing before guests see it.

**What someone else can do now without Claude.** Add, order, date, hide or delete pictures and messages; change guide photos; switch the whole media panel, video included, on or off (admin page, Settings).

**What is changing.** The upload is built (release 2.3.0) and starts working once it is connected (runbook, "Connecting video upload"). The admin page then has "Add a video": it checks the file, takes the stills itself and stores it in the repo, with the same dates and show or hide choice that pictures have.

### What is the media code, and what is the GitHub key?
**Question.** Why is there a second code, and why does the app need a key?

**One-line answer.** The media code lets a stand-in change only what is on the TV; the GitHub key lets the app save videos to its own website and nothing else.

**Everyday picture.** The media code is the key to the noticeboard, not to the office. The GitHub key is the app's own staff card for one storeroom.

**Terms.** A *key* (GitHub calls it a personal access token) is a long password for a program instead of a person. *Permission* is what Google or GitHub allows a program to do.

**Why this and not the alternative.** Sharing the admin code would also open reports and settings. Google Drive could hold the videos, but its links are unreliable on TVs. The key is limited to this one repository, sits in the script's private storage and has an end date.

**What would change the answer.** If the key ever leaks, delete it on GitHub: it stops at once, and only video upload stops with it. When it reaches its end date, make a new one and connect it again.

### Why can a video play on a laptop but not on the TV?
**Question.** The same link played the video on a laptop, but the TV's media slot did not. Why?

**One-line answer.** A TV's browser is a smaller, older kind of browser, so the app now tries three ways to show each video and uses the first that works.

**Everyday picture.** A new DVD that plays on one player and not on another: you try the other player, and if none works you put the poster up instead.

**Terms.** The *saved copy* is the video kept in the TV's browser. *Direct* means played straight from the website. *Stills* are clear pictures taken from the video. A *fallback* is the next thing to try when the first does not work.

**Why this and not the alternative.** Guessing one cause and changing only that could leave the slot empty again. With fallbacks something always shows, even on a TV that cannot play video at all.

**How to see what a TV is doing.** Open the TV link with `?check=1` added. A black box lists the release, whether the media panel is on, which way is in use and the last problem.

**What would change the answer.** If the TV only ever manages stills, a small streaming stick plugged into it would play the real video.

### What shows in the strip at the bottom of the TV?
**Question.** What is the black strip, and what puts words in it?

**One-line answer.** It takes turns, 8 seconds each: first the tour line (the pattern, "busy", or "times may change" after a custom time), then "Please stay on the paths and follow your guide", then your own messages in order.

**Everyday picture.** A rotating sign at a petrol station: opening hours, then the safety notice, then today's special, round and round.

**Terms.** The *tour line* is the wording that matches the phone's choice. The *always line* is the paths message, set in `config.js`. A *message* is one you add on the admin page, TV media tab.

**Your choice per message.** "Take turns after the tour line" adds it to the round. "Show instead of the tour line" stands in for the tour line while it shows (for example "Closing early today"); the paths line still follows. A row in square brackets, such as [PROMO_MESSAGE], never shows.

**Why this and not the alternative.** Before, any message pushed the tour line off the screen. Taking turns keeps the timing and safety words in front of guests while still showing promotions.

**What would change the answer.** Many messages would make the round long, so the tour line comes back less often; keep the list short, or shorten `tickerSec`.

### Is a slide's caption the same as the message in the bottom strip?
**One-line answer.** No. A caption belongs to its picture and shows only on that picture, in the media panel. The bottom strip shows the tour banner, or a message that has no picture.

**Everyday picture.** A caption is the label under a photo in a frame; the strip is the notice on the door.

**Why this way.** A slide and its words stay together as they rotate; a stand-alone notice is for something every visitor should read.

### How do I turn the media panel and guide photos off or on?
**One-line answer.** Admin page, Settings tab, "On the TV": two tick boxes. Both start off, so the TV shows only the timer and the bottom strip.

**Everyday picture.** A light switch for each: the bulbs (pictures) can be in place while the switch is off.

**Why this way.** You can add and check the pictures (open the TV link with `?media=1` added, on your own screen) without guests seeing anything until you switch it on.

### Why did the guide photos switch themselves off?
**Question.** Why was the photo missing when nobody had switched it off, and why was saving slow?

**One-line answer.** After a save, the Settings form showed the old ticks instead of the new ones, so the next save quietly put the old ones back. Fixed in release 2.0.2.

**Everyday picture.** You hand in a corrected form and get yesterday's copy back to keep working on. Hand that one in and your correction is gone.

**Terms.** A *draft* is the form's own copy of the settings while you edit. A *request* is one trip to Google and back, a few seconds each; saving used to make two trips and now makes one.

**Why this and not the alternative.** The form now makes a draft only when you change something, and sends a switch only if you changed it. Saving on every tick would feel quicker, but a slip of the finger would reach the TV at once.

**What would change the answer.** Google's own reply time is the part we cannot shorten; a different server would be needed for instant saves.

**When no photo shows, by design.** While guests can still join the tour that just left, and while the "Tour full" screen is up. The next guide's photo follows as soon as the join time ends.

### Do guides need a code?
**One-line answer.** Not in this build. The simple phone lets a guide tap their name, so the Code column in the Guides tab can be left empty.

**What would change the answer.** If tours need to be tied to a person reliably (for pay or disputes), codes come back.

### How do I change the words in the TV strip?
**One-line answer.** In `assets/config.js` on GitHub, the `tvBanners` lines: one for each tour choice, plus `varying` for when a tour is set outside the pattern. Change the words between the quote marks, commit, and bump the cache name in `sw.js`.

**Why there.** The wording rarely changes and is guest-facing, so it goes through a commit (a record of who changed it and when) rather than a button anyone can press. Guest-facing wording needs Anneke's approval.

### How do I change the TV's theme?
**One-line answer.** On the phone: More, then under TV theme tap Sun disc or Forest and mustard. The TV changes within a minute and stays that way until someone changes it.

**Everyday picture.** Two pairs of glasses for the same screen: pick the pair that gives less glare at that time of day.

**The two themes.** Sun disc has a white background with the mustard panel. Forest and mustard has a dark background with a green panel and mustard times. Each is always light or always dark, so there is one choice to make, not three.

**Why only two.** Six looks and a Bright mode were tried on the real TV in December 2026; these two worked best for the glare at different times of day.

**Why on the phone, under More.** Guides are near the TV and see the glare; under More it is not tapped by accident.

**To try one on your own screen.** Add `?scheme=forest` or `?scheme=sun` to the TV link. Only that screen changes.

### If I move a tour to another time, does the pattern move with it?
**One-line answer.** No, and the guides confirmed that is how tours really run: after a busy spell they fall back into the pattern. While a tour is at a time outside the pattern (until an hour after it left), the TV strip says times may change at short notice, instead of naming the pattern. The moved tour gets the new time and the old time is dropped for that day, but the pattern keeps its own times (on hourly, 10:30 moved to 10:45 means the next one is still 11:30).

**Everyday picture.** A bus timetable: one bus running late doesn't change the times of the buses after it.

**What would change the answer.** If tours should run an hour after the last one that left, the pattern would restart from the moved time.

### Why did the phone say a time was already used?
**One-line answer.** Another tour today holds that time. Since 19 December a tour that left more than 15 minutes early gives its time back, so this only happens when a tour is still waiting at that time or left at about that time. The phone now names whose tour it is.

**Everyday picture.** A reserved table: if the party left an hour before their booking, the table is free again; if they are sitting at it, it is not.

**What to do.** Change the other tour's time first, or pick a different time.

### I started a tour by mistake, or need to drop one. What do I do?
**One-line answer.** Tap **Undo start** in the "Left at" box under Start now (shown for 30 minutes after a start). The tour goes back to waiting at its time with the same guide. To drop a tour that has not left, tap **Cancel the 09:30 tour**: the time and the guide are free again.

**Everyday picture.** Undo start is calling a bus back to the stop before it is out of sight; cancel is taking the bus off the timetable.

**Why two buttons and not one.** Most mistakes are a start tapped too soon: undo keeps the guide and time, so you only fix what was wrong. Cancel is for a tour that should not run at all.

**What would change the answer.** If undo is needed after 30 minutes, change `undoStartMin` in `core.js` and `Core.gs`. After that window the admin page's correction is the way.

### A tour left and nobody tapped Start now. How do I put in the real time?
**One-line answer.** Under Start now, tap **Already left? Enter the time they left**, type the time (for example 09:32) and tap **Start at this time**.

**Everyday picture.** Writing the real departure time in a logbook after the fact, instead of the time you remembered to write it.

**Why it matters.** The TV shows "you can still join" for 15 minutes from the start, and the report uses it. Starting late on the phone would give guests the wrong window.

**Limits.** Up to 2 hours back, never in the future. Older than that, the admin page's correction is the way.

### What does the TV show when nobody takes a tour?
**One-line answer.** It counts down to that time as usual, and the moment the time passes with no guide on it, it moves straight on to the next tour time. No "starting now" for a tour that is not happening.

**Why.** Guests arriving should only see "starting now" when a guide is really there.

**If a guide arrives a few minutes late.** They can still tap their name on the phone for that time (up to 15 minutes after it); the TV then shows that tour again.

### How do I teach a new guide the phone in 10 minutes?
**One-line answer.** Show them the three numbered steps at the top: tap your name, count guests if you like, tap the Start now bar at the bottom when you leave. Everything else is under More.

**Everyday picture.** A lift: three buttons you use every day, and a small panel for the rare ones.

**What is under More.** Change the time, Already left without tapping Start, Cancel the tour, Today's tour times, TV screen.

**Mistakes.** Tapped the wrong name: tap the right one; the message says how to change back. Started too soon: Undo start in the "Left at" box.

**Add to home screen.** Open the phone link once, then the browser menu: "Add to Home screen" (Android) or Share, "Add to Home Screen" (iPhone). The icon opens the timer full screen.

### When does the TV say "No more tours today"?
**One-line answer.** Only when a guide taps More, "No more tours today" on the phone. Until then, with no time set, the TV says "Please ask a guide when the next tour leaves".

**Why.** The last tour time varies, and busy days use custom times, so the app cannot know the day is over. A guide can.

**Undo.** Tap "Tours are running again" at the top of the phone, or just take a tour.

### A tour filled up before the 15 minutes ran out. What do I do?
**One-line answer.** On the phone, in the "Left at" box, tap **Tour full**. The TV stops the join countdown, says the tour is full and shows the next tour. Set the next tour as usual.

### Where do I set the time?
**One-line answer.** In the Next tour card at the top. With no time set, it is step 1. With a time set, tap Change time in the card.

### How do I line up a guide's photo?
**One-line answer.** Admin page, TV media tab, Add photo (or Change photo): a window opens. Drag the photo so the face sits in the circle, zoom with the slider, then Save photo.

**Why a circle.** The TV shows guide photos as circles, so the window shows exactly what guests will see.

### Do guides have to enter the number of guests?
**One-line answer.** Yes. Start now asks for it first; enter 0 if nobody came. The daily report's guest totals depend on it.

### When does a guide's photo show on the TV?
**One-line answer.** From the moment the last tour's 15-minute join time is over until the guide's own tour starts, as long as the guide has tapped their name for that tour.

**Everyday picture.** An airport gate screen: once one flight has closed, the next flight's crew goes up.

**Why not during "You can still join".** That screen is about the tour that just left; a second guide's face there would confuse guests.

**If no photo shows.** Check that Settings has guide photos ticked, that a guide has taken the next tour, and that no tour is still in its join time.

### I reloaded after an update and nothing changed. Why?
**One-line answer.** The browser was reusing its saved copy, which GitHub allows for 10 minutes. Fixed on 24 December: pages now always check, and the TV reloads itself within about 5 minutes of a release going live.

**Everyday picture.** Reading yesterday's newspaper because it was still on the table, instead of checking the letterbox.

**Term.** A *cache* is a saved copy kept close by so pages open fast and work without signal.

**Why the TV reloads itself but a phone in use does not.** A reload would wipe a half-typed guest count. A phone switches to the new version when it is opened or reloaded, before anyone taps.

**If a page still looks old.** On a computer, press Ctrl+Shift+R: it skips every saved copy.

## 5. Common jobs

| Job | How |
| --- | --- |
| Change tour times, join window, report time or report email | Admin page, Settings |
| Add, rename or deactivate a guide | Sheet, Guides tab. Set Active to No rather than deleting a row, so old tours keep their guide |
| Add a ticker message | Sheet, Promo tab (Message, Show, From, Until, Order) |
| Send today's report now | Admin page, Close today; or Sheet, Tour Timer menu, Send today's report now |
| Lost phone, or a link or code seen by the wrong person | Runbook, "Lost phone, or a leaked phone link or code" |
| Change the code | Runbook, "Updating the code": repo first, then the Apps Script editor, then a new version of the existing deployment |
| Something is wrong | Runbook, "Failure points"; then the debugging protocol in the SOP |

## 6. Where it stands

| Area | State |
| --- | --- |
| Release | 2.3.0, 26 December 2026 (live since 2.0.0, 25 December). Apps Script deployment version 14; the video upload waits for its Google permission. Cache `tour-timer-v31` |
| Brand | Two TV themes: Sun disc (light) and Forest and mustard (dark) |
| TV and sun | The TV is in use. The theme is switched on the phone to suit the glare |
| Audio | Parked until a live TV test |
| Media panel | Built; switched on in the admin page's Settings tab once real pictures are added |
| Printing | Open: the printer is USB-only; depends on the office PC |
| Visitor reminders | Idea parked: visitors scan a QR code on arrival and get a notification before their tour. Picked up once the timer and logging run smoothly; see the brief's "Parked for later" |

**Approvals:** the owner confirmed on 19 December 2026 that all approvals and sign-offs for going live were met.

**Still to do:** agree a routine for archiving old rows in the Ops tab, and move to the organisation's accounts when that is wanted (SETUP.md, Part F).

## 7. Where to find more

- `README.md`: the one-page overview
- `SETUP.md`: setting it up from nothing, and the test checklist
- `docs/runbook.md`: updating, rolling back, failures
- `docs/brief.md`: why it exists and what it will not do
- `docs/decisions/`: the recorded decisions
- `CHANGELOG.md`: what changed and which version is live
- The Concepts handbook, in the `build-standards` repo: the general ideas
