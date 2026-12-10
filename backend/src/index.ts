import "dotenv/config";
import { prisma } from "./db.js";
import { createApp } from "./app.js";
import { PrismaLedgerStore } from "./modules/ledger/ledger.prisma.js";
import { LedgerService } from "./modules/ledger/ledger.service.js";
import { PrismaImportStore } from "./modules/imports/imports.prisma.js";
import { ImportProcessor } from "./modules/imports/imports.processor.js";
import { BullMqImportQueue, createImportWorker } from "./modules/imports/imports.queue.js";

const redisUrl = process.env.REDIS_URL || "redis://localhost:6379";

const ledgerStore = new PrismaLedgerStore(prisma);
const ledgerService = new LedgerService(ledgerStore);
const importStore = new PrismaImportStore(prisma);
const importProcessor = new ImportProcessor(importStore, ledgerService);
const importQueue = new BullMqImportQueue(redisUrl);

createImportWorker(importProcessor, redisUrl);

const app = createApp(ledgerStore, { importStore, importQueue });
const port = process.env.PORT || 4000;

app.listen(port, () => console.log(`API running on ${port}`));
