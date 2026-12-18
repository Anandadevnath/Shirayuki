-- CreateTable
CREATE TABLE "PlaybackReport" (
    "id" TEXT NOT NULL,
    "userId" TEXT,
    "animeId" TEXT NOT NULL,
    "episodeId" TEXT,
    "episodeNumber" INTEGER,
    "category" TEXT NOT NULL,
    "message" TEXT,
    "server" TEXT,
    "audio" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PlaybackReport_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PlaybackReport_animeId_createdAt_idx" ON "PlaybackReport"("animeId", "createdAt");

-- CreateIndex
CREATE INDEX "PlaybackReport_userId_createdAt_idx" ON "PlaybackReport"("userId", "createdAt");

-- AddForeignKey
ALTER TABLE "PlaybackReport" ADD CONSTRAINT "PlaybackReport_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
