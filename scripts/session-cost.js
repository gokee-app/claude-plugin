// What a Claude Code conversation cost, for a line on the ticket it worked on: its transcript's token use (each answer once,
// the advisor's calls too) at the Claude API's list prices. With a subscription nothing is billed per token: it's what the
// same work would cost through the API. Split by time when one conversation worked on several tickets.
//   node scripts/session-cost.js [transcript.jsonl | session id] [--since ISO] [--until ISO]
//     -> { session, from, to, turns, advisorCalls, tokens: {...}, usd, byModel: { model: usd } }
// Without a transcript: the newest one of this repository (~/.claude/projects/<its path>/). Prices: $ per million tokens,
// from Anthropic's model table (claude-api skill, 2026-11-03; the 5.6 ones from the pricing page, 2026-12-24); cache writes 1.25× (5 minutes) and 2× (1 hour) the input.
// A model not listed stops it, rather than guessing a price.
const fs = require("fs");
const os = require("os");
const path = require("path");
const { execSync } = require("child_process");

const PRICES = {
  "claude-fable-5-2": { input: 8, output: 40, read: 0.2 },
  "claude-opus-5-6": { input: 4, output: 20, read: 0.2 },
  "claude-opus-5-5": { input: 4, output: 20, read: 0.2 },
  "claude-sonnet-5-6": { input: 2, output: 10, read: 0.1 },
  "claude-sonnet-5-5": { input: 2, output: 10, read: 0.1 },
  "claude-haiku-5-5": { input: 0.1, output: 0.5, read: 0.01 },
};

// Each call inside an answer (the advisor's are their own, with their own model), or the answer itself, priced:
//   usageOf(message) -> [{ model, type, tokens: { input, output, cacheWrite5m, cacheWrite1h, cacheRead }, usd }]
function usageOf(m) {
  return (m.usage.iterations?.length ? m.usage.iterations : [{ ...m.usage, type: "message" }]).map(it => {
    const model = it.model || m.model, price = PRICES[model];
    if (!price) throw new Error(`No price for ${model}: add it to PRICES from Anthropic's table`);
    const cc = it.cache_creation || {}, w1h = cc.ephemeral_1h_input_tokens || 0;
    const w5m = cc.ephemeral_5m_input_tokens ?? Math.max(0, (it.cache_creation_input_tokens || 0) - w1h);
    const tokens = { input: it.input_tokens || 0, output: it.output_tokens || 0, cacheWrite5m: w5m, cacheWrite1h: w1h, cacheRead: it.cache_read_input_tokens || 0 };
    const usd = (tokens.input * price.input + tokens.output * price.output + tokens.cacheWrite5m * price.input * 1.25 + tokens.cacheWrite1h * price.input * 2 + tokens.cacheRead * price.read) / 1e6;
    return { model, type: it.type, tokens, usd };
  });
}

module.exports = { PRICES, usageOf };
if (require.main !== module) return;

const args = process.argv.slice(2);
const flag = name => { const i = args.indexOf(name); return i >= 0 ? args.splice(i, 2)[1] : null; };
const since = flag("--since"), until = flag("--until");

// The repository's own folder (a worktree's too), as Claude Code names its projects: every / and . a -.
function projectDir() {
  const common = path.resolve(execSync("git rev-parse --git-common-dir", { encoding: "utf8" }).trim());
  return path.join(os.homedir(), ".claude", "projects", path.dirname(common).replace(/[/.]/g, "-"));
}
function transcript(arg) {
  if (arg && fs.existsSync(arg)) return arg;
  const dir = projectDir();
  if (arg) return path.join(dir, `${arg.replace(/\.jsonl$/, "")}.jsonl`);
  const files = fs.readdirSync(dir).filter(f => f.endsWith(".jsonl")).map(f => path.join(dir, f));
  return files.sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs)[0];
}

const file = transcript(args[0]);
const seen = new Set();
const out = { session: path.basename(file, ".jsonl"), from: null, to: null, turns: 0, advisorCalls: 0,
  tokens: { input: 0, output: 0, cacheWrite5m: 0, cacheWrite1h: 0, cacheRead: 0 }, usd: 0, byModel: {} };
for (const line of fs.readFileSync(file, "utf8").split("\n")) {
  if (!line) continue;
  let e;
  try { e = JSON.parse(line); } catch { continue; }
  const m = e.message;
  if (!m || !m.usage || !m.model || m.model === "<synthetic>" || seen.has(m.id)) continue; // an answer is written in several lines
  if ((since && e.timestamp < since) || (until && e.timestamp >= until)) continue;
  seen.add(m.id);
  out.from ||= e.timestamp;
  out.to = e.timestamp;
  for (const { model, type, tokens: t, usd } of usageOf(m)) {
    for (const k of Object.keys(t)) out.tokens[k] += t[k];
    out.usd += usd;
    out.byModel[model] = (out.byModel[model] || 0) + usd;
    if (type === "advisor_message") out.advisorCalls++;
    else if (type === "message") out.turns++;
  }
}
out.usd = Math.round(out.usd * 100) / 100;
for (const k of Object.keys(out.byModel)) out.byModel[k] = Math.round(out.byModel[k] * 100) / 100;
console.log(JSON.stringify(out, null, 2));
