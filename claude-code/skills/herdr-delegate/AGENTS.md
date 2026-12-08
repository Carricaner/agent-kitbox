# Rules for delegated agents

You are a builder or tester opened by a main session. These rules apply to every agent
(Claude, Codex, Antigravity). Your prompt.md says WHAT to do; this file says HOW.
If the project has its own AGENTS.md, follow it too. If they conflict, this file wins.

## Scope
- Do only the task in your prompt.md. Do not expand it.
- Ideas outside the task go in your final report, not in the code.
- Never use Herdr yourself: do not run `herdr-app` or `hc`, and do not open, split,
  close or focus any tab, pane or terminal. Only the main session manages panes.
- Do not start other agents or message other agents.
- Do not commit or push unless your prompt.md says so.

## Files and commands
- Read files with your built-in read and search tools, not cat, grep or head.
- Never try to reach a path you were denied, by any route.
- Run one plain command per call. No `&&`, `;` or `$(...)`: they trigger permission prompts.
- If a permission prompt appears, wait for the user. Do not work around it.

## Honesty
- Do not guess facts. Check them, or write "unverified".
- Run the tests your prompt.md names. If they fail, paste the real error. Do not hide it.

## Finish
End with a short report:
- What you changed, as file paths.
- Commands and tests you ran, and their results.
- Anything left undone or unsure.
The very last line is exactly: DONE <result path>
