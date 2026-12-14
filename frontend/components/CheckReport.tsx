"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { PrintButton } from "@/components/PrintButton";
import { postJson } from "@/lib/api";
import { COLOURS } from "@/lib/format";
import { km, RULE_TEXT, SEVERITY_SCORE, SEVERITY_TEXT, STATUS_SCORE, STATUS_TEXT } from "@/lib/roadcheck";
import type { Bend, CheckResult, Finding, LatLon, RoadPlan, Site } from "@/lib/types";

const NAME_LIMIT = 120;
type Measure = (what: string, chainage: number, at: LatLon, school?: boolean) => void;

/** Create a normal site at a flagged spot and open it. */
function useMeasure(plan: RoadPlan) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const measure: Measure = async (what, chainage, [lat, lon], school) => {
    setBusy(true);
    setError(null);
    try {
      const site = await postJson<Site>("/sites", {
        name: `${plan.name.trim()}: ${what} at km ${km(chainage)}`.slice(0, NAME_LIMIT),
        lat, lon, road_type: plan.road_type, place_type: school ? "school" : "other", limit_kmh: plan.design_speed_kmh,
      });
      router.push(`/sites/${site.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setBusy(false);
    }
  };
  return { measure, error, busy };
}

function MeasureButton({ busy, onClick }: { busy: boolean; onClick: () => void }) {
  return <button type="button" className="secondary no-print" disabled={busy} onClick={onClick}>Measure here after opening</button>;
}

const tag = (score: keyof typeof COLOURS, text: string) => (
  <span className="badge" style={{ background: COLOURS[score] }}>{text}</span>
);

function Tiles({ result }: { result: CheckResult }) {
  const count = (rule: Finding["rule"]) => result.findings.filter((f) => f.rule === rule).length;
  const tiles: [string, number][] = [
    ["Bends found", result.bends.length],
    ["Bends too sharp", result.bends.filter((b) => b.status === "fail").length],
    ["Conflict points near bends", count("conflict_near_bend")],
    ["Schools without a crossing", count("school_no_crossing")],
  ];
  return (
    <div className="tiles">
      {tiles.map(([name, n]) => (
        <div key={name}><span className="eyebrow">{name}</span><span className="figure">{n}</span></div>
      ))}
    </div>
  );
}

function BendRow({ bend: b, need, measure, busy }: { bend: Bend; need: number; measure: Measure; busy: boolean }) {
  const middle = (b.start_m + b.end_m) / 2;
  return (
    <tr>
      <th scope="row">{b.id}</th>
      <td>{km(b.start_m)}</td>
      <td>{Math.round(b.deflection_deg)}°</td>
      <td>{Math.round(b.radius_m)} m</td>
      <td>{Math.round(need)} m</td>
      <td>{tag(STATUS_SCORE[b.status], STATUS_TEXT[b.status])}</td>
      <td>{b.safe_speed_kmh} km/h</td>
      <td>{b.setback_m} m{b.setback_exact ? "" : " *"}</td>
      <td className="no-print">
        <MeasureButton busy={busy} onClick={() => measure(`bend ${b.id}`, middle, b.path[Math.floor(b.path.length / 2)])} />
      </td>
    </tr>
  );
}

function BendTable({ result, measure, busy }: { result: CheckResult; measure: Measure; busy: boolean }) {
  if (!result.bends.length) return <p className="muted">No bends sharper than 600 m radius found.</p>;
  return (
    <>
      <div className="scroll">
        <table>
          <thead><tr>
            {["Bend", "From km", "Turns", "Radius", "Needed", "Status", "Safe speed", "Set-back"].map((h) => <th key={h}>{h}</th>)}
            <th className="no-print"></th>
          </tr></thead>
          <tbody>
            {result.bends.map((b) => <BendRow key={b.id} bend={b} need={result.design.r_min_m} measure={measure} busy={busy} />)}
          </tbody>
        </table>
      </div>
      <p className="small">Set-back: keep the inside of the bend clear of walls, trees, tall crops and buildings for this
        distance from the centre line. * The sight line runs past the bend, so this over-estimates the clearance.</p>
    </>
  );
}

function Findings({ findings, measure, busy }: { findings: Finding[]; measure: Measure; busy: boolean }) {
  if (!findings.length) return <p>No findings from these four checks. That does not make the layout safe.</p>;
  return (
    <ol className="list">
      {findings.map((f, i) => (
        <li key={i} className="finding stack">
          <div className="row">
            {tag(SEVERITY_SCORE[f.severity], SEVERITY_TEXT[f.severity])}
            <strong>km {km(f.where.chainage_m)}</strong>
            <span className="muted">{f.where.lat}, {f.where.lon}</span>
          </div>
          <p>{f.why}</p>
          <p><strong>Change:</strong> {f.change}</p>
          <p className="small">Basis: {f.basis}</p>
          <div>
            <MeasureButton busy={busy} onClick={() => measure(RULE_TEXT[f.rule], f.where.chainage_m,
              [f.where.lat, f.where.lon], f.rule === "school_no_crossing")} />
          </div>
        </li>
      ))}
    </ol>
  );
}

function Method({ result }: { result: CheckResult }) {
  return (
    <>
      <p><strong>{result.disclaimer}</strong></p>
      <p className="small">Radii are estimated from a hand trace (about 10 to 15% error); check borderline bends against
        the design drawing. Minimum radius R = V² / 127(e+f) (IRC:73-1980 para 9.4.1). Stopping sight distance from
        IRC:66-1976 Table 1 (same as IRC:73-1980 Table 11), for eye height 1.2 m and object height 0.15 m; published
        design values are used. Set-back per IRC:73-1980 para 9.7.2. IRC:73-2023 exists and has not been checked.
        Conflict and school rules are our own screening heuristics. Heights, summits and gradients are not checked.
        Map data © OpenStreetMap contributors.</p>
    </>
  );
}

export function CheckReport({ plan, result }: { plan: RoadPlan; result: CheckResult }) {
  const { measure, error, busy } = useMeasure(plan);
  const d = result.design;
  return (
    <section className="stack">
      <div className="row between no-print"><h2>4. Result</h2><PrintButton /></div>
      {error && <p className="error no-print" role="alert">{error}</p>}
      <article className="card sheet report">
        <h2>Road check: {plan.name}</h2>
        <p>{new Date().toLocaleDateString("en-IN", { dateStyle: "medium" })} · design speed {d.speed_kmh} km/h ·{" "}
          {plan.terrain === "hilly" ? "hilly" : "plain or rolling"} · {plan.lanes === "two" ? "two lanes" : "single lane"} ·
          stopping sight distance {d.ssd_m} m · minimum radius {Math.round(d.r_min_m)} m · length {km(result.length_m)} km</p>
        <Tiles result={result} />
        {result.warnings.map((w) => <p key={w} className="notice">{w}</p>)}
        <h3>Bends</h3>
        <BendTable result={result} measure={measure} busy={busy} />
        <h3>Findings</h3>
        <Findings findings={result.findings} measure={measure} busy={busy} />
        <Method result={result} />
      </article>
    </section>
  );
}
