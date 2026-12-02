# Product requirements

What Security Market Pulse is for, who it serves, what it must show and what it must never do.
Written 2026-12-02 as a plain summary for reviewers. The governing record is
[intent.md](../../intent.md) (v1.5, accepted 2026-11-04), which changes only with the owner's
approval; where the two differ, intent.md wins. The build is described in
[architecture.md](architecture.md).

## The problem

Security leaders buy from about a hundred suppliers in a market that consolidates, raises money and
lays people off faster than anyone can follow. They learn that a supplier is in trouble, being
bought or stalling only when it reaches them as a renewal, a support change or a surprise. The
facts are public (SEC filings, earnings releases, funding announcements), but scattered and slow
to assemble.

## The core question

For each security domain: **who is growing, shrinking or stalling, compared with their peers and
the market, and is that growth healthy?** Growth with heavy debt or losses is not good growth.
(Owner, 2026-11-06.)

## Readers

| Tier | Reader | Comes for |
|---|---|---|
| 1. Written for | Chief information security officers, security architects, people running a security program | Which suppliers they depend on are growing, fading, being absorbed, or at risk |
| 2. Also for | People who advise and sell to them: the owner, colleagues, vendor partner teams | The same picture, to ground recommendations and client conversations |
| 3. Welcome | Anyone wanting a practitioner's pulse on the market | The same |

Not for investors. No investment advice.

## What the site must show

1. **Revenue and growth** for every supplier with public numbers: latest quarter, year-over-year
   growth, its trend, and how it compares with the domain and the market.
2. **Health** beside growth: operating margin and free cash flow margin where filed.
3. **Events** in the last 30 days and 12 months: acquisitions and signed mergers, funding rounds,
   results, layoffs and restructuring, debt, leadership changes. Each line states the fact (amount,
   party, date), biggest change first. Routine filings go to a ledger, not the front page.
4. **Coverage honesty.** Which suppliers are tracked, in which domain, at what tier, and what is
   not covered. A failed or incomplete run looks different from a quiet week.
5. **Provenance.** Every figure links to its public source and date. Certified figures (SEC
   filers) say "re-derived from SEC filings". Everything else says it is not certified.
6. **Machine access.** The same facts as JSON, CSV and Markdown, CC BY 4.0 (D-139).

Pages today: front page (search, event tiles, newest events, revenue growth by domain), Market,
Companies (`/coverage/` and one page per company), Venture rounds (`/funding/`), How this works
(`/method/`), Data (`/data/`), Corrections, and two dated records (the thesis and issue 2026-w36).

## Scope

97 suppliers in the contract on 2026-12-01, 87 live and 10 onboarding, across 13 domains plus a
pending "Security solution providers and services" domain. 16 SEC filers are certified (80 claims).
Coverage grows only by an additive contract change that the owner approves (D-141).

## Rules that never bend

- Facts only. No machine publishes a stance, ranking, forecast or interpretation. Judgments appear
  only when the owner writes and signs them (D-76).
- Public, publishable information only.
- Published records change only through a dated correction (D-68).
- Plain language: short sentences, no marketing words, no em dashes.
- Anything a reader would notice beyond data needs the owner's approval of a preview.

## Out of scope

Daily security news, vulnerabilities and breaches, product reviews, investment advice, revenue
from the site (for now), confidential client or employer information, and a hosted database.

## Success, in priority order

1. **Fresh without fail.** Every scheduled update ran; the newest fact is days old, never weeks.
   Measured as clean days in a row; the target is **30**. A clean day has no failed collection,
   data live by 10:30 UTC, no failing core check and at least 20 hourly checks on record.
2. **Covered.** Each domain lists its suppliers with current facts, and gaps are stated.
3. **Used.** Readers return, share and request companies; the owner uses it in meetings.
4. **Reconstructable.** Anyone can trace every fact to its public source.

## Operating constraints

| Constraint | Value | Source |
|---|---|---|
| Total spend for the site | at most $10 a month | owner, 2026-11-08 |
| AI step | the owner's ChatGPT subscription only, no paid API | D-109, D-126, D-128 |
| AI reading allowance | 80 pages and 160 calls a day | D-156 |
| Human time | none for routine operation; the owner gives decisions only | owner, 2026-11-03 and 2026-12-01 |
| New services or vendors | avoid; anything new needs the owner | owner, 2026-11-03 |
| Database | none, except one SQLite index file in the private evidence repo | D-148 |

## Open product questions (owner's to decide)

- The "my vendors" view for leaders tracking their own suppliers (backlog SEC-085 to SEC-089).
- The email digest (SEC-060), waiting on two owner inputs.
- When the service-provider domain goes live (three companies must graduate together, D-155).
