"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { RiPlayCircleLine, RiLoader4Line } from "@remixicon/react";
import { useChatAnalysis } from "@/lib/hooks";
import { Button } from "@/components/ui/button";

export function DemoButton({
  variant = "secondary",
  size = "lg",
  className,
  label = "Try a demo chat",
}: {
  variant?: "primary" | "secondary" | "outline" | "ghost";
  size?: "sm" | "md" | "lg";
  className?: string;
  label?: string;
}) {
  const { loadDemo } = useChatAnalysis();
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  const onClick = () => {
    setBusy(true);
    // Start parsing, then navigate: /analyze shows live progress from the shared provider.
    loadDemo().catch(() => undefined);
    router.push("/analyze");
  };

  return (
    <Button variant={variant} size={size} className={className} onClick={onClick} disabled={busy}>
      {busy ? (
        <RiLoader4Line className="h-5 w-5 animate-spin" aria-hidden="true" />
      ) : (
        <RiPlayCircleLine className="h-5 w-5" aria-hidden="true" />
      )}
      {label}
    </Button>
  );
}
