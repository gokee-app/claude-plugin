# GoKee for Claude Code

GoKee in Claude Code: its MCP, take a task or a routine on, wrap a session up, and the session named after the ticket.

## Install

```
/plugin marketplace add gokee-app/claude-plugin
/plugin install gokee@gokee
```

Then `/mcp` and sign in to GoKee. If you had added the GoKee MCP by hand, you can remove it: the plugin brings it.

## Use

- `/gokee:do-task CP-41` — read the task, analyse it and propose a plan before touching anything.
- `/gokee:do-routine ROUTINE-10` — run a routine, with your yes before any change.
- `/gokee:wrap-up` — leave things written before `/clear`.

The session is named "ID Title" after the task or routine (needs `node`). To see it under the prompt too, your status line
can read it: `require("<plugin>/scripts/session-title.js").titleOf(session_id)`.

[Privacy](https://gokee.app/privacy)

Generated from GoKee's repository: changes here are overwritten.
