# Herdr delegate skill for Claude Code

The main Claude designs and reviews. Cheaper agents build and test in visible Herdr panes.

## What it does

- The main session decides the design and scope, then writes a `prompt.md` for each pane.
- A builder pane opens to the right and writes the production code.
- An optional tester pane opens below it, in its own git worktree, and writes tests from the spec without seeing the builder's code.
- The main session reads the results, reviews them and reports back.
- Permission prompts are always answered by you.

## Requirements

- Herdr desktop app, with `herdr-app` on PATH.
- Claude Code.
- Any other agent CLI you configure (`codex`, `agy`), already logged in.

## Install

1. If `~/.claude/skills/herdr-delegate` already exists, back it up.
2. Copy the folder:

   ```sh
   mkdir -p ~/.claude/skills
   cp -R claude-code/skills/herdr-delegate ~/.claude/skills/herdr-delegate
   ```

3. Edit `~/.claude/skills/herdr-delegate/agents.json` to choose agents and models.
4. One-time: so agent panes do not stop at "Do you trust the files in this folder?", trust the scratchpad root once. Run `claude` in it (on macOS usually `/private/tmp/claude-$(id -u)`) and answer yes. Folders inside a trusted folder inherit the trust.
5. Restart Claude Code. Ask it to implement something "with herdr-delegate". It also picks the skill up when you ask to delegate implementation.

## Configure

`agents.json` fields:

- `roles.<role>.agent`: picks an entry from `agents`.
- `roles.<role>.model`: passed to the command as `{model}`.
- `agents.<name>.command`: the command as an array. Placeholders: `{model}`, `{settings}`, `{scratchpad}`, `{prompt}`.
- `agents.<name>.cheap_models`: suggestions only. Model names change. Check with `claude /model`, Codex `/model`, or `agy models`.
- `agents.<name>.deny_rules`: whether the agent honors Claude-Code-style path deny rules. Only Claude does. Codex's sandbox limits writes to the workspace but cannot hide one folder from reading. agy gets an allow list through `--settings` (`templates/agy-settings.json`), but whether it honors path deny rules is not verified.

To add another agent, add an entry under `agents` with a `command` array.

## Notes

- The clean-room tester only holds with `"deny_rules": true`. The skill tells you when it does not.
- `templates/` holds the permission file templates for Claude and agy agents. The skill copies them and fills in the paths.
- `scripts/own-pane.py` finds the pane the main session runs in.
- `AGENTS.md` holds the rules every delegated agent follows, whatever the agent.
- Version: [VERSION](VERSION). Release notes: [CHANGELOG.md](CHANGELOG.md).
