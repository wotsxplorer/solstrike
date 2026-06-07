"use client";

import { useEffect } from "react";
import { useSearchParams } from "next/navigation";

function normalize(code: string | null): string {
  return (code ?? "").trim().toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 16);
}

export function ReferralCapture() {
  const searchParams = useSearchParams();

  useEffect(() => {
    const code = normalize(searchParams.get("ref"));
    if (!code) return;
    window.localStorage.setItem("ss_ref", code);
    fetch("/api/referral/capture", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ code }),
    }).catch(() => undefined);
  }, [searchParams]);

  return null;
}
