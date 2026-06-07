"use client";

/**
 * Small shared presentational primitives for the profile surface.
 * Branding: dark surfaces (#0e0e0c / #1e1e1c), text #f0f0eb / muted #9a9a92,
 * accent #EC0000, Barlow Condensed display type (font-condensed).
 */

import type { ReactNode } from "react";

export const ACCENT = "#EC0000";

/** A bordered dark panel — the base card used across the page. */
export function Card({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`rounded-xl border border-[#1e1e1c] bg-[#0e0e0c] ${className}`}
    >
      {children}
    </div>
  );
}

/** Accent eyebrow label (uppercase, tracked-out). */
export function Eyebrow({ children }: { children: ReactNode }) {
  return (
    <p
      className="text-[10px] font-bold uppercase tracking-[0.22em]"
      style={{ color: ACCENT }}
    >
      {children}
    </p>
  );
}

/** Render a point/ticket icon at a fixed size (defeats globals.scss img{width:100%}). */
export function Icon({
  src,
  alt = "",
  size = 18,
}: {
  src: string;
  alt?: string;
  size?: number;
}) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={alt}
      width={size}
      height={size}
      className="object-contain"
      style={{ width: size, height: size }}
    />
  );
}
