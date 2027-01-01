// The session's name, "<ID> <title>" of the ticket or routine it works on (ROUTINE-7), kept per conversation in the user's
// ~/.claude/session-titles, so nothing here belongs to this repository (it can move to a plugin as it is).
//   node scripts/session-title.js "GOKEE-12 Fix the roof"   saves it (do-task, do-routine); the status line shows it at once
//   as the UserPromptSubmit hook (no argument, the hook's JSON on stdin)   gives it to Claude Code as the session's title,
//     once per name, so a /rename made later stays
const fs = require("fs"), path = require("path"), os = require("os");
const fileOf = session => path.join(os.homedir(), ".claude", "session-titles", `${String(session).replace(/[^\w-]/g, "")}.json`);
const read = session => { try { return JSON.parse(fs.readFileSync(fileOf(session), "utf8")); } catch { return {}; } };
function save(session, data) {
  fs.mkdirSync(path.dirname(fileOf(session)), { recursive: true });
  fs.writeFileSync(fileOf(session), JSON.stringify(data));
}
// One line, no control characters (a title is written by people and goes to the terminal).
const clean = text => String(text || "").replace(/[\u0000-\u001f\u007f-\u009f]+/g, " ").trim().slice(0, 60);
// What is kept of a session: { title, applied, usd, auto, sent, failed, since }.
const update = (session, more) => save(session, { since: new Date().toISOString(), ...read(session), ...more });
// Whether report-cost.js is on (a token set, and its last try not refused), as the hook saw it.
const costLine = kept => (kept.auto && !kept.failed
  ? "Cost: recorded by itself, don't run the cost script nor write a figure"
  : "Cost: not automatic, record it as your instructions say");
module.exports = { titleOf: session => clean(read(session).title), read, update };

if (require.main === module) {
  if (process.argv[2]) {
    const session = process.env.CLAUDE_CODE_SESSION_ID, title = clean(process.argv.slice(2).join(" "));
    if (!session) { console.error("No CLAUDE_CODE_SESSION_ID: run it from Claude Code"); process.exit(1); }
    update(session, { title });
    console.log(`Session: ${title}\n${costLine(read(session))}`);
  } else {
    let input = "";
    process.stdin.on("data", d => { input += d; }).on("end", () => {
      let session = "";
      try { session = JSON.parse(input).session_id || ""; } catch { return; }
      let auto = false;
      try { auto = !!require("./report-cost").settings().token; } catch { /* no report-cost.js beside it */ }
      if (session && (auto || read(session).auto)) update(session, { auto });
      const kept = read(session), title = clean(kept.title);
      if (!title || kept.applied === title) return;
      update(session, { applied: title });
      console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: "UserPromptSubmit", sessionTitle: title } }));
    });
  }
}
