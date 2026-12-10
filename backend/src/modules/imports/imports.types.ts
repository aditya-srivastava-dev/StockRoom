import type { ImportRowStatus, ImportStatus } from "@prisma/client";

export interface ImportJobPayload {
  jobId: string;
  companyId: string;
  actorId: string;
  cutOffDate: string;
  fileName: string;
  fileBase64: string;
}

export interface ParsedImportRow {
  rowNumber: number;
  siteName: string;
  styleCode: string;
  styleName: string;
  colour: string;
  size: string;
  quantityRaw: string;
  raw: Record<string, string>;
}

export interface ImportRowReportItem {
  rowNumber: number;
  rowHash: string;
  status: ImportRowStatus;
  message: string;
  variantId: string | null;
  siteId: string | null;
  quantity: number | null;
  rawJson: Record<string, string>;
}

export interface ImportJobReport {
  id: string;
  companyId: string;
  actorId: string;
  fileName: string;
  fileHash: string;
  cutOffDate: string;
  status: ImportStatus;
  totalRows: number;
  loadedCount: number;
  correctedCount: number;
  skippedCount: number;
  errorCount: number;
  errorMessage: string | null;
  createdAt: Date;
  completedAt: Date | null;
  rows: ImportRowReportItem[];
}

export interface ImportStore {
  createJob(input: {
    companyId: string;
    actorId: string;
    fileName: string;
    fileHash: string;
    cutOffDate: string;
  }): Promise<{ id: string }>;

  markJobProcessing(jobId: string): Promise<void>;

  markJobCompleted(
    jobId: string,
    summary: {
      totalRows: number;
      loadedCount: number;
      correctedCount: number;
      skippedCount: number;
      errorCount: number;
    }
  ): Promise<void>;

  markJobFailed(jobId: string, errorMessage: string): Promise<void>;

  hasProcessedRowHash(companyId: string, rowHash: string): Promise<boolean>;

  findSiteIdByName(companyId: string, siteName: string): Promise<string | null>;

  ensureVariant(input: {
    companyId: string;
    styleCode: string;
    styleName: string;
    colour: string;
    size: string;
  }): Promise<string>;

  recordImportRow(input: {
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
  }): Promise<void>;

  getJobReport(jobId: string): Promise<ImportJobReport | null>;
}

export interface ImportQueue {
  enqueue(payload: ImportJobPayload): Promise<void>;
}
