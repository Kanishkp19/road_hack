"use client";

import { MAX_SECONDS, useRecorder } from "@/components/useRecorder";

const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

export function Recorder({ onVideo }: { onVideo: (file: File) => void }) {
  const r = useRecorder(onVideo);
  return (
    <div className="stack">
      <video ref={r.preview} className="viewfinder" autoPlay muted playsInline hidden={r.state === "off"} />
      {r.state === "off" && <button type="button" className="big" onClick={r.open}>Open camera</button>}
      {r.state === "ready" && <button type="button" className="big record" onClick={r.start}>Start recording</button>}
      {r.state === "recording" && (
        <button type="button" className="big" onClick={r.stop}>Stop · {clock(r.seconds)} of {clock(MAX_SECONDS)}</button>
      )}
      {r.error && <p className="error" role="alert">{r.error}</p>}
      <p className="muted">Hold the phone sideways and completely still, off the road, with the whole crossing stretch in view.</p>
      {r.state !== "recording" && (
        <label>Or choose a video you already have
          <input type="file" accept="video/*,.mp4,.mov,.m4v,.webm"
            onChange={(e) => { const file = e.target.files?.[0]; if (file) onVideo(file); }} />
        </label>
      )}
    </div>
  );
}
