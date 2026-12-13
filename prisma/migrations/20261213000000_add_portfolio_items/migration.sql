-- AlterEnum
ALTER TYPE "AuditAction" ADD VALUE 'PORTFOLIO_CREATED';
ALTER TYPE "AuditAction" ADD VALUE 'PORTFOLIO_UPDATED';
ALTER TYPE "AuditAction" ADD VALUE 'PORTFOLIO_DELETED';

-- CreateEnum
CREATE TYPE "PortfolioStatus" AS ENUM ('DRAFT', 'PUBLISHED');

-- CreateTable
CREATE TABLE "portfolio_items" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "status" "PortfolioStatus" NOT NULL DEFAULT 'DRAFT',
    "featured" BOOLEAN NOT NULL DEFAULT false,
    "position" INTEGER NOT NULL DEFAULT 0,
    "titleTr" TEXT NOT NULL,
    "titleEn" TEXT,
    "summaryTr" TEXT,
    "summaryEn" TEXT,
    "contentTr" TEXT,
    "contentEn" TEXT,
    "clientName" TEXT,
    "category" TEXT,
    "year" INTEGER,
    "coverImageUrl" TEXT,
    "externalUrl" TEXT,
    "tags" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "gallery" JSONB NOT NULL DEFAULT '[]',
    "publishedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "portfolio_items_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "portfolio_items_slug_key" ON "portfolio_items"("slug");

-- CreateIndex
CREATE INDEX "portfolio_items_status_position_idx" ON "portfolio_items"("status", "position");
