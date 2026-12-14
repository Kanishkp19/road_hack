"use client";

import { useParams, useRouter } from "next/navigation";
import { LineMarker } from "@/components/LineMarker";

export default function Calibrate() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  return (
    <>
      <header className="stack">
        <h1>Mark the two lines</h1>
        <p className="muted">Draw both lines square across the road, 20–30 m apart, where vehicles look large. Choose a
          stretch where traffic moves steadily, away from signals, speed breakers and junctions.</p>
      </header>
      <LineMarker runId={id} onStarted={() => router.push(`/runs/${id}`)} />
    </>
  );
}
