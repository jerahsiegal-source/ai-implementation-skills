// Builds a short market report from a project's inputs.
function buildReport(input) {
  if (!input || !input.name) throw new Error("Project name missing");
  const lines = [`Report for ${input.name}`];
  if (input.market) lines.push(`Market: ${input.market}`);
  if (input.industry) lines.push(`Industry: ${input.industry}`);
  lines.push(input.market ? `Start by interviewing 5 buyers in ${input.market}.` : "Pick a market to get a recommendation.");
  return { title: `Report for ${input.name}`, lines, generatedAt: new Date().toISOString() };
}
module.exports = { buildReport };
