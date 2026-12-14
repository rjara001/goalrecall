import { describe, expect, it } from "bun:test";
import { JobOffer } from "../../../types";
import {
  formatOfferCreatedDate,
  getOfferCreatedTimestamp,
  sortOffersByCreatedAt,
} from "./offerSorting";

function makeOffer(
  id: string,
  createdAt: number,
  updatedAt = createdAt
): JobOffer {
  return {
    id,
    description: `Offer ${id}`,
    status: "saved",
    createdAt,
    updatedAt,
  };
}

describe("offerSorting", () => {
  it("sorts offers newest first by default without mutating input", () => {
    const input = [
      makeOffer("offer-old", 1000),
      makeOffer("offer-new", 3000),
      makeOffer("offer-mid", 2000),
    ];

    const sorted = sortOffersByCreatedAt(input, "newest");

    expect(sorted.map((o) => o.id)).toEqual([
      "offer-new",
      "offer-mid",
      "offer-old",
    ]);
    expect(input.map((o) => o.id)).toEqual([
      "offer-old",
      "offer-new",
      "offer-mid",
    ]);
  });

  it("sorts offers oldest first when order is 'oldest'", () => {
    const input = [
      makeOffer("offer-new", 3000),
      makeOffer("offer-old", 1000),
      makeOffer("offer-mid", 2000),
    ];

    const sorted = sortOffersByCreatedAt(input, "oldest");

    expect(sorted.map((o) => o.id)).toEqual([
      "offer-old",
      "offer-mid",
      "offer-new",
    ]);
  });

  it("falls back safely to updatedAt or 0 when createdAt is missing or invalid", () => {
    const legacy = {
      id: "legacy",
      description: "Legacy",
      status: "saved",
      createdAt: Number.NaN,
      updatedAt: 2500,
    } as JobOffer;
    const empty = {
      id: "empty",
      description: "Empty",
      status: "saved",
    } as unknown as JobOffer;
    const regular = makeOffer("regular", 1500);

    expect(getOfferCreatedTimestamp(legacy)).toBe(2500);
    expect(getOfferCreatedTimestamp(empty)).toBe(0);

    const sorted = sortOffersByCreatedAt([empty, regular, legacy], "newest");
    expect(sorted.map((o) => o.id)).toEqual(["legacy", "regular", "empty"]);
  });

  it("breaks ties by updatedAt and then id deterministically", () => {
    const a = makeOffer("offer-b", 2000, 2100);
    const b = makeOffer("offer-a", 2000, 2100);
    const c = makeOffer("offer-c", 2000, 2500);

    const newest = sortOffersByCreatedAt([a, b, c], "newest");
    expect(newest.map((o) => o.id)).toEqual(["offer-c", "offer-a", "offer-b"]);

    const oldest = sortOffersByCreatedAt([a, b, c], "oldest");
    expect(oldest.map((o) => o.id)).toEqual(["offer-a", "offer-b", "offer-c"]);
  });

  it("formats valid creation dates and returns null for invalid timestamps", () => {
    expect(formatOfferCreatedDate(undefined, "es")).toBeNull();
    expect(formatOfferCreatedDate(0, "es")).toBeNull();
    expect(formatOfferCreatedDate(Date.UTC(2026, 11, 14, 12, 0, 0), "en")).toContain(
      "2026"
    );
  });
});
