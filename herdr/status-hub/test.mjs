import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const source = readFileSync(new URL("mods/status-hub/main.js", import.meta.url), "utf8")
  .replace(/^import .*;\n/gm, "")
  .replace("export default class ClaudeUsage", "class ClaudeUsage") + "\nthis.Panel = ClaudeUsage;";
let output = '"web"\t"running"\t"Up 5 minutes"\t"app"\t"web"\t"nginx:1"\t"0.0.0.0:80->80/tcp"\t"abc123"\t"2 days ago"\n"db"\t"exited"\t"Exited (1)"\t""\t""\t"postgres:16"\t""\t"def456"\t"3 days ago"';
let code = 0, task;
const store = {};
const api = {
  View: class {},
  ScrollHandle: { new: () => ({}) },
  exec: async () => ({ code, stdout: output, stderr: code ? "Cannot connect to the Docker daemon\nmore" : "" }),
  readTextFile: async () => null,
  appHome: () => "",
  localStorage: { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = v; } },
};
vm.runInNewContext(source, api);
// A panel showing only `shown`, with nothing loaded yet.
const make = shown => Object.assign(new api.Panel(), { data: {}, errors: {}, loading: new Set(), shown: new Set(shown) });
const panel = make(["Docker/CONTAINERS"]);
const cx = { spawn: fn => { task = fn(cx); }, notify() {} };
panel.refresh(cx, true); await task;
assert.equal(panel.data.Docker.length, 2);
assert.equal(panel.data.Docker[0].project, "app");
assert.equal(panel.data.Docker[1].project, "");
assert.equal(panel.data.Docker[1].state, "exited");
assert.deepEqual([panel.data.Docker[0].image, panel.data.Docker[0].ports, panel.data.Docker[1].created], ["nginx:1", "0.0.0.0:80->80/tcp", "3 days ago"]);
output = "";
panel.refresh(cx, true); await task;
assert.equal(panel.data.Docker.length, 0);
code = 1;
panel.refresh(cx, true); await task;
assert.equal(panel.errors.Docker, "Cannot connect to the Docker daemon");
task = null;
panel.refresh(cx, false); // between 5s ticks only Claude Code reloads
assert.equal(task, null);
console.log("Docker metadata, empty and error states passed");
assert.equal(api.shortPath("~/Documents/projects/agent-kitbox"), "~/Documents/projects/agent-kitbox");
assert.equal(api.shortPath("~/Documents/projects/agent-kitbox/herdr/status-hub/mods"), "…/status-hub/mods");
assert.equal(api.text(42), "");
console.log("Session field helpers passed");

const files = {
  "/data/claude-usage.json": '{"updated":2,"five_hour":40,"model":"Latest","context":90}',
  "/data/claude-sessions/t1.json": '{"updated":1,"five_hour":10,"model":"Opus","context":20}',
};
let focus = "t1";
api.readTextFile = async path => files[path] ?? null;
api.agents = () => [{ address: "t1", focused: focus === "t1" }, { address: "t2", focused: focus === "t2" }];
const claude = make(["Claude Code/MODEL"]);
const fx = { timer: { after: () => {} }, notify() {} };
const spawn = { spawn: fn => { task = fn(spawn); }, notify() {}, timer: fx.timer };
const got = () => claude.data["Claude Code"];
claude.refresh(spawn, false); await task;
assert.deepEqual([got().model, got().context, got().five_hour, got().updated], ["Opus", 20, 40, 2]);
focus = "t2"; // no session file: keep showing t1
claude.refresh(spawn, false); await task;
assert.equal(got().model, "Opus");
focus = "../x"; claude.terminal = null;
claude.refresh(spawn, false); await task;
assert.equal(got().model, "Latest");
console.log("Focused Claude session passed");

