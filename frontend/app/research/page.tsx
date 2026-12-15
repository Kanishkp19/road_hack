import type { Metadata } from "next";

export const metadata: Metadata = { title: "How accurate is it? · Gati Gawah" };

const PIPELINE = [
  ["Read the video", "Every frame keeps its real time stamp, because phones do not record at a steady rate."],
  ["Find vehicles", "A YOLO26s detector finds cars, two-wheelers, buses, trucks and people; ByteTrack follows each one."],
  ["Time the crossing", "The time each vehicle crosses line A and line B is interpolated between frames. Speed = distance ÷ time."],
  ["Protect privacy", "Faces and number-plate areas are pixelated before any picture is saved. No plate is ever read."],
  ["Summarise", "Mean, 85th percentile with a 90% interval, and share over the limit. Under 50 vehicles is marked indicative."],
];

const RESULTS = [
  ["One car, 21 passes (VS13)", "21 of 21", "0.96", "2.97", "100%"],
  ["City traffic (UTFPR)", "306 of 309", "2.65", "11.4", "90%"],
  ["Motorbikes only (UTFPR)", "9 of 10", "1.48", "3.9", "100%"],
];

const LIMITS = [
  "Night, rain, heavy crowds, occlusion and curved roads are not tested.",
  "Figures above are from the Mac setup. A server without a graphics chip is much slower, and its accuracy is not yet tested.",
  "No test yet with our own tape-measured road; the distance you type is part of the error.",
  "Auto-rickshaws are counted as car or two-wheeler.",
  "At a traffic light, vehicles under 30 km/h read about 4 km/h low.",
  "Plate blurring covers the lower part of each vehicle and can miss. Check pictures before sharing.",
];

const CHECK_METHOD = [
  "Minimum curve radius R = V² / 127(e+f), with f = 0.15 and e = 0.07 (0.10 in hills): IRC:73-1980.",
  "Stopping sight distance from IRC:66-1976, and the set-back each bend needs for it (IRC:73-1980).",
  "Flagging U-turns, merges and crossings near bends, and schools with no crossing within 100 m, are our own screening rules.",
  "Radii come from a hand trace (about 10 to 15% error). Tested on synthetic roads only. Heights are not checked.",
  "Driver simulation: 400 free-flowing drivers, speed through bends capped at 2.5 m/s² cornering, 2.5 s reaction, braking at 0.35 g. Our own assumptions, no queues; not SUMO.",
  "A screening aid, not a road safety audit (IRC:SP:88).",
];

function Table({ head, rows }: { head: string[]; rows: string[][] }) {
  return (
    <div className="scroll">
      <table>
        <thead><tr>{head.map((h) => <th key={h}>{h}</th>)}</tr></thead>
        <tbody>
          {rows.map(([first, ...rest]) => (
            <tr key={first}><th scope="row">{first}</th>{rest.map((cell, i) => <td key={i}>{cell}</td>)}</tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Accuracy() {
  return (
    <>
      <section className="card stack">
        <h2>Accuracy on public test videos</h2>
        <Table head={["Test", "Vehicles measured", "Mean error km/h", "Worst km/h", "Within 5 km/h"]} rows={RESULTS} />
        <p className="muted">VS13 has known cruise-control speeds (35–101 km/h) but no road distance, so the distance was
          set from 2 other passes: it tests detection and timing, not tape measurement. UTFPR has inductive-loop speeds
          (16–62 km/h) and three lanes in daytime.</p>
      </section>
    </>
  );
}

export default function Research() {
  return (
    <>
      <header className="stack">
        <p className="eyebrow">Research and testing</p>
        <h1>What it does, and how far to trust it</h1>
      </header>
      <ol className="steps">{PIPELINE.map(([name, text]) => <li key={name}><strong>{name}</strong>{text}</li>)}</ol>
      <Accuracy />
      <section className="stack">
        <h2>What we have not proven</h2>
        <ul className="bullets">{LIMITS.map((l) => <li key={l}>{l}</li>)}</ul>
      </section>
      <section className="stack">
        <h2>Road check method</h2>
        <ul className="bullets">{CHECK_METHOD.map((l) => <li key={l}>{l}</li>)}</ul>
      </section>
      <p className="small">
        Data: VS13 (Djukanovic, Bulatovic and Cavor, TELFOR 2022); UTFPR vehicle speed dataset (Luvizon, Nassu and
        Minetto). Built with Ultralytics YOLO26 (AGPL-3.0), ByteTrack, OpenCV, YuNet and OpenStreetMap.{" "}
        <a href="https://github.com/Kanishkp19/road_hack">Source code</a>.
      </p>
    </>
  );
}
