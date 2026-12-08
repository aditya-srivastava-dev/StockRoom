import "dotenv/config";
import { prisma } from "./db.js";
import { createApp } from "./app.js";
import { PrismaLedgerStore } from "./modules/ledger/ledger.prisma.js";

const app = createApp(new PrismaLedgerStore(prisma));
const port = process.env.PORT || 4000;

app.listen(port, () => console.log(`API running on ${port}`));
