# Changelog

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