const timers = [];
const tx = { timer: { after: (ms, fn) => timers.push([ms, fn]) }, notify() {} };
const bar = make([]);
bar.data.Codex = { context: 34, five_hour: 50 };
bar.data["Claude Code"] = { context: 34, five_hour: 50, model: "Opus", branch: "main" };
bar.watch("Codex", "", tx);
bar.watch("Claude Code", "a", tx);
assert.equal(timers.length, 0); // first load never flashes
bar.data["Claude Code"] = { context: 39, five_hour: 61, model: "Sonnet", effort: "high", branch: "main" };
bar.watch("Claude Code", "a", tx);
bar.watch("Codex", "", tx); // Codex unchanged: its bars stay still
assert.deepEqual(Object.keys(bar.flashes).sort(), ["Claude Code 5 hours", "Claude Code MODEL"]); // 34→39 stays at 3 segments; effort appearing is not a change
bar.data["Claude Code"] = { context: 90, five_hour: 61, model: "Opus" };
bar.watch("Claude Code", "b", tx);
assert.equal(bar.flashes["Claude Code Context"], undefined); // switching session never flashes
for (const [, fn] of timers) fn(tx);
assert.equal(bar.flashes["Claude Code 5 hours"], undefined);
console.log("Bar flash passed");

// Picks: saved choices win, unknown ones are dropped, an empty pick stays empty, first run shows Claude Code.
assert.deepEqual([...api.loadShown('["Docker/CONTAINERS","Nope/X"]')], ["Docker/CONTAINERS"]);
assert.deepEqual([...api.loadShown("[]")], []);
assert.equal(api.loadShown(null).size, 9);
assert.equal(api.loadShown("{bad").has("Claude Code/USAGE"), true);
const picker = make(["Claude Code/MODEL"]);
const saveCx = { spawn: fn => { task = fn(saveCx); }, notify() {} };
code = 0; output = '"web"\t"running"\t"Up"\t""';
api.exec = async () => ({ code, stdout: output, stderr: "" });
picker.openSettings(saveCx);
picker.draft.add("Docker/CONTAINERS");
picker.draft.delete("Claude Code/MODEL");
assert.equal(picker.shown.has("Docker/CONTAINERS"), false); // nothing changes before Save
picker.closeSettings(saveCx, true); await task;
assert.equal(store.show, '["Docker/CONTAINERS"]');
assert.equal(picker.data.Docker.length, 1); // newly shown items load at once
picker.openSettings(saveCx);
picker.draft.clear();
picker.closeSettings(saveCx, false);
assert.deepEqual([...picker.shown], ["Docker/CONTAINERS"]); // Cancel keeps the old picks
assert.equal(JSON.stringify(api.marquee("ab")), JSON.stringify(["ab   ", "b   a", "   ab", "  ab ", " ab  "])); // one loop, a step per character
console.log("Picking items passed");

// Pinned header: cards at 6, 6+100+10=116; header is 36 tall.
assert.equal(api.pinned(0, [100, 200]), null); // nothing scrolled under the top
assert.equal(JSON.stringify(api.pinned(20, [100, 200])), '{"index":0,"shift":0}');
assert.equal(JSON.stringify(api.pinned(90, [100, 200])), '{"index":0,"shift":-20}'); // next card pushes it up
assert.equal(JSON.stringify(api.pinned(150, [100, 200])), '{"index":1,"shift":0}');
assert.equal(api.pinned(111, [100, 200]), null); // in the gap between cards
console.log("Pinned header passed");

// Containers open on click, close on a second click, and close at a 5s check unless hovered.
const later = [];
const bx = { timer: { after: (ms, fn) => later.push([ms, fn]) }, notify() {} };
const docks = make([]);
docks.toggleBox("box-web", bx);
assert.equal(docks.openBox, "box-web");
assert.equal(later[0][0], 5000);
docks.hovered = "box-web";
later.shift()[1](bx); // pointer on it: stays open, checks again
assert.equal(docks.openBox, "box-web");
docks.hovered = null;
later.shift()[1](bx); // pointer gone: closes
assert.equal(docks.openBox, null);
docks.toggleBox("box-web", bx);
docks.toggleBox("box-web", bx); // second click closes
assert.equal(docks.openBox, null);
docks.toggleBox("box-web", bx); // reopened: the earlier checks no longer count
later.shift()[1](bx); // the check from the earlier opening is ignored
assert.equal(docks.openBox, "box-web");
console.log("Container open and close passed");

