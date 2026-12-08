# Changelog

## 0.4.0 — 2026-12-08

- New `AGENTS.md`: one rule set for every delegated agent, whatever the agent (Claude, Codex, Antigravity). Every `prompt.md` starts by pointing to it. It covers scope, file and command use, honesty, and the final report with its `DONE` line.
- Delegated agents must never use Herdr themselves: no `herdr-app` or `hc`, no new tabs or panes. Only the main session manages panes.

## 0.3.1 — 2026-12-08

- Fix: the main session found its own pane by guessing (the one marked `working`). With several agents running, a pane could open in the wrong tab. New `scripts/own-pane.py` finds it from the process ancestry. Tested from the main session and from a new pane: each found itself.

## 0.3.0 — 2026-12-08

- agy panes get an allow list too: new `templates/agy-settings.json` (`cd`, `ls`, `pwd`, `mkdir`, read-only git), passed with `--settings`. Tested: without it, agy is blocked on `mkdir`; with it, `mkdir` and `ls` run.
- New "Wait for done" section: a pane stopped on a permission prompt is not done. Keep watching until it prints `DONE`, then close it. Before, the watch ended at the first prompt and the finished pane stayed open.
- Every `prompt.md` now ends with a `DONE <result path>` line to watch for.

## 0.2.1 — 2026-12-08

- Fix: the claude command now puts `--` before the prompt. Without it, `--add-dir` took the prompt as another folder and the agent started with no task.

## 0.2.0 — 2026-12-08

- Fewer permission prompts: both templates now allow `cd`, `ls`, `pwd`, `mkdir`, and writing files in the own worktree and the scratchpad.
- New "Folder trust" section: run panes in trusted folders, put new worktrees under the scratchpad, and trust the scratchpad root once.
- Closing finished panes is now a required workflow step.

## 0.1.0 — 2026-12-08

- Initial version of the herdr-delegate skill.
