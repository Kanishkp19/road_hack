"use client";

import { useEffect, useState, type FormEvent } from "react";
import { LocationPicker } from "@/components/LocationPicker";
import { SiteFields } from "@/components/SiteFields";
import { locate, type Pin } from "@/lib/geo";
import { describePlace, type PlaceGuess } from "@/lib/place";
import { siteBody } from "@/lib/siteForm";

function useAutoPlace() {
  const [pin, setPin] = useState<Pin | null>(null);
  const [guess, setGuess] = useState<PlaceGuess | null>(null);
  const [status, setStatus] = useState("Finding where you are…");

  async function move(next: Pin) {
    setPin(next);
    setStatus("Looking up this road on the map…");
    const found = await describePlace(next);
    setGuess(found);
    setStatus(found.name ? "Filled in from your location. Please check it." : "Could not read the map here. Please fill it in.");
  }

  useEffect(() => {
    locate().then(({ lat, lon }) => move({ lat, lon }), (err: Error) => setStatus(err.message));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return { pin, guess, status, move };
}

export function PlaceStep({ onDone }: { onDone: (site: ReturnType<typeof siteBody>) => void }) {
  const { pin, guess, status, move } = useAutoPlace();

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onDone(siteBody(new FormData(event.currentTarget), pin));
  }

  return (
    <form onSubmit={submit} className="card stack">
      <p className="notice" role="status">{status}</p>
      {/* The key remounts the fields so a new guess replaces the old defaults. */}
      <SiteFields key={JSON.stringify(guess)} guess={guess} />
      {guess && !guess.limitFromMap && (
        <p className="muted">The speed limit is our suggestion. Check the signboard and correct it.</p>
      )}
      <details>
        <summary>Change the map pin</summary>
        <LocationPicker pin={pin} onChange={move} />
      </details>
      <button type="submit" className="big">Upload video</button>
    </form>
  );
}
