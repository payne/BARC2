# BARC2: modern Bellevue Amateur Radio Club website (Lektor)

    lektor server              # preview at http://localhost:5000
    lektor build -O build      # static output

**Repo:** https://github.com/payne/BARC2 · **Live (draft):** https://payne.github.io/BARC2/

Every push to `main` rebuilds and redeploys GitHub Pages (`.github/workflows/pages.yml`, Pages source = GitHub Actions).
To redeploy without a change: `gh workflow run pages.yml`. The "DRAFT WIP December 2026" watermark on every page
comes from `watermark` in `databags/site.json`; set it to `""` to remove it.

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

## Client-side
`assets/static/events.js` computes the next meeting date and renders upcoming events from `assets/feed.ics`
(a snapshot of the Groups.io calendar; refresh it when deploying) using ical.js. Without JS, the static
schedule text is shown instead.

## Build log on the About page
`packages/claude-log/` is a local Lektor plugin (Lektor installs it automatically on build) that parses
`claude-log.md` and gives templates `claude_log()`: entries newest first, with the prompt and actions rendered as HTML.
`about.html` shows them as collapsible `<details>` sections; `assets/static/log.js` adds search and Expand/Collapse all.
