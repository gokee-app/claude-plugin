// A conversation's cost, sent to GoKee by itself (ROUTINE-7): a hook, so no model call is spent on it.
//   as the Stop hook (after each reply) and the SessionEnd hook (/clear, exit), the hook's JSON on stdin
// The figure is Claude Code's own total, which only the status line is given (it keeps it with session-title.js); without it,
// the transcript's tokens at list prices (session-costs.js), a few % short. Split by the tickets worked on as that script
// does; where it can't tell, the one the session is named after. Needs a GoKee token ("Read and change"): the plugin's
// setting, GOKEE_TOKEN, or ~/.claude/gokee.json { "token": "hc_…", "url"? }. With none it does nothing.
const fs = require("fs"), path = require("path"), os = require("os");
const { execFileSync } = require("child_process");
const { read, update } = require("./session-title");

function settings() {
  let file = {};
  try { file = JSON.parse(fs.readFileSync(path.join(os.homedir(), ".claude", "gokee.json"), "utf8")); } catch { /* none */ }
  return { token: process.env.CLAUDE_PLUGIN_OPTION_TOKEN || process.env.GOKEE_TOKEN || file.token || "", url: process.env.GOKEE_URL || file.url || "https://gokee.app/mcp" };
}

// The rows to send: session-costs.js's, brought up to the real total (`kept.usd`) when it is a believable one (a resumed
// conversation's status line starts again from 0).
function rowsFor({ sessions, unlinked }, kept, session, now = new Date().toISOString()) {
  const estimate = [...sessions, ...unlinked].reduce((n, r) => n + r.usd, 0), real = Number(kept.usd) || 0;
  const ratio = estimate && real >= estimate * 0.95 && real <= estimate * 2 ? real / estimate : 1;
  let rows = sessions;
  const [, id] = /^([A-Za-z][A-Za-z0-9]*-\d+)\b/.exec(kept.title || "") || [];
  if (!rows.length && id) {
    // One row with everything, on what the session is named after.
    const all = unlinked[0] || { session, from: kept.since || now, to: now, turns: 0, advisorCalls: 0, usd: estimate || real };
    const { ticket, ...row } = all;
    rows = [/^ROUTINE-/i.test(id) ? { ...row, routine: id.toUpperCase(), date: String(row.from).slice(0, 10) } : { ...row, ticket: id.toUpperCase() }];
  }
  return rows.map(r => ({ ...r, usd: Math.round(r.usd * ratio * 100) / 100 }));
}

function estimateOf(transcript) {
  const script = [__dirname, path.join(__dirname, "../scripts")].map(d => path.join(d, "session-costs.js")).find(f => fs.existsSync(f));
  try { return JSON.parse(execFileSync("node", [script, "--transcript", transcript, "--json"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] })); }
  catch { return { sessions: [], unlinked: [] }; } // a model with no price yet: the real total still goes
}

async function send(url, token, row) {
  const res = await fetch(url, {
    method: "POST", signal: AbortSignal.timeout(8000),
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json", accept: "application/json, text/event-stream" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "record_session_costs", arguments: { sessions: [row] } } }),
  });
  const answer = await res.json().catch(() => ({}));
  return res.ok && !answer.error && !answer.result?.isError;
}

async function report({ session_id: session, transcript_path: transcript, hook_event_name: event }) {
  const { token, url } = settings();
  if (!token || !session || !transcript || !fs.existsSync(transcript)) return;
  // The status line is drawn a moment after the reply: give it that moment.
  if (event === "Stop") await new Promise(done => setTimeout(done, 3000));
  const rows = rowsFor(estimateOf(transcript), read(session), session);
  const sent = JSON.stringify(rows.map(r => [r.ticket || r.routine, r.usd]));
  if (!rows.length || read(session).sent === sent) return;
  let ok = false;
  // One by one: a ticket this workspace doesn't have must not keep the others out.
  for (const row of rows) ok = (await send(url, token, row).catch(() => false)) || ok;
  update(session, ok ? { sent, failed: false } : { failed: true });
}

module.exports = { rowsFor, settings };
if (require.main === module) {
  let input = "";
  process.stdin.on("data", d => { input += d; }).on("end", () => {
    let hook = {};
    try { hook = JSON.parse(input); } catch { return; }
    report(hook).catch(() => {}); // never in the way of the session
  });
}
