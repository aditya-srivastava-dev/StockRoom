import {
  LedgerError,
  VALID_BUCKETS,
  VALID_MOVEMENT_TYPES,
  type CreateMovementInput,
  type LedgerStore,
  type MovementFilter,
  type MovementRecord,
  type StockBalanceRow,
  type StockQuery,
} from "./ledger.types.js";

/**
 * Append-only stock movement ledger service.
 * Every stock change is recorded as an immutable movement; balances are derived by summing movements.
 */
export class LedgerService {
  constructor(private readonly store: LedgerStore) {}

  async recordMovement(input: CreateMovementInput): Promise<MovementRecord> {
    if (!input.companyId?.trim()) {
      throw new LedgerError("companyId is required", 400);
    }
    if (!input.siteId?.trim()) {
      throw new LedgerError("siteId is required", 400);
    }
    if (!input.variantId?.trim()) {
      throw new LedgerError("variantId is required", 400);
    }
    if (!input.actorId?.trim()) {
      throw new LedgerError("actorId is required", 400);
    }
    if (!VALID_MOVEMENT_TYPES.includes(input.movementType)) {
      throw new LedgerError(`Invalid movementType: ${String(input.movementType)}`, 400);
    }

    const bucket = input.bucket ?? "AVAILABLE";
    if (!VALID_BUCKETS.includes(bucket)) {
      throw new LedgerError(`Invalid bucket: ${String(bucket)}`, 400);
    }

    if (!Number.isInteger(input.quantity) || input.quantity === 0) {
      throw new LedgerError("quantity must be a non-zero integer", 400);
    }

    return this.store.appendMovement({
      ...input,
      bucket,
    });
  }

  async listMovements(filter: MovementFilter): Promise<MovementRecord[]> {
    return this.store.listMovements(filter);
  }

  async getStockOnHand(query: StockQuery): Promise<StockBalanceRow[]> {
    const sums = await this.store.getStockSums(query);
    const bySiteAndVariant = new Map<string, StockBalanceRow>();

    for (const row of sums) {
      const key = `${row.companyId}:${row.siteId}:${row.variantId}`;
      let summary = bySiteAndVariant.get(key);
      if (!summary) {
        summary = {
          companyId: row.companyId,
          siteId: row.siteId,
          variantId: row.variantId,
          available: 0,
          inTransit: 0,
          onHold: 0,
          atTailor: 0,
          total: 0,
        };
        bySiteAndVariant.set(key, summary);
      }

      switch (row.bucket) {
        case "AVAILABLE":
          summary.available += row.quantity;
          break;
        case "IN_TRANSIT":
          summary.inTransit += row.quantity;
          break;
        case "ON_HOLD":
          summary.onHold += row.quantity;
          break;
        case "AT_TAILOR":
          summary.atTailor += row.quantity;
          break;
      }
      summary.total =
        summary.available + summary.inTransit + summary.onHold + summary.atTailor;
    }

    return Array.from(bySiteAndVariant.values());
  }
}
