// Brand splash shown while a route segment streams its server render.
// Lives in a shared component because the root app/loading.tsx had to go:
// a root-level Suspense boundary makes every notFound() return HTTP 200
// (soft 404) instead of a real 404. Segments that want the splash re-export
// this in their own loading.tsx, keeping the event detail route without one.
export default function RouteLoading() {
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
