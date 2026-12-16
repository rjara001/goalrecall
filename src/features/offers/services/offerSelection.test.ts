import { describe, expect, it } from "bun:test";
import { JobOffer } from "../../../types/offer";
import {
  canDeleteOffer,
  resolveSelectedOfferAfterDelete,
} from "./offerSelection";

function makeOffer(id: string): JobOffer {
  return {
    id,
    description: `Offer ${id}`,
    status: "saved",
    createdAt: 1000,
    updatedAt: 1000,
  };
}

describe("resolveSelectedOfferAfterDelete", () => {
  it("preserves activeOfferId when a different offer is deleted", () => {
    const offers = [makeOffer("a"), makeOffer("b"), makeOffer("c")];

    const nextId = resolveSelectedOfferAfterDelete({
      deletedOfferId: "b",
      activeOfferId: "a",
      filteredOffers: offers,
      allOffers: offers,
    });

    expect(nextId).toBe("a");
  });

  it("selects the next offer in filteredOffers when the active offer is deleted", () => {
    const offers = [makeOffer("a"), makeOffer("b"), makeOffer("c")];

    const nextId = resolveSelectedOfferAfterDelete({
      deletedOfferId: "b",
      activeOfferId: "b",
      filteredOffers: offers,
      allOffers: offers,
    });

    expect(nextId).toBe("c");
  });

  it("selects the previous offer when the last offer in filteredOffers is deleted", () => {
    const offers = [makeOffer("a"), makeOffer("b"), makeOffer("c")];

    const nextId = resolveSelectedOfferAfterDelete({
      deletedOfferId: "c",
      activeOfferId: "c",
      filteredOffers: offers,
      allOffers: offers,
    });

    expect(nextId).toBe("b");
  });

  it("falls back to remaining allOffers when filteredOffers becomes empty", () => {
    const offerA = makeOffer("a");
    const offerB = makeOffer("b");

    const nextId = resolveSelectedOfferAfterDelete({
      deletedOfferId: "a",
      activeOfferId: "a",
      filteredOffers: [offerA],
      allOffers: [offerA, offerB],
    });

    expect(nextId).toBe("b");
  });

  it("returns empty string when the last remaining offer is deleted", () => {
    const offerA = makeOffer("a");

    const nextId = resolveSelectedOfferAfterDelete({
      deletedOfferId: "a",
      activeOfferId: "a",
      filteredOffers: [offerA],
      allOffers: [offerA],
    });

    expect(nextId).toBe("");
  });
});

describe("canDeleteOffer", () => {
  it("disallows deleting offers in applied (Enviada) status", () => {
    expect(canDeleteOffer({ status: "applied" })).toBe(false);
  });

  it("allows deleting offers in other statuses", () => {
    expect(canDeleteOffer({ status: "saved" })).toBe(true);
    expect(canDeleteOffer({ status: "interviewing" })).toBe(true);
    expect(canDeleteOffer({ status: "advanced" })).toBe(true);
    expect(canDeleteOffer({ status: "rejected" })).toBe(true);
    expect(canDeleteOffer({ status: "archived" })).toBe(true);
  });
});
