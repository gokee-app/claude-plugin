---
name: setup-cost
description: "Make each session's cost record itself in GoKee, with Claude Code's own total, in every project."
disable-model-invocation: true
---
Set up cost recording for the person. Talk to them in their language.

1. Copy every file of `${CLAUDE_PLUGIN_ROOT}/scripts/` to `~/.claude/gokee/`.
2. In `~/.claude/settings.json`, if there is no `statusLine`, set it to `{ "type": "command", "command": "node ~/.claude/gokee/statusline.js" }`.
   If there is one, don't change it: say that without this one the recorded cost is an estimate a few % short, and ask.
3. The token: the person sets it in the plugin's settings when enabling it (or in `~/.claude/gokee.json` as `{ "token": "…" }`).
   Never ask them to paste it here, and never read that file.
