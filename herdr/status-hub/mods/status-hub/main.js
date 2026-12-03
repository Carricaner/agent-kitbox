import { View, div, svg, image } from "gpui-kit";
import { h_flex, v_flex, ScrollHandle } from "gpui-base";
import { agents, appHome, readTextFile, theme, props, layout, run, exec, window as appWindow } from "herdr";

// Everything the panel can show, in the order it shows it. Picked with the gear, saved as "Source/ID".
const sources = {
  "Claude Code": [["MODEL", "Model"], ["EFFORT", "Effort"], ["STYLE", "Output style"], ["FAST", "Fast mode"],
    ["FOLDER", "Folder"], ["REPO", "Repository"], ["BRANCH", "Branch"], ["WORKTREE", "Worktree"], ["USAGE", "Usage bars"]],
  Codex: [["USAGE", "Usage bars"]],
  Docker: [["CONTAINERS", "Containers"]],
};
// Herdr's shipped program logos. Docker's is one color, so it is tinted; the others keep their own colors.
const logos = { "Claude Code": "icons/claude.svg", Codex: "icons/codex.svg", Docker: "icons/docker.svg" };

// Hovered setting labels longer than this scroll left in a loop.
// ponytail: a character count, not a measured width; measure if labels clip below it on narrow panels.
const MARQUEE_FROM = 18;
function marquee(label) {
  const loop = `${label}   `;
  return Array.from(loop, (_, i) => loop.slice(i) + loop.slice(0, i));
}

// What `docker ps` reports per container, read-only.
const dockerFields = [["name", ".Names"], ["state", ".State"], ["status", ".Status"], ["project", '(.Label "com.docker.compose.project")'],
  ["service", '(.Label "com.docker.compose.service")'], ["image", ".Image"], ["ports", ".Ports"], ["id", ".ID"], ["created", ".RunningFor"]];

// Base image logos, by the image's last path part without its tag. Most are Herdr's shipped icons;
// a few the app lacks are in this mod's logos/. All are one color, so each gets its brand color
// (null: the theme's text color).
const shipped = (name, color) => [`icons/${name}.svg`, color], own = (name, color) => [`mods/status-hub/logos/${name}.svg`, color];
const java = shipped("java", "#ed8b00"), redis = shipped("redis-cli", "#ff4438"), postgres = shipped("psql", "#4169e1");
const imageLogos = {
  redis, "redis-stack": redis, "redis-stack-server": redis, redisinsight: redis,
  postgres, postgis: postgres, mysql: shipped("mysql", "#4479a1"), mongo: shipped("mongosh", "#47a248"),
  nginx: shipped("nginx", "#009639"), caddy: shipped("caddy", "#1f88c0"), node: shipped("node", "#5fa04e"),
  python: shipped("python", "#3776ab"), golang: shipped("go", "#00add8"), ruby: shipped("ruby", "#cc342d"),
  php: shipped("php", "#777bb4"), bun: shipped("bun", "#fbf0df"), openjdk: java, "eclipse-temurin": java, amazoncorretto: java,
  deno: shipped("deno", null), ollama: shipped("ollama", null),
};
// Names that only need to appear in the last path part, for families of images
// ("grafana-oss", "duck-ui", a local "myproject-dagster" build).
const imageWords = [["duckdb", own("duckdb", "#fff000")], ["duck-ui", own("duckdb", "#fff000")],
  ["grafana", own("grafana", "#f46800")], ["dagster", own("dagster", "#8a80ff")],
  ["fluent-bit", own("fluentbit", "#49bda5")], ["fluentbit", own("fluentbit", "#49bda5")]];

// Official base images leave a version variable behind, and it survives a Dockerfile built on top.
// Servers come before languages, so a server image that also ships a language keeps its own logo.
const envMarks = [["PG_MAJOR", "postgres"], ["PG_VERSION", "postgres"], ["REDIS_VERSION", "redis"], ["NGINX_VERSION", "nginx"],
  ["MONGO_VERSION", "mongo"], ["MYSQL_VERSION", "mysql"], ["CADDY_VERSION", "caddy"], ["PYTHON_VERSION", "python"],
  ["NODE_VERSION", "node"], ["GOLANG_VERSION", "golang"], ["RUBY_VERSION", "ruby"], ["PHP_VERSION", "php"],
  ["JAVA_VERSION", "openjdk"], ["DENO_VERSION", "deno"]];

