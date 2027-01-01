"use client";

import { Button } from "@/components/ui";

/** The overlay and frame the other dialogs of this console share. */
export function Modal({
  title,
  onClose,
  busy,
  wide,
  children,
  footer,
}: {
  title: string;
  onClose: () => void;
  busy?: boolean;
  wide?: boolean;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  return (
    <div
      className="fixed inset-0 z-[100] flex animate-fade-in items-center justify-center bg-ink/40 p-4 backdrop-blur-[2px]"
      onMouseDown={(e) => e.target === e.currentTarget && !busy && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        className={`flex max-h-[90vh] w-full animate-pop-in flex-col rounded-xl bg-white shadow-2xl ${wide ? "max-w-[720px]" : "max-w-[520px]"}`}
      >
        <div className="border-b border-line-soft px-6 py-4">
          <h2 className="text-lg font-semibold text-ink">{title}</h2>
        </div>
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-6 py-4">{children}</div>
        <div className="flex justify-end gap-3 border-t border-line-soft px-6 py-4">
          {footer ?? (
            <Button variant="outline" onClick={onClose} disabled={busy}>
              Close
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
