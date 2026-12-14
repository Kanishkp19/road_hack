"use client";

import { useState } from "react";
import { FrameCanvas, type Point } from "@/components/FrameCanvas";
import { API, postJson } from "@/lib/api";

const NEEDED = 4;
const NEXT_STEP = [
  "Tap one end of line A, on one side of the road.",
  "Tap the other end of line A, on the opposite side.",
  "Tap one end of line B, further along the road.",
  "Tap the other end of line B.",
  "Both lines are placed. Enter the distance and measure.",
];

/** Draw lines A and B on the first frame, give their distance apart and start measuring. */
export function LineMarker({ runId, onStarted }: { runId: number | string; onStarted: () => void }) {
  const [points, setPoints] = useState<Point[]>([]);
  const [distance, setDistance] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function start() {
    setBusy(true);
    try {
      const [a1, a2, b1, b2] = points;
      await postJson(`/runs/${runId}/calibrate`, { line_a: [a1, a2], line_b: [b1, b2], distance_m: Number(distance) });
      onStarted();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setBusy(false);
    }
  }

  return (
    <div className="workbench">
      <FrameCanvas src={`${API}/runs/${runId}/frame.jpg`} points={points}
        onAdd={(p) => setPoints((all) => (all.length < NEEDED ? [...all, p] : all))} onError={setError} />
      <div className="card stack">
        <p role="status"><strong>{NEXT_STEP[points.length]}</strong></p>
        <ul className="legend">
          <li><span className="dot" style={{ background: "#22c55e" }} />Line A</li>
          <li><span className="dot" style={{ background: "#f97316" }} />Line B</li>
        </ul>
        <div className="row">
          <button type="button" className="secondary" onClick={() => setPoints(points.slice(0, -1))} disabled={!points.length}>Undo</button>
          <button type="button" className="secondary" onClick={() => setPoints([])} disabled={!points.length}>Clear</button>
        </div>
        <label>Road distance between the lines (metres)
          <input type="number" inputMode="decimal" min={5} max={100} step="0.1" placeholder="Measure it, e.g. 20"
            value={distance} onChange={(e) => setDistance(e.target.value)} />
        </label>
        <button type="button" onClick={start} disabled={busy || points.length < NEEDED || !(Number(distance) >= 5)}>
          Measure speeds
        </button>
        {error && <p className="error" role="alert">{error}</p>}
      </div>
    </div>
  );
}
