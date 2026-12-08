import { randomUUID } from "node:crypto";
import type { StockBucket } from "@prisma/client";
import {
  LedgerError,
  type CreateMovementInput,
  type LedgerStore,
  type MovementFilter,
  type MovementRecord,
  type StockQuery,
} from "../src/modules/ledger/ledger.types.js";

/**
 * In-memory LedgerStore for automated tests when PostgreSQL is not running.
 * Mirrors PrismaLedgerStore's append-only semantics and negative-stock guard.
 */
export class InMemoryLedgerStore implements LedgerStore {
  private readonly rows: MovementRecord[] = [];
  private readonly locks = new Map<string, Promise<void>>();

  async appendMovement(
    input: CreateMovementInput & { bucket: StockBucket }
  ): Promise<MovementRecord> {
    const lockKey = `${input.companyId}:${input.siteId}:${input.variantId}:${input.bucket}`;
    const prev = this.locks.get(lockKey) ?? Promise.resolve();

    let release!: () => void;
    const next = new Promise<void>((resolve) => {
      release = resolve;
    });
    this.locks.set(lockKey, next);

    await prev;
    try {
      if (input.quantity < 0) {
        const currentBalance = this.rows
          .filter(
            (r) =>
              r.companyId === input.companyId &&
              r.siteId === input.siteId &&
              r.variantId === input.variantId &&
              r.bucket === input.bucket
          )
          .reduce((sum, r) => sum + r.quantity, 0);

        if (currentBalance + input.quantity < 0) {
          throw new LedgerError(
            `Insufficient ${input.bucket} stock: current balance is ${currentBalance}, requested ${input.quantity}`,
            409
          );
        }
      }

      const record: MovementRecord = {
        id: randomUUID(),
        companyId: input.companyId,
        siteId: input.siteId,
        locationId: input.locationId ?? null,
        variantId: input.variantId,
        actorId: input.actorId,
        movementType: input.movementType,
        bucket: input.bucket,
        quantity: input.quantity,
        referenceType: input.referenceType ?? null,
        referenceId: input.referenceId ?? null,
        tailorName: input.tailorName ?? null,
        notes: input.notes ?? null,
        createdAt: new Date(),
      };

      this.rows.push(record);
      return record;
    } finally {
      release();
    }
  }

  async listMovements(filter: MovementFilter): Promise<MovementRecord[]> {
    return this.rows.filter((r) => {
      if (filter.companyId && r.companyId !== filter.companyId) return false;
      if (filter.siteId && r.siteId !== filter.siteId) return false;
      if (filter.variantId && r.variantId !== filter.variantId) return false;
      if (filter.bucket && r.bucket !== filter.bucket) return false;
      return true;
    });
  }

  async getStockSums(query: StockQuery): Promise<
    Array<{
      companyId: string;
      siteId: string;
      variantId: string;
      bucket: StockBucket;
      quantity: number;
    }>
  > {
    const sums = new Map<
      string,
      {
        companyId: string;
        siteId: string;
        variantId: string;
        bucket: StockBucket;
        quantity: number;
      }
    >();

    for (const r of this.rows) {
      if (query.companyId && r.companyId !== query.companyId) continue;
      if (query.siteId && r.siteId !== query.siteId) continue;
      if (query.variantId && r.variantId !== query.variantId) continue;
      if (query.productId && r.variantId !== query.productId) continue;

      const key = `${r.companyId}:${r.siteId}:${r.variantId}:${r.bucket}`;
      const existing = sums.get(key);
      if (existing) {
        existing.quantity += r.quantity;
      } else {
        sums.set(key, {
          companyId: r.companyId,
          siteId: r.siteId,
          variantId: r.variantId,
          bucket: r.bucket,
          quantity: r.quantity,
        });
      }
    }

    return Array.from(sums.values());
  }
}