// Base image logos: by the image's last path part, ignoring registry, tag and digest.
const logoName = image => api.imageLogo(image)?.[0].split("/").pop().replace(".svg", "") ?? null;
assert.equal(logoName("redis:7-alpine"), "redis-cli");
assert.equal(logoName("redis/redisinsight:latest"), "redis-cli");
assert.equal(logoName("postgres:18"), "psql");
assert.equal(logoName("localhost:5000/library/nginx"), "nginx");
assert.equal(logoName("node@sha256:abc"), "node");
assert.equal(logoName("ebb6041b4477"), null); // a bare image ID
assert.equal(logoName("grafana/grafana:latest"), "grafana");
assert.equal(logoName("ghcr.io/caioricciuti/duck-ui:latest"), "duckdb");
assert.equal(logoName("yonge-dagster:local"), "dagster"); // a local build named after it
assert.equal(api.imageLogo("redis:7")[0], "icons/redis-cli.svg");
assert.equal(api.imageLogo("grafana/grafana")[0], "mods/status-hub/logos/grafana.svg");
assert.equal(logoName("fluent/fluent-bit:5.1.4"), "fluentbit");
assert.equal(logoName("busybox"), null); // no logo
assert.equal(logoName("constructor"), null);
console.log("Image logos passed");

// Containers whose image name gives nothing: the variable names left by the base image.
assert.equal(api.envLogo(["PATH", "LANG", "PYTHON_VERSION"])[0], "icons/python.svg");
assert.equal(api.envLogo(["PG_MAJOR", "PYTHON_VERSION"])[0], "icons/psql.svg"); // the server wins over a language
assert.equal(api.envLogo(["PATH"]), null);
const asked = [];
api.exec = async (_cmd, args) => {
  asked.push(args);
  return { code: 1, stdout: "aaa111full\tPATH\tPYTHON_VERSION\nbbb222full\tPATH\n", stderr: "No such object: ccc333" };
};
const inspector = make([]);
const boxes = [{ id: "aaa111", image: "fa06007ddc13" }, { id: "bbb222", image: "my-app:latest" }, { id: "ccc333", image: "x" }, { id: "ddd444", image: "redis:7" }];
await inspector.findLogos(boxes);
assert.equal(asked[0].slice(3).join(), ["aaa111", "bbb222", "ccc333"].join()); // redis is known by name, never asked
assert.equal(asked[0][2].includes("split . \"="), true); // names only, never values
assert.deepEqual(boxes.map(b => b.logo?.[0] ?? null), ["icons/python.svg", null, null, "icons/redis-cli.svg"]);
asked.length = 0;
await inspector.findLogos(boxes);
assert.equal(asked[0].slice(3).join(), ["ccc333"].join()); // answers are kept; the one that failed is asked again
console.log("Logos from base image passed");

// Grid: rows of three; an open container gets its own row and the rest flow on below it.
const rowsText = (items, open) => api.gridRows(items, x => x === open).map(row => row.join("")).join(" | ");
assert.equal(rowsText([..."ABCDEFG"]), "ABC | DEF | G");
assert.equal(rowsText([..."ABCDEF"], "E"), "ABC | D | E | F");
assert.equal(rowsText([..."ABCDEF"], "A"), "A | BCD | EF");
assert.equal(rowsText([..."ABC"], "C"), "AB | C");
assert.equal(rowsText([]), "");
console.log("Container grid passed");

// Folding cards: remembered by source name, in a fixed order; junk is ignored.
assert.deepEqual([...api.loadCollapsed('["Docker","Nope"]')], ["Docker"]);
assert.equal(api.loadCollapsed("{bad").size, 0);
assert.equal(api.loadCollapsed(null).size, 0);
const folder = Object.assign(make([]), { collapsed: new Set() });
folder.toggleCard("Docker", saveCx);
folder.toggleCard("Claude Code", saveCx);
assert.equal(store.collapsed, '["Claude Code","Docker"]');
folder.toggleCard("Docker", saveCx);
assert.equal(store.collapsed, '["Claude Code"]');
console.log("Folding cards passed");

// Paused while the panel is hidden, refreshed at once (everything) when it comes back.
let hidden = true, tick;
const calls = [];
api.layout = () => ({ id: "root", children: [{ id: "panel", hidden }] });
api.appWindow = () => ({ visible: true });
api.props = () => ({});
const paused = new api.Panel();
paused.refresh = (_cx, all) => { calls.push(all); };
paused.init(null, { timer: { every: (ms, fn) => { tick = fn; } } });
calls.length = 0;
tick({}); tick({});
assert.deepEqual(calls, []);
hidden = false;
tick({}); tick({});
assert.deepEqual(calls, [true, false]);
console.log("Hidden panel pause passed");