// The logo for a container's environment variable names, or null.
function envLogo(names) {
  const name = envMarks.find(([variable]) => names.includes(variable))?.[1];
  return name ? imageLogos[name] : null;
}

// The [path, color] logo for an image like "redis:7-alpine" or "localhost:5000/library/postgres", or null.
// A bare image ID (a local build) has no name to go by.
function imageLogo(image) {
  const name = String(image ?? "").split("@")[0].replace(/:[^/]*$/, "").split("/").pop().toLowerCase();
  if (Object.hasOwn(imageLogos, name)) return imageLogos[name];
  return imageWords.find(([word]) => name.includes(word))?.[1] ?? null;
}

// A closed container's height; an open one is two of these plus the gap between them.
const BOX = 76;

// Rows of up to three, left to right. An open item takes a row to itself; the items
// before it keep their (possibly short) row, and the ones after it start a new row.
function gridRows(items, isOpen) {
  const rows = [];
  let row = [];
  for (const item of items) {
    if (isOpen(item)) {
      if (row.length) rows.push(row);
      rows.push([item]);
      row = [];
      continue;
    }
    row.push(item);
    if (row.length === 3) { rows.push(row); row = []; }
  }
  if (row.length) rows.push(row);
  return rows;
}

// Collapsed cards, saved by source name. Anything unknown or unreadable counts as none.
function loadCollapsed(saved) {
  try {
    const list = JSON.parse(saved);
    if (Array.isArray(list)) return new Set(list.filter(source => Object.hasOwn(sources, source)));
  } catch {}
  return new Set();
}

// Card header height (top padding, row, bottom padding, borders), for the pinned copy.
const HEAD = 36;

// Which card's header to pin at the top of the list, and how far the next card has pushed it up.
// `heights` are the shown cards' heights in order; cards start at `pad` and sit `gap` apart.
function pinned(y, heights, pad = 6, gap = 10) {
  let top = pad;
  for (let i = 0; i < heights.length; i++) {
    if (y > top && y < top + heights[i]) return { index: i, shift: Math.min(0, top + heights[i] - y - HEAD) };
    top += heights[i] + gap;
  }
  return null;
}

const allItems = Object.entries(sources).flatMap(([source, items]) => items.map(([id]) => `${source}/${id}`));
const firstShow = allItems.filter(key => key.startsWith("Claude Code/"));

// The saved picks, or Claude Code's items when nothing valid was saved. An empty list stays empty.
function loadShown(saved) {
  try {
    const list = JSON.parse(saved);
    if (Array.isArray(list)) return new Set(list.filter(key => allItems.includes(key)));
  } catch {}
  return new Set(firstShow);
}

function find(node, id) {
  if (node?.id === id) return node;
  for (const child of node?.children ?? []) {
    const found = find(child, id);
    if (found) return found;
  }
  return null;
}

// Nothing to refresh while nobody can see the panel. Only a node found hidden counts,
// so a layout without these ids keeps refreshing.
function unseen() {
  const root = layout();
  return appWindow()?.visible === false || Boolean(find(root, "panel")?.hidden || find(root, "panel-claude-usage")?.hidden);
}

function countdown(at) {
  if (typeof at !== "number" || !Number.isFinite(at)) return "";
  const seconds = Math.floor(at - Date.now() / 1000);
  if (seconds <= 0) return "now";
  const days = Math.floor(seconds / 86400), hours = Math.floor(seconds % 86400 / 3600), minutes = Math.floor(seconds % 3600 / 60);
  return days ? `${days}d ${hours}h` : hours ? `${hours}h ${minutes}m` : minutes ? `${minutes}m` : "<1m";
}

function text(value) {
  return typeof value === "string" && value ? value : "";
}

// ponytail: fixed 40-char cutoff, measure the panel width if paths still clip.
function shortPath(path) {
  if (path.length <= 40) return path;
  const parts = path.split("/").filter(Boolean);
  return `…/${parts.slice(-2).join("/")}`;
}

// Lit segments out of 10, or null when the value is missing.
function level(value) {
  return typeof value === "number" && Number.isFinite(value) ? Math.floor(Math.max(0, Math.min(100, value)) / 10) : null;
}

const bars = [["Context", "context"], ["5 hours", "five_hour"], ["7 days", "seven_day"]];

// Bars and tiles share one motion: a 0.5s run that starts slow and speeds up.
// Piece k of n lights at LAP * sqrt(k / n); a cover then fades in over TAIL so it trails off.
const LAP = 500, TAIL = 150;
const lightAt = (k, n) => LAP * Math.sqrt(k / n);

