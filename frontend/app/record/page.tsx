"use client";

import { useState } from "react";
import { LineMarker } from "@/components/LineMarker";
import { PlaceStep } from "@/components/PlaceStep";
import { ProgressBar } from "@/components/ProgressBar";
import { Recorder } from "@/components/Recorder";
import { ReportStep } from "@/components/ReportStep";
import { postJson, upload } from "@/lib/api";
import type { siteBody } from "@/lib/siteForm";
import type { Run, Site } from "@/lib/types";

const STEPS = ["Record", "Place", "Mark lines", "Send"];
type Step = 0 | 1 | 2 | 3;

function useCapture() {
  const [step, setStep] = useState<Step>(0);
  const [video, setVideo] = useState<File | null>(null);
  const [runId, setRunId] = useState<number | null>(null);
  const [sent, setSent] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [siteId, setSiteId] = useState<number | null>(null);

  async function send(details: ReturnType<typeof siteBody>) {
    setError(null);
    setSent(0);
    try {
      // Reuse the site on a retry so a failed upload does not create duplicates.
      const id = siteId ?? (await postJson<Site>("/sites", details)).id;
      setSiteId(id);
      const body = new FormData();
      body.append("video", video!);
      body.append("label", "before");
      setRunId((await upload<Run>(`/sites/${id}/runs`, body, setSent)).id);
      setStep(2);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
    setSent(null);
  }

  const take = (file: File) => { setVideo(file); setError(null); setStep(1); };
  return { step, setStep, runId, sent, error, take, send };
}

export default function RecordPage() {
  const c = useCapture();
  return (
    <>
      <header className="stack">
        <h1>Report a speeding road</h1>
        <ol className="stepper">
          {STEPS.map((name, i) => <li key={name} aria-current={i === c.step ? "step" : undefined}>{name}</li>)}
        </ol>
      </header>
      {c.error && (
        <p className="notice" role="alert">
          {c.error} <button type="button" className="secondary" onClick={() => c.setStep(0)}>Record again</button>
        </p>
      )}
      {c.step === 0 && <Recorder onVideo={c.take} />}
      {c.step === 1 && (c.sent === null ? <PlaceStep onDone={c.send} /> : (
        <ProgressBar title={c.sent < 1 ? "Uploading" : "Checking the video"} done={c.sent < 1 ? c.sent : null}
          note="Keep this page open until the upload finishes." />
      ))}
      {c.step === 2 && c.runId && <LineMarker runId={c.runId} onStarted={() => c.setStep(3)} />}
      {c.step === 3 && c.runId && <ReportStep runId={c.runId} />}
    </>
  );
}
