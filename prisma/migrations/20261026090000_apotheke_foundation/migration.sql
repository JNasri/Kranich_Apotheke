-- Legacy Prisma clock instants were stored as UTC without an offset. Preserve those instants.
ALTER TABLE "User" ALTER COLUMN "createdAt" TYPE TIMESTAMPTZ(3) USING "createdAt" AT TIME ZONE 'UTC';
ALTER TABLE "TimeEntry" ALTER COLUMN "clockIn" TYPE TIMESTAMPTZ(3) USING "clockIn" AT TIME ZONE 'UTC', ALTER COLUMN "clockOut" TYPE TIMESTAMPTZ(3) USING "clockOut" AT TIME ZONE 'UTC', ALTER COLUMN "createdAt" TYPE TIMESTAMPTZ(3) USING "createdAt" AT TIME ZONE 'UTC';

-- CreateEnum
CREATE TYPE "RequestType" AS ENUM ('CORRECTION', 'LEAVE', 'SICK', 'OTHER');

-- CreateEnum
CREATE TYPE "RequestStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'ACKNOWLEDGED', 'CANCELLED');

-- DropIndex
DROP INDEX "User_username_key";

-- DropIndex
DROP INDEX "User_employeeCode_key";

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "active" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "canClock" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "codeLookup" TEXT,
ADD COLUMN     "pharmacyId" TEXT NOT NULL DEFAULT 'default-pharmacy',
ADD COLUMN     "pinHash" TEXT,
ADD COLUMN     "sessionVersion" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "weeklyTargetMinutes" INTEGER NOT NULL DEFAULT 2400;

-- AlterTable
ALTER TABLE "TimeEntry" ADD COLUMN     "pharmacyId" TEXT NOT NULL DEFAULT 'default-pharmacy',
ADD COLUMN     "source" TEXT NOT NULL DEFAULT 'TERMINAL',
ADD COLUMN     "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "voidedAt" TIMESTAMPTZ(3);

-- CreateTable
CREATE TABLE "Pharmacy" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL DEFAULT 'Apotheke',
    "logoUrl" TEXT,
    "location" TEXT NOT NULL DEFAULT 'Hauptstandort',
    "timeZone" TEXT NOT NULL DEFAULT 'Europe/Berlin',
    "showPresence" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Pharmacy_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EmployeeRequest" (
    "id" TEXT NOT NULL,
    "pharmacyId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "type" "RequestType" NOT NULL,
    "status" "RequestStatus" NOT NULL DEFAULT 'PENDING',
    "startDate" TIMESTAMPTZ(3) NOT NULL,
    "endDate" TIMESTAMPTZ(3) NOT NULL,
    "message" TEXT NOT NULL,
    "reviewedById" TEXT,
    "reviewNote" TEXT,
    "reviewedAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "EmployeeRequest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Device" (
    "id" TEXT NOT NULL,
    "pharmacyId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "tokenHash" TEXT,
    "pairingHash" TEXT,
    "pairingExpiresAt" TIMESTAMPTZ(3),
    "revokedAt" TIMESTAMPTZ(3),
    "pairedAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Device_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AuditLog" (
    "id" TEXT NOT NULL,
    "pharmacyId" TEXT NOT NULL,
    "occurredAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actorId" TEXT,
    "actorName" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "entityType" TEXT NOT NULL,
    "entityId" TEXT,
    "summary" TEXT NOT NULL,
    "reason" TEXT,
    "before" JSONB,
    "after" JSONB,
    "metadata" JSONB,

    CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RateLimitBucket" (
    "key" TEXT NOT NULL,
    "count" INTEGER NOT NULL,
    "resetAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "RateLimitBucket_pkey" PRIMARY KEY ("key")
);

-- CreateIndex
CREATE UNIQUE INDEX "Pharmacy_slug_key" ON "Pharmacy"("slug");

-- CreateIndex
CREATE INDEX "EmployeeRequest_pharmacyId_status_createdAt_idx" ON "EmployeeRequest"("pharmacyId", "status", "createdAt");

-- CreateIndex
CREATE INDEX "EmployeeRequest_userId_createdAt_idx" ON "EmployeeRequest"("userId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "Device_tokenHash_key" ON "Device"("tokenHash");

-- CreateIndex
CREATE UNIQUE INDEX "Device_pairingHash_key" ON "Device"("pairingHash");

-- CreateIndex
CREATE INDEX "Device_pharmacyId_revokedAt_idx" ON "Device"("pharmacyId", "revokedAt");

-- CreateIndex
CREATE INDEX "AuditLog_pharmacyId_occurredAt_id_idx" ON "AuditLog"("pharmacyId", "occurredAt", "id");

-- CreateIndex
CREATE INDEX "AuditLog_pharmacyId_action_occurredAt_idx" ON "AuditLog"("pharmacyId", "action", "occurredAt");

-- CreateIndex
CREATE INDEX "User_pharmacyId_active_idx" ON "User"("pharmacyId", "active");

-- CreateIndex
CREATE UNIQUE INDEX "User_pharmacyId_username_key" ON "User"("pharmacyId", "username");

-- CreateIndex
CREATE UNIQUE INDEX "User_pharmacyId_employeeCode_key" ON "User"("pharmacyId", "employeeCode");

-- CreateIndex
CREATE UNIQUE INDEX "User_pharmacyId_codeLookup_key" ON "User"("pharmacyId", "codeLookup");

-- CreateIndex
CREATE INDEX "TimeEntry_pharmacyId_userId_clockIn_idx" ON "TimeEntry"("pharmacyId", "userId", "clockIn");

-- AddForeignKey
INSERT INTO "Pharmacy" ("id", "slug", "name", "updatedAt") VALUES ('default-pharmacy', 'apotheke', 'Apotheke', CURRENT_TIMESTAMP);
ALTER TABLE "User" ALTER COLUMN "updatedAt" DROP DEFAULT;
ALTER TABLE "TimeEntry" ALTER COLUMN "updatedAt" DROP DEFAULT;
ALTER TABLE "User" ADD CONSTRAINT "User_pharmacyId_fkey" FOREIGN KEY ("pharmacyId") REFERENCES "Pharmacy"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TimeEntry" ADD CONSTRAINT "TimeEntry_pharmacyId_fkey" FOREIGN KEY ("pharmacyId") REFERENCES "Pharmacy"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmployeeRequest" ADD CONSTRAINT "EmployeeRequest_pharmacyId_fkey" FOREIGN KEY ("pharmacyId") REFERENCES "Pharmacy"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmployeeRequest" ADD CONSTRAINT "EmployeeRequest_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmployeeRequest" ADD CONSTRAINT "EmployeeRequest_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Device" ADD CONSTRAINT "Device_pharmacyId_fkey" FOREIGN KEY ("pharmacyId") REFERENCES "Pharmacy"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_pharmacyId_fkey" FOREIGN KEY ("pharmacyId") REFERENCES "Pharmacy"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
CREATE TABLE "ClockReceipt" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "pharmacyId" TEXT NOT NULL,
  "deviceId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "event" TEXT NOT NULL,
  "result" JSONB NOT NULL,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "ClockReceipt_pharmacyId_createdAt_idx" ON "ClockReceipt"("pharmacyId", "createdAt");
