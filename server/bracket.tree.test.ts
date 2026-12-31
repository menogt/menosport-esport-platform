import { describe, expect, it } from "vitest";
import { finalTree, isPlainLeftClick, shortTeamName, wonMatch, type TreeMatch } from "../client/src/lib/bracketTree";

const match = (overrides: Partial<TreeMatch> & Pick<TreeMatch, "id">): TreeMatch => ({
  bracket: "winners",
  round: 1,
  position: 1,
  homeTeam: null,
  awayTeam: null,
  homeScore: 0,
  awayScore: 0,
  status: "upcoming",
  winnerTeamId: null,
  ...overrides,
});

describe("finalTree", () => {
  it("returns null before a draw exists and for formats without a final", () => {
    expect(finalTree([])).toBeNull();
    expect(finalTree([match({ id: 1, bracket: "round_robin" }), match({ id: 2, bracket: "swiss" })])).toBeNull();
  });

  it("follows the stored links, even when they disagree with match order", () => {
    const tree = finalTree([
      match({ id: 1, position: 1, nextMatchId: 3, nextMatchSlot: "away" }),
      match({ id: 2, position: 2, nextMatchId: 3, nextMatchSlot: "home" }),
      match({ id: 3, round: 2 }),
    ]);
    expect(tree?.final.id).toBe(3);
    expect(tree?.home?.id).toBe(2);
    expect(tree?.away?.id).toBe(1);
  });

  it("falls back to bracket position when links are missing", () => {
    const tree = finalTree([match({ id: 1, position: 1 }), match({ id: 2, position: 2 }), match({ id: 3, round: 2 })]);
    expect([tree?.home?.id, tree?.away?.id]).toEqual([1, 2]);
  });

  it("uses the first grand final, not the winners final or the bracket reset", () => {
    const tree = finalTree([
      match({ id: 1, round: 2, nextMatchId: 10, nextMatchSlot: "home" }),
      match({ id: 2, bracket: "losers", round: 3, nextMatchId: 10, nextMatchSlot: "away" }),
      match({ id: 11, bracket: "grand_final", round: 2 }),
      match({ id: 10, bracket: "grand_final", round: 1 }),
    ]);
    expect(tree?.final.id).toBe(10);
    expect([tree?.home?.id, tree?.away?.id]).toEqual([1, 2]);
  });

  it("does not invent feeders for an unlinked grand final or a two-team bracket", () => {
    expect(finalTree([match({ id: 1 }), match({ id: 9, bracket: "grand_final" })])).toMatchObject({ home: null, away: null });
    expect(finalTree([match({ id: 1 })])).toMatchObject({ final: { id: 1 }, home: null, away: null });
  });
});

describe("shortTeamName", () => {
  it("drops the game from the end of a team name", () => {
    expect(shortTeamName("Astra Forge Valorant", "VALORANT")).toBe("Astra Forge");
    expect(shortTeamName("Orbit Syndicate MLBB", "MLBB")).toBe("Orbit Syndicate");
  });

  it("keeps names that only contain the game, and names without it", () => {
    expect(shortTeamName("Valorant", "VALORANT")).toBe("Valorant");
    expect(shortTeamName("Hush Protocol", "VALORANT")).toBe("Hush Protocol");
    expect(shortTeamName("Astra Forge Valorant", null)).toBe("Astra Forge Valorant");
  });
});

describe("wonMatch", () => {
  it("lights a wire only for the confirmed winner of a finished match", () => {
    const finished = match({ id: 1, status: "completed", winnerTeamId: 7 });
    expect(wonMatch(finished, 7)).toBe(true);
    expect(wonMatch(finished, 8)).toBe(false);
    expect(wonMatch(finished, null)).toBe(false);
    expect(wonMatch({ ...finished, status: "live" }, 7)).toBe(false);
  });
});

describe("isPlainLeftClick", () => {
  const base = { button: 0, ctrlKey: false, metaKey: false, shiftKey: false, altKey: false };

  it("returns true for an unmodified primary click", () => {
    expect(isPlainLeftClick(base)).toBe(true);
  });

  it("returns false for modified or non-primary clicks so browser navigation works", () => {
    expect(isPlainLeftClick({ ...base, ctrlKey: true })).toBe(false);
    expect(isPlainLeftClick({ ...base, metaKey: true })).toBe(false);
    expect(isPlainLeftClick({ ...base, shiftKey: true })).toBe(false);
    expect(isPlainLeftClick({ ...base, altKey: true })).toBe(false);
    expect(isPlainLeftClick({ ...base, button: 1 })).toBe(false);
  });
});
