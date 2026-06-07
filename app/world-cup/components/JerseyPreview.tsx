"use client";

import type { PredictionOutcome } from "../types";
import { buildXShareUrl, getJerseyImagePath, getDrawImagePath } from "@/lib/jersey-share";

interface JerseyPreviewProps {
  homeTeamCode: string;
  awayTeamCode: string;
  homeName: string;
  awayName: string;
  homeJerseyUrl?: string;
  awayJerseyUrl?: string;
  prediction: PredictionOutcome;
  matchLabel: string;
}

export function JerseyPreview({
  homeTeamCode,
  awayTeamCode,
  homeName,
  awayName,
  homeJerseyUrl,
  awayJerseyUrl,
  prediction,
  matchLabel,
}: JerseyPreviewProps) {
  const imagePath =
    prediction === "draw"
      ? getDrawImagePath()
      : prediction === "home"
      ? (homeJerseyUrl || getJerseyImagePath(homeTeamCode))
      : (awayJerseyUrl || getJerseyImagePath(awayTeamCode));

  const teamName =
    prediction === "draw" ? "a Draw" : prediction === "home" ? homeName : awayName;

  const imageUrl =
    /^https?:\/\//.test(imagePath)
      ? imagePath
      : typeof window !== "undefined"
        ? `${window.location.origin}${imagePath}`
        : imagePath;

  const shareUrl = buildXShareUrl(matchLabel, teamName, imageUrl);

  async function handleDownload() {
    try {
      const response = await fetch(imagePath);
      const blob = await response.blob();
      const blobUrl = URL.createObjectURL(blob);
      const teamCode = prediction === "draw" ? "draw" : prediction === "home" ? homeTeamCode : awayTeamCode;

      await new Promise<void>((resolve, reject) => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement("canvas");
          canvas.width = img.naturalWidth;
          canvas.height = img.naturalHeight;
          canvas.getContext("2d")!.drawImage(img, 0, 0);
          canvas.toBlob((pngBlob) => {
            if (!pngBlob) { reject(new Error("conversion failed")); return; }
            const url = URL.createObjectURL(pngBlob);
            const a = document.createElement("a");
            a.href = url;
            a.download = `striker-fc-${teamCode}.png`;
            a.click();
            URL.revokeObjectURL(url);
            URL.revokeObjectURL(blobUrl);
            resolve();
          }, "image/png");
        };
        img.onerror = reject;
        img.src = blobUrl;
      });
    } catch {
      window.open(imagePath, "_blank");
    }
  }

  return (
    <div className="border-t border-border-subtle px-4 py-4">
      <div className="flex gap-2">
        <button
          onClick={handleDownload}
          className="flex-1 py-2 border border-border-subtle hover:border-border-medium text-text-secondary hover:text-text-primary text-xs font-bold uppercase tracking-wider rounded-lg transition-colors"
        >
          Download
        </button>
        <a
          href={shareUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="flex-1 py-2 border border-border-subtle hover:border-border-medium text-text-secondary hover:text-text-primary text-xs font-bold uppercase tracking-wider rounded-lg transition-colors text-center"
        >
          Share on X
        </a>
      </div>
    </div>
  );
}
