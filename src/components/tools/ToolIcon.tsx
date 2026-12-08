import {
  ArrowUpDown,
  Bookmark,
  Droplets,
  FileArchive,
  FileImage,
  FileOutput,
  FilePlus,
  FileSearch,
  FileText,
  FileType,
  FileX,
  Image as ImageIcon,
  ImageDown,
  Images,
  Layers,
  LayoutGrid,
  Merge,
  MessageSquareOff,
  RotateCw,
  Scaling,
  Split,
  Table,
  Tags,
  TextCursorInput,
  type LucideIcon,
  type LucideProps,
} from "lucide-react";

/** Maps `ToolDefinition.icon` strings to lucide icons (explicit map keeps the bundle tree-shaken). */
export const TOOL_ICONS: Record<string, LucideIcon> = {
  Merge,
  Split,
  FileArchive,
  RotateCw,
  FileOutput,
  FileX,
  ArrowUpDown,
  LayoutGrid,
  FileImage,
  Image: ImageIcon,
  FileText,
  FileType,
  Droplets,
  Scaling,
  Images,
  FilePlus,
  Table,
  TextCursorInput,
  Tags,
  Bookmark,
  Layers,
  MessageSquareOff,
  ImageDown,
  FileSearch,
};

interface ToolIconProps extends LucideProps {
  /** lucide icon name from `tools.ts`, e.g. "Merge". */
  name: string;
}

export function ToolIcon({ name, ...props }: ToolIconProps) {
  const Icon = TOOL_ICONS[name] ?? FileText;
  return <Icon aria-hidden="true" {...props} />;
}