const tiles = {
  MODEL: data => text(data?.model),
  EFFORT: data => text(data?.effort),
  STYLE: data => text(data?.output_style),
  FAST: data => typeof data?.fast === "boolean" ? (data.fast ? "on" : "off") : "",
  REPO: data => text(data?.repo),
  BRANCH: data => text(data?.branch),
  WORKTREE: data => text(data?.worktree),
};


export default class ClaudeUsage extends View {
  init(_props, cx) {
    if (props()?.toggle) return;
    this.data = {};
    this.errors = {};
    this.loading = new Set();
    this.shown = loadShown(localStorage.getItem("show"));
    this.collapsed = loadCollapsed(localStorage.getItem("collapsed"));
    // The list's position and each card's height, read back in render to pin the top card's header.
    this.scroller = ScrollHandle.new();
    this.cardSizes = Object.fromEntries(Object.keys(sources).map(source => [source, ScrollHandle.new()]));
    this.refresh(cx, true);
    // Claude reads two small files, so it can follow focus every second; the others stay at 5s.
    this.ticks = 0;
    cx.timer.every(1000, cx => {
      if (unseen()) { this.away = true; return; }
      // Refresh everything at once when the panel comes back.
      const all = this.away || ++this.ticks % 5 === 0;
      this.away = false;
      this.refresh(cx, all);
    });
  }

  uses(source) {
    return [...this.shown].some(key => key.startsWith(`${source}/`));
  }

  // Load every shown source, or only Claude Code when not `all`. A source still loading is skipped.
  refresh(cx, all) {
    for (const source of Object.keys(sources)) {
      if (!this.uses(source) || (!all && source !== "Claude Code") || this.loading.has(source)) continue;
      this.loading.add(source);
      cx.spawn(async cx => {
        try { await this.load(source, cx); }
        finally { this.loading.delete(source); cx.notify(); }
      });
    }
  }

  async load(source, cx) {
    try {
      if (source === "Docker") {
        const format = dockerFields.map(([, field]) => `{{json ${field}}}`).join("\t");
        const result = await exec("docker", ["ps", "-a", "--format", format], { timeout: 5000 });
        if (result.code !== 0) throw new Error(result.stderr?.trim().split("\n")[0] || "Docker unavailable");
        this.data.Docker = result.stdout.trim() ? result.stdout.trim().split("\n").map(line => {
          const values = line.split("\t").map(value => JSON.parse(value));
          return Object.fromEntries(dockerFields.map(([name], i) => [name, values[i] ?? ""]));
        }) : [];
        await this.findLogos(this.data.Docker);
        this.errors.Docker = "";
        return;
      }
      if (source === "Codex") {
        const result = await exec("python3", [`${appHome()}/mods/status-hub/codex-usage.py`], { timeout: 5000 });
        if (result.code !== 0) throw new Error();
        this.data.Codex = JSON.parse(result.stdout);
        this.errors.Codex = this.data.Codex ? "" : "No Codex usage found in ~/.codex";
        this.watch("Codex", "", cx);
        return;
      }
      const read = async name => {
        const text = await readTextFile(`${appHome()}/data/${name}`);
        return text ? JSON.parse(text) : null;
      };
      const session = id => /^[\w-]+$/.test(id ?? "") ? read(`claude-sessions/${id}.json`).catch(() => null) : null;
      // Follow the focused agent when it has a session file; otherwise keep the last one.
      const focus = agents().find(a => a.focused)?.address;
      let current = await session(focus);
      if (current) this.terminal = focus;
      else current = await session(this.terminal);
      const latest = await read("claude-usage.json");
      // Rate limits are account-wide, so take them from the newest update of any session.
      this.data[source] = current && latest ? { ...current, updated: latest.updated, five_hour: latest.five_hour,
        five_hour_reset: latest.five_hour_reset, seven_day: latest.seven_day, seven_day_reset: latest.seven_day_reset } : latest ?? current;
      this.errors[source] = this.data[source] ? "" : "No Claude Code usage yet. It shows after the Claude status line runs.";
      this.watch(source, this.terminal ?? "", cx);
    } catch (e) {
      if (source === "Docker") this.errors.Docker = e.message || "Docker unavailable";
      else { this.data[source] = null; this.errors[source] = `Can't read ${source} usage`; }
    }
  }

