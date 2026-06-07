"use client";

import { useProfile } from "@/app/hooks";

interface Props {
  onConnectClick: () => void;
}

function shortAddress(addr: string): string {
  return addr.length > 10 ? `${addr.slice(0, 6)}…${addr.slice(-4)}` : addr;
}

export function ConnectedBadge({ onConnectClick }: Props) {
  const { user, isLoggedIn, onProfileFlow } = useProfile();
  const wallet = (user?.claimWallet || "").toLowerCase();

  if (!isLoggedIn || !wallet) {
    return (
      <div className="flex gap-3 justify-center flex-wrap">
        <button
          onClick={onConnectClick}
          className="px-6 py-3 bg-accent hover:bg-accent/90 text-white font-bold text-sm rounded-lg transition-colors font-condensed tracking-wide uppercase"
        >
          Connect to Predict
        </button>
      </div>
    );
  }

  const name = user?.metadata?.username || user?.username || shortAddress(wallet);

  return (
    <div className="flex items-center gap-3 justify-center">
      <span className="inline-block w-2 h-2 rounded-full bg-accent" aria-hidden />
      <span className="text-text-secondary text-sm font-barlow">{name}</span>
      <button
        onClick={() => onProfileFlow(true)}
        className="text-[10px] text-text-muted hover:text-text-secondary uppercase tracking-wider transition-colors"
      >
        Manage
      </button>
    </div>
  );
}
