-- AlterTable
ALTER TABLE "users" ADD COLUMN "microsoftTenantId" TEXT;

-- CreateIndex
CREATE INDEX "users_microsoftTenantId_idx" ON "users"("microsoftTenantId");

-- CreateIndex
CREATE UNIQUE INDEX "users_microsoftTenantId_ssoExternalId_key" ON "users"("microsoftTenantId", "ssoExternalId");

