import { randomUUID } from "node:crypto";
import type { ImportRowStatus } from "@prisma/client";
import type {
  ImportJobReport,
  ImportRowReportItem,
  ImportStore,
} from "../src/modules/imports/imports.types.js";

export class InMemoryImportStore implements ImportStore {
  private readonly jobs = new Map<string, ImportJobReport>();
  private readonly sites = new Map<string, string>();
  private readonly variants = new Map<string, string>();
  private readonly processedHashes = new Set<string>();

  constructor(seedSites: Array<{ companyId: string; id: string; name: string }>) {
    for (const s of seedSites) {
      this.sites.set(`${s.companyId}:${s.name.toLowerCase()}`, s.id);
    }
  }

  async createJob(input: {
    companyId: string;
    actorId: string;
    fileName: string;
    fileHash: string;
    cutOffDate: string;
  }): Promise<{ id: string }> {
    const id = randomUUID();
    this.jobs.set(id, {
      id,
      companyId: input.companyId,
      actorId: input.actorId,
      fileName: input.fileName,
      fileHash: input.fileHash,
      cutOffDate: input.cutOffDate,
      status: "PENDING",
      totalRows: 0,
      loadedCount: 0,
      correctedCount: 0,
      skippedCount: 0,
      errorCount: 0,
      errorMessage: null,
      createdAt: new Date(),
      completedAt: null,
      rows: [],
    });
    return { id };
  }

  async markJobProcessing(jobId: string): Promise<void> {
    const job = this.jobs.get(jobId);
    if (job) job.status = "PROCESSING";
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
    const job = this.jobs.get(jobId);
    if (!job) return;
    job.status = "COMPLETED";
    job.totalRows = summary.totalRows;
    job.loadedCount = summary.loadedCount;
    job.correctedCount = summary.correctedCount;
    job.skippedCount = summary.skippedCount;
    job.errorCount = summary.errorCount;
    job.completedAt = new Date();
  }

  async markJobFailed(jobId: string, errorMessage: string): Promise<void> {
    const job = this.jobs.get(jobId);
    if (!job) return;
    job.status = "FAILED";
    job.errorMessage = errorMessage;
    job.completedAt = new Date();
  }

  async hasProcessedRowHash(companyId: string, rowHash: string): Promise<boolean> {
    return this.processedHashes.has(`${companyId}:${rowHash}`);
  }

  async findSiteIdByName(companyId: string, siteName: string): Promise<string | null> {
    return this.sites.get(`${companyId}:${siteName.toLowerCase()}`) ?? null;
  }

  async ensureVariant(input: {
    companyId: string;
    styleCode: string;
    styleName: string;
    colour: string;
    size: string;
  }): Promise<string> {
    const key = `${input.companyId}:${input.styleCode}:${input.colour}:${input.size}`;
    const existing = this.variants.get(key);
    if (existing) return existing;
    const id = `var-${input.styleCode}-${input.colour}-${input.size}`;
    this.variants.set(key, id);
    return id;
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
    if (input.status === "LOADED" || input.status === "CORRECTED") {
      this.processedHashes.add(`${input.companyId}:${input.rowHash}`);
    }
    const job = this.jobs.get(input.jobId);
    if (!job) return;
    const item: ImportRowReportItem = {
      rowNumber: input.rowNumber,
      rowHash: input.rowHash,
      status: input.status,
      message: input.message,
      variantId: input.variantId ?? null,
      siteId: input.siteId ?? null,
      quantity: input.quantity ?? null,
      rawJson: input.rawJson,
    };
    job.rows.push(item);
  }

  async getJobReport(jobId: string): Promise<ImportJobReport | null> {
    return this.jobs.get(jobId) ?? null;
  }
}
