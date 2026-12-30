import { useState } from "react";

/** A score that rolls over when the number changes, so a live update is noticed. */
export function Score({ value }: { value: number }) {
  const [roll, setRoll] = useState<{ value: number; previous: number | null }>({ value, previous: null });
  if (roll.value !== value) setRoll({ value, previous: roll.value });
  return (
    <span className="score">
      {roll.previous !== null && <span key={`out-${roll.previous}-${value}`} className="score__out" aria-hidden="true">{roll.previous}</span>}
      <span key={`in-${value}`} className={roll.previous === null ? undefined : "score__in"}>{value}</span>
    </span>
  );
}
