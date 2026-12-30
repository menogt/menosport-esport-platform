import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { assertSeriesScore } from "./domain/matches";
import { teamInviteFilter } from "./domain/lookups";
import { fail } from "./domain/_shared";

const source = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");
const migrations = new URL("../supabase/migrations/", import.meta.url);

describe("series scores", () => {
  it("accepts the only scores a best-of series can end on", () => {
    expect(() => assertSeriesScore(3, 2, 0)).not.toThrow();
    expect(() => assertSeriesScore(3, 1, 2)).not.toThrow();
    expect(() => assertSeriesScore(5, 3, 2)).not.toThrow();
  });

  it("rejects impossible or unfinished series, and ties", () => {
    expect(() => assertSeriesScore(3, 9, 0)).toThrow(/best of 3/);
    expect(() => assertSeriesScore(3, 1, 0)).toThrow(/must be 2/);
    expect(() => assertSeriesScore(1, 7, 7)).toThrow(/tie/);
  });

  it("lets a single match keep its round score", () => {
    expect(() => assertSeriesScore(1, 13, 7)).not.toThrow();
  });
});

describe("invite lookups", () => {
  it("matches an invited e-mail exactly, so x_y never sees an invite for xay", () => {
    expect(teamInviteFilter({ id: 7, role: "user", email: " New_One@Example.com " })).toBe('invited_user_id.eq.7,invited_email.eq."new_one@example.com"');
  });

  it("keeps filter syntax in an e-mail from widening the query", () => {
    expect(teamInviteFilter({ id: 7, role: "user", email: 'a",id.gt.0,x.eq."b@example.com' })).toBe('invited_user_id.eq.7,invited_email.eq."a\\",id.gt.0,x.eq.\\"b@example.com"');
    expect(teamInviteFilter({ id: 7, role: "user", email: null })).toBe("invited_user_id.eq.7");
  });
});

describe("database errors", () => {
  it("turns raced and dependent writes into messages people can act on", () => {
    expect(() => fail({ message: "duplicate key value", code: "23505" }, "x")).toThrow(/Refresh the page/);
    expect(() => fail({ message: "violates foreign key", code: "23503" }, "x")).toThrow(/still used elsewhere/);
  });
});

describe("direct database access", () => {
  it("leaves no browser write policy open once every migration has run", () => {
    const open = new Set<string>();
    for (const file of readdirSync(migrations).filter(name => name.endsWith(".sql")).sort()) {
      const sql = readFileSync(new URL(file, migrations), "utf8");
      for (const match of sql.matchAll(/^\s*(drop policy if exists|create policy) (\w+) on public\.(\w+)(?: for (\w+))?/gim)) {
        const key = `${match[3]}.${match[2]}`;
        if (match[1].toLowerCase().startsWith("drop")) open.delete(key);
        else if (match[4]?.toLowerCase() !== "select") open.add(key);
      }
    }
    expect([...open]).toEqual([]);
  });

  it("keeps passwords for demo accounts out of the repository", () => {
    expect(source("./seed/data.ts")).not.toMatch(/PASSWORD\s*=/);
    expect(source("../scripts/seed.ts")).not.toMatch(/password:\s*"/);
  });
});
