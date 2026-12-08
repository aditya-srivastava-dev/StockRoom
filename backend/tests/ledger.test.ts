import { describe, expect, it } from "vitest";
import request from "supertest";
import { createApp } from "../src/app.js";
import { InMemoryLedgerStore } from "./inMemoryLedgerStore.js";

describe("Stock Movement Ledger API", () => {
  it("creates movements with actor and timestamp and derives stock on hand by summing them", async () => {
    const app = createApp(new InMemoryLedgerStore());

    const m1 = await request(app)
      .post("/api/v1/movements")
      .send({
        companyId: "comp-kashvi",
        siteId: "site-godown",
        variantId: "var-kurti-red-m",
        actorId: "staff-aditya",
        movementType: "OPENING_STOCK",
        bucket: "AVAILABLE",
        quantity: 50,
      });

    expect(m1.status).toBe(201);
    expect(m1.body.data.actorId).toBe("staff-aditya");
    expect(m1.body.data.createdAt).toBeTruthy();
    expect(Number.isNaN(Date.parse(m1.body.data.createdAt))).toBe(false);

    const m2 = await request(app)
      .post("/api/v1/movements")
      .send({
        companyId: "comp-kashvi",
        siteId: "site-godown",
        variantId: "var-kurti-red-m",
        actorId: "staff-punam",
        movementType: "TRANSFER_DISPATCH",
        bucket: "AVAILABLE",
        quantity: -12,
      });

    expect(m2.status).toBe(201);

    const m3 = await request(app)
      .post("/api/v1/movements")
      .send({
        companyId: "comp-kashvi",
        siteId: "site-godown",
        variantId: "var-kurti-red-m",
        actorId: "staff-anosike",
        movementType: "HOLD_LOCK",
        bucket: "ON_HOLD",
        quantity: 4,
      });

    expect(m3.status).toBe(201);

    const stockRes = await request(app)
      .get("/api/v1/stock")
      .query({ companyId: "comp-kashvi", productId: "var-kurti-red-m" });

    expect(stockRes.status).toBe(200);
    expect(stockRes.body.data).toEqual([
      {
        companyId: "comp-kashvi",
        siteId: "site-godown",
        variantId: "var-kurti-red-m",
        available: 38,
        inTransit: 0,
        onHold: 4,
        atTailor: 0,
        total: 42,
      },
    ]);

    const listRes = await request(app)
      .get("/api/v1/movements")
      .query({ companyId: "comp-kashvi" });

    expect(listRes.status).toBe(200);
    expect(listRes.body.data).toHaveLength(3);
    for (const row of listRes.body.data) {
      expect(row.actorId).toBeTruthy();
      expect(row.createdAt).toBeTruthy();
    }
  });

  it("has no update or delete routes for movements (returns an error)", async () => {
    const app = createApp(new InMemoryLedgerStore());

    const created = await request(app)
      .post("/api/v1/movements")
      .send({
        companyId: "comp-kashvi",
        siteId: "site-godown",
        variantId: "var-kurti-red-m",
        actorId: "staff-aditya",
        movementType: "PO_RECEIPT",
        quantity: 10,
      });

    const id = created.body.data.id as string;

    const putRes = await request(app)
      .put(`/api/v1/movements/${id}`)
      .send({ quantity: 999 });
    expect(putRes.status).toBeGreaterThanOrEqual(400);

    const patchRes = await request(app)
      .patch(`/api/v1/movements/${id}`)
      .send({ quantity: 999 });
    expect(patchRes.status).toBeGreaterThanOrEqual(400);

    const delRes = await request(app).delete(`/api/v1/movements/${id}`);
    expect(delRes.status).toBeGreaterThanOrEqual(400);

    const delCollectionRes = await request(app).delete("/api/v1/movements");
    expect(delCollectionRes.status).toBeGreaterThanOrEqual(400);
  });

  it("rejects negative stock and invalid movement payloads", async () => {
    const app = createApp(new InMemoryLedgerStore());

    const zeroQty = await request(app)
      .post("/api/v1/movements")
      .send({
        companyId: "comp-kashvi",
        siteId: "site-godown",
        variantId: "var-kurti-red-m",
        actorId: "staff-aditya",
        movementType: "OPENING_STOCK",
        quantity: 0,
      });
    expect(zeroQty.status).toBe(400);

    const overdraw = await request(app)
      .post("/api/v1/movements")
      .send({
        companyId: "comp-kashvi",
        siteId: "site-godown",
        variantId: "var-kurti-red-m",
        actorId: "staff-aditya",
        movementType: "TRANSFER_DISPATCH",
        quantity: -5,
      });
    expect(overdraw.status).toBe(409);
  });

  it("handles 50 parallel movement entries accurately", async () => {
    const app = createApp(new InMemoryLedgerStore());

    const requests = Array.from({ length: 50 }, (_, idx) =>
      request(app)
        .post("/api/v1/movements")
        .send({
          companyId: "comp-kashvi",
          siteId: "site-godown",
          variantId: "var-kurti-red-m",
          actorId: `staff-${idx}`,
          movementType: "PO_RECEIPT",
          quantity: 2,
        })
    );

    const responses = await Promise.all(requests);
    for (const res of responses) {
      expect(res.status).toBe(201);
    }

    const stockRes = await request(app)
      .get("/api/v1/stock")
      .query({ companyId: "comp-kashvi", variantId: "var-kurti-red-m" });

    expect(stockRes.status).toBe(200);
    expect(stockRes.body.data[0].available).toBe(100);
  });
});
