import Link from "next/link";
import type { CSSProperties } from "react";
import { Badge } from "@/components/Badge";
import { COLOURS, value } from "@/lib/format";
import type { Site } from "@/lib/types";

export function SiteList({ sites }: { sites: Site[] }) {
  if (!sites.length) return <p className="empty">No sites yet. Add the road you want measured.</p>;
  return (
    <ul className="list">
      {sites.map((site) => (
        <li key={site.id}>
          <Link href={`/sites/${site.id}`} className="item" style={{ "--mark": COLOURS[site.score] } as CSSProperties}>
            <span>
              <strong>{site.name}</strong>
              <span className="muted">{site.district || "District not set"} · limit {site.limit_kmh} km/h</span>
            </span>
            <span className="row">
              {site.latest?.stats?.overall.p85 !== undefined && (
                <span className="figure">{value(site.latest.stats.overall.p85)}<small>km/h p85</small></span>
              )}
              <Badge score={site.score} />
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
