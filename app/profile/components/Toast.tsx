"use client";

/**
 * Tiny self-dismissing toast for grant/convert confirmations. Uses
 * framer-motion for a slide-up entrance. Rendered fixed bottom-center.
 */

import { useEffect } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ACCENT } from "./ui";

export function Toast({
  message,
  onDismiss,
}: {
  message: string | null;
  onDismiss: () => void;
}) {
  useEffect(() => {
    if (!message) return;
    const id = setTimeout(onDismiss, 4000);
    return () => clearTimeout(id);
  }, [message, onDismiss]);

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-6 z-[90] flex justify-center px-4">
      <AnimatePresence>
        {message ? (
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.96 }}
            transition={{ duration: 0.22, ease: "easeOut" }}
            className="pointer-events-auto flex items-center gap-3 rounded-lg border bg-[#0e0e0c] px-4 py-3 shadow-[0_18px_40px_rgba(0,0,0,0.5)]"
            style={{ borderColor: "rgba(236,0,0,0.45)" }}
            role="status"
            aria-live="polite"
          >
            <span
              className="h-2 w-2 shrink-0 rounded-full"
              style={{ backgroundColor: ACCENT }}
            />
            <span className="text-[13px] font-semibold text-[#f0f0eb]">
              {message}
            </span>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
