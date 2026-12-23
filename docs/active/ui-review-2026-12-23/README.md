# Security Market Pulse reader experience review

December 23, 2026 · Recommendations for the public site

I’d start with the phone homepage. A security leader checking suppliers should see two complete changes and their sources before scrolling. The existing feed and search can do most of that work.

## 1. Scan recent changes

On desktop the first screen shows several events. At 390 × 844 the six colored filters take 218 pixels, and the first event description starts 846 pixels down. The reader can see Okta’s name but has to scroll to find out what happened.

Lead with “What changed in the last 30 days.” Keep company search and a short coverage line above the list. Put counts inside “Filter by event type” on phones. Offer company requests in the directory and when a search has no matches. Keep filing rules under an expandable explanation.

Start each row with the company and a specific action. Where the source gives the name, say whom Okta appointed to the board. Keep a direct source link on each row.

The text that opens the event looks like plain text until hover or keyboard focus. Give it a visible “Details” cue on touch screens.

<img src="01-desktop.jpg" width="66%" alt="Desktop homepage with the filter row above the recent events"> <img src="01-mobile.jpg" width="30%" alt="Phone homepage ends just before the first event description">

## 2. Interpret a zero count

“None since” sounds conclusive. The December 22 check read 84 of 130 company newsrooms and 63 of 64 filing sources. All 80 SEC revenue checks passed. Those checks cover a different question. The coverage breakdown starts 3,383 pixels down on the phone.

Link “Partial coverage” beside the check date to that breakdown. In an empty list, say “No matching events found in the sources checked.” The gaps alone tell us nothing about whether a layoff happened.

<img src="02-zero.jpg" width="40%" alt="The layoffs filter shows zero events"> <img src="01-coverage.jpg" width="40%" alt="Sources and freshness separates partial coverage from the 80 passing SEC revenue checks">

## 3. Check the amount behind an event

The live feed counted Xage’s $65M round and $155M total funding as separate rounds. The approved fix in `adff991` already groups them into one row in preview. That brings the overall count from three rounds to two. The live site still showed three at review time.

In the detail view, lead with “Xage Security raised $65M” and show “Total funding to date $155M” separately. Omit the explanation of how the system selected the first dollar figure. Keep both source excerpts.

Several buttons share the accessible name “Funding round. Open the event”. Include the company, date and amount in each name. Keep the existing Escape behavior, which returned focus to the selected event.

<img src="02-amounts.jpg" width="40%" alt="Live feed lists two Xage rounds on December 9"> <img src="08-merged.jpg" width="40%" alt="Preview shows the new round and the cumulative amount in a single record">

## 4. Find a supplier and compare growth

Instant search works well. Typing “crowd” brings up two results with the same ticker, CRWD. Label them “Company” and “Product” so a reader can distinguish them before opening one.

I’d send the company result straight to its page. It already shows growth of 28.3% year over year, up 2.5 percentage points from the prior quarter’s 25.8%. The quick view makes the reader calculate the difference. If the quick view stays, reuse the comparison there.

Add links near the top for Peers, Filings and Events. On the phone, CrowdStrike’s events begin 5,770 pixels down the page.

<img src="04-search.jpg" width="31%" alt="Search returns two records with the ticker CRWD"> <img src="05-company.jpg" width="31%" alt="Quick view separates the current and prior growth figures"> <img src="06-page.jpg" width="31%" alt="Company page puts the difference beside the current growth figure">

## 5. Explore the market

The desktop timeline shows the full period. On the phone it opens at December 2025, leaving the newest month offscreen. Start with the latest month visible, keep the date order and give readers an “Older months” control. Add a “Browse by domain” link near the title. The domain section starts 3,073 pixels down on the phone.

On the homepage, move the existing “Every company by domain” link from near the bottom to beside search. It already points to `/market/#market`.

<img src="07-market.jpg" width="66%" alt="Desktop timeline shows all months and event counts"> <img src="07-settled.jpg" width="30%" alt="Phone timeline opens on the oldest months">

## Scope

The review covered the live site in browser windows of 1280 × 800, 1440 × 900 and 390 × 844, plus a check of the funding fix in preview. Measurements refer to the 390 × 844 view. It did not include physical phones, screen reader testing, a user study or a full accessibility audit.
