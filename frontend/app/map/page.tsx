"use client";

import dynamic from "next/dynamic";
import { SiteList } from "@/components/SiteList";
import { COLOURS } from "@/lib/format";
import type { Score, Site } from "@/lib/types";
import { useApi } from "@/lib/useApi";

const SiteMap = dynamic(() => import("@/components/SiteMap"), { ssr: false });

const LEGEND: [Score, string][] = [
  ["green", "p85 within the limit"],
  ["yellow", "up to 10 km/h over"],
  ["red", "more than 10 km/h over"],
  ["grey", "under 50 vehicles"],
];

export default function MapPage() {
  const { data, error } = useApi<Site[]>("/sites");
  const unpinned = data?.filter((s) => s.lat === null || s.lon === null) ?? [];
  return (
    <>
      <header className="stack">
        <h1>Speed zones</h1>
        <p className="muted">Each zone marks about 200 m around a measured spot, coloured by its latest video. Tap a pin for the findings.</p>
        <ul className="legend">
          {LEGEND.map(([score, text]) => (
            <li key={score}><span className="dot" style={{ background: COLOURS[score] }} />{text}</li>
          ))}
        </ul>
      </header>
      {error && <p className="error" role="alert">{error}</p>}
      {data && <SiteMap sites={data} />}
      {unpinned.length > 0 && (
        <section className="stack">
          <h2>Not on the map yet</h2>
          <p className="muted">Open a site and set its location.</p>
          <SiteList sites={unpinned} />
        </section>
      )}
    </>
  );
}
