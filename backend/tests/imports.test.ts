import { describe, expect, it } from "vitest";
import request from "supertest";
import * as XLSX from "xlsx";
import { createApp } from "../src/app.js";
import { LedgerService } from "../src/modules/ledger/ledger.service.js";
import { ImportProcessor } from "../src/modules/imports/imports.processor.js";
import { parseClientFile } from "../src/modules/imports/imports.parser.js";
import type { ImportJobPayload, ImportQueue } from "../src/modules/imports/imports.types.js";
import { InMemoryLedgerStore } from "./inMemoryLedgerStore.js";
import { InMemoryImportStore } from "./inMemoryImportStore.js";

describe("Background Opening Stock Importer", () => {
  it("produces a row-by-row report (loaded, corrected, skipped) and is idempotent when run twice", async () => {
    const ledgerStore = new InMemoryLedgerStore();
    const ledgerService = new LedgerService(ledgerStore);
    const importStore = new InMemoryImportStore([
      { companyId: "comp-kashvi", id: "site-godown", name: "Indore Godown" },
      { companyId: "comp-kashvi", id: "site-mg", name: "MG Road Store" },
    ]);
    const processor = new ImportProcessor(importStore, ledgerService);

    const inlineQueue: ImportQueue = {
      async enqueue(payload: ImportJobPayload): Promise<void> {
        await processor.process(payload);
      },
    };

    const app = createApp(ledgerStore, {
      importStore,
      importQueue: inlineQueue,
    });

    const csvContent = [
      "site,style_code,colour,size,quantity",
      "Indore Godown,KSH-KUR-101,Red,M,50",
      "MG Road Store,KSH-DUP-301,Gold,F/S,20",
      "Indore Godown,KSH-KUR-101,Blue,38,15",
    ].join("\n");

    const upload1 = await request(app)
      .post("/api/v1/imports")
      .field("companyId", "comp-kashvi")
      .field("actorId", "staff-anosike")
      .field("cutOffDate", "2026-12-01")
      .attach("file", Buffer.from(csvContent, "utf8"), "opening_stock.csv");

    expect(upload1.status).toBe(202);
    const job1Id = upload1.body.data.jobId as string;

    const report1 = await request(app).get(`/api/v1/imports/${job1Id}/report`);
    expect(report1.status).toBe(200);
    expect(report1.body.data.status).toBe("COMPLETED");
    expect(report1.body.data.totalRows).toBe(3);
    expect(report1.body.data.loadedCount).toBe(2);
    expect(report1.body.data.correctedCount).toBe(1);
    expect(report1.body.data.skippedCount).toBe(0);
    expect(report1.body.data.rows).toHaveLength(3);
    expect(report1.body.data.rows[0].status).toBe("LOADED");
    expect(report1.body.data.rows[1].status).toBe("CORRECTED");
    expect(report1.body.data.rows[1].variantId).toBe("var-KSH-DUP-301-Gold-Free Size");
    expect(report1.body.data.rows[2].status).toBe("LOADED");
    expect(report1.body.data.rows[2].variantId).toBe("var-KSH-KUR-101-Blue-38");

    const stockAfterFirst = await request(app)
      .get("/api/v1/stock")
      .query({ companyId: "comp-kashvi" });
    expect(stockAfterFirst.status).toBe(200);
    expect(stockAfterFirst.body.data).toHaveLength(3);

    // Run the exact same file a second time -> all rows SKIPPED, stock unchanged
    const upload2 = await request(app)
      .post("/api/v1/imports")
      .field("companyId", "comp-kashvi")
      .field("actorId", "staff-anosike")
      .field("cutOffDate", "2026-12-01")
      .attach("file", Buffer.from(csvContent, "utf8"), "opening_stock.csv");

    expect(upload2.status).toBe(202);
    const job2Id = upload2.body.data.jobId as string;

    const report2 = await request(app).get(`/api/v1/imports/${job2Id}/report`);
    expect(report2.status).toBe(200);
    expect(report2.body.data.status).toBe("COMPLETED");
    expect(report2.body.data.totalRows).toBe(3);
    expect(report2.body.data.loadedCount).toBe(0);
    expect(report2.body.data.correctedCount).toBe(0);
    expect(report2.body.data.skippedCount).toBe(3);
    for (const row of report2.body.data.rows) {
      expect(row.status).toBe("SKIPPED");
    }

    const stockAfterSecond = await request(app)
      .get("/api/v1/stock")
      .query({ companyId: "comp-kashvi" });
    expect(stockAfterSecond.status).toBe(200);
    expect(stockAfterSecond.body.data).toEqual(stockAfterFirst.body.data);
  });

  it("parses XLSX client spreadsheets", () => {
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet([
      {
        Site: "Indore Godown",
        "Style Code": "KSH-KUR-101",
        Colour: "Red",
        Size: "Free",
        Quantity: 25,
      },
    ]);
    XLSX.utils.book_append_sheet(wb, ws, "OpeningStock");
    const buf = XLSX.write(wb, { type: "buffer", bookType: "xlsx" }) as Buffer;

    const rows = parseClientFile("client_data.xlsx", buf);
    expect(rows).toHaveLength(1);
    expect(rows[0]?.siteName).toBe("Indore Godown");
    expect(rows[0]?.styleCode).toBe("KSH-KUR-101");
    expect(rows[0]?.size).toBe("Free");
    expect(rows[0]?.quantityRaw).toBe("25");
  });
});
