import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import { Score } from "@/components/arena/Score";
import { FX_COLORS, reducedMotion, whenSeen } from "@/fx/motion";
import { fx } from "@/fx/particles";
import { cn } from "@/lib/utils";

export type ClashTeam = { id: number; name: string; logoUrl?: string | null } | null;

/**
 * Both sides of a match, slammed together on a slanted seam. Once there is a
 * winner the seam moves over to give that side the larger half.
 */
export function ClashStage({ home, away, homeScore, awayScore, winnerTeamId, played, live = false, delay = 0, center, className }: {
  home: ClashTeam; away: ClashTeam; homeScore: number; awayScore: number; winnerTeamId: number | null; played: boolean; live?: boolean; delay?: number; center?: ReactNode; className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const winner = winnerTeamId == null ? undefined : winnerTeamId === home?.id ? "home" : winnerTeamId === away?.id ? "away" : undefined;

  useEffect(() => {
    const stage = ref.current;
    if (!stage || reducedMotion()) return;
    let timer = 0;
    const cancel = whenSeen(stage, () => {
      stage.dataset.play = "true";
      timer = window.setTimeout(() => {
        const box = stage.getBoundingClientRect();
        fx.burst(box.left + box.width / 2, box.top + box.height / 2, { colors: [FX_COLORS.ice, FX_COLORS.coral, FX_COLORS.text], power: 0.9, branches: 10, shards: 26 });
      }, delay + 270);
    }, "0px");
    return () => { cancel(); window.clearTimeout(timer); };
  }, [delay]);

  const side = (which: "home" | "away", team: ClashTeam, score: number) => (
    <div className={cn("clash__side", `clash__side--${which}`, !team && "clash__side--open", winner && winner !== which && "clash__side--lost")}>
      <div className="clash__team">
        {team?.logoUrl && <img src={team.logoUrl} alt="" className="clash__logo" />}
        <span className="clash__name">{team?.name ?? "To be decided"}</span>
      </div>
      {team && played && <Score value={score} />}
    </div>
  );

  return (
    <div ref={ref} className={cn("clash", className)} data-winner={winner} data-live={live || undefined} data-play={reducedMotion() ? "true" : "false"} style={{ "--clash-delay": `${delay}ms` } as CSSProperties}>
      {side("home", home, homeScore)}
      {side("away", away, awayScore)}
      <span className="clash__seam" aria-hidden="true" />
      {center && <span className="clash__center">{center}</span>}
    </div>
  );
}
