# Missed-news check

Why it exists: on 2026-12-09 the owner found by chance that F5 buying Zenity (announced 2026-12-03)
was not on the site. The pipeline had read F5's release and held the fact on a date check, and
Zenity's newsroom was never read because the daily AI reading limit went to older pages. Nothing
told anyone. This check looks from the outside so a reader is never first to find a gap.

## What runs

| Part | Where | How often |
|---|---|---|
| The check | `ops/newscheck/check.py`, workflow `missed-news.yml` | 09:29 and 19:29 UTC, after the publication windows; also on any push to `preview` that changes it |
| Health line | "No missed news" in `ops/timer/lib/health.js` | hourly, on the Site health issue |
| Fixes | Claude "Pipeline repair" task, step 7 of [repair-loop.md](repair-loop.md) | 3 times a day |

No AI, no paid service, no writes. Public repo, so no Actions minutes are billed.

## Two lenses

**Outside in.** For every tracked company (segments skipped), Google News and Bing News RSS are
searched for deal, funding, layoff, leadership, debt and IPO words over the last 14 days. A headline
counts when it names the company (case-sensitive whole word, names in `config.json`) and matches an
event type. Investor chatter ("shares bought by", price targets) is dropped. Headlines of one story are
grouped, and a story naming two tracked companies (F5 and Zenity) is one story for both. A story is
covered when the live `/events.json` has an event of a compatible type for either party between 45
days before and 7 days after it. For acquisitions and leadership changes the event must also name the
other party or person, so an older CalypsoAI deal does not cover the Zenity deal.

**Inside out.** From the evidence archive's latest run:

- facts held in the last 30 days that are real events (acquisition, funding, leadership, layoffs,
  debt) and not published;
- newsroom pages dated in the last 30 days still waiting to be read after 2 days;
- sources not read in their last 3 runs.

## Where a miss dropped

| Stage | Meaning | Usual fix |
|---|---|---|
| `NOT_LISTED` | No registered source of either company lists the page | Add or repair a source (a new source is an owner decision) |
| `NOT_READ` | A source lists it, the AI step has not read it | Reading order or daily reading limit (`engine.py` FRESH_RESERVE, `selection.py`) |
| `HELD` | Read, fact found, a check held it (reason given) | Fix the check that held it (`validation.py`) or the page date |
| `NOT_TAKEN` | Read, nothing published | Extraction prompt or the event rules |

## False alarms

A headline that is not news the site should carry goes in `dismissed` in `ops/newscheck/config.json`
with the company, a title pattern, the reason and the date. A company whose name is ambiguous gets a
`query` and `terms` entry there.

## Run it by hand

```
git -C ARCHIVE fetch <private remote> '+refs/archive/market-evidence:refs/archive/market-evidence'
python3 ops/newscheck/check.py OUT --archive ARCHIVE --days 14
```

The cloud sandbox cannot reach the news searches; download the `missed-news` artifact of the newest
run instead: `gh api repos/jessepike/sec-market/actions/workflows/missed-news.yml/runs`, then the
run's `artifacts`, then `archive_download_url`.
