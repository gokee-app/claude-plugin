// What a Claude Code conversation's own steps say it worked on (GOKEE-378, 442): used by scripts/session-costs.js, kept apart so
// tests can feed it steps. A sign is { at, ticket: "GOKEE-12" } or, for a routine, { at, routine: "<routine id>" } (GOKEE-442:
// a routine has no tickets, its cost goes on its session of that day). Only what the conversation did counts, never what it read.
//   signs(entries) -> [{ at, ticket | routine }], in the order of the entries: a ticket typed by the person ("GOKEE-12"), a commit
//     "GOKEE-12: …", a branch or worktree named gokee-12, the folder a conversation runs in, an MCP write on a ticket (update, comment,
//     file) or on a routine (update_routine, a comment of kind routine), a ticket or routine it made (the answer names it)
// A routine run (/do-routine or the MCP's do_routine, ROUTINE-10 [day], GOKEE-557) is a sign too, { at, routine: "ROUTINE-10", date? }, and holds: the
// tickets it writes or makes are what the run produced, so they don't take its cost. Only another run, a commit or a new
// branch ends it.

// A ticket named in the conversation: GOKEE-12.
const TICKET = /\bGOKEE-(\d+)\b/gi;
const ids = text => [...String(text || "").matchAll(TICKET)].map(m => `GOKEE-${m[1]}`);
// The MCP's writes on one ticket: its id is the input's.
const WRITES = /^mcp__gokee__(update_task|add_comment|edit_comment|add_attachment|request_attachment_upload|update_attachment|delete_attachment)$/;
// …and on one routine: its id is the input's (a comment says its kind).
const ROUTINE_WRITES = /^mcp__gokee__(update_routine|add_comment|edit_comment)$/;

// What the person typed: their own words, without what Claude Code adds (reminders, command echoes, a compacted summary).
function typed(e) {
  if (e.type !== "user" || e.isMeta || e.isCompactSummary || e.toolUseResult) return "";
  const c = e.message?.content, text = typeof c === "string" ? c : Array.isArray(c) ? c.filter(x => x.type === "text").map(x => x.text).join("\n") : "";
  if (/^This session is being continued/.test(text)) return "";
  return text.replace(/<([a-z-]+)[^>]*>[\s\S]*?<\/\1>/g, "");
}

// The routine run the person started, if this entry is one: its skill's command, "10" or "ROUTINE-10", and a day if given.
function run(e) {
  if (e.type !== "user" || e.toolUseResult) return null;
  const c = e.message?.content, text = typeof c === "string" ? c : Array.isArray(c) ? c.filter(x => x.type === "text").map(x => x.text).join("\n") : "";
  // The skill (/do-routine) or the MCP's prompt (/mcp__gokee__do_routine).
  if (!/<command-name>[^<]*do[-_]routine[^<]*<\/command-name>/.test(text)) return null;
  const args = /<command-args>([\s\S]*?)<\/command-args>/.exec(text)?.[1] || "";
  const [, number, date] = /^\s*(?:ROUTINE-)?(\d+)(?:\s+(\d{4}-\d{2}(?:-\d{2}(?:#\d+)?)?))?/i.exec(args) || [];
  return number ? { routine: `ROUTINE-${number}`, ...(date && { date }) } : null;
}

function signs(entries) {
  const out = [], made = new Map(); // create_task's / create_routine's call id -> what its answer names
  let running = false;
  for (const e of entries) {
    const at = e.timestamp;
    if (!at) continue;
    const started = run(e);
    if (started) { out.push({ at, ...started }); running = true; continue; }
    if (!running) for (const t of ids(typed(e)).slice(0, 1)) out.push({ at, ticket: t });
    const content = Array.isArray(e.message?.content) ? e.message.content : [];
    for (const c of content) {
      if (c.type === "tool_use") {
        const input = c.input || {};
        if (c.name === "Bash") {
          const cmd = String(input.command || "");
          const before = out.length;
          if (/git\s+commit\b/.test(cmd)) for (const m of cmd.matchAll(/-m\s+["']?(GOKEE-\d+):/gi)) out.push({ at, ticket: m[1].toUpperCase() });
          for (const m of cmd.matchAll(/(?:worktree add\S*\s+(?:-\S+\s+)*\S*|-b\s+)gokee-(\d+)\b/gi)) out.push({ at, ticket: `GOKEE-${m[1]}` });
          if (out.length > before) running = false;
        }
        if (running) continue;
        const onRoutine = ROUTINE_WRITES.test(c.name) && (c.name === "mcp__gokee__update_routine" || input.kind === "routine");
        if (onRoutine && input.id) out.push({ at, routine: String(input.id) });
        else if (WRITES.test(c.name)) for (const t of ids(input.id).slice(0, 1)) out.push({ at, ticket: t });
        if (c.name === "mcp__gokee__create_task") made.set(c.id, "ticket");
        if (c.name === "mcp__gokee__create_routine") made.set(c.id, "routine");
      }
      if (!running && c.type === "tool_result" && made.has(c.tool_use_id)) {
        const text = typeof c.content === "string" ? c.content : JSON.stringify(c.content);
        if (made.get(c.tool_use_id) === "routine") {
          const id = /"id"\s*:\s*\\?"(r[a-z0-9]+)\\?"/.exec(text);
          if (id) out.push({ at, routine: id[1] });
        } else for (const t of ids(text).slice(0, 1)) out.push({ at, ticket: t });
      }
    }
    if (!running && e.cwd) for (const m of String(e.cwd).matchAll(/worktrees\/(?:pensi|gokee)-(\d+)/gi)) out.push({ at, ticket: `GOKEE-${m[1]}` });
  }
  return out;
}

module.exports = { signs, ids };
