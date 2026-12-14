"use client";

import { useEffect, useRef, useState } from "react";

export const MAX_SECONDS = 600;
const BITS_PER_SECOND = 4_000_000; // about 300 MB for 10 minutes
const TYPES = ["video/mp4", "video/webm;codecs=vp8", "video/webm"];
const CAMERA: MediaStreamConstraints = {
  audio: false,
  video: { facingMode: "environment", width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } },
};

/** Camera preview and recording; `onVideo` receives the finished file. */
export function useRecorder(onVideo: (file: File) => void) {
  const preview = useRef<HTMLVideoElement>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const [state, setState] = useState<"off" | "ready" | "recording">("off");
  const [seconds, setSeconds] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const release = () => stream.current?.getTracks().forEach((t) => t.stop());
  useEffect(() => release, []);

  useEffect(() => {
    if (state !== "recording") return;
    const timer = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, [state]);
  useEffect(() => { if (seconds >= MAX_SECONDS) recorder.current?.stop(); }, [seconds]);

  async function open() {
    try {
      if (!navigator.mediaDevices) throw new Error("The camera needs a secure (https) address.");
      stream.current = await navigator.mediaDevices.getUserMedia(CAMERA);
      if (preview.current) preview.current.srcObject = stream.current;
      setState("ready");
      setError(null);
    } catch (err) {
      setError(`Could not open the camera: ${err instanceof Error ? err.message : err}. You can choose a video instead.`);
    }
  }

  function start() {
    const type = TYPES.find((t) => MediaRecorder.isTypeSupported(t));
    const chunks: Blob[] = [];
    const next = new MediaRecorder(stream.current!, { mimeType: type, videoBitsPerSecond: BITS_PER_SECOND });
    next.ondataavailable = (e) => chunks.push(e.data);
    next.onstop = () => {
      release();
      setState("off");
      const ext = next.mimeType.startsWith("video/mp4") ? "mp4" : "webm";
      onVideo(new File(chunks, `recording.${ext}`, { type: next.mimeType }));
    };
    recorder.current = next;
    setSeconds(0);
    next.start(1000);
    setState("recording");
  }

  return { preview, state, seconds, error, open, start, stop: () => recorder.current?.stop() };
}
