// Claude Code's status line in this repo (.claude/settings.json): the ticket or routine (session-title.js), the model, how full the context is and what the session has
// cost (at API list prices). Fable in red, Opus in orange, Sonnet in green. Context: green, orange from 150k tokens, red over
// 400k. Cost: green, orange from $2, red over $5. Only the cost says to wrap up and clear: from $2, louder over $10.
// Claude Code sends the figures as JSON.
let input = "";
process.stdin.on("data", d => { input += d; }).on("end", () => {
  let data = {};
  try { data = JSON.parse(input); } catch { /* nothing sent yet */ }
  const model = data.model?.display_name || "Claude";
  const tokens = Number(data.context_window?.total_input_tokens) || 0;
  const usd = Number(data.cost?.total_cost_usd) || 0;
  const paint = (code, text) => `\x1b[${code}m${text}\x1b[0m`;
  // 256-colour codes, the same on any theme. No yellow: it can't be read on a light terminal.
  const green = "38;5;34", orange = "38;5;208", red = "38;5;196";
  const tint = /fable/i.test(model) ? red : /opus/i.test(model) ? orange : /sonnet/i.test(model) ? green : "39";
  // Claude Code's own total, kept for report-cost.js: no hook is given it.
  const { titleOf, update } = require("./session-title");
  if (data.session_id && usd > 0) try { update(data.session_id, { usd }); } catch { /* the line is drawn anyway */ }
  const title = titleOf(data.session_id);
  const parts = [
    ...(title ? [paint("1", title)] : []),
    `Model: ${paint(`1;${tint}`, model)}`,
    `Context: ${paint(tokens > 400000 ? red : tokens >= 150000 ? orange : green, `${Math.round(tokens / 1000)}k tokens`)}`,
    `Cost: ${paint(`1;${usd > 5 ? red : usd >= 2 ? orange : green}`, `$${usd.toFixed(2)}`)}`,
  ];
  if (usd > 10) parts.push(paint("1;97;41", " 🛑 $$$ /WRAP-UP, THEN /CLEAR $$$ "));
  else if (usd >= 2) parts.push(paint(`1;${usd > 5 ? red : orange}`, "▲ /wrap-up, then /clear"));
  console.log(parts.join(" · "));
});