  // Give each container a logo: by image name, else by the variable names its base image left.
  // Only names are read, never values (they can hold secrets). A container's answer never
  // changes, so it is asked once; one gone before it was asked is simply asked again next time.
  async findLogos(containers) {
    this.envLogos ??= {};
    const ask = containers.filter(c => !imageLogo(c.image) && c.id && !Object.hasOwn(this.envLogos, c.id));
    if (ask.length) {
      const result = await exec("docker", ["inspect", "--format", '{{.Id}}{{range .Config.Env}}\t{{index (split . "=") 0}}{{end}}',
        ...ask.map(c => c.id)], { timeout: 5000 });
      // A container removed meanwhile fails the command but the others still print.
      for (const line of (result.stdout ?? "").trim().split("\n")) {
        const [id, ...names] = line.split("\t");
        const container = ask.find(c => id && id.startsWith(c.id));
        if (container) this.envLogos[container.id] = envLogo(names);
      }
    }
    for (const c of containers) c.logo = imageLogo(c.image) ?? this.envLogos[c.id] ?? null;
  }

  // Flash a bar when its lit segment count changes, and a tile when its value changes,
  // within the same source and session. Missing values never flash. Names are "Source NAME".
  watch(source, key, cx) {
    const data = this.data[source];
    const values = Object.fromEntries([
      ...bars.map(([name, field]) => [`${source} ${name}`, level(data?.[field])]),
      ...(source === "Claude Code" ? Object.entries(tiles).map(([name, get]) => [`${source} ${name}`, get(data) || null]) : []),
    ]);
    this.watched ??= {};
    const last = this.watched[source];
    if (last?.key === key) for (const [name, after] of Object.entries(values)) {
      const before = last.values[name];
      if (before !== null && after !== null && before !== after)
        this.flash(name, cx, "arm", [[50, "on"], [50 + LAP + TAIL + 100, null]]);
    }
    this.watched[source] = { key, values };
  }

  // Starts at "arm" so the animated pieces exist before "on" transitions them.
  flash(name, cx, first, steps) {
    this.flashes ??= {};
    const token = {};
    this.flashes[name] = { phase: first, token };
    const set = phase => cx => {
      if (this.flashes[name]?.token !== token) return;
      if (phase) this.flashes[name].phase = phase; else delete this.flashes[name];
      cx.notify();
    };
    for (const [ms, phase] of steps) cx.timer.after(ms, set(phase));
  }

  // A click opens one container's details and a second click closes them. Every 5s an open
  // container closes unless the pointer is on it. The token drops checks from an earlier opening.
  toggleBox(key, cx) {
    this.openBox = this.openBox === key ? null : key;
    const token = this.boxToken = {};
    const check = cx => {
      if (this.boxToken !== token || this.openBox !== key) return;
      if (this.hovered === key) cx.timer.after(5000, check);
      else { this.openBox = null; cx.notify(); }
    };
    if (this.openBox) cx.timer.after(5000, check);
    cx.notify();
  }

  // Clicking a card's header folds it to just the header, or opens it again. Remembered.
  // A folded card still refreshes, so its stale tag stays true.
  toggleCard(source, cx) {
    if (this.collapsed.has(source)) this.collapsed.delete(source); else this.collapsed.add(source);
    localStorage.setItem("collapsed", JSON.stringify(Object.keys(sources).filter(s => this.collapsed.has(s))));
    cx.notify();
  }

  // Settings edit a copy; Save keeps it and loads anything newly shown.
  openSettings(cx) {
    this.draft = new Set(this.shown);
    cx.notify();
  }

  closeSettings(cx, save) {
    if (save) {
      this.shown = this.draft;
      localStorage.setItem("show", JSON.stringify(allItems.filter(key => this.shown.has(key))));
      this.refresh(cx, true);
    }
    this.draft = null;
    cx.notify();
  }

