---
name: herdr-delegate
description: Delegate implementation to cheaper coding agents (Claude Sonnet, Codex, Antigravity CLI) running in visible Herdr panes, while the main session designs and reviews. Use when the user asks to implement a designed change and wants it built by cheaper agents, or asks for builder/tester panes in Herdr. Requires Herdr (herdr-app).
---

# Herdr delegate

You design and review. Cheaper agents implement, each in its own visible Herdr pane.

## If you are the builder or tester

This whole skill does not apply to you. Follow `AGENTS.md` (next to this file) and your `prompt.md`. Never use Herdr: do not open tabs or panes. Do not delegate further.

## When to skip

Skip delegation for a change of one or two lines. Delegating costs more than doing it.

## Workflow

1. Decide the design and the exact scope first.
2. Write the real instructions into a `prompt.md` in the scratchpad directory, one per pane (`builder-prompt.md`, `tester-prompt.md`). The first line of every `prompt.md` is: `First read <this skill>/AGENTS.md and follow it.` That file holds the rules every agent shares, whatever the agent.
3. Open the builder pane to the right of the main pane.
4. Optional, clean-room mode: open the tester pane BELOW the builder pane, in its own git worktree under the scratchpad (see "Folder trust"). The tester writes tests from the spec and does not see the builder's code.
5. Wait for each agent to report done (see "Wait for done"). Read the results and review them.
6. Close every pane this run opened (see "Close panes"). Do not leave finished panes open.
7. Report to the user.

## Folder trust

Claude Code asks "Do you trust the files in this folder?" for a new folder. A folder inside an already trusted folder does not ask.

- Run each pane in a trusted folder: the user's project, or a folder under the scratchpad.
- Put new worktrees (for example the tester's) under the scratchpad, not in a new folder elsewhere.
- The scratchpad sits under one root, for example `/private/tmp/claude-501`. If a pane still stops at the trust question, tell the user the one-time fix: run `claude` once in that root and answer yes. Every later scratchpad then inherits the trust.
- Never answer the trust question yourself, and never edit `~/.claude.json` to mark a folder trusted.

## Pick the agent

Read `agents.json` (next to this file). For each role:

- `roles.<role>.agent` picks an entry in `agents`.
- `roles.<role>.model` fills `{model}`.
- Fill `{settings}` (permission file path, Claude and agy), `{scratchpad}` and `{prompt}` too.

### Clean-room needs deny rules

The clean room only holds with agents that honor deny rules (`"deny_rules": true`).

- If the tester agent has `false`, tell the user before starting that the boundary is not enforced for that pane. Let them decide.
- Same if the builder agent has `false` while a tester runs.
- Never claim the boundary is enforced when it is not.

## Open a pane

1. Find your own pane: `python3 -I <this skill>/scripts/own-pane.py` prints `<terminal> <pane>`. It matches each terminal's process against your own process ancestry, so it stays right when several agents run at once. Never guess from status or focus, and never rely on env vars like `$HC_TERMINAL_ID`. If the script fails, tell the user and ask which pane to use.
2. Builder: `herdr-app do pane.split --direction right --pane <id> --argv '<json array>'`
3. Tester: `herdr-app do pane.split --direction down --pane <builder pane id> --argv '<json array>'`
4. `pane.split` has no folder argument and no task argument. Wrap the command in a login shell and `cd` first:

   ```
   ["bash","-lc","cd <worktree> && exec <agent command>"]
   ```

5. Put only this one sentence on the command line: `Read the file <prompt.md> and follow it exactly.` All real instructions go in `prompt.md`. This avoids quoting problems. Name the result path in `prompt.md`: `AGENTS.md` makes the agent end with `DONE <result path>`.
6. The reply prints `{pane, terminal}`. Success only means the terminal exists. Run `herdr-app ls` again to confirm the agent started.
7. If the pane still stops at the trust question, tell the user and let them answer (see "Folder trust").

## Wait for done

Done means two things: the pane printed its `DONE` line, and `herdr-app ls` shows the pane `idle`.

- Watch with a background loop that reads the pane (`hc read <terminal>`) until it prints `DONE`, or the pane is gone.
- `blocked` is not done. It means the agent waits on a permission prompt. Tell the user which pane waits and what it asks, then keep watching. Do not stop the watch at the first `blocked`.
- `idle` without `DONE` is not done either. Read the screen and decide: tell the user, or report the failure.

## Permission prompts

The user always answers permission prompts. Never answer them from a script (for example, sending keys to the terminal). Auto-mode classifiers block that as bypassing approval.

## Permission files (Claude and agy)

Before opening a pane, copy the template for its agent from `templates/` into the scratchpad, one file per pane.

- Claude: `templates/builder-settings.json`, `templates/tester-settings.json`
- agy: `templates/agy-settings.json`. agy writes rules as `command(<command words>)` under `permissions.allow`. agy also reads `deny` lists, but whether they hide a folder from reading is not verified, so treat it as unable to keep a clean room (`"deny_rules": false`). Add the project's build and test commands the same way, for example `command(npm test)`.
- Codex takes no permission file. Its sandbox is set on the command line.

Replace the UPPERCASE placeholders (`WORKTREE`, `SCRATCHPAD`, `TEST_DIR`, `SOURCE_DIR`, `BUILDER_WORKTREE`) with real paths. Absolute paths in rules start with `//`.

- Builder deny: `Read(//<own worktree>/<test dir>/**)`, `Edit(//<own worktree>/<test dir>/**)`.
- Tester deny: `Edit(//<own worktree>/<source dir>/**)`, `Read(//<builder worktree>/**)`.
- Allow (both, already in the template): read-only git commands; `cd`, `ls`, `pwd`, `mkdir`; creating and editing files in the own worktree and the scratchpad. Deny rules win over allow, so the clean room still holds.
- Add per project: the project's own build and test commands, for example `Bash(./gradlew *)`, `Bash(npm test *)`, `Bash(pytest *)`. Add `WebSearch` and `WebFetch` when the task needs the web.

Rules:

- `acceptEdits` auto-accepts edits inside the worktree. The deny rules are the only boundary. Never drop them.
- Do NOT add `cat`, `grep`, `find`, `head` or `tail` to Bash allow. Deny rules do not block file reads done through Bash, which would break the clean room. `ls` is allowed because it shows file names only, not contents.
- Tell agents to read files with the built-in Read, Grep and Glob tools.
- Tell agents to run build and test commands plainly. Wrapped or compound commands (`export X=$(...) && ./gradlew ...`) do not match the allow list and will prompt.

## Close panes

Run `herdr-app do pane.close --pane <id>`. This step is required: when an agent is done and you have read its result, close its pane before you report to the user.

- Only close panes this run opened.
- Only close after the agent reported done and you read its result.
- Never close the user's panes, other panes, or a pane that is still running or waiting on a permission prompt.
