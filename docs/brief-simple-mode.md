# Brief: Tour Timer simple mode
Type: work   Size: small   Owner: Aljo Claassen   Confirmed: 17 December 2026

This Brief covers one change to the existing Tour Timer of Cango Wildlife Ranch, which works with the BOA Foundation. The Brief for the original build stays in `brief.md`.

## Problem
Guides run two phones in busy periods, and a manager cannot easily cover for an absent guide. Tour timing varies from day to day, so a fixed list of times does not fit.

## Outcome (written as if shipped)
One phone at the start point runs the tours. A guide picks the day's tour pattern, taps their name and, if they wish, enters a guest count. The TV in the waiting area shows the next tour, the guide and a countdown.

- **Tour patterns:** hourly on the half hour (09:30, 10:30), every half hour (09:00, 09:30), or custom/busy.
- **TV banner:** a strip at the bottom matches the pattern. The day's message takes over the strip while it has text. In custom/busy mode the banner adds: "Tours are leaving often today, please ask a guide".
- **Countdown:** shown whenever there is a next time.
- **Guide picture:** a coloured circle with the guide's initial for now.

## Success measure
A manager who has never seen it can set the next tour in under 30 seconds without help. A guest can read the TV from the queue in a couple of seconds.

## Appetite
10 days, target before 31 December 2026. If it runs out, propose cuts, not extensions.

## Rough solution
The existing system, with a simple page for the start phone. The full phone page stays available.

1. Simple-mode phone: pattern choice, next tour, guide names, custom time, start now, optional guest count.
2. TV: next tour, guide circle, banner and day's message, then promo headings.
3. Report: tour times and guest counts by email.
4. Bright conditions, after the TV is in its new spot.
5. One-page guide for managers and an updated App Guide.

## Rabbit holes
- Changing the pattern during the day must not mark earlier times as missed.
- A phone without signal keeps its changes and sends them later, so the TV updates late.
- The TV shows the time of its own time zone setting. It must be set to Johannesburg.

## No-gos
- No codes on the simple phone page.
- No end point phone, no audio.
- No guilt or pressure messaging, no prices the bot does not hold, no promises about animal experiences.

## Data and approvals
Stores guide first names, the name tapped for each change, tour times and optional guest counts. Personal GitHub and Google accounts for now.

Needed before go-live: the process owner plus the Head of BOA Foundation or the CEO approve the change to one phone; the Information Officer and the Head of BOA Foundation approve guide names; the marketing lead approves guest-facing wording. Sample names only until then.

## Decision
Brief confirmed by the owner on 17 December 2026. Approvals for go-live are still open.