  render() {
    const t = theme();
    if (props()?.toggle) {
      const root = layout(), panel = find(root, "panel"), usage = find(root, "panel-claude-usage");
      const shown = panel && !panel.hidden && usage && !usage.hidden;
      return h_flex().size_full().items_center().justify_center().bg(t.chrome)
        .child(div().id("usage-toggle").px(8).py(4).rounded(6).cursor_pointer()
          .bg(shown ? t.selected : t.chrome).text_color(shown ? t.foreground : t.muted).text_size(12)
          .hover(s => s.bg(t.hover))
          .on_click(() => {
            if (shown) run("layout.hide", { id: "panel-claude-usage" });
            else { run("layout.show", { id: "panel-claude-usage" }); run("layout.show", { id: "panel" }); }
          }).child("Status Hub"));
    }
    const rule = () => div().flex_1().h(1).bg(t.border);
    const section = label => h_flex().pt(8).pb(2).gap(8).items_center()
      .child(rule())
      .child(div().text_color(t.muted).text_size(10).font_weight(600).child(label))
      .child(rule());
    const note = message => div().p(8).text_color(t.muted).child(message);
    const button = (id, label, onClick, strong) => div().id(id).px(10).py(3).rounded(5).cursor_pointer()
      .bg(strong ? t.selected : t.raised).text_color(t.foreground).hover(s => s.bg(t.hover))
      .on_click((_e, cx) => onClick(cx)).child(label);
    const frame = (title, body) => v_flex().size_full().min_h(0).px(12).py(8).gap(2).bg(t.background).rounded(10)
      .border_1().border_color(t.border).text_size(11)
      .child(h_flex().items_center().justify_between()
        .child(div().text_color(t.foreground).child(title))
        .child(div().id("settings-gear").p(3).rounded(4).cursor_pointer().text_color(this.draft ? t.foreground : t.muted)
          .hover(s => s.bg(t.hover).text_color(t.foreground))
          .on_click((_e, cx) => this.draft ? this.closeSettings(cx, false) : this.openSettings(cx))
          .child(svg("mods/status-hub/gear.svg").size(14))))
      .child(body);
    // One scrolling column. Blocks keep their height, so a long stack scrolls instead of squashing.
    const scroll = (id, blocks) => v_flex().id(id).flex_1().min_h(0).overflow_y_scrollbar().gap(10).pt(6)
      .children(blocks.map(block => v_flex().flex_none().child(block)));
    const logo = source => source === "Docker" ? svg(logos.Docker).size(14).flex_none().text_color("#2496ed")
      : image(logos[source]).w(14).h(14).flex_none();
    // Each source sits in its own card, headed by its logo and name. Given an id, the header
    // folds the card on click and ends in a chevron: down when open, right when folded.
    const head = (source, stale, id) => h_flex().h(20).gap(6).items_center()
      .child(logo(source))
      .child(div().text_color(t.foreground).font_weight(600).child(source))
      .when(Boolean(stale), el => el.child(div().px(5).rounded(4).bg(t.raised).text_color(t.muted).text_size(10).child("stale")))
      .when(Boolean(id), el => el.id(id).cursor_pointer().text_color(t.muted).hover(s => s.text_color(t.foreground))
        .on_click((_e, cx) => this.toggleCard(source, cx))
        .child(div().flex_1())
        .child(svg(`mods/status-hub/chevron-${this.collapsed.has(source) ? "right" : "down"}.svg`).size(14).flex_none()));
    const card = (source, stale, id) => v_flex().px(10).pt(8).pb(6).rounded(8).border_1().border_color(t.border).bg(t.surface)
      .child(head(source, stale, id));
    // A shown card: just its header when folded, else `fill` adds its body.
    const blocks = [], shownSources = [];
    const add = (source, stale, fill) => {
      shownSources.push(source);
      const el = card(source, stale, `head-${source}`);
      blocks.push(this.collapsed.has(source) ? el : fill(el));
    };
    // Hovering a block fades a lighter layer in behind its content. Only one block is hovered at a time.
    const hoverable = (el, key) => el.id(`hover-${key}`).on_hover((hovered, cx) => {
      if (hovered) this.hovered = key; else if (this.hovered === key) this.hovered = null;
      cx.notify();
    });
    const glow = (key, inset, radius) => div().id(`glow-${key}`).absolute().inset(inset).rounded(radius).bg(t.hover)
      .opacity(this.hovered === key ? 1 : 0).transition("opacity", { duration: 160, easing: "ease-out" });

    if (this.draft) {
      const draft = this.draft;
      const pick = (key, label) => {
        const on = draft.has(key);
        const name = div().flex_1().min_w(0).overflow_hidden().whitespace_nowrap().text_color(on ? t.foreground : t.muted);
        return h_flex().id(`pick-${key}`).w("50%").min_w(0).h(24).gap(8).px(6).items_center().rounded(4).cursor_pointer()
          .hover(s => s.bg(t.hover))
          .on_hover((hovered, cx) => {
            if (hovered) this.hovered = key; else if (this.hovered === key) this.hovered = null;
            cx.notify();
          })
          .on_click((_e, cx) => { if (on) draft.delete(key); else draft.add(key); cx.notify(); })
          .child(div().size(12).flex_none().rounded(3).border_1().border_color(on ? "#96ff60" : t.muted)
            .bg(on ? "#96ff60" : t.background).flex().items_center().justify_center()
            .text_color("#1c2a14").text_size(9).font_weight(700).child(on ? "✓" : ""))
          .child(label.length > MARQUEE_FROM && this.hovered === key ? name.frames(marquee(label), 180) : name.truncate().child(label));
      };
      return frame("Show", v_flex().flex_1().min_h(0)
        .child(scroll("settings-list", Object.entries(sources).map(([source, items]) => card(source)
          .child(h_flex().flex_wrap().pt(4).children(items.map(([id, label]) => pick(`${source}/${id}`, label)))))))
        .child(h_flex().justify_end().gap(6).pt(6)
          .child(button("settings-cancel", "Cancel", cx => this.closeSettings(cx, false)))
          .child(button("settings-save", "Save", cx => this.closeSettings(cx, true), true))));
    }

    const on = (source, id) => this.shown.has(`${source}/${id}`);
    const isStale = data => !data || !Number.isFinite(data.updated) || Date.now() / 1000 - data.updated > 300;
    const bar = (source, name, value, reset) => {
      const blue = source === "Codex", stale = isStale(this.data[source]), key = `${source} ${name}`;
      const valid = typeof value === "number" && Number.isFinite(value);
      const percent = valid ? Math.max(0, Math.min(100, value)) : 0;
      const remaining = countdown(reset);
      return h_flex().h(26).gap(8).items_center()
        .child(div().w(55).text_color(t.muted).child(name))
        .child(h_flex().gap(2).children(Array.from({ length: 10 }, (_, i) => {
          const scale = i < Math.floor(percent / 10) && !stale ? 1 : 0.3;
          const start = blue ? [48, 96, 160] : [75, 128, 48], end = blue ? [96, 180, 255] : [150, 255, 96];
          const color = start.map((v, c) => Math.round((v + (end[c] - v) * i / 9) * scale).toString(16).padStart(2, "0")).join("");
          // On a flash the white frames light in turn, three at a time: frame i lights when its turn
          // comes, and its wrapper hides it when segment i + 3 lights. Opacities multiply, so nothing
          // has to be painted over it (a cover left antialiased edges behind at fractional zoom).
          const phase = this.flashes?.[key]?.phase, lit = phase === "on";
          const outline = () => div().id(`flash-${key}-${i}-off`).absolute().top(-1).left(-1).w(16).h(12)
            .opacity(lit ? 0 : 1).transition("opacity", { duration: 1, delay: lit ? lightAt(i + 3, 10) : 0 })
            .child(div().id(`flash-${key}-${i}`).size_full().rounded(3).border_1().border_color("#ffffff")
              .opacity(lit ? 1 : 0).transition("opacity", { duration: 1, delay: lit ? lightAt(i, 10) : 0 }));
          return div().relative().w(14).h(10).rounded(2).bg(`#${color}`).when(Boolean(phase), el => el.child(outline()));
        })))
        .child(div().w(32).text_color(t.foreground).child(valid ? `${Math.round(percent)}%` : "—"))
        .when(Boolean(remaining), el => el.child(div().px(5).py(1).rounded(5).bg(blue ? "#263e59" : "#34452d").text_size(10)
          .text_color(blue ? "#a6d5ff" : "#b8eda0").child(remaining)));
    };
    const usage = (source, data) => v_flex().child(section("USAGE"))
      .child(bar(source, "Context", data?.context))
      .child(bar(source, "5 hours", data?.five_hour, data?.five_hour_reset))
      .child(bar(source, "7 days", data?.seven_day, data?.seven_day_reset));
    // On a change a comet runs once clockwise along the tile's 1px edge. Each edge is cut into
    // short pieces lit in turn; a tile-gray cover then fades in over each one, so the head is
    // white and the tail fades into the tile.
    // Edges stop 4px short of the rounded corners.
    // ponytail: pieces are a fixed share of each edge, so the comet is faster on wide tiles.
    const comet = (label, phase) => {
      const lit = phase === "on", sides = [["top", 12], ["right", 4], ["bottom", 12], ["left", 4]];
      let k = 0;
      return sides.map(([side, n]) => {
        const across = side === "top" || side === "bottom";
        const strip = across ? div().absolute()[side](0).left(4).right(4).h(1) : div().absolute()[side](0).top(4).bottom(4).w(1);
        const pieces = [];
        for (let j = 0; j < n; j++, k++) {
          const at = `${(side === "bottom" || side === "left" ? n - 1 - j : j) * 100 / n}%`, size = `${100 / n + 1}%`; // +1% hides seams
          const piece = () => across ? div().absolute().top(0).left(at).w(size).h_full() : div().absolute().left(0).top(at).h(size).w_full();
          const delay = lit ? lightAt(k, 32) : 0;
          pieces.push(piece().id(`comet-${label}-${k}`).bg("#ffffff").opacity(lit ? 1 : 0).transition("opacity", { duration: 1, delay }));
          pieces.push(piece().id(`comet-${label}-${k}-tail`).bg(t.raised).opacity(lit ? 1 : 0)
            .transition("opacity", { duration: lit ? TAIL : 1, delay, easing: "ease-in" }));
        }
        return strip.children(pieces);
      });
    };
    const claude = this.data["Claude Code"];
    const tile = label => {
      const value = tiles[label](claude), phase = this.flashes?.[`Claude Code ${label}`]?.phase;
      // The content layer sits 1px in, leaving the edge free for the comet.
      return hoverable(div(), `tile-${label}`).flex_1().min_w(0).h(46).relative().overflow_hidden().rounded(6).bg(t.raised)
        .child(glow(`tile-${label}`, 1, 5))
        .when(Boolean(phase), el => el.children(comet(label, phase)))
        .child(v_flex().absolute().inset(1).justify_center().gap(3).px(7)
          .child(div().text_color(t.muted).text_size(9).font_weight(600).child(label))
          .child(div().truncate().text_color(value ? t.foreground : t.dim).text_size(12).child(value || "—")));
    };
    const row = labels => h_flex().gap(6).py(2).children(labels.map(tile));

    // A container drawn as a shipping container: end posts and rails in its state color, ridged
    // walls. Closed, it is one grid cell: logo and name on top, status at the bottom right.
    // Open, it spans the row and is two cells tall: name and status on top, then the details.
    // ponytail: a fixed ridge count per size, so ridges spread out on wide panels.
    const box = container => {
      const key = `box-${container.name}`, open = this.openBox === key;
      const healthy = container.state === "running" && !container.status.includes("unhealthy");
      const logoOf = container.logo ?? imageLogo(container.image);
      const color = healthy ? "#5fae4a" : container.state === "running" ? t.blocked : t.dim;
      const post = side => div().absolute().top(0).bottom(0)[side](0).w(4).bg(color);
      const rail = side => div().absolute()[side](0).left(0).right(0).h(2).bg(color).opacity(0.55);
      const fact = (label, value) => h_flex().h(16).gap(8).items_center()
        .child(div().w(52).flex_none().text_color(t.muted).text_size(9).font_weight(600).child(label))
        .child(div().flex_1().min_w(0).truncate().text_color(value ? t.foreground : t.dim).text_size(10).child(value || "—"));
      // An empty slot when the logo is unknown, so names line up.
      const mark = logoOf ? svg(logoOf[0]).size(14).flex_none().text_color(logoOf[1] ?? t.foreground) : div().size(14).flex_none();
      const name = div().flex_1().min_w(0).truncate().text_color(t.foreground).font_weight(600).child(container.name);
      const pill = h_flex().min_w(0).gap(5).items_center().px(6).py(1).rounded(9).bg(t.surface)
        .child(div().size(6).flex_none().rounded(3).bg(healthy ? "#96ff60" : container.state === "running" ? t.blocked : t.dim))
        .child(div().min_w(0).truncate().text_color(t.muted).text_size(10).child(container.status));
      return hoverable(div(), key).flex_1().min_w(0).cursor_pointer().on_click((_e, cx) => this.toggleBox(key, cx))
        .relative().overflow_hidden().rounded(3).bg(t.raised).h(open ? BOX * 2 + 6 : BOX).transition("height", { duration: 200, easing: "ease-out" })
        .child(glow(key, 0, 3))
        .child(h_flex().absolute().top(2).bottom(2).left(10).right(10).justify_between()
          .children(Array.from({ length: open ? 40 : 12 }, () => div().w(1).h_full().bg(t.border).opacity(0.5))))
        .child(rail("top")).child(rail("bottom")).child(post("left")).child(post("right"))
        .child(open
          ? v_flex().absolute().top(0).left(12).right(12)
            .child(h_flex().h(38).gap(7).items_center().child(mark).child(name).child(pill.flex_none()))
            .child(v_flex().px(6).py(2).rounded(4).bg(t.surface)
              .child(fact("IMAGE", container.image))
              .child(fact("PORTS", container.ports))
              .child(fact("CREATED", container.created))
              .child(fact("SERVICE", container.service))
              .child(fact("ID", container.id)))
          : v_flex().absolute().inset(0).px(12).py(10).justify_between()
            .child(h_flex().gap(7).items_center().child(mark).child(name))
            .child(h_flex().justify_end().child(pill)));
    };
    // Rows of three cells; the open container gets a row of its own, and the rest flow on below it.
    const grid = containers => gridRows(containers, c => this.openBox === `box-${c.name}`).map(row =>
      h_flex().gap(6).children([...row.map(box), ...Array.from({ length: row.length === 1 && this.openBox === `box-${row[0].name}` ? 0 : 3 - row.length }, () => div().flex_1())]));

    if (this.uses("Claude Code")) {
      const has = id => on("Claude Code", id);
      const session = ["MODEL", "EFFORT", "STYLE", "FAST"].filter(has), pair = ["BRANCH", "WORKTREE"].filter(has);
      add("Claude Code", claude && isStale(claude), el => el
        .when(!claude, el => el.child(note(this.errors["Claude Code"] || "Loading…")))
        .when(Boolean(claude) && session.length > 0, el => el.child(section("SESSION")).child(row(session)))
        .when(Boolean(claude) && (has("FOLDER") || has("REPO") || pair.length > 0), el => el.child(section("WORKSPACE"))
          .when(has("FOLDER"), el => el.child(div().h(20).flex().items_center().truncate().text_color(t.muted)
            .child(text(claude?.cwd) ? shortPath(claude.cwd) : "—")))
          .when(has("REPO"), el => el.child(row(["REPO"])))
          .when(pair.length > 0, el => el.child(row(pair))))
        .when(Boolean(claude) && has("USAGE"), el => el.child(usage("Claude Code", claude))));
    }
    if (this.uses("Codex")) {
      const codex = this.data.Codex;
      add("Codex", codex && isStale(codex), el => el
        .child(codex ? usage("Codex", codex) : note(this.errors.Codex || "Loading…")));
    }
    if (this.uses("Docker")) {
      const containers = this.data.Docker, groups = new Map();
      for (const container of containers ?? []) {
        const key = container.project || "";
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(container);
      }
      add("Docker", false, el => el
        .child(this.errors.Docker ? note(this.errors.Docker) : !containers ? note("Loading Docker…") :
          v_flex().when(!containers.length, el => el.child(note("No containers")))
            .children([...groups].map(([project, containers]) => v_flex().gap(5)
              .child(section(project ? `COMPOSE · ${project}` : "STANDALONE"))
              .child(v_flex().gap(6).pb(2).children(grid(containers)))))));
    }
    if (!blocks.length) return frame("Status Hub", note("Nothing to show. Use the gear to pick items."));
    // Each card is wrapped in a scroll area that never scrolls, only so its handle reports the card's height.
    // Scrolling re-renders, so the pinned header follows the list.
    const pin = pinned(this.scroller.offset().y, shownSources.map(source => this.cardSizes[source].content_size().height));
    const stuck = pin && shownSources[pin.index];
    return frame("Status Hub", div().relative().flex_1().min_h(0)
      .child(v_flex().id("status-list").size_full().overflow_y_scrollbar().track_scroll(this.scroller).gap(10).pt(6)
        .children(blocks.map((block, i) => v_flex().id(`card-${shownSources[i]}`).flex_none().overflow_y_scroll()
          .track_scroll(this.cardSizes[shownSources[i]]).on_scroll_wheel((_e, cx) => cx.notify()).child(block))))
      .when(Boolean(stuck), el => el.child(div().absolute().top(pin.shift).left(0).right(0).px(10).pt(8).pb(6)
        .rounded(8).border_1().border_color(t.border).bg(t.surface)
        .child(head(stuck, stuck !== "Docker" && this.data[stuck] && isStale(this.data[stuck]), `pinned-${stuck}`)))));
  }
}
