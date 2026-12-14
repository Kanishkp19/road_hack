"use client";

import dynamic from "next/dynamic";
import type { Site } from "@/lib/types";
import { useApi } from "@/lib/useApi";

const SiteMap = dynamic(() => import("@/components/SiteMap"), { ssr: false });

export default function MapPage() {
  const { data, error } = useApi<Site[]>("/sites");
  return (
    <>
      <h1>Measured sites</h1>
      {error && <p className="error" role="alert">{error}</p>}
      {data && <SiteMap sites={data} />}
      <p className="muted">
        Green: p85 within the limit. Amber: up to 10 km/h over. Red: more than 10 km/h over. Grey: under 50 vehicles.
      </p>
    </>
  );
}
