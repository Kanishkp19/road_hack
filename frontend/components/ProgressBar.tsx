/** `done` is 0 to 1, or null while the amount is unknown (queued). */
export function ProgressBar({ title, done, note }: { title: string; done: number | null; note: string }) {
  const percent = done === null ? null : Math.round(done * 100);
  return (
    <div className="card stack" role="status">
      <h2>{title}{percent !== null && ` ${percent}%`}</h2>
      {percent === null ? <div className="progress" /> : <progress max={100} value={percent} />}
      <p className="muted">{note}</p>
    </div>
  );
}
