# Civic Revision

[Open Civic Revision](https://coolcode.ca/civicrevision/) — a dated, accumulating watch of Wikipedia edits about Canadian institutions and public policy.

<!-- coolcode:guide -->
Pick a week to see which Canadian Wikipedia articles changed. Select an article to see its edits across the timeline. Gold counts edits that changed citations. Try Halifax Regional Council or Canada Post, open a change and follow the original Wikipedia comparison. Copy a view link to share the selection, including any search words. Topic RSS feeds remain available.
<!-- /coolcode:guide -->

## Read the charts

The opening period covers 84 UTC dates ending on the source check date. Twelve consecutive seven-day bars use Wikipedia revision dates. Each bar starts at zero and includes every matching saved edit in its interval. Gold counts revisions with at least one detected citation addition or removal, counting rewrites only once. The rest includes edits where a comparison was unavailable. Hover or use the accessible button label for the counts and exact interval. The final interval can be partial. Zero means no matching saved records. It cannot establish that nobody edited the page. Earlier records favour the last few changes per watched article before monitoring began.

Pick a date bar to narrow the article ranking, or an article to narrow the timeline. Each chart keeps the other choices available, with its own scale up to the largest displayed count. The edit list uses both selections. Select again to clear a choice. Read the latest matching edit or jump straight to the latest matching citation change. Each edit links to Wikipedia. The month selector also offers individual archives and a bounded recent sample with adaptive intervals. If the default period extends beyond the latest sample the browser loads and verifies the affected monthly files. A failed archive load leaves the charts unavailable until a successful selection.

The share link contains public filter choices and any entered search as a URL fragment. Anyone with the link can read that search. Shared 12-week views pin the end date. The latest saved sample moves as new captures arrive. For a stable example use a revision’s original Wikipedia link or choose an archive month. No extra external chart service or scheduled job is used.

## Collection and retention

The keyless Wikimedia Action API is queried every six hours (`37 */6 * * *`, UTC). Each configured article supplies its latest 12 revisions; the oldest supplies a parent baseline. New observed revision IDs are merged into `web/data/history/YYYY-MM.json` permanently. First-observed values and topic IDs remain intact. Recent UI results include the latest 200 retained records; monthly browsing exposes older records. RSS has 50 latest records per topic. No editor IPs, names or affiliation inference are collected.

Requests use an identifying User-Agent, maxlag, bounded 45-second timeout and 12 MB response limit. All configured articles must load successfully before any published data is replaced. A stage-and-swap protects existing captures on collection failure. GitHub Actions validates data, application and browser behavior before committing captures and deploying. Existing captures are validated before merging; corrupted history fails the job. Pages workflow concurrency serializes collections and uses current main when a queued job starts. PRs build offline and cannot collect or push.

Coverage is explicitly bounded, not a full historical archive. If an article gains more revisions between collections than the requested window, intermediate edits may be missed; non-overlap with prior observed revisions is flagged. Hidden/deleted content and missing parent revisions are marked unavailable. Source outages leave the previous published capture; the UI warns after 18 hours. Initial windows can include old revisions from quiet articles.

## Expand or customize

Edit `sources.json`: add an article title to a topic, add a topic with a unique slug and label, or change `language`. Articles can be arbitrary existing Wikipedia titles, not just the starter list. Set `revisions_per_article` from 2 to 50. The collector permits up to 100 unique titles per run to bound load. Then run:

```sh
python3 scripts/collect.py
node --test tests/*.test.mjs
python3 -m unittest discover -s tests -v
python3 scripts/build.py
```

Inspect the output and coverage, then commit `sources.json` and `web/data/` together. The current topic list determines active feeds; archived records keep their original topic IDs, even if configuration changes. Every historical month remains browsable. To collect immediately in GitHub, run **Browser tool · Check and publish** manually on `main`. No keys are required. Never edit `checked_at` to simulate freshness.

## Interpretation and attribution

Readable diffs simplify wiki links, emphasis and ref markup but preserve changed text. Large blocks are truncated and linked to the original diff. Citation comparison uses complete `<ref>…</ref>` bodies; a rewritten reference appears as removal/addition, and self-closing named reuses are excluded. Unchanged citation content is deduplicated. Reversion signals derive from Wikimedia undo/rollback/manual-revert tags or exact content hashes observed within the returned window; neither proves misconduct.

Wikipedia contributors own the article/summary content, licensed [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Each record links its original diff and exact revision for attribution; these links identify the original contributor history. Source: [MediaWiki API:Revisions](https://www.mediawiki.org/wiki/API:Revisions). The app does not claim Wikipedia is an official government source.

## Operations

- Collector: `.github/workflows/pages.yml`; cron `37 */6 * * *` UTC; `workflow_dispatch` enabled.
- Freshness probe: `https://coolcode.ca/civicrevision/data/status.json`, field `checked_at`; expected every six hours, stale after 18 hours.
- Guard: `.github/workflows/schedule-guard.yml`, allowlists collector and itself.
- Healthchecks: optional GitHub Actions secret `HEALTHCHECKS_URL`; start/fail/success signals surround collection and checks. No secret is needed to build or collect.
- All browser assets remain project-relative; deploy only generated `dist/` via Pages. Hub catalogue record is `tool.json`.

## Reading successive edits

The lead story opens the most recent saved edit matching the current selection.
The plus and minus marks count citation bodies added and removed in that edit
when a comparison exists. A revised citation can contribute to both counts.
Use Older and Newer to open adjacent comparisons in the filtered list, including
beyond the first 40 results. Back to chart returns to the same filters.
