# BARC2: modern Bellevue Amateur Radio Club website (Lektor)

    lektor server              # preview at http://localhost:5000
    lektor build -O build      # static output

**Repo:** https://github.com/payne/BARC2 · **Live (draft):** https://payne.github.io/BARC2/

Every push to `main` rebuilds and redeploys GitHub Pages (`.github/workflows/pages.yml`, Pages source = GitHub Actions).
To redeploy without a change: `gh workflow run pages.yml`. The "DRAFT WIP December 2026" watermark
is turned off: its line in `templates/layout.html` is wrapped in a `{# #}` comment. Remove the comment markers to show it
again. The text comes from `watermark` in `databags/site.json`.

## Pages
| URL | Template | Main data |
|---|---|---|
| `/` | home.html | meetings, repeaters, nets, news, promos |
| `/get-licensed/` | get-licensed.html | get-licensed, news (tagged), resources |
| `/repeaters-nets/` | repeaters-nets.html | repeaters, nets (weekly schedule), promos |
| `/calendar/` | calendar.html | site (ICS feed, localendar), `feed.ics` |
| `/activities/` | activities.html | activities, news (tagged) |
| `/news/` | news.html | news (cards + RSS widget) |
| `/membership/` | membership.html | meetings, site (Groups.io), sponsors |
| `/about/` | about.html | strategic-goals, officers, org-alignment, meetings, `claude-log.md` (build log) |
| `/resources/` | resources.html | resources, local-websites |
| `/contact/` | contact.html | contacts → officers, meetings, site |
| `/links.html` | redirect.html | redirects to `/resources/` (old URL) |

## Databags (`databags/*.json`)
`site` (name, Groups.io, calendar URLs, footer), `nav` (menu + CTA), `meetings` (schedules + rule used to compute
the next meeting date), `repeaters`, `nets` (protocol net + weekly schedule), `news` (announcement cards; `pages`
picks where each card also appears), `activities`, `get-licensed` (steps), `contacts` (topic → officer position),
`officers`, `strategic-goals`, `org-alignment`, `resources`, `local-websites`, `promos` (former sidebar images),
`sponsors` (`show: false`, as on the live site).

## Shared phrases
Sentences used on more than one page live in `databags/phrases.json`. In `contents.lr` prose or databag text write
`[[key]]` (e.g. `[[club-intro]]`) and render the field with the `phrases` filter (`{{ this.body|phrases }}`); in
templates call `phrase('key')`. The local plugin `packages/phrases/` provides both. An unknown key stays visible as
`[[key]]` and is reported on the console.

## Client-side
`assets/static/events.js` computes the next meeting date and renders upcoming events from `assets/feed.ics`
(a snapshot of the Groups.io calendar; refresh it when deploying) using ical.js. Without JS, the static
schedule text is shown instead.

## Build log on the About page
`packages/claude-log/` is a local Lektor plugin (Lektor installs it automatically on build) that parses
`claude-log.md` and gives templates `claude_log()`: entries newest first, with the prompt and actions rendered as HTML.
`about.html` shows them as collapsible `<details>` sections; `assets/static/log.js` adds search and Expand/Collapse all.

## PWA / offline
- `assets/manifest.webmanifest` + `assets/icons/` (generated from `barc_logo.gif`) make the site installable.
- `packages/barc-pwa/` (local Lektor plugin) runs after every build (after prune, which would otherwise delete these files) and writes:
  - `data/<databag>.json` for every databag plus `data/build.json` (git hash, last-update time). The service worker
    precaches them, so the club's JSON data is kept in the browser's Cache Storage;
  - `sw.js` from `packages/barc-pwa/sw.template.js`, listing every built file except PDFs (those are cached when first opened).
    Its version is a hash of the site's content, so any change makes a new service worker.
- `assets/static/pwa.js`: hamburger menu (below 1024px), stacked table cards on phones (below 600px), service-worker
  registration, the "website has been updated → Reload" popup, and the About page's "Reload the whole site" button
  (unregisters the worker, clears caches and storage, reloads).
- The About page shows the last-update time (git commit time, in America/Chicago) and short git hash via `build_info()`.
