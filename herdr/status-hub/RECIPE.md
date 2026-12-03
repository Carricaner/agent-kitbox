# Status Hub

A small Herdr panel for Claude Code usage, Codex usage and Docker containers. A Status Hub button shows or hides it. A gear in its header picks what it shows.

## What you see

- A bordered panel in theme colors, below the Files or Changes area.
- A header with "Status Hub" on the left and a gear on the right.
- One scrolling list. Each picked source is a bordered card on the theme's surface color, 10px apart. The card starts with the source's logo (Herdr's shipped `icons/`, Docker tinted blue) and bold name, plus a small `stale` tag, then its parts in a fixed order.
- **Claude Code**
  - Session: four equal tiles in one row for model, effort, output style and fast mode.
  - Workspace: the current folder, a full-width repository tile, then branch and worktree tiles.
  - Usage: three labeled green segmented bars with green countdown badges.
  - Only picked parts show. A row of picked tiles shares the width equally. A category with nothing picked is left out.
- **Codex**: the same usage bars and countdowns, in blue.
- **Docker**: grouped by Compose project. Containers sit in a grid, three to a row, left to right; a short last row keeps equal-width cells. Each is a shipping container, 76px tall: end posts and rails in its state color (green running, blocked color unhealthy, dim otherwise), faint vertical ridges. Closed: the base image's logo and the name in bold on top, a small pill with a status dot and the status text at the bottom right.
  - Logos come from Herdr's shipped `icons/` (one-color, tinted with each brand's color), matched by the image's last path part without its tag: Redis, PostgreSQL, MySQL, MongoDB, NGINX, Caddy, Node, Python, Go, Ruby, PHP, Java, Bun, Deno, Ollama.
  - DuckDB, Grafana, Dagster and Fluent Bit logos ship in the mod's `logos/` (sources in `logos/LICENSES.md`). They match when the last path part contains `duckdb`, `duck-ui`, `grafana`, `dagster`, `fluent-bit` or `fluentbit`, so `grafana-oss` and a local `myproject-dagster` build count.
  - Otherwise (a local build, or a bare image ID after a rebuild), `docker inspect` reads the container's environment variable names, never values, once per container ID. Official base images leave a version variable that survives a Dockerfile on top: `PG_MAJOR`/`PG_VERSION`, `REDIS_VERSION`, `NGINX_VERSION`, `MONGO_VERSION`, `MYSQL_VERSION`, `CADDY_VERSION` first, then `PYTHON_VERSION`, `NODE_VERSION`, `GOLANG_VERSION`, `RUBY_VERSION`, `PHP_VERSION`, `JAVA_VERSION`, `DENO_VERSION`. Unknown images and bare image IDs keep an empty slot so names line up.
  - Clicked, it takes a row of its own, full width and two cells tall (158px), growing over 0.2s. The containers before it keep their row; the ones after it move below it and go on three to a row. Inside: logo, name and status pill on top, then a panel with image, ports, created time, Compose service and ID.
  - Closed again, the grid goes back to three to a row.
  - One open at a time. A second click closes it. Every 5 seconds it closes unless the pointer is on it.
- **Folding**: a card's header ends in a chevron (down when open, right when folded). Clicking the header, or the pinned copy, folds the card to just its header or opens it again. Folded cards are saved under `collapsed` and still refresh, so `stale` stays true. The settings cards don't fold.
- **Settings** (after the gear): the same cards, each with its checkboxes in two columns, and Cancel and Save at the bottom. It scrolls too.
  - A label longer than 18 characters is cut off, and scrolls left in a loop while hovered.
- **Hover**: tiles and containers fade in the theme's hover color behind their content over 0.16s.
- **Pinned header**: once a card's top scrolls under the list's top, a copy of its header (logo, name, stale) stays pinned there. The next card's header pushes it up and takes over.
  - Positions come from ScrollHandles: one on the list, and one on a never-scrolling wrapper around each card that reports its height. Wheel scrolling re-renders; a dragged scrollbar catches up on the next refresh.
- **Category headings** inside a card: one shared style, including Docker project groups and any future source.
  - Centered, semibold, muted, uppercase label.
  - A thin border-colored line on each side.

## How it behaves

- The button toggles the panel and opens the right sidebar when needed.
- Picks are items: Model, Effort, Output style, Fast mode, Folder, Repository, Branch, Worktree and Usage bars for Claude Code; Usage bars for Codex; Containers for Docker.
- The first run shows all of Claude Code. Save remembers the picks; Cancel or the gear again drops the changes. Picking nothing shows a hint to use the gear.
- Only picked sources are read. Newly picked ones load at once on Save.
- A source with no data says why, for example "No Codex usage found", or Docker's own error line.
- Claude and Codex data older than five minutes is marked stale.
- Animations, on the same source and session only:
  - A bar's lit segment count changes: white frames light in turn, three at a time. When a new one lights, the oldest of the three goes dark.
  - A tile's value changes: a white line, about a quarter of the edge long, runs once clockwise along the 1px edge. Bright head, tail fading into the tile's gray.
  - Both share one motion: 0.5 seconds, slow first, then fast.
  - Built with native opacity transitions. Percentage position transitions do not animate.
  - To hide a lit bar frame, fade its wrapper (opacities multiply). Never paint a background-colored copy over it: at fractional zoom the antialiased edges show through.
  - First loads, missing values and session switches never animate.
- Claude Code refreshes every second; Codex and Docker every five seconds.
- Nothing refreshes while the panel, the right sidebar or the window is hidden. It refreshes at once when shown again.
- A down daemon or an empty list shows a message.
- It does not show agent statuses or bind keys.

## Built from

- `mods/status-hub/main.js`, `mod.json`, `capture.sh`, `codex-usage.py`, `gear.svg`, `chevron-down.svg`, `chevron-right.svg` and `logos/`.
- Layout: one copy in the right panel, another with `props: {toggle: true}` in the tab row.
- `capture.sh` wraps the existing Claude status line. It passes the input on and saves only:
  - usage percentages and reset times;
  - model, effort and output style names, and fast mode;
  - current folder, repository, branch and worktree;
  - update time.
- Codex reads token-count events from recent local Codex session files.
- Uses Herdr's file, layout, theme and command APIs.
- Runs `docker ps -a` to read local container data: name, state, status, image, ports, ID, created time and Compose project and service.
- Needs Bash, jq, Python 3 and Docker for their features.

## Watch out

- Never replace or break the existing status-line command.
- Many Claude sessions run at once:
  - Save one snapshot per Herdr terminal (`HC_TERMINAL_ID`, validated), plus a latest copy.
  - Show the focused Claude pane's session, workspace and context.
  - Keep the last one when a non-Claude pane is focused.
  - Take account-wide rate limits from the latest copy.
- Codex context also comes from the latest session with usage data.
- Missing data is not zero.
- Docker project labels can be missing. Put those containers under Standalone.
- Running does not mean a health check passed.
- Keep Docker read-only, show errors and allow scrolling.
- Remote Docker hosts are not supported.

## Done when

- `herdr-app check mods/status-hub` passes.
- The existing Claude status line still prints the same output, and only the listed fields are saved.
- The gear picks items, Save keeps them across restarts, and only picked items show. Long lists scroll. The button toggles the panel.
- Codex usage shows in blue. Missing data says why.
- Docker containers are grouped by Compose label. Standalone, empty, unavailable, running, unhealthy and stopped all read clearly.
