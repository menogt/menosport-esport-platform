import { gameSlugFor } from "@shared/games";
import { cn } from "@/lib/utils";

/**
 * Original artwork for each game: a diagram of how it is played, drawn from
 * scratch so no publisher art or marks are needed. Inside a `.field-host`, the
 * diagram plays on hover (lanes push, the angle sweeps, the zone closes, the
 * hardpoint rotates).
 */
export function GameField({ game, className }: { game: string | null | undefined; className?: string }) {
  const Diagram = DIAGRAMS[gameSlugFor(game) ?? ""] ?? Rounds;
  return (
    <svg className={cn("gf", className)} viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden="true">
      <Diagram />
    </svg>
  );
}

const DIAGRAMS: Record<string, () => React.JSX.Element> = {
  "mobile-legends": Lanes,
  valorant: Sites,
  "free-fire": Zone,
  "cod-mobile": Hardpoints,
};

/** MOBA: three lanes between two bases, river across the middle. */
function Lanes() {
  const lanes = ["M92 250 V62 H308", "M104 238 L296 62", "M92 250 H308 V62"];
  const turrets = [[92, 190], [92, 126], [152, 62], [236, 62], [150, 196], [250, 104], [164, 250], [244, 250], [308, 190], [308, 122]];
  return (
    <>
      <path d="M60 40 L340 270" strokeWidth={26} opacity={0.14} />
      {lanes.map(d => <path key={d} d={d} strokeWidth={14} opacity={0.22} />)}
      {lanes.map(d => <path key={`p${d}`} className="gf-lane" d={d} strokeWidth={5} pathLength={1} />)}
      {turrets.map(([x, y]) => <rect key={`${x}-${y}`} x={x - 6} y={y - 6} width={12} height={12} fill="var(--game-field)" />)}
      <circle cx={84} cy={256} r={24} fill="currentColor" stroke="none" />
      <circle cx={316} cy={54} r={24} fill="var(--game-field)" strokeWidth={4} />
    </>
  );
}

/** Tactical shooter: walls, two sites, one held angle. */
function Sites() {
  return (
    <>
      <path className="gf-cone" d="M122 222 L262 40 L346 96 Z" fill="currentColor" stroke="none" opacity={0.26} />
      <g fill="currentColor" stroke="none" opacity={0.2}>
        <path d="M40 40h92v34H74v58H40z" /><path d="M170 120h64v52h-64z" /><path d="M40 172h40v88H40z" /><path d="M276 190h84v70H200v-34h76z" />
      </g>
      <rect x={270} y={48} width={78} height={78} strokeWidth={3} strokeDasharray="8 7" />
      <rect x={94} y={92} width={56} height={56} strokeWidth={3} strokeDasharray="8 7" />
      <circle cx={122} cy={222} r={9} fill="currentColor" stroke="none" />
      <path d="M309 74v26M296 87h26" strokeWidth={3} />
    </>
  );
}

/** Battle royale: an island, the drop line, and the closing zone. */
function Zone() {
  return (
    <>
      <path d="M96 78c40-34 92-22 138-34s96 26 108 78-18 92-52 122-104 18-150 14-92-32-98-86 14-60 54-94z" fill="currentColor" stroke="none" opacity={0.18} />
      <path d="M20 262 L384 34" strokeWidth={2} strokeDasharray="10 10" opacity={0.7} />
      <circle className="gf-zone" cx={214} cy={150} r={104} strokeWidth={5} />
      <circle cx={198} cy={168} r={44} strokeWidth={2} strokeDasharray="6 6" />
      <g fill="currentColor" stroke="none"><circle cx={150} cy={196} r={5} /><circle cx={244} cy={120} r={5} /><circle cx={196} cy={164} r={5} /><circle cx={280} cy={186} r={5} /></g>
    </>
  );
}

/** Objective shooter: a mirrored map with a rotating hardpoint. */
function Hardpoints() {
  return (
    <>
      <path d="M60 60h280v190H60z" strokeWidth={3} opacity={0.5} />
      <g fill="currentColor" stroke="none" opacity={0.18}><path d="M96 92h62v24H96z" /><path d="M242 92h62v24h-62z" /><path d="M96 194h62v24H96z" /><path d="M242 194h62v24h-62z" /><path d="M188 60h24v34h-24z" /><path d="M188 216h24v34h-24z" /></g>
      <path d="M92 155 L200 126 L308 155 L200 186 Z" strokeWidth={2} strokeDasharray="7 8" opacity={0.7} />
      {[[74, 137], [182, 108], [290, 137], [182, 168]].map(([x, y], index) => <rect key={x + y} className={cn("gf-point", index === 0 && "gf-point--on")} x={x} y={y} width={36} height={36} fill="currentColor" stroke="none" />)}
    </>
  );
}

/** Any other title: the bracket itself. */
function Rounds() {
  return <path d="M40 60H130V120M40 180H130V120M130 120H220V150M40 240H220V150M220 150H360" strokeWidth={4} opacity={0.6} />;
}
