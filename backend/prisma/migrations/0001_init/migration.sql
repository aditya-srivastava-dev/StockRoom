-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "StaffRole" AS ENUM ('ADMIN', 'STORE_MANAGER', 'WAREHOUSE_STAFF', 'AUDITOR');

-- CreateEnum
CREATE TYPE "StockBucket" AS ENUM ('AVAILABLE', 'IN_TRANSIT', 'ON_HOLD', 'AT_TAILOR');

-- CreateEnum
CREATE TYPE "MovementType" AS ENUM ('OPENING_STOCK', 'PO_RECEIPT', 'TRANSFER_DISPATCH', 'TRANSFER_RECEIVE', 'COUNT_ADJUSTMENT', 'HOLD_LOCK', 'HOLD_RELEASE', 'TAILOR_OUT', 'TAILOR_IN');

-- CreateTable
CREATE TABLE "companies" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "companies_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sites" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sites_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "locations" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "siteId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "locations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "staff" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "role" "StaffRole" NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "staff_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "staff_sites" (
    "companyId" TEXT NOT NULL,
    "staffId" TEXT NOT NULL,
    "siteId" TEXT NOT NULL,

    CONSTRAINT "staff_sites_pkey" PRIMARY KEY ("staffId","siteId")
);

-- CreateTable
CREATE TABLE "items" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "styleCode" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "size_ratio_templates" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "itemId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "ratioJson" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "size_ratio_templates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "item_variants" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "itemId" TEXT NOT NULL,
    "skuCode" TEXT NOT NULL,
    "colour" TEXT NOT NULL,
    "size" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "item_variants_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "movements" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "siteId" TEXT NOT NULL,
    "locationId" TEXT,
    "variantId" TEXT NOT NULL,
    "actorId" TEXT NOT NULL,
    "movementType" "MovementType" NOT NULL,
    "bucket" "StockBucket" NOT NULL DEFAULT 'AVAILABLE',
    "quantity" INTEGER NOT NULL,
    "referenceType" TEXT,
    "referenceId" TEXT,
    "tailorName" TEXT,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "movements_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "companies_code_key" ON "companies"("code");

-- CreateIndex
CREATE INDEX "sites_companyId_idx" ON "sites"("companyId");

-- CreateIndex
CREATE UNIQUE INDEX "sites_companyId_id_key" ON "sites"("companyId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "sites_companyId_name_key" ON "sites"("companyId", "name");

-- CreateIndex
CREATE INDEX "locations_companyId_idx" ON "locations"("companyId");

-- CreateIndex
CREATE UNIQUE INDEX "locations_siteId_name_key" ON "locations"("siteId", "name");

-- CreateIndex
CREATE INDEX "staff_companyId_idx" ON "staff"("companyId");

-- CreateIndex
CREATE UNIQUE INDEX "staff_companyId_id_key" ON "staff"("companyId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "staff_companyId_email_key" ON "staff"("companyId", "email");

-- CreateIndex
CREATE INDEX "staff_sites_companyId_idx" ON "staff_sites"("companyId");

-- CreateIndex
CREATE INDEX "items_companyId_idx" ON "items"("companyId");

-- CreateIndex
CREATE UNIQUE INDEX "items_companyId_id_key" ON "items"("companyId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "items_companyId_styleCode_key" ON "items"("companyId", "styleCode");

-- CreateIndex
CREATE INDEX "size_ratio_templates_companyId_idx" ON "size_ratio_templates"("companyId");

-- CreateIndex
CREATE UNIQUE INDEX "size_ratio_templates_itemId_name_key" ON "size_ratio_templates"("itemId", "name");

-- CreateIndex
CREATE INDEX "item_variants_companyId_idx" ON "item_variants"("companyId");

-- CreateIndex
CREATE UNIQUE INDEX "item_variants_companyId_id_key" ON "item_variants"("companyId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "item_variants_companyId_skuCode_key" ON "item_variants"("companyId", "skuCode");

-- CreateIndex
CREATE UNIQUE INDEX "item_variants_companyId_itemId_colour_size_key" ON "item_variants"("companyId", "itemId", "colour", "size");

-- CreateIndex
CREATE INDEX "movements_companyId_siteId_variantId_bucket_idx" ON "movements"("companyId", "siteId", "variantId", "bucket");

-- CreateIndex
CREATE INDEX "movements_companyId_referenceType_referenceId_idx" ON "movements"("companyId", "referenceType", "referenceId");

-- AddForeignKey
ALTER TABLE "sites" ADD CONSTRAINT "sites_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "locations" ADD CONSTRAINT "locations_companyId_siteId_fkey" FOREIGN KEY ("companyId", "siteId") REFERENCES "sites"("companyId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "staff" ADD CONSTRAINT "staff_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "staff_sites" ADD CONSTRAINT "staff_sites_companyId_staffId_fkey" FOREIGN KEY ("companyId", "staffId") REFERENCES "staff"("companyId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "staff_sites" ADD CONSTRAINT "staff_sites_companyId_siteId_fkey" FOREIGN KEY ("companyId", "siteId") REFERENCES "sites"("companyId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "items" ADD CONSTRAINT "items_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "size_ratio_templates" ADD CONSTRAINT "size_ratio_templates_companyId_itemId_fkey" FOREIGN KEY ("companyId", "itemId") REFERENCES "items"("companyId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "item_variants" ADD CONSTRAINT "item_variants_companyId_itemId_fkey" FOREIGN KEY ("companyId", "itemId") REFERENCES "items"("companyId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "movements" ADD CONSTRAINT "movements_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "movements" ADD CONSTRAINT "movements_companyId_siteId_fkey" FOREIGN KEY ("companyId", "siteId") REFERENCES "sites"("companyId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "movements" ADD CONSTRAINT "movements_locationId_fkey" FOREIGN KEY ("locationId") REFERENCES "locations"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "movements" ADD CONSTRAINT "movements_companyId_variantId_fkey" FOREIGN KEY ("companyId", "variantId") REFERENCES "item_variants"("companyId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "movements" ADD CONSTRAINT "movements_companyId_actorId_fkey" FOREIGN KEY ("companyId", "actorId") REFERENCES "staff"("companyId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Enforce append-only immutability on the movements ledger
CREATE OR REPLACE FUNCTION prevent_movement_mutation()
RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'Movement ledger rows are strictly append-only and immutable';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER movements_no_update_or_delete
BEFORE UPDATE OR DELETE ON "movements"
FOR EACH ROW EXECUTE FUNCTION prevent_movement_mutation();
