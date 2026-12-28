"use client";

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";

interface Toast {
  message: string;
  tone: "success" | "error";
}

const ToastContext = createContext<(message: string, tone?: Toast["tone"]) => void>(() => {});
export const useToast = () => useContext(ToastContext);

const VISIBLE_MS = 5_000;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<Toast | null>(null);
  const show = useCallback((message: string, tone: Toast["tone"] = "success") => setToast({ message, tone }), []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), VISIBLE_MS);
    return () => clearTimeout(timer);
  }, [toast]);

  return (
    <ToastContext value={show}>
      {children}
      <div role="status" className="pointer-events-none fixed inset-x-4 bottom-6 z-50 flex justify-center">
        {toast && (
          <p
            className={`rounded-lg px-4 py-3 text-sm font-medium shadow-lg ${toast.tone === "error" ? "bg-danger-wash text-danger" : "bg-ink text-ground"}`}
          >
            {toast.message}
          </p>
        )}
      </div>
    </ToastContext>
  );
}
