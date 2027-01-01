---
name: wrap-up
description: "Close a session on a task or a routine before /clear: where things stand is written, memory saved and the cost recorded."
argument-hint: "[CP-41 | ROUTINE-10]"
disable-model-invocation: true
---
What was worked on, if given: $ARGUMENTS

I am going to clear this conversation. Wrap it up first, for the task or routine this conversation worked on. The work may well go on in another session: leave it
so that one can start from what is written. Talk to me in my language; write in GoKee in English. Follow this folder's own
closing rules (CLAUDE.md) where it has them.

A routine has no checks or status: only its description in step 1, and its comment and cost go on the day it ran (`add_comment` kind routine
with date; the cost entry with `routine`).

1. Bring the task up to date (`update_task`): its description says how things stand, with what is done in a **Done** section
   at the top (one ✅ line each), keeping what the person wrote; in its Instructions every check that is done is ticked. Say what
   is not done, and why. A routine: its description (`update_routine`), if the run showed it is out of date.
2. If code changed, look over your changes once, commit them and push them: finished and tested work goes where this folder's
   rules say; unfinished work to its own branch, never to the main one. Check the remote has it.
3. Save to memory what was done in this session, what is left and the next step (if you have a memory).
4. Branch and worktree: remove only your own, and only if the work is finished, merged to the main branch and nothing is
   uncommitted. Otherwise keep them and say so. Never touch another session's.
5. Last, together: the cost (if naming the session, or `session-title.js`, said it is recorded by itself, only the comment, with no figure; else, if this folder has `scripts/session-costs.js`, run it with
   `--session "$CLAUDE_CODE_SESSION_ID" --json` and send it with `record_session_costs`; never make a figure up) and one
   comment: done, how it was checked, what is left and the next step, and the cost. Leave the status where the work is.
6. Then say **"Ready to clear"**, or what is missing. I run /clear myself.
