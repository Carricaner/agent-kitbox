---
name: herdr-delegate
description: Delegate implementation to cheaper coding agents (Claude Sonnet, Codex, Antigravity CLI) running in visible Herdr panes, while the main session designs and reviews. Use when the user asks to implement a designed change and wants it built by cheaper agents, or asks for builder/tester panes in Herdr. Requires Herdr (herdr-app).
---

# Herdr delegate

You design and review. Cheaper agents implement, each in its own visible Herdr pane.

## If you are the builder or tester

This whole skill does not apply to you. Do not open panes. Do not delegate further. Follow your `prompt.md` and nothing else.

## When to skip

Skip delegation for a change of one or two lines. Delegating costs more than doing it.

## Workflow

1. Decide the design and the exact scope first.
2. Write the real instructions into a `prompt.md` in the scratchpad directory, one per pane (`builder-prompt.md`, `tester-prompt.md`).
3. Open the builder pane to the right of the main pane.
4. Optional, clean-room mode: open the tester pane BELOW the builder pane, in its own git worktree. The tester writes tests from the spec and does not see the builder's code.
5. Wait for each agent to report done. Read the results and review them.
6. Report to the user.

## Pick the agent

Read `agents.json` (next to this file). For each role:

- `roles.<role>.agent` picks an entry in `agents`.
- `roles.<role>.model` fills `{model}`.
- Fill `{settings}` (permission file path, Claude only), `{scratchpad}` and `{prompt}` too.

### Clean-room needs deny rules

The clean room only holds with agents that honor deny rules (`"deny_rules": true`).

- If the tester agent has `false`, tell the user before starting that the boundary is not enforced for that pane. Let them decide.
- Same if the builder agent has `false` while a tester runs.
- Never claim the boundary is enforced when it is not.

## Open a pane

1. Run `herdr-app ls` to get pane ids. Never rely on focus or env vars like `$HC_TERMINAL_ID`.
2. Builder: `herdr-app do pane.split --direction right --pane <id> --argv '<json array>'`
3. Tester: `herdr-app do pane.split --direction down --pane <builder pane id> --argv '<json array>'`
4. `pane.split` has no folder argument and no task argument. Wrap the command in a login shell and `cd` first:

   ```
   ["bash","-lc","cd <worktree> && exec <agent command>"]
   ```

5. Put only this one sentence on the command line: `Read the file <prompt.md> and follow it exactly.` All real instructions go in `prompt.md`. This avoids quoting problems.
6. The reply prints `{pane, terminal}`. Success only means the terminal exists. Run `herdr-app ls` again to confirm the agent started.
7. A new folder may stop at "Do you trust the files in this folder?". If so, tell the user and let them answer.

## Permission prompts

The user always answers permission prompts. Never answer them from a script (for example, sending keys to the terminal). Auto-mode classifiers block that as bypassing approval.

## Permission files (Claude agents only)

Before opening a pane, copy the template from `templates/` into the scratchpad, one file per pane.

- `templates/builder-settings.json`
- `templates/tester-settings.json`

Replace the UPPERCASE placeholders (`WORKTREE`, `TEST_DIR`, `SOURCE_DIR`, `BUILDER_WORKTREE`) with real paths. Absolute paths in rules start with `//`.

- Builder deny: `Read(//<own worktree>/<test dir>/**)`, `Edit(//<own worktree>/<test dir>/**)`.
- Tester deny: `Edit(//<own worktree>/<source dir>/**)`, `Read(//<builder worktree>/**)`.
- Allow (both): the read-only git commands already in the template, plus the project's own build and test commands. Add those per project, for example `Bash(./gradlew *)`, `Bash(npm test *)`, `Bash(pytest *)`.

Rules:

- `acceptEdits` auto-accepts edits inside the worktree. The deny rules are the only boundary. Never drop them.
- Do NOT add `cat`, `grep`, `find`, `head` or `tail` to Bash allow. Deny rules do not block file reads done through Bash, which would break the clean room.
- Tell agents to read files with the built-in Read, Grep and Glob tools.
- Tell agents to run build and test commands plainly. Wrapped or compound commands (`export X=$(...) && ./gradlew ...`) do not match the allow list and will prompt.

## Close panes

Run `herdr-app do pane.close --pane <id>`.

- Only close panes this run opened.
- Only close after the agent reported done and you read its result.
- Never close the user's panes, other panes, or a pane that is still running or waiting on a permission prompt.
