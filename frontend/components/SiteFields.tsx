import type { PlaceGuess } from "@/lib/place";

/** Inputs describing a site, optionally prefilled. */
export function SiteFields({ guess }: { guess?: PlaceGuess | null }) {
  return (
    <div className="fields">
      <label>Place name
        <input name="name" required minLength={2} maxLength={120} defaultValue={guess?.name} placeholder="Govt. school gate, Wagholi" />
      </label>
      <label>District<input name="district" maxLength={80} defaultValue={guess?.district} placeholder="Pune" /></label>
      <label>Road type
        <select name="road_type" defaultValue={guess?.road_type}>
          <option value="village">Village road</option>
          <option value="SH">State Highway</option>
          <option value="NH">National Highway</option>
        </select>
      </label>
      <label>What is nearby
        <select name="place_type" defaultValue={guess?.place_type}>
          <option value="school">School</option>
          <option value="market">Market</option>
          <option value="habitation">Homes</option>
          <option value="other">Other</option>
        </select>
      </label>
      <label>Speed limit (km/h)
        <input name="limit_kmh" type="number" min={10} max={120} required defaultValue={guess?.limit_kmh} placeholder="30" />
      </label>
    </div>
  );
}
