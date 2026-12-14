"use client";

import { useEffect, useState } from "react";
import { postJson } from "./api";
import type { CheckResult, FeatureKind, LatLon, RoadPlan } from "./types";

export type Mode = "road" | FeatureKind;

interface Saved {
  plan: RoadPlan;
  order: ("road" | "feature")[]; // what each tap added, for Undo
}

const KEY = "gati-roadplan";
const EMPTY: Saved = {
  plan: { name: "", road_type: "SH", design_speed_kmh: 80, terrain: "plain_rolling", lanes: "two", road: [], features: [] },
  order: [],
};

function load(): Saved {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "null") as Saved | null;
    return saved && Array.isArray(saved.plan?.road) && Array.isArray(saved.order) ? saved : EMPTY;
  } catch {
    return EMPTY; // unreadable or blocked storage: start fresh
  }
}

function tapped({ plan, order }: Saved, mode: Mode, at: LatLon): Saved {
  return mode === "road"
    ? { plan: { ...plan, road: [...plan.road, at] }, order: [...order, "road"] }
    : { plan: { ...plan, features: [...plan.features, { kind: mode, at }] }, order: [...order, "feature"] };
}

function undone({ plan, order }: Saved): Saved {
  const last = order.at(-1);
  const next = last === "road" ? { road: plan.road.slice(0, -1) } : { features: plan.features.slice(0, -1) };
  return last ? { plan: { ...plan, ...next }, order: order.slice(0, -1) } : { plan, order };
}

/** The traced plan (autosaved in this browser) and the latest check of it. */
export function useRoadCheck() {
  const [saved, setSaved] = useState<Saved | null>(null);
  const [result, setResult] = useState<CheckResult | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => setSaved(load()), []);
  useEffect(() => {
    try {
      if (saved) localStorage.setItem(KEY, JSON.stringify(saved));
    } catch {
      setNote("This browser will not save the trace; keep this tab open.");
    }
  }, [saved]);

  function change(update: (s: Saved) => Saved) {
    setSaved((s) => update(s ?? EMPTY));
    setResult(null); // any edit makes the last check stale
    setNote(null);
  }

  async function check() {
    setBusy(true);
    setNote(null);
    try {
      setResult(await postJson<CheckResult>("/roadcheck", saved?.plan));
    } catch (err) {
      setNote(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  return {
    ready: saved !== null, plan: (saved ?? EMPTY).plan, result, note, busy, setNote, check,
    set: (fields: Partial<RoadPlan>) => change((s) => ({ ...s, plan: { ...s.plan, ...fields } })),
    tap: (mode: Mode, at: LatLon) => change((s) => tapped(s, mode, at)),
    undo: () => change(undone),
    clear: () => change((s) => ({ plan: { ...s.plan, road: [], features: [] }, order: [] })),
  };
}
