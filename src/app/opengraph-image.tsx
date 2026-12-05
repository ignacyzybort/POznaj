import { ImageResponse } from "next/og";

export const alt = "POznaj — wydarzenia w Poznaniu";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "#1A1B20",
          color: "#F4F4F6",
          padding: "64px 72px",
        }}
      >
        <div style={{ display: "flex", alignItems: "baseline", fontSize: 34, fontWeight: 700, letterSpacing: "-0.04em" }}>
          poznaj<span style={{ color: "#8FB28E" }}>.</span>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <div
            style={{
              display: "flex",
              fontSize: 18,
              letterSpacing: "0.18em",
              textTransform: "uppercase",
              color: "#8FB28E",
            }}
          >
            Wydarzenia w Poznaniu
          </div>
          <div
            style={{
              display: "flex",
              fontSize: 108,
              lineHeight: 1.02,
              letterSpacing: "-0.045em",
              fontFamily: "serif",
              maxWidth: 980,
            }}
          >
            Poznań nie zasypia.
          </div>
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            borderTop: "1px solid rgba(244,244,246,0.18)",
            paddingTop: 24,
            fontSize: 22,
            color: "rgba(244,244,246,0.62)",
          }}
        >
          <div style={{ display: "flex" }}>Nie śmietnik — kuratorowane.</div>
          <div style={{ display: "flex" }}>po-znaj.pl</div>
        </div>
      </div>
    ),
    size,
  );
}
