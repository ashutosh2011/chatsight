import { ImageResponse } from "next/og";

export const alt = "ChatSight: private WhatsApp chat analytics that run in your browser";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OgImage() {
  const bars = [38, 62, 48, 80, 56, 92, 70, 104, 86, 120, 98, 132];
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: 72,
        background: "radial-gradient(90% 90% at 0% 0%, #3b0764 0%, #07070b 60%)",
        color: "white",
        fontFamily: "sans-serif",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 16, fontSize: 34, fontWeight: 700 }}>
        <div style={{ width: 48, height: 48, borderRadius: 14, background: "linear-gradient(135deg,#a78bfa,#7c3aed)" }} />
        ChatSight
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end" }}>
        <div style={{ display: "flex", flexDirection: "column", maxWidth: 720 }}>
          <div style={{ fontSize: 68, fontWeight: 700, lineHeight: 1.05, letterSpacing: -2 }}>The story hiding in your WhatsApp chats</div>
          <div style={{ marginTop: 24, fontSize: 30, color: "rgba(255,255,255,0.7)" }}>
            Stats, heatmaps and on-device AI. Your chat never leaves your device.
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "flex-end", gap: 10, height: 150 }}>
          {bars.map((h, i) => (
            <div key={i} style={{ width: 18, height: h, borderRadius: 6, background: i % 3 === 2 ? "#f59e0b" : "#8b5cf6" }} />
          ))}
        </div>
      </div>
    </div>,
    size,
  );
}
