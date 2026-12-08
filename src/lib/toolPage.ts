import type { Metadata } from "next";
import type { ToolDefinition } from "@/lib/tools";

/** Tool pages use their built-in metadata and remain enabled in the static site. */
export function toolPageMetadata(_tool: ToolDefinition, metadata: Metadata): Metadata {
  return metadata;
}

export function assertToolEnabled(_tool: ToolDefinition): Promise<void> {
  void _tool;
  return Promise.resolve();
}
