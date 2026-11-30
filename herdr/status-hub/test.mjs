import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const source = readFileSync(new URL("mods/status-hub/main.js", import.meta.url), "utf8")
  .replace(/^import .*;\n/gm, "")
  .replace("export default class ClaudeUsage", "class ClaudeUsage") + "\nthis.Panel = ClaudeUsage;";
let output = '"web"\t"running"\t"Up 5 minutes"\t"app"\n"db"\t"exited"\t"Exited (1)"\t""';
let code = 0, task;
const api = {
  View: class {},
  exec: async () => ({ code, stdout: output, stderr: code ? "Cannot connect to the Docker daemon\nmore" : "" }),
  readTextFile: async () => null,
  appHome: () => "",
};
vm.runInNewContext(source, api);
const panel = new api.Panel();
panel.page = "Docker";
const cx = { spawn: fn => { task = fn(cx); }, notify() {} };
panel.refresh(cx); await task;
assert.equal(panel.containers.length, 2);
assert.equal(panel.containers[0].project, "app");
assert.equal(panel.containers[1].project, "");
assert.equal(panel.containers[1].state, "exited");
output = "";
panel.refresh(cx); await task;
assert.equal(panel.containers.length, 0);
code = 1;
panel.refresh(cx); await task;
assert.equal(panel.error, "Cannot connect to the Docker daemon");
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
const claude = new api.Panel();
claude.page = "Claude Code";
claude.refresh(cx); await task;
assert.deepEqual([claude.data.model, claude.data.context, claude.data.five_hour, claude.data.updated], ["Opus", 20, 40, 2]);
focus = "t2"; // no session file: keep showing t1
claude.refresh(cx); await task;
assert.equal(claude.data.model, "Opus");
focus = "../x"; claude.terminal = null;
claude.refresh(cx); await task;
assert.equal(claude.data.model, "Latest");
console.log("Focused Claude session passed");

const timers = [];
const fx = { timer: { after: (ms, fn) => timers.push([ms, fn]) }, notify() {} };
const bar = new api.Panel();
bar.data = { context: 34, five_hour: 50, model: "Opus", branch: "main" };
bar.watch("a", fx);
assert.equal(timers.length, 0); // first load never flashes
bar.data = { context: 39, five_hour: 61, model: "Sonnet", effort: "high", branch: "main" };
bar.watch("a", fx);
assert.deepEqual(Object.keys(bar.flashes).sort(), ["5 hours", "MODEL"]); // 34→39 stays at 3 segments; effort appearing is not a change
bar.data = { context: 90, five_hour: 61, model: "Opus" };
bar.watch("b", fx);
assert.equal(bar.flashes.Context, undefined); // switching session never flashes
for (const [, fn] of timers) fn(fx);
assert.equal(bar.flashes["5 hours"], undefined);
console.log("Bar flash passed");

// Arrows skip pages without data, the same way, and stop at Claude Code.
const store = {};
api.localStorage = { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = v; } };
const hop = new api.Panel();
const run = { spawn: fn => fn(run), notify() {}, timer: fx.timer };
hop.page = "Claude Code";
code = 0; output = "null"; // Codex has no sessions
api.exec = async cmd => cmd === "docker" ? { code: 1, stdout: "", stderr: "" } : { code: 0, stdout: "null", stderr: "" };
hop.go(1, run);
await new Promise(r => setTimeout(r, 0));
assert.equal(hop.page, "Claude Code"); // Codex and Docker both empty
api.exec = async cmd => cmd === "docker" ? { code: 0, stdout: "", stderr: "" } : { code: 0, stdout: "null", stderr: "" };
hop.go(1, run);
await new Promise(r => setTimeout(r, 0));
assert.equal(hop.page, "Docker"); // no containers is still data
assert.equal(store.page, "Docker");
hop.page = "Claude Code"; hop.hop = 0;
hop.page = "Codex"; hop.refresh(run); // landing on an empty page directly shows why, no skip
await new Promise(r => setTimeout(r, 0));
assert.equal(hop.page, "Codex");
assert.equal(hop.error, "No Codex usage found in ~/.codex");
console.log("Page skipping and messages passed");

// Paused while the panel is hidden, refreshed at once when it comes back.
let hidden = true, refreshes = 0, tick;
api.layout = () => ({ id: "root", children: [{ id: "panel", hidden }] });
api.appWindow = () => ({ visible: true });
api.props = () => ({});
const paused = new api.Panel();
paused.refresh = () => { refreshes++; };
paused.init(null, { timer: { every: (ms, fn) => { tick = fn; } } });
refreshes = 0;
store.page = "Docker"; paused.page = "Docker";
tick({}); tick({});
assert.equal(refreshes, 0);
hidden = false;
tick({});
assert.equal(refreshes, 1);
console.log("Hidden panel pause passed");
