export type MomentTone = "win" | "join" | "lock" | "live" | "loss";
export type Moment = {
  /** win: a result or an order. join: people coming together. lock: a slot taken. live: a match starting. loss: a defeat. */
  tone: MomentTone;
  title: string;
  detail?: string;
};

type Listener = (moment: Moment) => void;
let listener: Listener | null = null;

export const setMomentListener = (next: Listener | null) => { listener = next; };

/** Plays a full-screen moment. For rare, earned events only: everyday saves stay as toasts. */
export const celebrate = (moment: Moment) => listener?.(moment);
