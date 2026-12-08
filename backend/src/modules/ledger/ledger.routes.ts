import { Router } from "express";
import type { MovementType, StockBucket } from "@prisma/client";
import type { LedgerService } from "./ledger.service.js";
import { LedgerError } from "./ledger.types.js";

function queryString(value: unknown): string | undefined {
  return typeof value === "string" && value.trim().length > 0 ? value.trim() : undefined;
}

/**
 * Express router for the append-only movement ledger and stock-on-hand queries.
 * Intentionally exposes NO PUT, PATCH, or DELETE routes for movements.
 */
export function createLedgerRouter(ledgerService: LedgerService): Router {
  const router = Router();

  router.post("/movements", async (req, res, next) => {
    try {
      const body = req.body as Record<string, unknown>;
      const movement = await ledgerService.recordMovement({
        companyId: String(body.companyId ?? ""),
        siteId: String(body.siteId ?? ""),
        variantId: String(body.variantId ?? ""),
        actorId: String(body.actorId ?? ""),
        movementType: body.movementType as MovementType,
        bucket: body.bucket as StockBucket | undefined,
        quantity: Number(body.quantity),
        locationId: typeof body.locationId === "string" ? body.locationId : undefined,
        referenceType: typeof body.referenceType === "string" ? body.referenceType : undefined,
        referenceId: typeof body.referenceId === "string" ? body.referenceId : undefined,
        tailorName: typeof body.tailorName === "string" ? body.tailorName : undefined,
        notes: typeof body.notes === "string" ? body.notes : undefined,
      });

      res.status(201).json({ data: movement });
    } catch (err) {
      if (err instanceof LedgerError) {
        res.status(err.statusCode).json({ error: err.message });
        return;
      }
      next(err);
    }
  });

  router.get("/movements", async (req, res, next) => {
    try {
      const bucket = queryString(req.query.bucket) as StockBucket | undefined;
      const movements = await ledgerService.listMovements({
        companyId: queryString(req.query.companyId),
        siteId: queryString(req.query.siteId),
        variantId: queryString(req.query.variantId),
        bucket,
      });

      res.json({ data: movements });
    } catch (err) {
      next(err);
    }
  });

  router.get("/stock", async (req, res, next) => {
    try {
      const stock = await ledgerService.getStockOnHand({
        companyId: queryString(req.query.companyId),
        siteId: queryString(req.query.siteId),
        productId: queryString(req.query.productId),
        variantId: queryString(req.query.variantId),
      });

      res.json({ data: stock });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
