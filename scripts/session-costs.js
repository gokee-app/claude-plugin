// What every Claude Code conversation of this repository cost, by the ticket it worked on (GOKEE-378): to fill the tickets'
// Cost with what was already spent, and for a conversation to say what it spent before it ends. Reads the transcripts Claude
// Code keeps (~/.claude/projects/<this repository's folders, its worktrees' too>/, the subagents' beside them) and prices each
// answer once as scripts/session-cost.js does (the API's list prices: an estimate, not a bill).
//   node scripts/session-costs.js [--session <id>, this one: "$CLAUDE_CODE_SESSION_ID" | --transcript <file>] [--since ISO] [--json]
//     -> a table: ticket, $, conversations; then what no ticket could be told for. --json: { sessions: [...], unlinked: [...] },
//        sessions as record_session_costs (the MCP) and PUT /api/w/:ws/session-costs take them.
// Which ticket (or routine, GOKEE-442: its session of that day): only what the conversation itself did, never what it read: a commit "GOKEE-12: …", a branch or worktree named
// gokee-12, a write through the MCP on it (update, comment, file), a ticket it made, or the person naming it in what they typed.
// From such a sign on, what it spends goes to that ticket; what came before the first one, to the first one. A conversation
// with none stays unlinked (its cost is said, not spread). The MEMORY.md and tool results it read name many tickets: not signs.
const fs = require("fs");
const os = require("os");
const path = require("path");
const { execSync } = require("child_process");
const { usageOf } = require("./session-cost");
const { signs } = require("./session-signs");

const args = process.argv.slice(2);
const flag = name => { const i = args.indexOf(name); return i >= 0 ? args.splice(i, 2)[1] : null; };
const transcript = flag("--transcript"), only = flag("--session"), since = flag("--since"), asJson = args.includes("--json");

// Every folder of this repository's conversations: its own and its worktrees' (Claude Code names them by path, anything but a letter,
// digit or - as -: can_pipocos_calendar is can-pipocos-calendar).
function folders() {
  const common = path.resolve(execSync("git rev-parse --git-common-dir", { encoding: "utf8" }).trim());
  const base = path.dirname(common).replace(/[^A-Za-z0-9-]/g, "-"), root = path.join(os.homedir(), ".claude", "projects");
  return fs.readdirSync(root).filter(d => d === base || d.startsWith(`${base}--claude-worktrees-`)).map(d => path.join(root, d));
}

const lines = file => fs.readFileSync(file, "utf8").split("\n").filter(Boolean).flatMap(l => { try { return [JSON.parse(l)]; } catch { return []; } });

const seen = new Set(); // an answer once, across every file (a resumed conversation copies earlier ones)
const sessions = [], unlinked = [];
const files = transcript ? [transcript] : folders().flatMap(dir => fs.readdirSync(dir).filter(f => f.endsWith(".jsonl")).map(f => path.join(dir, f)));
for (const file of files) {
  const id = path.basename(file, ".jsonl");
  if (only && id !== only) continue;
  const main = lines(file);
  const sub = path.join(path.dirname(file), id, "subagents");
  const helpers = fs.existsSync(sub) ? fs.readdirSync(sub).filter(f => f.endsWith(".jsonl")).flatMap(f => lines(path.join(sub, f))) : [];
  const marks = signs(main).sort((a, b) => (a.at < b.at ? -1 : 1));
  // Each answer (the subagents' too, by when it was) to the ticket (or routine) of the last sign before it, or the first one.
  const target = m => (m ? m.ticket || `routine:${m.routine}${m.date ? `@${m.date}` : ""}` : null);
  const ticketAt = at => { let t = target(marks[0]); for (const m of marks) { if (m.at <= at) t = target(m); else break; } return t; };
  const byTicket = new Map();
  for (const e of [...main, ...helpers]) {
    const m = e.message;
    if (!m || !m.usage || !m.model || m.model === "<synthetic>" || seen.has(m.id) || !e.timestamp) continue;
    if (since && e.timestamp < since) continue;
    seen.add(m.id);
    const ticket = ticketAt(e.timestamp);
    if (!byTicket.has(ticket)) byTicket.set(ticket, { session: id, ticket, from: e.timestamp, to: e.timestamp, turns: 0, advisorCalls: 0, models: {}, tokens: { input: 0, output: 0, cacheWrite: 0, cacheRead: 0 }, usd: 0 });
    const s = byTicket.get(ticket);
    if (e.timestamp < s.from) s.from = e.timestamp;
    if (e.timestamp > s.to) s.to = e.timestamp;
    for (const u of usageOf(m)) {
      s.usd += u.usd;
      s.models[u.model] = (s.models[u.model] || 0) + u.usd;
      s.tokens.input += u.tokens.input; s.tokens.output += u.tokens.output; s.tokens.cacheRead += u.tokens.cacheRead;
      s.tokens.cacheWrite += u.tokens.cacheWrite5m + u.tokens.cacheWrite1h;
      if (u.type === "advisor_message") s.advisorCalls++;
      else if (u.type === "message" && !e.isSidechain) s.turns++;
    }
  }
  for (const s of byTicket.values()) {
    const model = Object.entries(s.models).sort((a, b) => b[1] - a[1])[0]?.[0] || null;
    const [routine, day] = s.ticket && s.ticket.startsWith("routine:") ? s.ticket.slice(8).split("@") : [null];
    // A routine's session is on a day: the one its run was given (GOKEE-557), or the conversation's first (GOKEE-442).
    const row = { session: s.session, ...(routine ? { routine, date: day || s.from.slice(0, 10) } : { ticket: s.ticket }), from: s.from, to: s.to, turns: s.turns, advisorCalls: s.advisorCalls, model, tokens: s.tokens, usd: Math.round(s.usd * 100) / 100 };
    if (row.usd < 0.01) continue;
    (s.ticket ? sessions : unlinked).push(row);
  }
}

if (asJson) console.log(JSON.stringify({ sessions, unlinked }, null, 2));
else {
  const totals = new Map();
  for (const s of sessions) { const t = totals.get(s.ticket || `routine ${s.routine}`) || { usd: 0, n: 0 }; t.usd += s.usd; t.n++; totals.set(s.ticket || `routine ${s.routine}`, t); }
  const sum = list => list.reduce((n, s) => n + s.usd, 0);
  console.log("ticket\t$\tconversations");
  for (const [t, x] of [...totals].sort((a, b) => b[1].usd - a[1].usd)) console.log(`${t}\t${x.usd.toFixed(2)}\t${x.n}`);
  console.log(`\nlinked: $${sum(sessions).toFixed(2)} in ${sessions.length} pieces of ${new Set(sessions.map(s => s.session)).size} conversations, ${totals.size} tickets`);
  console.log(`unlinked: $${sum(unlinked).toFixed(2)} in ${unlinked.length} conversations`);
  for (const u of unlinked) console.log(`  ${u.session}  ${u.from.slice(0, 16)}  $${u.usd.toFixed(2)}`);
}
