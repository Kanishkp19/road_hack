"use client";

import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { FrameCanvas, type Point } from "@/components/FrameCanvas";
import { API, postJson } from "@/lib/api";

const NEEDED = 4;
const NEXT_STEP = [
  "Tap one end of line A, on one side of the road.",
  "Tap the other end of line A, on the opposite side.",
  "Tap one end of line B.",
  "Tap the other end of line B.",
  "Both lines are placed. Enter the distance and measure.",
];

export default function Calibrate() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [points, setPoints] = useState<Point[]>([]);
  const [distance, setDistance] = useState("25");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function start() {
    setBusy(true);
    try {
      const [a1, a2, b1, b2] = points;
      await postJson(`/runs/${id}/calibrate`, { line_a: [a1, a2], line_b: [b1, b2], distance_m: Number(distance) });
      router.push(`/runs/${id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setBusy(false);
    }
  }

  return (
    <>
      <header className="stack">
        <h1>Mark the two lines</h1>
        <p className="muted">Draw both lines square across the road, 20–30 m apart, where vehicles look large. Choose a
          stretch where traffic moves steadily, away from signals, speed breakers and junctions.</p>
      </header>
      <div className="workbench">
        <FrameCanvas src={`${API}/runs/${id}/frame.jpg`} points={points}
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
            <input type="number" min={5} max={100} step="0.1" value={distance} onChange={(e) => setDistance(e.target.value)} />
          </label>
          <button type="button" onClick={start} disabled={busy || points.length < NEEDED || !(Number(distance) >= 5)}>
            Measure speeds
          </button>
          {error && <p className="error" role="alert">{error}</p>}
        </div>
      </div>
    </>
  );
}
