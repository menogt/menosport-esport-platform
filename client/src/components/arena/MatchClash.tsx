import { Link } from "wouter";
import type { BracketMatchView } from "@/components/BracketView";
import { ClashStage } from "@/components/arena/ClashStage";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";

const when = (value: Date | string) => new Date(value).toLocaleString([], { weekday: "short", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });

/** The pop-up a match in the bracket opens into. */
export function MatchClash({ match, onClose }: { match: BracketMatchView | null; onClose: () => void }) {
  const played = Boolean(match && match.status !== "upcoming");
  const status = !match ? "" : match.status === "completed" ? "Final score" : match.status === "waiting" ? "Waiting for the result to be confirmed" : match.status === "disputed" ? "Under dispute" : match.status === "live" ? "" : match.scheduledAt ? when(match.scheduledAt) : "Not scheduled yet";
  return (
    <Dialog open={Boolean(match)} onOpenChange={open => { if (!open) onClose(); }}>
      {match && (
        <DialogContent className="clash-dialog">
          <DialogTitle className="sr-only">{match.homeTeam?.name ?? "To be decided"} against {match.awayTeam?.name ?? "to be decided"}</DialogTitle>
          <ClashStage home={match.homeTeam} away={match.awayTeam} homeScore={match.homeScore} awayScore={match.awayScore} winnerTeamId={match.status === "completed" ? match.winnerTeamId : null} played={played} live={match.status === "live"} center={played ? null : "vs"} />
          <div className="clash-dialog__foot">
            <DialogDescription className="text-base text-white/80">
              <strong className="font-semibold text-white">{match.roundLabel ?? `Round ${match.round}`}</strong>{match.bestOf && match.bestOf > 1 ? `, best of ${match.bestOf}` : ""}. {match.status === "live" ? <span className="live-tag">Live now</span> : status}
            </DialogDescription>
            <Link href={`/matches/${match.id}`} className="btn btn--main">Open match room</Link>
          </div>
        </DialogContent>
      )}
    </Dialog>
  );
}
