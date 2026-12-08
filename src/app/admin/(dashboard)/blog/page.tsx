"use client";

import { useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { AdminPageHeader } from "@/components/admin/AdminShell";
import { LocalStorageNotice, Panel, TextArea, Toggle, useSaveStatus } from "@/components/admin/controls";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { deleteBlogPost, upsertBlogPost } from "@/lib/admin/store";
import type { BlogPost } from "@/lib/admin/types";
import { useAdminConfig } from "@/lib/admin/useAdminConfig";

interface EditorState {
  id?: string;
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  author: string;
  tags: string;
  coverImage: string;
  published: boolean;
}

const EMPTY: EditorState = {
  title: "",
  slug: "",
  excerpt: "",
  content: "",
  author: "Page Xo Team",
  tags: "",
  coverImage: "",
  published: false,
};

function fromPost(p: BlogPost): EditorState {
  return {
    id: p.id,
    title: p.title,
    slug: p.slug,
    excerpt: p.excerpt,
    content: p.content,
    author: p.author,
    tags: p.tags.join(", "),
    coverImage: p.coverImage ?? "",
    published: p.published,
  };
}

export default function AdminBlogPage() {
  const config = useAdminConfig();
  const { status, run } = useSaveStatus();
  const [editor, setEditor] = useState<EditorState | null>(null);
  const [error, setError] = useState<string | null>(null);

  const posts = config.blog.posts;

  function set<K extends keyof EditorState>(key: K, value: EditorState[K]) {
    setEditor((e) => (e ? { ...e, [key]: value } : e));
    setError(null);
  }

  async function save() {
    if (!editor) return;
    if (editor.title.trim().length < 3) return setError("Give the post a title (at least 3 characters).");
    if (!editor.excerpt.trim()) return setError("Add a short excerpt for search results and previews.");
    if (!editor.content.trim()) return setError("The post content cannot be empty.");

    const ok = await run(() =>
      upsertBlogPost({
        id: editor.id,
        slug: editor.slug.trim() || undefined,
        title: editor.title.trim(),
        excerpt: editor.excerpt.trim(),
        content: editor.content,
        author: editor.author.trim() || "Page Xo Team",
        tags: editor.tags
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean),
        coverImage: editor.coverImage.trim() || undefined,
        published: editor.published,
      }),
    );
    if (ok) setEditor(null);
  }

  async function remove(post: BlogPost) {
    if (!window.confirm(`Delete "${post.title}"? This cannot be undone.`)) return;
    const ok = await run(() => deleteBlogPost(post.id));
    if (ok && editor?.id === post.id) setEditor(null);
  }

  function togglePublished(post: BlogPost, published: boolean) {
    void run(() =>
      upsertBlogPost({
        id: post.id,
        slug: post.slug,
        title: post.title,
        excerpt: post.excerpt,
        content: post.content,
        author: post.author,
        tags: post.tags,
        coverImage: post.coverImage,
        published,
      }),
    );
  }

  return (
    <>
      <AdminPageHeader
        title="Blog"
        description="Create and manage posts in your admin configuration."
        actions={
          !editor && (
            <Button leftIcon={<Plus className="size-4" aria-hidden="true" />} onClick={() => setEditor({ ...EMPTY })}>
              New post
            </Button>
          )
        }
      />
      <LocalStorageNotice />
      <Alert variant="info" className="mb-6">
        Posts here are saved in this browser&apos;s admin config. The public blog pages are generated from{" "}
        <code>src/lib/blog/posts.ts</code>; add posts there (or export your config) to publish them site-wide.
      </Alert>

      {status.kind === "error" && (
        <Alert variant="error" className="mb-6">
          {status.message}
        </Alert>
      )}
      {status.kind === "saved" && (
        <Alert variant="success" className="mb-6">
          Saved.
        </Alert>
      )}

      {editor && (
        <Panel title={editor.id ? "Edit post" : "New post"} className="mb-6 scroll-mt-20">
          <div id="blog-editor" className="space-y-5 scroll-mt-20">
            {error && (
              <Alert variant="error" onDismiss={() => setError(null)}>
                {error}
              </Alert>
            )}
            <div className="grid gap-5 sm:grid-cols-2">
              <Input label="Title" value={editor.title} onChange={(e) => set("title", e.target.value)} />
              <Input
                label="Slug"
                value={editor.slug}
                onChange={(e) => set("slug", e.target.value)}
                placeholder="auto-generated from title"
                hint="Lowercase letters, numbers and dashes. Made unique automatically."
              />
            </div>
            <TextArea
              label="Excerpt"
              rows={2}
              value={editor.excerpt}
              onChange={(e) => set("excerpt", e.target.value)}
              hint={`${editor.excerpt.length} characters (aim for under 160)`}
            />
            <TextArea
              label="Content"
              rows={14}
              className="font-mono text-xs"
              value={editor.content}
              onChange={(e) => set("content", e.target.value)}
              hint="Plain text or Markdown. Separate paragraphs with a blank line."
            />
            <div className="grid gap-5 sm:grid-cols-3">
              <Input label="Author" value={editor.author} onChange={(e) => set("author", e.target.value)} />
              <Input
                label="Tags"
                value={editor.tags}
                onChange={(e) => set("tags", e.target.value)}
                hint="Comma separated"
              />
              <Input
                label="Cover image URL (optional)"
                value={editor.coverImage}
                onChange={(e) => set("coverImage", e.target.value)}
              />
            </div>
            <label className="flex items-center gap-3 text-sm font-semibold text-navy">
              <Toggle checked={editor.published} onChange={(v) => set("published", v)} label="Published" />
              Published
            </label>
            <div className="flex flex-wrap gap-3">
              <Button onClick={save}>{editor.id ? "Save post" : "Create post"}</Button>
              <Button
                variant="ghost"
                onClick={() => {
                  setEditor(null);
                  setError(null);
                }}
              >
                Cancel
              </Button>
            </div>
          </div>
        </Panel>
      )}

      <Panel title={`Posts (${posts.length})`}>
        {posts.length === 0 ? (
          <p className="text-sm text-muted">No posts yet. Create your first one.</p>
        ) : (
          <ul className="divide-y divide-border">
            {posts.map((post) => (
              <li key={post.id} className="flex flex-wrap items-center gap-4 py-4 first:pt-0 last:pb-0">
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-2 font-semibold text-navy">
                    {post.title}
                    <Badge variant={post.published ? "success" : "neutral"}>{post.published ? "Published" : "Draft"}</Badge>
                  </p>
                  <p className="text-xs text-muted">
                    /blog/{post.slug} &middot; updated {new Date(post.updatedAt).toLocaleDateString()}
                  </p>
                  <p className="mt-1 line-clamp-1 text-sm text-muted">{post.excerpt}</p>
                </div>
                <label className="flex items-center gap-2 text-sm text-navy-soft">
                  <Toggle
                    checked={post.published}
                    onChange={(v) => togglePublished(post, v)}
                    label={`${post.title} published`}
                  />
                  Live
                </label>
                <div className="flex gap-1">
                  <Button
                    size="sm"
                    variant="outline"
                    leftIcon={<Pencil className="size-3.5" aria-hidden="true" />}
                    onClick={() => {
                      setEditor(fromPost(post));
                      setError(null);
                      requestAnimationFrame(() =>
                        document.getElementById("blog-editor")?.scrollIntoView({ behavior: "smooth", block: "start" }),
                      );
                    }}
                  >
                    Edit
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    aria-label={`Delete ${post.title}`}
                    onClick={() => remove(post)}
                    className="text-error hover:bg-error-soft"
                  >
                    <Trash2 className="size-4" aria-hidden="true" />
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </>
  );
}
