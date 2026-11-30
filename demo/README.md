# Demo walkthrough (Playwright)

A scripted, paced tour of the console for recording the demo video. It drives a real browser
through every major feature, shows a caption box (what you're seeing and why it matters) and a
visible cursor, and can save the recording itself.

## Setup (once)

```powershell
cd demo
npm run setup
```

## Before each recording

The walkthrough changes demo data (a bookmark, an accepted connection, sent follow-ups, a room
change), so start from fresh data: GitHub > Actions > **Reseed demo** > Run workflow, and wait
until it is green (about 2 minutes). Then open the console once in any browser so the API is
warm.

## Record

```powershell
npm run record
```

Renders off-screen (no window) at 1600x900 and saves `demo/videos/<id>.webm` when it finishes
(about 6-8 minutes; the terminal prints each scene as it completes). Off-screen rendering means
your screen size and Windows scaling don't matter. For full HD: `$env:SIZE = "1920x1080"`.

To narrate live with your own recorder (OBS, Loom), run `npm run demo` instead: it opens a window
sized to fit your screen (largest 16:9 that fits, so captions at the bottom are never cut off).

Options, set before the command (PowerShell: `$env:PACE = "1.5"`; clear with `Remove-Item Env:PACE`):

| Variable | Default | Meaning |
|---|---|---|
| `BASE_URL` | the live console | e.g. `http://localhost:3000` for a local stack |
| `PACE` | `1` | multiplies every pause: `1.5` for slower narration, `0.4` for a quick check |
| `SCENES` | all | comma-separated subset, e.g. `exhibitor,followups` |
| `SIZE` | `1600x900` (off-screen) / fits the screen (window) | page and video size, e.g. `1920x1080` |
| `HEADLESS` | `1` for `record`, `0` for `demo` | `0` shows the window while recording too (it is then sized to your screen) |

## Scenes

| Scene | Persona | Shows |
|---|---|---|
| `intro` | — | Sign-in page: tenants, events, roles |
| `attendee` | Sara | Assistant: schedule lookup, grounded answer with sources, bookmark tool, refused request for MedScan's private data |
| `matching` | Sara | Explainable recommendations, exhibitor matching, connections that reveal email only after both accept |
| `consent` | Omar | Opted out: no people matches |
| `exhibitor` | Maya (MedScan) | Anonymized prospects; the assistant answers MedScan's own private FAQ |
| `followups` | Maya | Lead Qualification Agent drafts emails, Maya reviews and approves, delivery |
| `competitor` | Tom (CardioVue) | Same private question, refused for a competitor |
| `analytics` | Ali | Anomaly flags; BI copilot from plain English to guarded, read-only SQL with a chart |
| `operations` | Ali | Operations Agent moves the overbooked workshop; approval; delivery with simulated failures and retries |
| `reindexed` | Sara | The assistant already knows the new room |
| `security` | Maya | All preset attacks against the live API, each held |
| `tenant` | Leo (other tenant) | Nothing from Northwind's events is visible |
| `telemetry` | Ali | Every model call with latency, tokens and fallbacks |
| `outro` | — | Summary |

A scene that fails is reported in the terminal and the rest still run; the exit code is non-zero.
