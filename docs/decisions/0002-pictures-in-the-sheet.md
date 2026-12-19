# ADR 0002: Keep guide photos and TV slide pictures in the Google Sheet
Status: Accepted
Date: 2026-12-19

## Context
The TV needs slide pictures and a photo for each guide. The owner must be able to add and change them himself, after the phone build, with no GitHub steps and no developer. The pages are public, and the repo holds no names or photos (AGENTS.md rule 3).

## Options considered
1. **Picture files in the GitHub repo.** For: simple for the TV to load. Against: every change is a GitHub upload and a service worker bump; guide photos would sit in a public repo.
2. **Google Drive files with public links.** For: no size limit. Against: the Workspace sharing rules may block "anyone with the link"; each change is a Drive step and a permission step.
3. **Small JPEGs kept as text in the Sheet (Promo tab column F, Guides tab column E), shrunk in the browser on the admin page.** For: one place, changed from one admin page, nothing public in the repo, no extra service. Against: a Sheet cell holds 50,000 characters, so pictures are small (guide photos 240 px square, slides up to 960 by 540 px); the TV must fetch pictures separately.

## Decision
We use option 3. The admin page shrinks each picture until it is under 47,000 characters; the server refuses anything over 48,000. The TV fetches pictures only when a small media stamp in its normal answer changes.

## Consequences
- Easier: the owner changes media on the admin page; every change is in the change log; guides can be removed from the Sheet and their photos go with them.
- Harder: pictures are low resolution, fine for a waiting-area TV but not for print.
- Watch: anyone who has the TV link can read the pictures and guide first names through the web app, the same exposure already accepted for first names. Each guide must know their photo is public; the guide photos need approval from the Information Officer and the Head of BOA Foundation before real photos go in.
- Revisit if: slides need to be sharper or there are many more than about 20 slides (the TV keeps a copy in the browser, which has limited space).
