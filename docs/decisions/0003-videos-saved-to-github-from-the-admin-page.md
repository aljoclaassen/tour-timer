# ADR 0003: Save TV videos to the site's own repository, from the admin page
Status: Accepted
Date: 2026-12-26

## Context
Short videos become a usual thing on the TV. Someone standing in for the owner must be able to add one without Claude or GitHub. A Sheet cell cannot hold a video, and the waiting-area TV's browser is limited.

## Options considered
1. **Keep adding videos through Claude.** For: resized and tested each time. Against: stops when the owner is off.
2. **Google Drive with a public link.** For: no key needed. Against: Drive links redirect, block saved copies and can be rate limited, so they are unreliable on a TV.
3. **YouTube.** For: free and quick. Against: needs signal all day and can show its own buttons and adverts.
4. **The admin page sends the video to Apps Script, which saves it in the repository with a limited key.** For: same place as today's video, works with the TV's saved copy, free. Against: a key to look after, one new Google permission, about 3 minutes before it shows.

## Decision
Option 4. The key may change only this repository, is kept in the script's private properties, and the code only touches `assets/media/`. A separate media code opens only the TV media part of the admin page.

## Consequences
- Easier: anyone with the media code can run the TV's media.
- Harder: the key ends on a set date and must be renewed; whoever exports the video must use the right settings, because nothing resizes it.
- Watch: the repository is public, so every video is public, and a deleted one stays in its history. Each video adds up to 10 MB; GitHub advises keeping a repository under 1 GB.
- Revisit if: videos change weekly, or anything not meant for the public must be shown.
