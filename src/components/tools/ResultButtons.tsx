import type { ReactNode } from "react";
import { Download, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/Button";

interface ResultButtonsProps {
  onDownload?: () => void;
  downloadLabel?: string;
  onReset: () => void;
  resetLabel?: string;
  /** Extra buttons placed between download and reset. */
  children?: ReactNode;
}

/** Download + "process another file" buttons used in every success state. */
export function ResultButtons({
  onDownload,
  downloadLabel = "Download",
  onReset,
  resetLabel = "Process another file",
  children,
}: ResultButtonsProps) {
  return (
    <>
      {onDownload && (
        <Button size="lg" onClick={onDownload} leftIcon={<Download className="size-5" aria-hidden="true" />}>
          {downloadLabel}
        </Button>
      )}
      {children}
      <Button variant="outline" size="lg" onClick={onReset} leftIcon={<RotateCcw className="size-4" aria-hidden="true" />}>
        {resetLabel}
      </Button>
    </>
  );
}
