-- CreateEnum
CREATE TYPE "Category" AS ENUM ('CONCERT', 'CONFERENCE', 'SPORTS', 'THEATRE', 'OTHER');

-- CreateTable
CREATE TABLE "Event" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "venue" TEXT NOT NULL,
    "category" "Category" NOT NULL,
    "startsAt" TIMESTAMPTZ(3) NOT NULL,
    "pricePaise" INTEGER NOT NULL,
    "seatsAvailable" INTEGER NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Event_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Event_code_key" ON "Event"("code");

-- CreateIndex
CREATE INDEX "Event_startsAt_idx" ON "Event"("startsAt");

-- Hand-written: Prisma cannot express CHECK constraints in the schema.
-- The database itself refuses negative prices and negative seat counts.
ALTER TABLE "Event" ADD CONSTRAINT "Event_pricePaise_non_negative" CHECK ("pricePaise" >= 0);
ALTER TABLE "Event" ADD CONSTRAINT "Event_seatsAvailable_non_negative" CHECK ("seatsAvailable" >= 0);
