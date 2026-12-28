import type { ReactNode } from "react";
import { Button } from "./button";

/** Asks once more, in place, before something that cannot be undone. */
export function Confirm({
  question,
  action,
  tone = "danger",
  busy,
  onConfirm,
  onCancel,
}: {
  question: ReactNode;
  action: string;
  tone?: "danger" | "primary";
  busy: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <div
      role="group"
      aria-label={action}
      className={`rounded-lg p-3 text-center text-sm ${tone === "danger" ? "bg-danger-wash" : "bg-primary-wash"}`}
    >
      <p className="mb-2">{question}</p>
      <div className="flex justify-center gap-2">
        <Button variant={tone} size="small" disabled={busy} onClick={onConfirm}>
          {action}
        </Button>
        <Button variant="quiet" size="small" autoFocus onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </div>
  );
}
