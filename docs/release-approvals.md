# Owner approvals for major changes

`auto-promote.yml` holds a commit marked `Owner-Review: required` off production until it has the
owner's approval (D-165). Record an approval the owner gave after the commit here, one line each,
newest last. Use the owner's own words, typed or picked by the owner in a thread or on GitHub. An
approval given before the commit goes in the commit as `Owner-Approved: "<words>" (<date>)` instead.

Format: `- <commit id, 7+ characters> | <date> | "<the owner's words>"`

- 5063da0 | 2026-12-13 | "Yes, put it live" (decision card in the project thread: "Put the fix for cut-off front-page result lines live?")
- 66f4890 | 2026-12-13 | "yes"
- 34dfd7a | 2026-12-13 | "yes"
- 7c09e8e | 2026-12-14 | "Yes to both" (decision card in the project thread: "Put the merger terms live and show Trend Micro Q3 in yen?")
- 2b3830d | 2026-12-14 | "Yes, and fetch the Fed rate too" (decision card in the project thread: "Let the release gate read saved Trend Micro press releases so quarters update automatically?")
- de671f0 | 2026-12-14 | "Yes, and fetch the Fed rate too" (same card; it said "Both changes go live")
- 0f4ab6a | 2026-12-14 | "Yes, and fetch the Fed rate too" (decision card in the project thread: "Let the release gate read saved Trend Micro press releases so quarters update automatically?"; it said "I also add the Federal Reserve's public exchange rate as a source")
- 9f43602 | 2026-12-14 | "Yes to both" (decision card in the project thread: "Put the merger terms live and show Trend Micro Q3 in yen?"), and "we can convert that yen to dollars. Just as showing the conversion, like showing the US dollar conversion rate in parentheses." Recorded here because the commit's Owner-Approved line sits above its attribution paragraph, where git does not read it as a trailer
- adff991 | 2026-12-23 | "Yes, put it live" (decision card in the project thread: "Put the funding double-count fix live on the site?"; IL-020)
- d2f8e46 | 2026-12-25 | "Yes, add them" (card: "Add the new news sources for Orca and Snyk to the site?")
- b08ef3c | 2026-12-25 | "Yes, add them" (card: "Add the new news sources for Orca and Snyk to the site?")
