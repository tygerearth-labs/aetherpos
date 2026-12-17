-- MIG-BATCH-NULL-DRIFT-V1 (Task ID: MIG-BATCH-NULL-DRIFT-V1)
--
-- Root cause: production drift. Some early deployments created the
-- InventoryBatch snapshot columns as NOT NULL, while the authoritative
-- init migration (20251214000000_init) and prisma/schema.prisma define all
-- four as nullable (String?). The migration-import route and the bulk
-- product import both insert explicit NULL into these columns for
-- non-purchase batches (MIGRATION-/RECONCILE- batches carry no source PO --
-- the "CASE B contract" documented in api/migration/import/route.ts).
-- On a drifted DB this raised:
--   P2011 "Null constraint violation on the fields (`purchaseOrderId`)"
--   (Postgres 23502 not-null violation mapped by Prisma), which failed the
--   first product batch, rolled back Sheet 1, and skipped the remaining
--   sheets (varian/inventory/komposisi) entirely.
--
-- Fix: align the physical columns back to the schema contract. Each
-- statement is a no-op when the column is already nullable, so this
-- migration is safe to apply on every environment (fresh and drifted).
-- ON DELETE SET NULL on the FK (added by the init migration) is untouched.

ALTER TABLE "InventoryBatch" ALTER COLUMN "purchaseOrderId" DROP NOT NULL;
ALTER TABLE "InventoryBatch" ALTER COLUMN "purchaseOrderItemId" DROP NOT NULL;
ALTER TABLE "InventoryBatch" ALTER COLUMN "supplierId" DROP NOT NULL;
ALTER TABLE "InventoryBatch" ALTER COLUMN "supplierName" DROP NOT NULL;
