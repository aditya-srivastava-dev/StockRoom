import type { MovementType, StockBucket } from "@prisma/client";

export const VALID_BUCKETS: readonly StockBucket[] = [
  "AVAILABLE",
  "IN_TRANSIT",
  "ON_HOLD",
  "AT_TAILOR",
] as const;

export const VALID_MOVEMENT_TYPES: readonly MovementType[] = [
  "OPENING_STOCK",
  "PO_RECEIPT",
  "TRANSFER_DISPATCH",
  "TRANSFER_RECEIVE",
  "COUNT_ADJUSTMENT",
  "HOLD_LOCK",
  "HOLD_RELEASE",
  "TAILOR_OUT",
  "TAILOR_IN",
] as const;

export interface CreateMovementInput {
  companyId: string;
  siteId: string;
  variantId: string;
  actorId: string;
  movementType: MovementType;
  bucket?: StockBucket | undefined;
  quantity: number;
  locationId?: string | undefined;
  referenceType?: string | undefined;
  referenceId?: string | undefined;
  tailorName?: string | undefined;
  notes?: string | undefined;
}

export interface MovementRecord {
  id: string;
  companyId: string;
  siteId: string;
  locationId: string | null;
  variantId: string;
  actorId: string;
  movementType: MovementType;
  bucket: StockBucket;
  quantity: number;
  referenceType: string | null;
  referenceId: string | null;
  tailorName: string | null;
  notes: string | null;
  createdAt: Date;
}

export interface MovementFilter {
  companyId?: string | undefined;
  siteId?: string | undefined;
  variantId?: string | undefined;
  bucket?: StockBucket | undefined;
}

export interface StockQuery {
  companyId?: string | undefined;
  siteId?: string | undefined;
  productId?: string | undefined;
  variantId?: string | undefined;
}

export interface StockBalanceRow {
  companyId: string;
  siteId: string;
  variantId: string;
  available: number;
  inTransit: number;
  onHold: number;
  atTailor: number;
  total: number;
}

export interface LedgerStore {
  appendMovement(input: CreateMovementInput & { bucket: StockBucket }): Promise<MovementRecord>;
  listMovements(filter: MovementFilter): Promise<MovementRecord[]>;
  getStockSums(
    query: StockQuery
  ): Promise<
    Array<{
      companyId: string;
      siteId: string;
      variantId: string;
      bucket: StockBucket;
      quantity: number;
    }>
  >;
}

export class LedgerError extends Error {
  public readonly statusCode: number;

  constructor(message: string, statusCode = 400) {
    super(message);
    this.name = "LedgerError";
    this.statusCode = statusCode;
  }
}
