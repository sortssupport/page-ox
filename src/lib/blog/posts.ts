/**
 * Static, original blog content for Page Xo.
 *
 * Body format: a tiny Markdown subset rendered by `components/blog/PostContent.tsx`
 *   - blank line separates blocks
 *   - "## " / "### " headings
 *   - "- " bullet lists, "1. " numbered lists
 *   - **bold** inline
 */

export interface BlogPostEntry {
  slug: string;
  title: string;
  excerpt: string;
  content: string;
  /** ISO date (YYYY-MM-DD). */
  date: string;
  tags: string[];
  author: string;
  /** Related tool slugs shown at the end of the article. */
  relatedTools: string[];
}

export const BLOG_POSTS: readonly BlogPostEntry[] = [
  {
    slug: "how-to-compress-a-pdf-without-ruining-it",
    title: "How to Compress a PDF Without Ruining It",
    excerpt:
      "Large PDFs are hard to email and slow to upload. Learn what actually makes a PDF big and how to shrink it while keeping it readable.",
    date: "2026-11-18",
    tags: ["compress pdf", "file size", "how-to"],
    author: "Page Xo Team",
    relatedTools: ["compress-pdf", "split-pdf", "delete-pdf-pages"],
    content: `A PDF that is too big to email is one of the most common document annoyances. The good news is that most oversized PDFs can be made much smaller without becoming unreadable, as long as you understand why they are large in the first place.

## What makes a PDF big?

A PDF is a container. The text itself is tiny, so file size almost always comes from something else:

- **Images.** Scanned pages and photos are the number one cause. A single full-colour scan at high resolution can weigh several megabytes.
- **Embedded fonts.** Documents that embed complete font families carry extra weight.
- **Duplicated or unused objects.** Documents that were edited many times can keep old data around.
- **Metadata and attachments.** Thumbnails, form data and attached files all add up.

## Pick the right level of compression

Compression is always a trade-off between size and quality. Think about what the file will be used for:

1. **Reading on a screen or sending by email.** Strong compression is usually fine. Text stays sharp and photos only need to look good at screen size.
2. **Archiving or sharing with a client.** Choose a balanced setting so photos and diagrams stay clear when zoomed in.
3. **Printing.** Use the lightest compression, or none, because print needs more detail than a screen does.

In the Page Xo Compress tool you can choose a low, recommended or high setting and you see the exact size before and after, so you can decide whether the result is worth keeping.

## Why a compressed file sometimes does not shrink

If a PDF was already optimised, or it contains mostly text and vector graphics, there simply is not much left to remove. A good tool should tell you that honestly rather than hand you back a larger file. If that happens, try these alternatives:

- Delete pages you do not need.
- Split a very long document into smaller parts.
- Re-export the original document with a lower image quality setting from the app that created it.

## Tips for smaller PDFs from the start

- Scan at 150 to 200 DPI for ordinary documents. 300 DPI is only needed for fine print or OCR.
- Scan in greyscale or black and white when colour is not needed.
- Resize photos before inserting them into a document.
- Avoid pasting the same large image many times.

## Keep your documents private

Many online compressors upload your file to a server. Page Xo compresses in your browser, so the document never leaves your device. That matters most for contracts, invoices and anything with personal details.

Ready to try it? Open the Compress PDF tool, drop in your file, choose a level and download the smaller version.`,
  },
  {
    slug: "are-online-pdf-tools-safe-your-privacy-checklist",
    title: "Are Online PDF Tools Safe? A Privacy Checklist",
    excerpt:
      "Most free PDF websites upload your document to a remote server. Here is how to tell what really happens to your files and how to protect sensitive documents.",
    date: "2026-11-11",
    tags: ["privacy", "security", "browser-based"],
    author: "Page Xo Team",
    relatedTools: ["merge-pdf", "compress-pdf", "add-watermark-to-pdf"],
    content: `You find a free website, drop in a contract or a bank statement, click a button and download the result. Convenient, but where did your document go in between? For many services the honest answer is: to someone else's server.

## Two ways an online PDF tool can work

**Server-side processing.** Your file is uploaded, processed on the provider's computers, then offered back for download. The provider can technically read, log or keep your file, even if the policy says it will not.

**Browser-side (client-side) processing.** The website sends you a program, and that program runs inside your browser tab. Your file is read from your own disk and the output is created in memory on your device. Nothing needs to be uploaded for the tool to work.

## A practical privacy checklist

Before using any PDF website with a sensitive document, check these points:

1. **Does it say where processing happens?** Clear wording like "processed in your browser" is a good sign. Vague promises of "secure servers" mean your file is uploaded.
2. **How long are files kept?** Services that upload should state a deletion window. Shorter is better, and "never stored" is best.
3. **Is there a privacy policy you can read?** Look for who the company is and how to contact them.
4. **Does it need an account or email?** Tools that do not need sign-up collect less about you.
5. **Is the connection encrypted?** The address should start with https.
6. **Does it work offline?** A good test: load the page, disconnect from the internet, and try a tool. If it still works, your file is not being sent anywhere.

## How to test the offline claim yourself

1. Open the tool page and wait for it to finish loading.
2. Turn off Wi-Fi or enable airplane mode.
3. Add a PDF and run the operation.

If the result downloads normally, the processing happened locally. You can also open your browser's developer tools, switch to the Network tab and watch whether your file is transmitted when you press the button.

## What local processing does not solve

Browser-side tools remove the upload risk, but you should still:

- Keep your browser and operating system up to date.
- Be careful about shared or public computers, since downloaded files stay in the downloads folder.
- Remove hidden metadata, comments or tracked changes from documents before sharing them.
- Use a password manager and avoid sending sensitive PDFs over unencrypted channels.

## Limits of local processing

Because your own device does the work, very large files depend on your available memory, and a phone will handle less than a desktop. Page Xo supports files up to 50 MB by default and shows a clear message if something is too large rather than failing silently.

## The bottom line

Online PDF tools can be perfectly safe, provided you know how they work. For anything private, prefer tools that process files in the browser and let you verify that claim.`,
  },
  {
    slug: "how-to-merge-pdf-files-in-the-right-order",
    title: "How to Merge PDF Files in the Right Order",
    excerpt:
      "Combining several PDFs into one is simple, but order, page size and file naming decide whether the result looks professional. A step-by-step guide.",
    date: "2026-11-04",
    tags: ["merge pdf", "how-to", "documents"],
    author: "Page Xo Team",
    relatedTools: ["merge-pdf", "reorder-pdf-pages", "organize-pdf"],
    content: `Whether you are assembling a job application, a set of invoices or chapters of a report, merging PDFs saves you from sending a dozen separate attachments. A few small habits make the merged document much easier to read.

## Before you merge: plan the order

Decide the final order on paper first. A typical application pack might be: cover letter, CV, certificates, references. A monthly expense report might be: summary page, then invoices sorted by date.

A useful trick is to rename your files with a numeric prefix, for example **01-cover-letter.pdf**, **02-cv.pdf**, **03-certificates.pdf**. When you select them together, many systems list them in that order, which makes upload and checking easier.

## Merging step by step

1. Open the Merge PDF tool.
2. Add all the files you want to combine. You can drop several files at once.
3. Drag the files into the order you want them to appear.
4. Remove any file you added by mistake.
5. Click merge and download the combined PDF.

Everything runs in your browser, so the individual documents are never uploaded anywhere.

## Check the result

Always scroll through the merged file once before you send it:

- Are all pages present and in the intended order?
- Do any pages appear rotated sideways?
- Is there a blank page at the end of one of the source files?
- Does the total file size fit email limits?

## Fixing common problems

- **A page is sideways.** Use the Rotate PDF tool on the merged file and rotate only the affected pages.
- **Pages are in the wrong sequence.** Use Reorder PDF Pages or Organize PDF to drag pages into position using thumbnails.
- **Blank or duplicate pages.** Use Delete PDF Pages to remove them.
- **The merged file is too large.** Run it through the Compress PDF tool afterwards.

## Different page sizes

When you merge A4 and Letter documents, or portrait and landscape pages, each page keeps its own size. That is normal and prints correctly, but if you need a uniform document, re-export the source files at the same size before merging.

## Protected files

If a PDF is locked with a password or has editing restrictions, it may not merge. Remove the protection in the program that created it, or ask the sender for an unprotected copy, then try again.

## A tip for long documents

For very large merged files, consider splitting the result into logical parts. A 300-page PDF is harder to share than three 100-page sections, and the Split PDF tool can do that in seconds.`,
  },
  {
    slug: "pdf-to-word-what-to-expect-from-conversion",
    title: "PDF to Word: What to Expect From the Conversion",
    excerpt:
      "Converting a PDF to an editable Word file is never a perfect copy. Understand what converts well, what does not, and how to get the best result.",
    date: "2026-10-28",
    tags: ["pdf to word", "convert", "docx"],
    author: "Page Xo Team",
    relatedTools: ["pdf-to-word", "word-to-pdf", "pdf-to-jpg"],
    content: `People often expect converting a PDF to Word to be like changing a file extension. In reality it is closer to rebuilding a document from a photograph of it, and understanding that explains almost every conversion surprise.

## Why PDF and Word are so different

A Word document describes content: paragraphs, headings, lists and styles that flow and reflow as you edit. A PDF describes appearance: where each piece of text and each graphic sits on a fixed page. A PDF often has no idea which lines belong to the same paragraph or which text is a heading.

A converter therefore has to guess the structure from the positions of the text on the page. Simple documents convert well. Complicated layouts need clean-up.

## What usually converts well

- Text-heavy documents such as letters, reports and articles
- Clear headings and bullet or numbered lists
- Single-column layouts
- Documents created digitally from a word processor

## What may not convert perfectly

- **Multi-column pages** such as newsletters can come out in the wrong reading order.
- **Complex tables** may lose borders or merged cells.
- **Special fonts** that are not installed on your computer are replaced by similar ones.
- **Text on top of images** and decorative layouts rarely rebuild exactly.
- **Scanned documents** contain pictures of text, not real text. They need OCR (optical character recognition) before any converter can extract words.

Page Xo is upfront about these limits: the PDF to Word tool extracts the text and rebuilds paragraphs, headings and lists as an editable DOCX, but it does not promise a pixel-perfect copy.

## Getting the best result

1. **Start from the original if you can.** If you still have the Word file, edit that instead.
2. **Remove pages you do not need** first, so you only convert what matters.
3. **Check scanned files.** Try to select text in your PDF. If you cannot highlight individual words, it is a scan.
4. **Review the output.** Skim headings, numbers in tables and special characters.
5. **Re-apply styling** with Word's built-in styles if the formatting looks inconsistent.

## Going the other way: Word to PDF

Converting a DOCX to PDF is much more reliable because PDF is a fixed output format. Use it when you want to share a document that must look the same on every device. Save older .doc files as .docx first for the best compatibility.

## Privacy matters for conversions

Documents you convert are often contracts, CVs or financial statements. Prefer converters that run in the browser, so the content stays on your device throughout. On Page Xo, PDF to Word runs entirely in your browser; Word to PDF needs a full layout engine, so it converts the file on our server and deletes it immediately afterward.`,
  },
  {
    slug: "split-extract-and-delete-pdf-pages-a-simple-guide",
    title: "Split, Extract and Delete PDF Pages: A Simple Guide",
    excerpt:
      "Need only part of a PDF? Learn the difference between splitting, extracting and deleting pages, and how to use page ranges like 1-3, 5, 8-10.",
    date: "2026-10-21",
    tags: ["split pdf", "extract pages", "delete pages"],
    author: "Page Xo Team",
    relatedTools: ["split-pdf", "extract-pdf-pages", "delete-pdf-pages"],
    content: `Working with a long PDF often means you only need part of it. Three tools cover almost every case, and picking the right one saves time. They sound similar, but each has a different job.

## Split: break one file into many

Splitting turns a single PDF into several separate PDFs. Use it when:

- You want one file per chapter or section.
- A document needs to be divided into parts that fit an upload limit.
- You want every page as its own file.

You can split into single pages, by custom ranges, or every N pages. Multiple results can be downloaded together as a ZIP archive.

## Extract: copy selected pages into a new file

Extracting creates one new PDF that contains only the pages you choose. The original stays untouched. Use it when:

- You need pages 12 to 15 from a long report for a colleague.
- You want a signature page or a single invoice from a bundle.

## Delete: remove pages you do not want

Deleting keeps the rest of the document and drops the selected pages. Use it when:

- There are blank pages from scanning.
- You need to remove a confidential page before sharing.
- Duplicate pages crept in during merging.

A quick rule of thumb: if you know what to **keep**, extract. If you know what to **remove**, delete. If you need **several** files, split.

## How page ranges work

Most tools accept ranges typed in plain text. Page numbers start at 1 and entries are separated by commas:

- **5** selects page 5.
- **1-3** selects pages 1, 2 and 3.
- **1-3, 5, 8-10** selects pages 1 to 3, page 5 and pages 8 to 10.
- **8-** selects page 8 through to the last page.

Always check the page count first. A range that goes beyond the end of the document is not valid and a good tool will tell you so.

## Check your results

1. Open the new file and scroll through it.
2. Confirm that the first and last pages are the ones you expected.
3. If you deleted pages, check that page references or tables of contents still make sense.

## Reordering and rotating at the same time

If you also need to rearrange or rotate pages, the Organize PDF tool lets you do reordering, rotating and deleting together using thumbnails, then export in one step.

## Keep sensitive pages safe

Deleting a page from a copy does not change your original file or any copies already shared. If you are removing information for privacy reasons, always send the new file and keep the original somewhere secure. Because Page Xo works inside your browser, none of your pages are uploaded while you do this.`,
  },
];

const POSTS_BY_SLUG: ReadonlyMap<string, BlogPostEntry> = new Map(BLOG_POSTS.map((p) => [p.slug, p]));

export function getBlogPost(slug: string): BlogPostEntry | undefined {
  return POSTS_BY_SLUG.get(slug);
}

/** Newest first. */
export function getAllBlogPosts(): BlogPostEntry[] {
  return [...BLOG_POSTS].sort((a, b) => b.date.localeCompare(a.date));
}

/** Estimated reading time in whole minutes (minimum 1). */
export function getReadingMinutes(post: Pick<BlogPostEntry, "content">): number {
  const words = post.content.split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 220));
}

export function formatPostDate(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  });
}
