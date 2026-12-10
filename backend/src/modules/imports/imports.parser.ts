import { createHash } from "node:crypto";
import { parse as parseCsv } from "csv-parse/sync";
import * as XLSX from "xlsx";
import type { ParsedImportRow } from "./imports.types.js";

function normalizeHeader(header: string): string {
  return header.trim().toLowerCase().replace(/[\s-]+/g, "_");
}

function pickField(row: Record<string, string>, candidates: string[]): string {
  for (const key of candidates) {
    const val = row[key];
    if (val !== undefined) return val;
  }
  return "";
}

/**
 * Normalizes apparel sizes per StockRoom rules:
 * - Free / F/S / Free Size / FS -> "Free Size"
 * - Numeric (38-44) and letter (S-XL) remain distinct
 * - Whitespace trimming / casing cleanup marks corrected = true
 */
export function normalizeSize(rawSize: string): { size: string; corrected: boolean } {
  const trimmed = rawSize.trim();
  const lower = trimmed.toLowerCase();

  if (lower === "free" || lower === "f/s" || lower === "fs" || lower === "free size") {
    return {
      size: "Free Size",
      corrected: rawSize !== "Free Size",
    };
  }

  // Letter sizes normalize to uppercase (e.g. "m" -> "M", "xl" -> "XL")
  if (/^(xs|s|m|l|xl|xxl|xxxl|[2-5]xl)$/i.test(trimmed)) {
    const upper = trimmed.toUpperCase();
    return {
      size: upper,
      corrected: rawSize !== upper,
    };
  }

  return {
    size: trimmed,
    corrected: rawSize !== trimmed,
  };
}

export function computeFileHash(buffer: Buffer): string {
  return createHash("sha256").update(buffer).digest("hex");
}

export function computeRowHash(
  companyId: string,
  cutOffDate: string,
  rowNumber: number,
  canonical: {
    siteName: string;
    styleCode: string;
    colour: string;
    size: string;
    quantity: string;
  }
): string {
  const payload = JSON.stringify([
    companyId,
    cutOffDate,
    rowNumber,
    canonical.siteName,
    canonical.styleCode,
    canonical.colour,
    canonical.size,
    canonical.quantity,
  ]);
  return createHash("sha256").update(payload).digest("hex");
}

/**
 * Parses a CSV or XLSX/XLS buffer into structured rows.
 */
export function parseClientFile(fileName: string, buffer: Buffer): ParsedImportRow[] {
  const ext = fileName.toLowerCase().split(".").pop() ?? "csv";
  let rawRecords: Array<Record<string, unknown>>;

  if (ext === "xlsx" || ext === "xls") {
    const workbook = XLSX.read(buffer, { type: "buffer" });
    const firstSheetName = workbook.SheetNames[0];
    if (!firstSheetName) return [];
    const sheet = workbook.Sheets[firstSheetName];
    if (!sheet) return [];
    rawRecords = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
      defval: "",
      raw: false,
    });
  } else {
    rawRecords = parseCsv(buffer, {
      columns: true,
      skip_empty_lines: true,
      trim: false,
    }) as Array<Record<string, unknown>>;
  }

  return rawRecords.map((record, idx) => {
    const normalized: Record<string, string> = {};
    for (const [k, v] of Object.entries(record)) {
      normalized[normalizeHeader(k)] = String(v ?? "");
    }

    const styleCode = pickField(normalized, [
      "style_code",
      "style",
      "item_code",
      "sku_code",
      "sku",
      "product_code",
    ]);

    return {
      rowNumber: idx + 1,
      siteName: pickField(normalized, ["site", "site_name", "store", "location", "branch"]),
      styleCode,
      styleName: pickField(normalized, ["style_name", "item_name", "product_name", "name"]) || styleCode.trim(),
      colour: pickField(normalized, ["colour", "color", "shade"]),
      size: pickField(normalized, ["size"]),
      quantityRaw: pickField(normalized, ["quantity", "qty", "opening_stock", "stock", "count"]),
      raw: normalized,
    };
  });
}
