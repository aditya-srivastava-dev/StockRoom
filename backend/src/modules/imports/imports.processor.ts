import type { ImportRowStatus } from "@prisma/client";
import type { LedgerService } from "../ledger/ledger.service.js";
import { computeRowHash, normalizeSize, parseClientFile } from "./imports.parser.js";
import type { ImportJobPayload, ImportStore } from "./imports.types.js";

/**
 * Processes an opening-stock import job row-by-row, producing an idempotent
 * report of LOADED, CORRECTED, SKIPPED, and ERROR rows.
 */
export class ImportProcessor {
  constructor(
    private readonly store: ImportStore,
    private readonly ledgerService: LedgerService
  ) {}

  async process(payload: ImportJobPayload): Promise<void> {
    await this.store.markJobProcessing(payload.jobId);

    try {
      const buffer = Buffer.from(payload.fileBase64, "base64");
      const rows = parseClientFile(payload.fileName, buffer);
      console.log(`[imports] job=${payload.jobId} file=${payload.fileName} rows=${rows.length}`);

      let loadedCount = 0;
      let correctedCount = 0;
      let skippedCount = 0;
      let errorCount = 0;

      for (const row of rows) {
        const siteTrimmed = row.siteName.trim();
        const styleTrimmed = row.styleCode.trim();
        const colourTrimmed = row.colour.trim();
        const { size: normalizedSize, corrected: sizeCorrected } = normalizeSize(row.size);
        const qtyTrimmed = row.quantityRaw.trim();

        const whitespaceCorrected =
          row.siteName !== siteTrimmed ||
          row.styleCode !== styleTrimmed ||
          row.colour !== colourTrimmed;

        const rowHash = computeRowHash(payload.companyId, payload.cutOffDate, row.rowNumber, {
          siteName: siteTrimmed,
          styleCode: styleTrimmed,
          colour: colourTrimmed,
          size: normalizedSize,
          quantity: qtyTrimmed,
        });

        const alreadyProcessed = await this.store.hasProcessedRowHash(payload.companyId, rowHash);
        if (alreadyProcessed) {
          skippedCount += 1;
          await this.store.recordImportRow({
            jobId: payload.jobId,
            companyId: payload.companyId,
            rowNumber: row.rowNumber,
            rowHash,
            rawJson: row.raw,
            status: "SKIPPED",
            message: "Duplicate row skipped; opening stock unchanged.",
          });
          continue;
        }

        const parsedQty = Number(qtyTrimmed);
        if (!Number.isInteger(parsedQty) || parsedQty <= 0) {
          errorCount += 1;
          await this.store.recordImportRow({
            jobId: payload.jobId,
            companyId: payload.companyId,
            rowNumber: row.rowNumber,
            rowHash,
            rawJson: row.raw,
            status: "ERROR",
            message: `Invalid quantity "${row.quantityRaw}": opening stock must be a positive integer.`,
          });
          continue;
        }

        if (!siteTrimmed || !styleTrimmed || !colourTrimmed || !normalizedSize) {
          errorCount += 1;
          await this.store.recordImportRow({
            jobId: payload.jobId,
            companyId: payload.companyId,
            rowNumber: row.rowNumber,
            rowHash,
            rawJson: row.raw,
            status: "ERROR",
            message: "Missing required field (site, styleCode, colour, or size).",
          });
          continue;
        }

        const siteId = await this.store.findSiteIdByName(payload.companyId, siteTrimmed);
        if (!siteId) {
          errorCount += 1;
          await this.store.recordImportRow({
            jobId: payload.jobId,
            companyId: payload.companyId,
            rowNumber: row.rowNumber,
            rowHash,
            rawJson: row.raw,
            status: "ERROR",
            message: `Unknown site "${siteTrimmed}" for company.`,
          });
          continue;
        }

        const variantId = await this.store.ensureVariant({
          companyId: payload.companyId,
          styleCode: styleTrimmed,
          styleName: row.styleName.trim() || styleTrimmed,
          colour: colourTrimmed,
          size: normalizedSize,
        });

        await this.ledgerService.recordMovement({
          companyId: payload.companyId,
          siteId,
          variantId,
          actorId: payload.actorId,
          movementType: "OPENING_STOCK",
          bucket: "AVAILABLE",
          quantity: parsedQty,
          referenceType: "OPENING_STOCK_IMPORT",
          referenceId: rowHash,
          notes: `Import job ${payload.jobId} (cut-off ${payload.cutOffDate})`,
        });

        const wasCorrected = sizeCorrected || whitespaceCorrected;
        const status: ImportRowStatus = wasCorrected ? "CORRECTED" : "LOADED";
        const message = wasCorrected
          ? `Normalized values (size -> "${normalizedSize}") and loaded ${parsedQty} units into ${siteTrimmed}.`
          : `Loaded ${parsedQty} units into ${siteTrimmed}.`;

        if (wasCorrected) {
          correctedCount += 1;
        } else {
          loadedCount += 1;
        }

        await this.store.recordImportRow({
          jobId: payload.jobId,
          companyId: payload.companyId,
          rowNumber: row.rowNumber,
          rowHash,
          rawJson: row.raw,
          status,
          message,
          variantId,
          siteId,
          quantity: parsedQty,
        });
      }

      await this.store.markJobCompleted(payload.jobId, {
        totalRows: rows.length,
        loadedCount,
        correctedCount,
        skippedCount,
        errorCount,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      await this.store.markJobFailed(payload.jobId, msg);
      throw err;
    }
  }
}
