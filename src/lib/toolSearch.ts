import { ALL_TOOLS, type ToolDefinition } from "@/lib/tools";

/** Score a tool against a query: higher is better, 0 means no match. */
function scoreTool(tool: ToolDefinition, terms: string[]): number {
  const name = tool.name.toLowerCase();
  const keywords = tool.keywords.map((k) => k.toLowerCase());
  const description = tool.shortDescription.toLowerCase();
  let total = 0;
  for (const term of terms) {
    let s = 0;
    if (name.startsWith(term)) s = 10;
    else if (name.includes(term)) s = 8;
    else if (keywords.some((k) => k.startsWith(term) || k.includes(` ${term}`))) s = 6;
    else if (keywords.some((k) => k.includes(term))) s = 4;
    else if (description.includes(term)) s = 2;
    if (s === 0) return 0; // every term must match
    total += s;
  }
  return total;
}

/** Filter tools by free-text query (name, keywords, description). Empty query returns all tools. */
export function searchTools(query: string, tools: readonly ToolDefinition[] = ALL_TOOLS): ToolDefinition[] {
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (terms.length === 0) return [...tools];
  return tools
    .map((tool, index) => ({ tool, index, score: scoreTool(tool, terms) }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .map((x) => x.tool);
}

/** Pick the most relevant tools for a set of files, based on their types. */
export function suggestToolsForFiles(files: readonly File[], tools: readonly ToolDefinition[] = ALL_TOOLS): ToolDefinition[] {
  if (files.length === 0) return [];
  const matches = (tool: ToolDefinition, file: File) => {
    const name = file.name.toLowerCase();
    const type = (file.type || "").toLowerCase();
    return tool.accepts.mimeTypes.includes(type) || tool.accepts.extensions.some((ext) => name.endsWith(ext));
  };
  const compatible = tools.filter((tool) => files.every((f) => matches(tool, f)) && files.length <= tool.maxFiles);
  // Popular tools first, then original order.
  return compatible
    .map((tool, index) => ({ tool, index }))
    .sort((a, b) => Number(b.tool.popular) - Number(a.tool.popular) || a.index - b.index)
    .map((x) => x.tool);
}
