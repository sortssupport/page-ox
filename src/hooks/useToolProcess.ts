"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { getErrorMessage } from "@/lib/pdf/loadPdf";
import type { ProcessState } from "@/components/tools/ProcessStatus";
import { isAbortError } from "@/lib/utils";

export interface ToolProcessControls {
  status: ProcessState;
  progress: number;
  message: string;
  error: string | null;
  setProgress: (percent: number, message?: string) => void;
  run: <T>(fn: (signal: AbortSignal) => Promise<T>) => Promise<T | null>;
  reset: () => void;
  setError: (message: string) => void;
  setSuccess: (message?: string) => void;
  successMessage: string | null;
  abort: () => void;
}

/** Shared processing state for PDF tool pages (progress, abort, errors). */
export function useToolProcess(): ToolProcessControls {
  const [status, setStatus] = useState<ProcessState>("idle");
  const [progress, setProgressState] = useState(0);
  const [message, setMessage] = useState("");
  const [error, setErrorState] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const setProgress = useCallback((percent: number, msg?: string) => {
    setProgressState(Math.max(0, Math.min(100, percent)));
    if (msg !== undefined) setMessage(msg);
  }, []);

  const abort = useCallback(() => {
    abortRef.current?.abort();
  }, []);

  const reset = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    setStatus("idle");
    setProgressState(0);
    setMessage("");
    setErrorState(null);
    setSuccessMessage(null);
  }, []);

  const setError = useCallback((msg: string) => {
    setStatus("error");
    setErrorState(msg);
  }, []);

  const setSuccess = useCallback((msg?: string) => {
    setStatus("success");
    setProgressState(100);
    setSuccessMessage(msg ?? null);
  }, []);

  const run = useCallback(
    async <T,>(fn: (signal: AbortSignal) => Promise<T>): Promise<T | null> => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      setStatus("processing");
      setProgressState(0);
      setMessage("Starting...");
      setErrorState(null);
      setSuccessMessage(null);

      try {
        const result = await fn(controller.signal);
        if (controller.signal.aborted) return null;
        setStatus("success");
        setProgressState(100);
        return result;
      } catch (err) {
        if (isAbortError(err) || controller.signal.aborted) {
          setStatus("idle");
          return null;
        }
        setStatus("error");
        setErrorState(getErrorMessage(err));
        return null;
      }
    },
    [],
  );

  return {
    status,
    progress,
    message,
    error,
    setProgress,
    run,
    reset,
    setError,
    setSuccess,
    successMessage,
    abort,
  };
}
