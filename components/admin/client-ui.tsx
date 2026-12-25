"use client";

import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  useTransition,
  type ReactNode,
} from "react";
import { btnDanger, btnGhost } from "./styles";
import type { ActionResult } from "@/lib/admin/types";

/** Interactive primitives shared by the admin screens. */

export function useActionFeedback() {
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<ActionResult | null>(null);

  const run = useCallback((action: () => Promise<ActionResult>) => {
    startTransition(async () => {
      try {
        setResult(await action());
      } catch (error) {
        setResult({
          ok: false,
          message: `Unexpected error: ${(error as Error).message}`,
        });
      }
    });
  }, []);

  return { pending, result, setResult, run };
}

export function Feedback({ result }: { result: ActionResult | null }) {
  if (!result) return null;

  return (
    <p
      role="status"
      aria-live="polite"
      className={`mt-2 rounded border px-3 py-2 text-sm ${
        result.ok
          ? "border-emerald-300 bg-emerald-50 text-emerald-800"
          : "border-red-300 bg-red-50 text-red-800"
      }`}
    >
      {result.message}
    </p>
  );
}

/**
 * Native <dialog> so we inherit the browser's focus trap, Esc-to-close and
 * inert backdrop rather than reimplementing them.
 */
export function Dialog({
  open,
  onClose,
  title,
  children,
  width = "max-w-lg",
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  width?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    if (open && !el.open) el.showModal();
    if (!open && el.open) el.close();
  }, [open]);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const handleClose = () => onClose();
    el.addEventListener("close", handleClose);
    return () => el.removeEventListener("close", handleClose);
  }, [onClose]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      className={`w-[calc(100vw-2rem)] ${width} rounded-2xl border-0 bg-white p-0 text-coach-ink shadow-lift backdrop:bg-coach-ink/60`}
      onClick={(event) => {
        if (event.target === ref.current) onClose();
      }}
    >
      <div className="flex items-center justify-between gap-3 border-b border-coach/10 py-2 pe-2 ps-5">
        <h2 id={titleId} className="font-display text-xl font-semibold text-coach">
          {title}
        </h2>
        <button
          type="button"
          onClick={onClose}
          className="flex h-11 w-11 items-center justify-center rounded-lg text-2xl leading-none text-coach hover:bg-paper-warm"
          aria-label="Close dialog"
        >
          ×
        </button>
      </div>
      <div className="max-h-[78vh] overflow-y-auto px-5 py-4">{children}</div>
    </dialog>
  );
}

/** Button that opens a confirm dialog before running a destructive action. */
export function ConfirmButton({
  label,
  title,
  body,
  confirmLabel = "Confirm",
  onConfirm,
  className,
  disabled,
}: {
  label: ReactNode;
  title: string;
  body: string;
  confirmLabel?: string;
  onConfirm: () => Promise<ActionResult>;
  className?: string;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const { pending, result, run } = useActionFeedback();

  return (
    <>
      <button
        type="button"
        className={className ?? btnDanger}
        onClick={() => setOpen(true)}
        disabled={disabled || pending}
      >
        {pending ? "Working…" : label}
      </button>

      <Dialog open={open} onClose={() => setOpen(false)} title={title} width="max-w-md">
        <p className="leading-relaxed">{body}</p>
        <Feedback result={result} />
        <div className="mt-4 flex justify-end gap-2">
          <button type="button" className={btnGhost} onClick={() => setOpen(false)}>
            Cancel
          </button>
          <button
            type="button"
            className={btnDanger}
            disabled={pending}
            onClick={() => {
              run(async () => {
                const res = await onConfirm();
                if (res.ok) setOpen(false);
                return res;
              });
            }}
          >
            {pending ? "Working…" : confirmLabel}
          </button>
        </div>
      </Dialog>
    </>
  );
}
