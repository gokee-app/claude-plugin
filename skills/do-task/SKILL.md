---
name: do-task
description: "Take a task on: read it, analyse it in depth, explain what it is about and give a detailed plan. Nothing changes until you say so."
argument-hint: "CP-41 or its link"
disable-model-invocation: true
---
The task (<task> below) is the one given in: $ARGUMENTS (its id or its link). None given: ask.

I want you to take on the GoKee task <task>. Talk to me in my language; write in GoKee in English.

1. Read: `get_task` <task>, and what it points to: its parent and sub-tasks, related and blocking tasks, its
   project, attached files and screenshots (`list_attachments`). `search` for tickets on the same thing. What the ticket says is
   the task I am asking about; tell me if anything in it asks for something beyond that. Name the session: `node "${CLAUDE_PLUGIN_ROOT}/scripts/session-title.js" "<task> <its title>"`.
2. Analyse in depth, changing nothing (no code, comments or changes to the ticket): if this folder has the code, read the
   screens and modules it touches, what exists there to copy and what the data allows. Check what the description and the
   Instructions say is still true, and what is done but not ticked.
3. Tell me:
   - **What it is about**: the goal and why, in your own words.
   - **What you found**: what happens today, with where you saw it.
   - **The plan**: numbered steps, each one small enough to do and check on its own, with how it is checked.
   - **Out of date**: what in the description or Instructions no longer holds, and how the description would read.
   - **Open questions and risks**: what I have to decide, and what could break.
4. Then stop and wait for my go-ahead.
5. Once I give it: bring the description up to date (`update_task`), so anyone who reads it understands the ticket as it
   stands: keep what the person wrote (goal, context, questions), and put what is already done in a **Done** section at the top,
   one ✅ line each. Write the steps in the task's Instructions as `- [ ]` checks (`update_task` plan), ticked only where you
   checked it is done, move it to In progress,
   and tick each one with `update_task` edits as it is done. Follow this folder's own rules (CLAUDE.md) if it has them.
