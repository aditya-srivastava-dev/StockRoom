import { Queue, Worker } from "bullmq";
import IORedis from "ioredis";
import type { ImportProcessor } from "./imports.processor.js";
import type { ImportJobPayload, ImportQueue } from "./imports.types.js";

export const IMPORT_QUEUE_NAME = "stockroom-imports";

export class BullMqImportQueue implements ImportQueue {
  private readonly queue: Queue<ImportJobPayload>;

  constructor(redisUrl: string) {
    const connection = new IORedis.default(redisUrl, {
      maxRetriesPerRequest: null,
    });
    this.queue = new Queue<ImportJobPayload>(IMPORT_QUEUE_NAME, { connection });
  }

  async enqueue(payload: ImportJobPayload): Promise<void> {
    await this.queue.add("opening-stock-import", payload, {
      jobId: payload.jobId,
      removeOnComplete: 100,
      removeOnFail: 100,
    });
  }

  async close(): Promise<void> {
    await this.queue.close();
  }
}

export function createImportWorker(
  processor: ImportProcessor,
  redisUrl: string
): Worker<ImportJobPayload> {
  const connection = new IORedis.default(redisUrl, {
    maxRetriesPerRequest: null,
  });

  const worker = new Worker<ImportJobPayload>(
    IMPORT_QUEUE_NAME,
    async (job) => {
      await processor.process(job.data);
    },
    { connection }
  );

  worker.on("failed", (job, err) => {
    console.error(`[imports] worker failed job=${job?.id ?? "unknown"}:`, err);
  });

  return worker;
}
