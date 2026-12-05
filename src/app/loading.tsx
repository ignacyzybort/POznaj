export default function Loading() {
  return (
    <div
      className="pz-scroll"
      style={{
        position: "absolute",
        inset: 0,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "var(--bg)",
      }}
    >
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 10 }}>
        <div
          className="pz-sans-display"
          style={{
            fontSize: 24,
            letterSpacing: "-0.04em",
            animation: "pz-pulse 1.4s var(--ease-out-quart) infinite",
          }}
        >
          poznaj<span style={{ color: "var(--sage)" }}>.</span>
        </div>
        <div className="pz-eyebrow">Ładowanie…</div>
      </div>
    </div>
  );
}
