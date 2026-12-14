"use client";

import { useParams, useRouter } from "next/navigation";
import { useState, type MouseEvent } from "react";
import { API, postJson } from "@/lib/api";

type Point = [number, number];
const NEEDED = 4;
const COLOURS = ["#22c55e", "#f97316"];

function clickPoint(event: MouseEvent<SVGSVGElement>): Point | null {
  const matrix = event.currentTarget.getScreenCTM();
  if (!matrix) return null;
  const p = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
  return [Math.round(p.x), Math.round(p.y)];
}

function Lines({ points, scale }: { points: Point[]; scale: number }) {
  return (
    <>
      {points.map(([x, y], i) => <circle key={i} cx={x} cy={y} r={6 * scale} fill={COLOURS[i >> 1]} />)}
      {[0, 2].map((i) => points[i + 1] && (
        <line key={i} x1={points[i][0]} y1={points[i][1]} x2={points[i + 1][0]} y2={points[i + 1][1]}
          stroke={COLOURS[i / 2]} strokeWidth={4 * scale} />
      ))}
    </>
  );
}

export default function Calibrate() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const src = `${API}/runs/${id}/frame.jpg`;
  const [size, setSize] = useState<Point | null>(null);
  const [points, setPoints] = useState<Point[]>([]);
  const [distance, setDistance] = useState("25");
  const [error, setError] = useState<string | null>(null);

  function add(event: MouseEvent<SVGSVGElement>) {
    const point = clickPoint(event);
    if (point && points.length < NEEDED) setPoints([...points, point]);
  }

  async function start() {
    try {
      const [a1, a2, b1, b2] = points;
      await postJson(`/runs/${id}/calibrate`, { line_a: [a1, a2], line_b: [b1, b2], distance_m: Number(distance) });
      router.push(`/runs/${id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  }

  return (
    <>
      <h1>Draw the two lines</h1>
      <p>Click both ends of line A across the road, then both ends of line B. Measure the road distance between them.</p>
      <p className="muted">Draw both lines square across the road, 20–30 m apart, where vehicles look large. Choose a stretch where traffic
        moves steadily, away from signals, speed breakers and junctions.</p>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt="" hidden onLoad={(e) => setSize([e.currentTarget.naturalWidth, e.currentTarget.naturalHeight])}
        onError={() => setError("Could not load the first frame.")} />
      {size && (
        <svg className="calibrate" viewBox={`0 0 ${size[0]} ${size[1]}`} onClick={add} role="img"
          aria-label="First video frame. Click to place line ends.">
          <image href={src} width={size[0]} height={size[1]} />
          <Lines points={points} scale={size[0] / 960} />
        </svg>
      )}
      <p className="muted">{points.length} of {NEEDED} points placed</p>
      <button type="button" onClick={() => setPoints(points.slice(0, -1))} disabled={!points.length}>Undo</button>
      <label>Distance between the lines (metres)
        <input type="number" min={5} max={100} step="0.1" value={distance} onChange={(e) => setDistance(e.target.value)} />
      </label>
      <p><button type="button" onClick={start} disabled={points.length < NEEDED}>Measure speeds</button></p>
      {error && <p className="error" role="alert">{error}</p>}
    </>
  );
}
