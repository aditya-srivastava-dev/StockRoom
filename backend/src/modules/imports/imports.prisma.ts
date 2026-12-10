import type { ImportRowStatus, PrismaClient } from "@prisma/client";
import type { ImportJobReport, ImportStore } from "./imports.types.js";

export class PrismaImportStore implements ImportStore {
  constructor(private readonly prisma: PrismaClient) {}

  async createJob(input: {
    companyId: string;
    actorId: string;
    fileName: string;
    fileHash: string;
    cutOffDate: string;
  }): Promise<{ id: string }> {
    const job = await this.prisma.importJob.create({
      data: {
        companyId: input.companyId,
        actorId: input.actorId,
        fileName: input.fileName,
        fileHash: input.fileHash,
        cutOffDate: input.cutOffDate,
        status: "PENDING",
      },
      select: { id: true },
    });
    return job;
  }

  async markJobProcessing(jobId: string): Promise<void> {
    await this.prisma.importJob.update({
      where: { id: jobId },
      data: { status: "PROCESSING" },
    });
  }

  async markJobCompleted(
    jobId: string,
    summary: {
      totalRows: number;
      loadedCount: number;
      correctedCount: number;
      skippedCount: number;
      errorCount: number;
    }
  ): Promise<void> {
    await this.prisma.importJob.update({
      where: { id: jobId },
      data: {
        status: "COMPLETED",
        totalRows: summary.totalRows,
        loadedCount: summary.loadedCount,
        correctedCount: summary.correctedCount,
        skippedCount: summary.skippedCount,
        errorCount: summary.errorCount,
        completedAt: new Date(),
      },
    });
  }

  async markJobFailed(jobId: string, errorMessage: string): Promise<void> {
    await this.prisma.importJob.update({
      where: { id: jobId },
      data: {
        status: "FAILED",
        errorMessage,
        completedAt: new Date(),
      },
    });
  }

  async hasProcessedRowHash(companyId: string, rowHash: string): Promise<boolean> {
    const existing = await this.prisma.movement.findFirst({
      where: {
        companyId,
        referenceType: "OPENING_STOCK_IMPORT",
        referenceId: rowHash,
      },
      select: { id: true },
    });
    return existing !== null;
  }

  async findSiteIdByName(companyId: string, siteName: string): Promise<string | null> {
    const site = await this.prisma.site.findFirst({
      where: {
        companyId,
        name: { equals: siteName, mode: "insensitive" },
      },
      select: { id: true },
    });
    return site?.id ?? null;
  }

  async ensureVariant(input: {
    companyId: string;
    styleCode: string;
    styleName: string;
    colour: string;
    size: string;
  }): Promise<string> {
    const item = await this.prisma.item.upsert({
      where: {
        companyId_styleCode: {
          companyId: input.companyId,
          styleCode: input.styleCode,
        },
      },
      update: {},
      create: {
        companyId: input.companyId,
        styleCode: input.styleCode,
        name: input.styleName,
      },
      select: { id: true },
    });

    const skuCode = `${input.styleCode}-${input.colour.toUpperCase().replace(/\s+/g, "")}-${input.size}`;
    const variant = await this.prisma.itemVariant.upsert({
      where: {
        companyId_itemId_colour_size: {
          companyId: input.companyId,
          itemId: item.id,
          colour: input.colour,
          size: input.size,
        },
      },
      update: {},
      create: {
        companyId: input.companyId,
        itemId: item.id,
        skuCode,
        colour: input.colour,
        size: input.size,
      },
      select: { id: true },
    });

    return variant.id;
  }

  async recordImportRow(input: {
    jobId: string;
    companyId: string;
    rowNumber: number;
    rowHash: string;
    rawJson: Record<string, string>;
    status: ImportRowStatus;
    message: string;
    variantId?: string | undefined;
    siteId?: string | undefined;
    quantity?: number | undefined;
  }): Promise<void> {
    await this.prisma.importRow.create({
      data: {
        jobId: input.jobId,
        companyId: input.companyId,
        rowNumber: input.rowNumber,
        rowHash: input.rowHash,
        rawJson: input.rawJson,
        status: input.status,
        message: input.message,
        variantId: input.variantId ?? null,
        siteId: input.siteId ?? null,
        quantity: input.quantity ?? null,
      },
    });
  }

  async getJobReport(jobId: string): Promise<ImportJobReport | null> {
    const job = await this.prisma.importJob.findUnique({
      where: { id: jobId },
      include: {
        rows: {
          orderBy: { rowNumber: "asc" },
        },
      },
    });

    if (!job) return null;

    return {
      id: job.id,
      companyId: job.companyId,
      actorId: job.actorId,
      fileName: job.fileName,
      fileHash: job.fileHash,
      cutOffDate: job.cutOffDate,
      status: job.status,
      totalRows: job.totalRows,
      loadedCount: job.loadedCount,
      correctedCount: job.correctedCount,
      skippedCount: job.skippedCount,
      errorCount: job.errorCount,
      errorMessage: job.errorMessage,
      createdAt: job.createdAt,
      completedAt: job.completedAt,
      rows: job.rows.map((r) => ({
        rowNumber: r.rowNumber,
        rowHash: r.rowHash,
        status: r.status,
        message: r.message,
        variantId: r.variantId,
        siteId: r.siteId,
        quantity: r.quantity,
        rawJson: r.rawJson as Record<string, string>,
      })),
    };
  }
}
