-- CreateTable
CREATE TABLE "ModelData" (
    "id" TEXT NOT NULL,
    "marketPrice" DOUBLE PRECISION NOT NULL,
    "profit" DOUBLE PRECISION NOT NULL,
    "profitPer" DOUBLE PRECISION NOT NULL,
    "portfolioValue" DOUBLE PRECISION NOT NULL,
    "cashAvailable" DOUBLE PRECISION NOT NULL,
    "quantitySOL" DOUBLE PRECISION,
    "valueSOL" DOUBLE PRECISION,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ModelData_pkey" PRIMARY KEY ("id")
);
