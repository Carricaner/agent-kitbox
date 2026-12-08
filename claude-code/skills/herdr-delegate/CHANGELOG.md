# Changelog

## 0.2.1 — 2026-12-08

- Fix: the claude command now puts `--` before the prompt. Without it, `--add-dir` took the prompt as another folder and the agent started with no task.

## 0.2.0 — 2026-12-08

- Fewer permission prompts: both templates now allow `cd`, `ls`, `pwd`, `mkdir`, and writing files in the own worktree and the scratchpad.
- New "Folder trust" section: run panes in trusted folders, put new worktrees under the scratchpad, and trust the scratchpad root once.
- Closing finished panes is now a required workflow step.

## 0.1.0 — 2026-12-08

- Initial version of the herdr-delegate skill.
