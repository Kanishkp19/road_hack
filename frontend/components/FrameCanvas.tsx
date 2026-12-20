"use client";

import { useState, type MouseEvent } from "react";

export type Point = [number, number];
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
      {[0, 2].map((i) => points[i + 1] && (
        <line key={i} x1={points[i][0]} y1={points[i][1]} x2={points[i + 1][0]} y2={points[i + 1][1]}
          stroke={COLOURS[i / 2]} strokeWidth={4 * scale} />
      ))}
      {points.map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r={6 * scale} fill={COLOURS[i >> 1]} stroke="#fff" strokeWidth={2 * scale} />
      ))}
    </>
  );
}

interface Props {
  src: string;
  points: Point[];
  onAdd: (point: Point) => void;
  onError: (message: string) => void;
}

export function FrameCanvas({ src, points, onAdd, onError }: Props) {
  const [size, setSize] = useState<Point | null>(null);
  const measure = (img: HTMLImageElement) => setSize([img.naturalWidth, img.naturalHeight]);
  return (
    <div>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt="" hidden onLoad={(e) => measure(e.currentTarget)}
        // The image can finish loading before React attaches onLoad (page reload), so check it on mount too.
        ref={(img) => { if (img?.complete && img.naturalWidth && !size) measure(img); }}
        onError={() => onError("Could not load the first frame. The raw video may already be deleted.")} />
      {!size && <p className="empty">Loading the first frame…</p>}
      {size && (
        <svg className="calibrate" viewBox={`0 0 ${size[0]} ${size[1]}`} role="img"
          aria-label="First video frame. Click to place line ends."
          onClick={(e) => { const p = clickPoint(e); if (p) onAdd(p); }}>
          <image href={src} width={size[0]} height={size[1]} />
          <Lines points={points} scale={size[0] / 960} />
        </svg>
      )}
    </div>
  );
}
