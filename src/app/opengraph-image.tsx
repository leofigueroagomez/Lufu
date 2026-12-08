import { ImageResponse } from "next/og";

export const alt = "Ludópatas Funcionales — Picks ordenados por edge";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OG() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", background: "#0d2b1e", color: "white", padding: 72, fontFamily: "sans-serif" }}>
        <div style={{ display: "flex", fontSize: 26, letterSpacing: 6, color: "#a3e635", fontWeight: 700 }}>LIGA MX · NFL · RANKING POR EDGE</div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: 92, fontWeight: 800, lineHeight: 1 }}>Ludópatas</div>
          <div style={{ fontSize: 92, fontWeight: 800, lineHeight: 1 }}>Funcionales</div>
          <div style={{ fontSize: 36, marginTop: 28, color: "#e8f5ec" }}>Picks ordenados por edge, no por corazonada.</div>
        </div>
        <div style={{ display: "flex", fontSize: 26, color: "#e8f5ec" }}>Prueba 7 días gratis · +18 · Juega con responsabilidad</div>
      </div>
    ),
    size,
  );
}
