"""Print the Herdr terminal and pane this session runs in: `<terminal> <pane>`.

Every process in a Herdr terminal descends from the terminal's own process
(its `pid` in `hc get`). The terminal whose pid is one of our ancestors is ours. Run: python3 -I own-pane.py
"""
import json
import os
import subprocess as sp


def out(*cmd):
    return sp.run(cmd, capture_output=True, text=True).stdout.strip()


ancestors, p = {os.getpid()}, os.getppid()
while p > 1:
    ancestors.add(p)
    p = int(out("ps", "-o", "ppid=", "-p", str(p)) or 1)

found = []
for space in json.loads(out("herdr-app", "ls"))["spaces"]:
    if space.get("machine"):  # remote machine: cannot be this session
        continue
    for tab in space["tabs"]:
        for t in tab["terminals"]:
            info = json.loads(out("hc", "get", t["terminal"]) or "{}")
            if info.get("pid") in ancestors:
                found.append(f'{t["terminal"]} {t["pane"]}')

if len(found) != 1:
    raise SystemExit(f"expected one own pane, found {len(found)}: {found}")
print(found[0])
