import { useEffect, useState } from "react";
import { toast } from "sonner";
import { FX_COLORS, reducedMotion, setCover } from "./motion";
import { setMomentListener, type Moment, type MomentTone } from "./moments";
import { fx } from "./particles";
import { SliceText } from "./SliceText";

const SHOW_MS = 2100;
const COLORS: Record<MomentTone, readonly string[]> = {
  win: [FX_COLORS.apricot, FX_COLORS.text, FX_COLORS.mint],
  join: [FX_COLORS.mint, FX_COLORS.text, FX_COLORS.apricot],
  lock: [FX_COLORS.ice, FX_COLORS.text, FX_COLORS.apricot],
  live: [FX_COLORS.coral, FX_COLORS.text, FX_COLORS.apricot],
  loss: [FX_COLORS.coral, FX_COLORS.text],
};

/** Two slabs slam together, the title locks into place, wires burst out, then the slabs part. */
export function MomentLayer() {
  const [current, setCurrent] = useState<{ key: number; moment: Moment } | null>(null);

  useEffect(() => {
    setMomentListener(moment => {
      if (reducedMotion()) return void toast.success(moment.title, { description: moment.detail });
      setCurrent({ key: Date.now(), moment });
    });
    return () => setMomentListener(null);
  }, []);

  useEffect(() => {
    if (!current) return;
    const close = () => setCurrent(null);
    setCover("moment", true);
    const impact = window.setTimeout(() => fx.burst(window.innerWidth / 2, window.innerHeight / 2, { colors: COLORS[current.moment.tone], power: current.moment.tone === "loss" ? 0.7 : 1.5, branches: 16, shards: current.moment.tone === "loss" ? 14 : 44 }), 230);
    const end = window.setTimeout(close, SHOW_MS);
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    return () => { setCover("moment", false); window.clearTimeout(impact); window.clearTimeout(end); window.removeEventListener("keydown", onKey); };
  }, [current]);

  return (
    <div role="status" aria-live="polite">
      {current && (
        <div key={current.key} className="moment" data-tone={current.moment.tone} onClick={() => setCurrent(null)}>
          <i className="moment__slab moment__slab--top" aria-hidden="true" />
          <i className="moment__slab moment__slab--bottom" aria-hidden="true" />
          <div className="moment__text">
            <p className="moment__title"><SliceText delay={200}>{current.moment.title}</SliceText></p>
            {current.moment.detail && <p className="moment__detail">{current.moment.detail}</p>}
          </div>
        </div>
      )}
    </div>
  );
}
