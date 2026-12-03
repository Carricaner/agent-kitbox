# Changelog

## 0.5.0 — 2026-12-03

- Pick what to show with the new gear at the top right: each Claude Code tile, the folder and usage bars, Codex usage bars, and Docker containers.
- Everything you pick is stacked in one list that scrolls. The page arrows are gone.
- The first run shows all of Claude Code, like before.
- Each source sits in its own box, with its logo next to its name.
- Settings show the choices in two columns. A long name scrolls when you hover it.
- Tiles and containers light up softly when you hover them.
- While scrolling, the current box's name stays pinned at the top.
- Click a box's name to fold it to one line, and again to open it. Folded boxes are remembered.
- Docker containers look like shipping containers, three to a row, left to right.
  - Each shows its base image's logo, its name, and its status at the bottom right.
  - Logos: Redis, PostgreSQL, NGINX, Node, Python and more from Herdr, plus DuckDB, Grafana, Dagster and Fluent Bit. Containers built from your own Dockerfile get their base image's logo too, for example Python.
  - Click one to open it: it takes a whole row, twice as tall, and the others move below it. It shows image, ports, created time, service and ID.
  - Click again, or move the mouse away for about 5 seconds, to close it.
- Sources with no data say why, for example "No Codex usage found" or Docker's own error.
- Stops refreshing while the panel or window is hidden, and refreshes at once when shown again.

## 0.4.2 — 2026-11-29

- Fix the usage bar animation leaving faint gray edges on segments after the light passed (seen at window zoom other than 100%).
- New README animation showing the three-segment light.

## 0.4.1 — 2026-11-29

- The usage bar animation now looks like a short moving light: at most three segment frames are lit at once. When a new frame lights, the oldest of the three goes dark.
- Simpler, bullet-point README with the screenshot and animation shown one above the other.

## 0.4.0 — 2026-11-24

- Usage bars animate when their lit segment count changes: each segment's white frame lights in turn, then fades.
- Session and Workspace tiles animate when their value changes: a white line runs once around the edge, bright head, fading tail.
- Both take 0.5 seconds, slow first, then fast.
- No animation on first load, missing values, or page and session switches.

## 0.3.0 — 2026-11-24

- New Session category: model, effort, output style and fast mode, as four equal tiles.
- New Workspace category: current folder, repository, branch and worktree.
- Larger usage bar segments.
- Follows the focused Claude Code pane:
  - Session, workspace and context come from that pane.
  - Rate limits come from the newest update.
- One shared, centered style for every category heading, including Usage and Docker project groups.

## 0.2.0 — 2026-11-16

- New Codex page: blue usage bars for context and rate limits, with countdowns.

## 0.1.0 — 2026-11-16

- First release: Claude Code usage with reset countdowns, and a Docker container page.
- Switch pages with arrows. The last page is remembered.
- Docker containers are grouped by Compose project.
