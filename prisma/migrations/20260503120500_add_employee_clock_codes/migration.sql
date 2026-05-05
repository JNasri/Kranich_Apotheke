-- Add optional 3-digit clock codes to users. Postgres unique indexes allow
-- multiple NULL values, so admins can exist without employee clock codes.
ALTER TABLE "User" ADD COLUMN "employeeCode" TEXT;

CREATE UNIQUE INDEX "User_employeeCode_key" ON "User"("employeeCode");

-- Keep the database aligned with the current Prisma schema where an entry may
-- represent only a clock-out event if needed.
ALTER TABLE "TimeEntry" ALTER COLUMN "clockIn" DROP NOT NULL;
