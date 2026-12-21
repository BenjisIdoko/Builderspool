-- AlterTable
ALTER TABLE "SellerProfile" ADD COLUMN     "identitySubmittedAt" TIMESTAMP(3),
ADD COLUMN     "identityVerifiedAt" TIMESTAMP(3),
ADD COLUMN     "limitOverrideMonthly" INTEGER,
ADD COLUMN     "limitOverrideSingle" INTEGER,
ADD COLUMN     "tier0CompletedAt" TIMESTAMP(3),
ADD COLUMN     "tierManual" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "verificationTier" INTEGER NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "SellerTierEvent" (
    "id" TEXT NOT NULL,
    "sellerId" TEXT NOT NULL,
    "fromTier" INTEGER NOT NULL,
    "toTier" INTEGER NOT NULL,
    "reason" TEXT NOT NULL,
    "actorId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SellerTierEvent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "SellerTierEvent_sellerId_createdAt_idx" ON "SellerTierEvent"("sellerId", "createdAt");

-- AddForeignKey
ALTER TABLE "SellerTierEvent" ADD CONSTRAINT "SellerTierEvent_sellerId_fkey" FOREIGN KEY ("sellerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Backfill: every seller KYC has already approved starts at Tier 2.
UPDATE "SellerProfile"
SET "verificationTier" = 2, "tier0CompletedAt" = now()
WHERE "kycStatus" = 'APPROVED';
