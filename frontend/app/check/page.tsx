"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import { CheckReport } from "@/components/CheckReport";
import { LocationPicker } from "@/components/LocationPicker";
import { PlanFields } from "@/components/PlanFields";
import type { Pin } from "@/lib/geo";
import { FEATURE_TEXT } from "@/lib/roadcheck";
import { useRoadCheck, type Mode } from "@/lib/useRoadCheck";

const TraceMap = dynamic(() => import("@/components/TraceMap"), { ssr: false, loading: () => <div className="map" /> });
const MODES: [Mode, string][] = [["road", "Road"], ...(Object.entries(FEATURE_TEXT) as [Mode, string][])];

export default function CheckPage() {
  const road = useRoadCheck();
  const [pin, setPin] = useState<Pin | null>(null);
  const [mode, setMode] = useState<Mode>("road");
  const empty = !road.plan.road.length && !road.plan.features.length;
  const missing = road.plan.name.trim().length < 2 ? "Name the plan to check it."
    : road.plan.road.length < 2 ? "Trace at least two road points to check it." : null;

  return (
    <>
      <section className="stack no-print">
        <h1>Check a planned road</h1>
        <p className="muted">Trace a road before it opens. Bends too sharp for the design speed, U-turns, merges and
          crossings hidden on a bend, and schools without a crossing are flagged. A screening aid, not a road safety audit.</p>
        <h2>1. Find the area</h2>
        <LocationPicker pin={pin} onChange={setPin} />
      </section>
      <section className="stack no-print">
        <h2>2. Describe the plan</h2>
        <PlanFields plan={road.plan} set={road.set} />
      </section>
      <section className="stack no-print">
        <h2>3. Trace it</h2>
        <p className="muted">Tap along the centre line. On bends, add a point every 10 to 20 m. Then pick a type and
          tap to mark U-turns, merges, crossings and schools.</p>
        <div className="row" role="group" aria-label="What a tap adds">
          {MODES.map(([key, name]) => (
            <button key={key} type="button" className={mode === key ? "" : "secondary"} aria-pressed={mode === key}
              onClick={() => setMode(key)}>{name}</button>
          ))}
          <button type="button" className="secondary" onClick={road.undo} disabled={empty}>Undo</button>
          <button type="button" className="secondary" disabled={empty}
            onClick={() => { if (window.confirm("Clear the whole trace?")) road.clear(); }}>Clear</button>
        </div>
        {road.ready && <TraceMap plan={road.plan} pin={pin} result={road.result} onTap={(at) => road.tap(mode, at)} />}
        <p className="muted">{road.plan.road.length} road points, {road.plan.features.length} marked points.</p>
        <div className="row">
          <button type="button" className="big" onClick={road.check} disabled={road.busy || missing !== null}>
            {road.busy ? "Checking…" : "Check this plan"}
          </button>
          {missing && <span className="muted">{missing}</span>}
        </div>
        {road.note && <p className="error" role="alert">{road.note}</p>}
      </section>
      {road.result && <CheckReport plan={road.plan} result={road.result} />}
    </>
  );
}
