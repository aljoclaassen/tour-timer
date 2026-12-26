/* Settings for this copy of the pages. This file is public on GitHub Pages: no codes, names or keys go here.
   Guides, codes, tour times and promo messages live in the Google Sheet. */
Object.assign(CONFIG, {
  // The web app address from Apps Script: Deploy > Manage deployments > Web app URL (ends in /exec).
  apiUrl: 'https://script.google.com/macros/s/AKfycbxSMnehoUfYOgAqAj5-tpUWPWLtETeZlv1D2UIWLdHYhc65cMlr2e7BpkJTIgbWan_w/exec',
  environmentLabel: '',       // live since 25 December 2026; put text here (such as 'Test') to show a label on the phones and admin page

  // TV
  tvHeading: 'Guided Tours',
  approachMin: 15,            // the TV enlarges the timer and shrinks the media this long before a tour
  tvVideos: [                 // short videos for the media slot, in order. "until" is the last day it shows; "stills" are pictures from it, for a TV that can't play it. A changed video needs a new file name
    { file: 'assets/media/boa-adopt-an-animal-dec-2026-tv.mp4', until: '2027-01-15',
      stills: ['assets/media/boa-adopt-an-animal-dec-2026-1.jpg', 'assets/media/boa-adopt-an-animal-dec-2026-2.jpg', 'assets/media/boa-adopt-an-animal-dec-2026-3.jpg', 'assets/media/boa-adopt-an-animal-dec-2026-4.jpg', 'assets/media/boa-adopt-an-animal-dec-2026-5.jpg', 'assets/media/boa-adopt-an-animal-dec-2026-6.jpg'] },
  ],
  slideSec: 8,                // each media slide shows this long
  tvScheme: 'sun',            // TV theme until one is chosen on the phone: 'sun' (Sun disc) or 'forest' (Forest and mustard)
  tvBanners: {                // the bottom strip of the TV, for each tour choice on the phone
    hourly: 'Tours leave every hour, on the half hour',
    half: 'Tours leave every half hour',
    busy: 'Tours are moving quickly. Ask a guide when the next tour is, and keep an eye on the timer',
    varying: 'Tour times may change at short notice today. Keep an eye on the timer and ask a guide',   // shown when a tour is set outside the pattern
    always: 'Please stay on the paths and follow your guide',   // always shown right after the tour line; set to '' to leave it out
  },
  tickerSec: 8,               // each ticker message shows this long
  tickerMessages: ['Please stay on the paths and follow your guide'],   // used only until the Promo tab loads
  tvRefreshSec: 20,           // how often the TV asks for updates

  // Phones
  phoneRefreshSec: 15,        // how often a phone syncs when nothing is happening
  autoSignOutSec: 120,        // the start point phone is shared, so it signs out when left idle
});
