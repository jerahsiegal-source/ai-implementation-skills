// Builds a short market report from a project's inputs.
function buildReport(input) {
  if (!input || !input.name) throw new Error("Project name missing");
  const lines = [`Report for ${input.name}`];
  const markets = input.markets || (input.market ? [input.market] : []);
  for (const m of markets) lines.push(`Market: ${m}`);
  if (input.industry) lines.push(`Industry: ${input.industry}`);
  lines.push(markets.length ? `Start by interviewing 5 buyers in ${markets[0]}.` : "Pick a market to get a recommendation.");
  return { title: `Report for ${input.name}`, lines, generatedAt: new Date().toISOString() };
}
module.exports = { buildReport };
