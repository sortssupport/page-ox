import { Fragment, type ReactNode } from "react";

/** Render **bold** segments inside a line of text. */
function renderInline(text: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
    part.startsWith("**") && part.endsWith("**") && part.length > 4 ? (
      <strong key={i} className="font-semibold text-navy">
        {part.slice(2, -2)}
      </strong>
    ) : (
      part
    ),
  );
}

function renderBlock(block: string, index: number): ReactNode {
  const lines = block.split("\n").map((l) => l.trimEnd());
  const first = lines[0];

  if (first.startsWith("### ")) {
    return (
      <h3 key={index} className="pt-2 text-xl font-bold text-navy">
        {first.slice(4)}
      </h3>
    );
  }
  if (first.startsWith("## ")) {
    return (
      <h2 key={index} className="pt-4 text-2xl font-extrabold text-navy">
        {first.slice(3)}
      </h2>
    );
  }
  if (lines.every((l) => l.startsWith("- "))) {
    return (
      <ul key={index} className="list-disc space-y-2 pl-6 marker:text-blue">
        {lines.map((l, i) => (
          <li key={i}>{renderInline(l.slice(2))}</li>
        ))}
      </ul>
    );
  }
  if (lines.every((l) => /^\d+\.\s/.test(l))) {
    return (
      <ol key={index} className="list-decimal space-y-2 pl-6 marker:font-semibold marker:text-blue">
        {lines.map((l, i) => (
          <li key={i}>{renderInline(l.replace(/^\d+\.\s/, ""))}</li>
        ))}
      </ol>
    );
  }
  return <p key={index}>{renderInline(lines.join(" "))}</p>;
}

/** Index of the block before which `middle` content goes: the heading closest to halfway, else halfway. */
function middleIndex(blocks: readonly string[]): number {
  const half = Math.floor(blocks.length / 2);
  const headings = blocks.map((b, i) => (/^#{2,3} /.test(b) && i > 0 ? i : -1)).filter((i) => i > 0);
  if (headings.length === 0) return half;
  return headings.reduce((best, i) => (Math.abs(i - half) < Math.abs(best - half) ? i : best));
}

/**
 * Renders the small Markdown subset used by blog posts: ## / ### headings, "- " and "1. " lists,
 * paragraphs and **bold**. All content is rendered as React text nodes (no raw HTML).
 * `middle` (e.g. an ad placement) is inserted before the section closest to the middle of the article.
 */
export function PostContent({ content, middle }: { content: string; middle?: ReactNode }) {
  const blocks = content.trim().split(/\n{2,}/);
  const insertAt = middle ? middleIndex(blocks) : -1;

  return (
    <div className="space-y-5 text-base leading-8 text-navy-soft">
      {blocks.map((block, index) => (
        <Fragment key={index}>
          {index === insertAt && middle}
          {renderBlock(block, index)}
        </Fragment>
      ))}
    </div>
  );
}
