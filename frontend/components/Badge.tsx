import { COLOURS, SCORE_TEXT } from "@/lib/format";
import type { Score } from "@/lib/types";

export function Badge({ score }: { score: Score }) {
  return (
    <span className="badge" style={{ background: COLOURS[score] }}>
      {SCORE_TEXT[score]}
    </span>
  );
}
