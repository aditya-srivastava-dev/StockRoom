import type { Prisma, PrismaClient, StockBucket } from "@prisma/client";
import {
  LedgerError,
  type CreateMovementInput,
  type LedgerStore,
  type MovementFilter,
  type MovementRecord,
  type StockQuery,
} from "./ledger.types.js";

/**
 * PostgreSQL-backed append-only movement store using Prisma ACID transactions
 * and per-(company, site, variant, bucket) advisory locks.
 */
export class PrismaLedgerStore implements LedgerStore {
  constructor(private readonly prisma: PrismaClient) {}

  async appendMovement(
    input: CreateMovementInput & { bucket: StockBucket }
  ): Promise<MovementRecord> {
    return this.prisma.$transaction(async (tx) => {
      const lockKey = `${input.companyId}:${input.siteId}:${input.variantId}:${input.bucket}`;
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${lockKey}))`;

      if (input.quantity < 0) {
        const agg = await tx.movement.aggregate({
          where: {
            companyId: input.companyId,
            siteId: input.siteId,
            variantId: input.variantId,
            bucket: input.bucket,
          },
          _sum: { quantity: true },
        });
        const currentBalance = agg._sum.quantity ?? 0;
        if (currentBalance + input.quantity < 0) {
          throw new LedgerError(
            `Insufficient ${input.bucket} stock: current balance is ${currentBalance}, requested ${input.quantity}`,
            409
          );
        }
      }

      return tx.movement.create({
        data: {
          companyId: input.companyId,
          siteId: input.siteId,
          variantId: input.variantId,
          actorId: input.actorId,
          movementType: input.movementType,
          bucket: input.bucket,
          quantity: input.quantity,
          locationId: input.locationId ?? null,
          referenceType: input.referenceType ?? null,
          referenceId: input.referenceId ?? null,
          tailorName: input.tailorName ?? null,
          notes: input.notes ?? null,
        },
      });
    });
  }

  async listMovements(filter: MovementFilter): Promise<MovementRecord[]> {
    const where: Prisma.MovementWhereInput = {};
    if (filter.companyId) where.companyId = filter.companyId;
    if (filter.siteId) where.siteId = filter.siteId;
    if (filter.variantId) where.variantId = filter.variantId;
    if (filter.bucket) where.bucket = filter.bucket;

    return this.prisma.movement.findMany({
      where,
      orderBy: { createdAt: "asc" },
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
    const where: Prisma.MovementWhereInput = {};
    if (query.companyId) where.companyId = query.companyId;
    if (query.siteId) where.siteId = query.siteId;

    if (query.variantId) {
      where.variantId = query.variantId;
    } else if (query.productId) {
      where.OR = [
        { variantId: query.productId },
        { variant: { itemId: query.productId } },
      ];
    }

    const grouped = await this.prisma.movement.groupBy({
      by: ["companyId", "siteId", "variantId", "bucket"],
      where,
      _sum: { quantity: true },
    });

    return grouped.map((row) => ({
      companyId: row.companyId,
      siteId: row.siteId,
      variantId: row.variantId,
      bucket: row.bucket,
      quantity: row._sum.quantity ?? 0,
    }));
  }
}
