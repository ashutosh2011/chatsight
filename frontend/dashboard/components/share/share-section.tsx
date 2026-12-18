"use client";
import { useRef, useState } from "react";
import { RiDownload2Line, RiImageLine, RiShareLine, RiSlideshowLine, RiInformationLine, RiLoader4Line } from "@remixicon/react";
import type { ChatStats, ParsedChat } from "@/lib/types";
import { exportJson } from "@/lib/hooks";
import { Button } from "@/components/ui/button";
import { SectionHeader } from "@/components/ui/section-header";
import { ShareCard } from "./share-card";

export function ShareSection({
  stats,
  chat,
  onOpenWrapped,
  vibe,
}: {
  stats: ChatStats;
  chat: ParsedChat;
  onOpenWrapped: () => void;
  vibe?: string | null;
}) {
  const cardRef = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState<"png" | "share" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const canShareFiles = typeof navigator !== "undefined" && typeof navigator.canShare === "function";

  const render = async () => {
    const { toBlob } = await import("html-to-image");
    if (!cardRef.current) throw new Error("Card not ready");
    const blob = await toBlob(cardRef.current, { pixelRatio: 3, cacheBust: true, backgroundColor: "#0c0c12" });
    if (!blob) throw new Error("Could not render the image");
    return blob;
  };

  const download = async () => {
    setBusy("png");
    setError(null);
    try {
      const blob = await render();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "chatsight-card.png";
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not create the image.");
    } finally {
      setBusy(null);
    }
  };

  const share = async () => {
    setBusy("share");
    setError(null);
    try {
      const blob = await render();
      const file = new File([blob], "chatsight-card.png", { type: "image/png" });
      if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], title: "My ChatSight card" });
      else await download();
    } catch (e) {
      if (!(e instanceof DOMException && e.name === "AbortError")) setError("Sharing is not available here. Try Download instead.");
    } finally {
      setBusy(null);
    }
  };

  return (
    <div>
      <SectionHeader
        eyebrow="Share & export"
        title="Take it with you"
        description="Everything is generated on your device. Nothing is uploaded when you download."
      />
      <div className="grid gap-3 lg:grid-cols-[auto_1fr]">
        <div className="card flex justify-center overflow-hidden p-4 sm:p-6">
          <div className="-mb-[63px] origin-top scale-[0.86] sm:mb-0 sm:scale-100">
            <ShareCard ref={cardRef} stats={stats} chat={chat} vibe={vibe} />
          </div>
        </div>
        <div className="grid content-start gap-3">
          <div className="card card-pad">
            <h3 className="flex items-center gap-2 font-semibold text-zinc-100">
              <RiImageLine className="h-5 w-5 text-violet-300" aria-hidden="true" /> Share card
            </h3>
            <p className="mt-1.5 text-sm text-zinc-400">A 1080×1350 image with your headline numbers.</p>
            <p className="mt-3 flex items-start gap-2 rounded-xl border border-amber-400/20 bg-amber-400/[0.06] p-3 text-xs leading-relaxed text-amber-100/90">
              <RiInformationLine className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              The card shows participants&apos; names and the chat name, but never any message text. Check you&apos;re happy sharing those
              before you post it.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Button onClick={download} disabled={busy != null}>
                {busy === "png" ? (
                  <RiLoader4Line className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <RiDownload2Line className="h-4 w-4" aria-hidden="true" />
                )}
                Download PNG
              </Button>
              {canShareFiles && (
                <Button variant="secondary" onClick={share} disabled={busy != null}>
                  {busy === "share" ? (
                    <RiLoader4Line className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <RiShareLine className="h-4 w-4" aria-hidden="true" />
                  )}
                  Share
                </Button>
              )}
            </div>
            {error && (
              <p role="alert" className="mt-3 text-xs text-rose-300">
                {error}
              </p>
            )}
          </div>
          <div className="card card-pad">
            <h3 className="flex items-center gap-2 font-semibold text-zinc-100">
              <RiSlideshowLine className="h-5 w-5 text-amber-300" aria-hidden="true" /> Wrapped
            </h3>
            <p className="mt-1.5 text-sm text-zinc-400">
              A full-screen story of your chat, one big number at a time. Tap or use the arrow keys.
            </p>
            <Button variant="secondary" className="mt-4" onClick={onOpenWrapped}>
              Play Wrapped
            </Button>
          </div>
          <div className="card card-pad">
            <h3 className="flex items-center gap-2 font-semibold text-zinc-100">
              <RiDownload2Line className="h-5 w-5 text-sky-300" aria-hidden="true" /> Raw stats
            </h3>
            <p className="mt-1.5 text-sm text-zinc-400">
              Every number on this page as JSON, for your own analysis. It includes the first message and each person&apos;s longest
              message.
            </p>
            <Button variant="outline" className="mt-4" onClick={() => exportJson(stats)}>
              Download JSON
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
