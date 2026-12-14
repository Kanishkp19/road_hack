"use client";

import Link from "next/link";
import { Badge } from "@/components/Badge";
import { NewSiteForm } from "@/components/NewSiteForm";
import type { Site } from "@/lib/types";
import { useApi } from "@/lib/useApi";

export default function Home() {
  const { data, error, reload } = useApi<Site[]>("/sites");
  return (
    <>
      <h1>Sites</h1>
      {error && <p className="error" role="alert">{error}</p>}
      {data?.length === 0 && <p className="muted">No sites yet. Add the first one below.</p>}
      <ul>
        {data?.map((site) => (
          <li key={site.id}>
            <Link href={`/sites/${site.id}`}>{site.name}</Link> <Badge score={site.score} />
          </li>
        ))}
      </ul>
      <h2>Add a site</h2>
      <NewSiteForm onCreated={reload} />
    </>
  );
}
