import { DESIGN_SPEEDS } from "@/lib/roadcheck";
import { ROAD_TEXT } from "@/lib/format";
import type { RoadPlan } from "@/lib/types";

export function PlanFields({ plan, set }: { plan: RoadPlan; set: (fields: Partial<RoadPlan>) => void }) {
  return (
    <>
      <div className="fields">
        <label>Plan name
          <input value={plan.name} maxLength={120} placeholder="Bypass near Rampur school"
            onChange={(e) => set({ name: e.target.value })} />
        </label>
        <label>Road type
          <select value={plan.road_type} onChange={(e) => set({ road_type: e.target.value as RoadPlan["road_type"] })}>
            {Object.entries(ROAD_TEXT).map(([key, text]) => <option key={key} value={key}>{text}</option>)}
          </select>
        </label>
        <label>Design speed
          <select value={plan.design_speed_kmh} onChange={(e) => set({ design_speed_kmh: Number(e.target.value) })}>
            {DESIGN_SPEEDS.map((v) => <option key={v} value={v}>{v} km/h</option>)}
          </select>
        </label>
        <label>Terrain
          <select value={plan.terrain} onChange={(e) => set({ terrain: e.target.value as RoadPlan["terrain"] })}>
            <option value="plain_rolling">Plain or rolling</option>
            <option value="hilly">Hilly (not snow-bound)</option>
          </select>
        </label>
        <label>Lanes
          <select value={plan.lanes} onChange={(e) => set({ lanes: e.target.value as RoadPlan["lanes"] })}>
            <option value="two">Two lanes</option>
            <option value="single">Single lane</option>
          </select>
        </label>
      </div>
      <p className="muted">IRC:73-1980 ruling design speeds in plain terrain: National or State Highway 100,
        major district road 80, other district road 65, village road 50 km/h.</p>
    </>
  );
}
