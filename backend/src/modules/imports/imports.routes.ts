import { Router } from "express";
import multer from "multer";
import { computeFileHash } from "./imports.parser.js";
import type { ImportQueue, ImportStore } from "./imports.types.js";

const upload = multer({ storage: multer.memoryStorage() });

export function createImportsRouter(
  importStore: ImportStore,
  importQueue: ImportQueue
): Router {
  const router = Router();

  router.post("/imports", upload.single("file"), async (req, res, next) => {
    try {
      const body = req.body as Record<string, unknown>;
      const companyId = String(body.companyId ?? "").trim();
      const actorId = String(body.actorId ?? "").trim();
      const cutOffDate = String(body.cutOffDate ?? "").trim();

      if (!companyId || !actorId || !cutOffDate) {
        res.status(400).json({
          error: "companyId, actorId, and cutOffDate are required",
        });
        return;
      }

      let fileName: string;
      let fileBuffer: Buffer;

      if (req.file) {
        fileName = req.file.originalname;
        fileBuffer = req.file.buffer;
      } else if (
        typeof body.fileName === "string" &&
        typeof body.fileBase64 === "string"
      ) {
        fileName = body.fileName;
        fileBuffer = Buffer.from(body.fileBase64, "base64");
      } else {
        res.status(400).json({
          error: "Provide a multipart file upload or fileName + fileBase64",
        });
        return;
      }

      const fileHash = computeFileHash(fileBuffer);
      const job = await importStore.createJob({
        companyId,
        actorId,
        fileName,
        fileHash,
        cutOffDate,
      });

      await importQueue.enqueue({
        jobId: job.id,
        companyId,
        actorId,
        cutOffDate,
        fileName,
        fileBase64: fileBuffer.toString("base64"),
      });

      res.status(202).json({
        data: {
          jobId: job.id,
          status: "PENDING",
          fileName,
          fileHash,
        },
      });
    } catch (err) {
      next(err);
    }
  });

  router.get("/imports/:id/report", async (req, res, next) => {
    try {
      const report = await importStore.getJobReport(req.params.id);
      if (!report) {
        res.status(404).json({ error: "Import job not found" });
        return;
      }
      res.json({ data: report });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
