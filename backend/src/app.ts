import express from "express";
import cors from "cors";
import { createLedgerRouter } from "./modules/ledger/ledger.routes.js";
import { LedgerService } from "./modules/ledger/ledger.service.js";
import type { LedgerStore } from "./modules/ledger/ledger.types.js";
import { createImportsRouter } from "./modules/imports/imports.routes.js";
import type { ImportQueue, ImportStore } from "./modules/imports/imports.types.js";

export interface AppDependencies {
  importStore?: ImportStore | undefined;
  importQueue?: ImportQueue | undefined;
}

export function createApp(ledgerStore: LedgerStore, deps?: AppDependencies) {
  const app = express();
  app.use(cors());
  app.use(express.json());

  app.get("/health", (_req, res) => res.json({ status: "ok" }));
  app.get("/api/v1/health", (_req, res) => res.json({ status: "ok" }));

  const ledgerService = new LedgerService(ledgerStore);
  app.use("/api/v1", createLedgerRouter(ledgerService));

  if (deps?.importStore && deps?.importQueue) {
    app.use("/api/v1", createImportsRouter(deps.importStore, deps.importQueue));
  }

  app.use((_req, res) => {
    res.status(404).json({ error: "Not found" });
  });

  return app;
}
