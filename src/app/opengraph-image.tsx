import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { MIN_SEAT_PRICE, TRIAL_DAYS } from "@/features/billing/plans";

export const alt = "NotiCRM: el CRM con IA, de la primera llamada a la factura";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const BRAND = "#2f6bff";
const INK = "#1a1c21";
const MUTED = "#6b7080";
const BORDER = "#e6e8ec";

const STAGES = [
  { name: "Cualificada", dot: "#a855f7", deals: [["Clínica Dental Sur", "14.500 €"], ["Kora Arquitectos", "20.400 €"], ["Ópticas Miramar", "5.300 €"]] },
  { name: "Propuesta enviada", dot: "#f97316", deals: [["Hoteles Costa Brava", "31.000 €"], ["Frutas Huerta Viva", "17.250 €"]] },
  { name: "Ganada", dot: "#22c55e", deals: [["Estudio Lumen", "43.500 €"], ["Taller Norte", "8.680 €"]] },
];

export default async function OpengraphImage() {
  const [regular, semibold] = await Promise.all([
    readFile(join(process.cwd(), "public/fonts/inter-400.woff")),
    readFile(join(process.cwd(), "public/fonts/inter-600.woff")),
  ]);

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          position: "relative",
          background: "#ffffff",
          fontFamily: "Inter",
          color: INK,
        }}
      >
        {/* Soft brand glow */}
        <div
          style={{
            position: "absolute",
            top: -260,
            right: -200,
            width: 760,
            height: 760,
            borderRadius: 9999,
            background: "radial-gradient(circle, rgba(47,107,255,0.16), rgba(47,107,255,0) 65%)",
          }}
        />

        {/* Copy */}
        <div style={{ display: "flex", flexDirection: "column", width: 660, padding: "60px 0 60px 72px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <div
              style={{
                width: 44,
                height: 44,
                borderRadius: 11,
                background: INK,
                color: "#fff",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: 18,
                fontWeight: 600,
              }}
            >
              N/
            </div>
            <div style={{ fontSize: 28, fontWeight: 600, letterSpacing: -0.5 }}>NotiCRM</div>
          </div>

          <div style={{ display: "flex", flexDirection: "column", marginTop: 52, fontSize: 50, lineHeight: 1.1, fontWeight: 600, letterSpacing: -1.8 }}>
            <span>El CRM con IA,</span>
            <span style={{ color: MUTED }}>de la primera llamada a la factura.</span>
          </div>

          <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginTop: 36 }}>
            {["Pipeline", "IA", "Facturación", "Firma electrónica"].map((t) => (
              <div
                key={t}
                style={{
                  display: "flex",
                  fontSize: 18,
                  padding: "6px 13px",
                  borderRadius: 9999,
                  border: `1px solid ${BORDER}`,
                  background: "#f7f8fa",
                  color: INK,
                }}
              >
                {t}
              </div>
            ))}
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 12, marginTop: "auto", fontSize: 22, color: MUTED }}>
            <span style={{ color: BRAND, fontWeight: 600 }}>Desde {MIN_SEAT_PRICE} € por usuario y mes</span>
            <span>·</span>
            <span>{TRIAL_DAYS} días gratis, sin tarjeta</span>
          </div>
        </div>

        {/* Product card */}
        <div
          style={{
            position: "absolute",
            top: 84,
            left: 740,
            width: 560,
            height: 462,
            display: "flex",
            flexDirection: "column",
            borderRadius: 18,
            border: `1px solid ${BORDER}`,
            background: "#ffffff",
            boxShadow: "0 30px 60px -20px rgba(16,24,40,0.25)",
            overflow: "hidden",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "16px 20px", borderBottom: `1px solid ${BORDER}`, fontSize: 18, fontWeight: 600 }}>
            Oportunidades
            <span style={{ fontSize: 14, fontWeight: 400, color: MUTED, background: "#f1f2f4", padding: "2px 8px", borderRadius: 6 }}>Tablero</span>
          </div>
          <div style={{ display: "flex", gap: 12, padding: 16, background: "#f7f8fa", flex: 1 }}>
            {STAGES.map((s) => (
              <div key={s.name} style={{ display: "flex", flexDirection: "column", gap: 10, width: 176 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 7, fontSize: 14, color: INK }}>
                  <div style={{ width: 8, height: 8, borderRadius: 9999, background: s.dot }} />
                  {s.name}
                </div>
                {s.deals.map(([name, amount]) => (
                  <div
                    key={name}
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      gap: 8,
                      padding: 12,
                      borderRadius: 10,
                      border: `1px solid ${BORDER}`,
                      background: "#fff",
                    }}
                  >
                    <span style={{ fontSize: 14, fontWeight: 600 }}>{name}</span>
                    <span style={{ fontSize: 14, color: MUTED }}>{amount}</span>
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>
        {/* AI chip */}
        <div
          style={{
            position: "absolute",
            top: 470,
            left: 700,
            width: 360,
            display: "flex",
            flexDirection: "column",
            gap: 6,
            padding: "14px 16px",
            borderRadius: 14,
            border: `1px solid ${BORDER}`,
            background: "#ffffff",
            boxShadow: "0 20px 40px -12px rgba(16,24,40,0.28)",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 15, fontWeight: 600 }}>
            <div style={{ width: 20, height: 20, borderRadius: 6, background: BRAND }} />
            Asistente IA
          </div>
          <div style={{ display: "flex", fontSize: 15, color: MUTED, lineHeight: 1.4 }}>
            Tienes 8 oportunidades abiertas por 131.250 €. La mayor: Hoteles Costa Brava.
          </div>
        </div>
      </div>
    ),
    {
      ...size,
      fonts: [
        { name: "Inter", data: regular, weight: 400, style: "normal" },
        { name: "Inter", data: semibold, weight: 600, style: "normal" },
      ],
    }
  );
}
