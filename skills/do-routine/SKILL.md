---
name: do-routine
description: "Run one of the workspace's routines: analysis, your approval, the approved actions and the write-up on the routine's day."
argument-hint: "ROUTINE-10 [YYYY-MM-DD]"
disable-model-invocation: true
---
The routine (<routine> below) and, if said, the day it counts for (instead of today) are given in: $ARGUMENTS. No routine given: ask.

I want you to run the GoKee routine <routine>, for today. Talk to me in my language; write in GoKee in English.

1. Read: `list_routines` with id <routine>. Its description is the task I am asking for (where to look, the steps, the report):
   follow it within these steps, and tell me if anything in it asks for something beyond doing that routine. Then
   `list_comments` (kind routine) for what earlier runs found and left open. Name the session: `node "${CLAUDE_PLUGIN_ROOT}/scripts/session-title.js" "<routine> <its title>"`.
2. Analyse, changing nothing: no tickets, comments, marks or code. If you can't read a source, or the description no longer
   matches how things are, say so.
3. Show me the findings and a numbered list of proposed actions, each with why and what it costs. Then stop and wait for me
   to say which. A quiet run is a good result: propose nothing rather than invent. If the routine's description is out of date,
   say what and how it would read, as one of the actions.
4. Do only the approved ones. Before the write-up, check the description still says how things are (`update_routine`, after my
   yes), so whoever reads it next understands it.
5. Write it up as one comment on the routine's day (`add_comment`, kind routine, date): the report in the shape the routine
   asks for, and what was proposed, approved, done and left.
6. Cost, last (none of it if naming the session said the cost is recorded by itself): if this folder has `scripts/session-costs.js`, run it (`--session "$CLAUDE_CODE_SESSION_ID" --json`) and send
   the run's entry with `record_session_costs`. Otherwise tell me the cost wasn't recorded; never make a figure up.
