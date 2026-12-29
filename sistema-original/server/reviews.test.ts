import { describe, expect, it } from "vitest";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";

function createContext(): TrpcContext {
  return {
    user: null,
    adminAuthenticated: false,
    req: { protocol: "https", headers: {} } as TrpcContext["req"],
    res: { clearCookie: () => undefined } as unknown as TrpcContext["res"],
  };
}

describe("reviews", () => {
  it("lists public reviews without requiring login", async () => {
    const result = await appRouter.createCaller(createContext()).reviews.list();
    expect(Array.isArray(result)).toBe(true);
  });

  it("rejects invalid ratings and accepts a rating without comment", async () => {
    const caller = appRouter.createCaller(createContext());
    await expect(caller.reviews.create({ name: "A", rating: 8 })).rejects.toBeTruthy();
    await expect(caller.reviews.create({ name: "Cliente", rating: 5 })).resolves.toMatchObject({ rating: 5, comment: "" });
  });
});

import { mergeSiteReviewsIntoDistribution } from "../shared/reviewStats";

describe("review distribution", () => {
  it("adds new site ratings to the historical base without changing other stars", () => {
    const base = [
      { stars: 5, count: 215 },
      { stars: 4, count: 57 },
      { stars: 3, count: 0 },
      { stars: 2, count: 9 },
      { stars: 1, count: 3 },
    ];
    const result = mergeSiteReviewsIntoDistribution(base, [
      { rating: 5, source: "site" },
      { rating: 4, source: "site" },
      { rating: 1, source: "google" },
    ]);

    expect(result).toEqual([
      { stars: 5, count: 216 },
      { stars: 4, count: 58 },
      { stars: 3, count: 0 },
      { stars: 2, count: 9 },
      { stars: 1, count: 3 },
    ]);
  });
});
