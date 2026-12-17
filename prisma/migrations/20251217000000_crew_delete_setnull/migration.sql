-- Fix: penghapusan crew gagal "Internal server error" di PostgreSQL/Neon.
-- Penyebab: Transaction.userId, AuditLog.userId, PurchaseOrder.userId, dan
-- OutletTransfer.createdById adalah kolom required dengan FK ON DELETE RESTRICT,
-- sehingga crew yang punya transaksi/audit log/PO/transfer tidak bisa dihapus.
-- Solusi: kolom menjadi optional + ON DELETE SET NULL — riwayat bisnis tetap
-- tersimpan (konsisten dengan InventoryMovement.userId dan
-- OutletTransfer.receivedById yang sudah memakai pola ini sejak init).
--
-- Catatan: pada DB yang sudah ter-deploy, transaksi gagal dijamin rollback
-- (PostgreSQL atomic), sehingga tidak ada baris userId='' — tapi UPDATE di bawah
-- tetap disertakan untuk membersihkan dev.db SQLite lama yang tidak menegakkan FK.

UPDATE "Transaction" SET "userId" = NULL WHERE "userId" = '';
UPDATE "AuditLog" SET "userId" = NULL WHERE "userId" = '';
UPDATE "PurchaseOrder" SET "userId" = NULL WHERE "userId" = '';
UPDATE "OutletTransfer" SET "createdById" = NULL WHERE "createdById" = '';

ALTER TABLE "Transaction" DROP CONSTRAINT IF EXISTS "Transaction_userId_fkey";
ALTER TABLE "Transaction" ALTER COLUMN "userId" DROP NOT NULL;
ALTER TABLE "Transaction" ADD CONSTRAINT "Transaction_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "AuditLog" DROP CONSTRAINT IF EXISTS "AuditLog_userId_fkey";
ALTER TABLE "AuditLog" ALTER COLUMN "userId" DROP NOT NULL;
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "PurchaseOrder" DROP CONSTRAINT IF EXISTS "PurchaseOrder_userId_fkey";
ALTER TABLE "PurchaseOrder" ALTER COLUMN "userId" DROP NOT NULL;
ALTER TABLE "PurchaseOrder" ADD CONSTRAINT "PurchaseOrder_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "OutletTransfer" DROP CONSTRAINT IF EXISTS "OutletTransfer_createdById_fkey";
ALTER TABLE "OutletTransfer" ALTER COLUMN "createdById" DROP NOT NULL;
ALTER TABLE "OutletTransfer" ADD CONSTRAINT "OutletTransfer_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
