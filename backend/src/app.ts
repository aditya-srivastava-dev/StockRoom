import express from "express";
import cors from "cors";
import { createLedgerRouter } from "./modules/ledger/ledger.routes.js";
import { LedgerService } from "./modules/ledger/ledger.service.js";
import type { LedgerStore } from "./modules/ledger/ledger.types.js";

export function createApp(ledgerStore: LedgerStore) {
  const app = express();
  app.use(cors());
  app.use(express.json());

  app.get("/health", (_req, res) => res.json({ status: "ok" }));
  app.get("/api/v1/health", (_req, res) => res.json({ status: "ok" }));

  const ledgerService = new LedgerService(ledgerStore);
  app.use("/api/v1", createLedgerRouter(ledgerService));

  app.use((_req, res) => {
    res.status(404).json({ error: "Not found" });
  });

  return app;
}
