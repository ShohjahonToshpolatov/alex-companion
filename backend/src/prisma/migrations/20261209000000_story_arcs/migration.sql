CREATE TYPE "ArcStatus" AS ENUM ('ARC_ACTIVE', 'ARC_RESOLVED');

CREATE TABLE "StoryArc" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "character" TEXT NOT NULL,
    "status" "ArcStatus" NOT NULL DEFAULT 'ARC_ACTIVE',
    "stage" INTEGER NOT NULL DEFAULT 0,
    "summary" TEXT NOT NULL,
    "stages" JSONB NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StoryArc_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "StoryArc_character_check" CHECK ("character" IN ('Alex', 'Daniel', 'Sophie', 'James'))
);
