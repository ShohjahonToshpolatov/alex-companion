-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "MemoryType" AS ENUM ('USER_FACT', 'CHARACTER_EVENT', 'FRIEND_EVENT');

-- CreateEnum
CREATE TYPE "MessageRole" AS ENUM ('USER', 'ASSISTANT');

-- CreateEnum
CREATE TYPE "ResponseLength" AS ENUM ('SHORT', 'MEDIUM', 'LONG');

-- CreateEnum
CREATE TYPE "EventType" AS ENUM ('WORK', 'SOCIAL', 'HOBBY', 'NEWS_REACTION');

-- CreateTable
CREATE TABLE "CharacterProfile" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "age" INTEGER NOT NULL,
    "city" TEXT NOT NULL,
    "country" TEXT NOT NULL,
    "bio" TEXT NOT NULL,
    "personality" TEXT NOT NULL,
    "interests" TEXT[],
    "friends" JSONB NOT NULL,

    CONSTRAINT "CharacterProfile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MoodState" (
    "id" TEXT NOT NULL,
    "value" DOUBLE PRECISION NOT NULL,
    "label" TEXT NOT NULL,
    "energy" DOUBLE PRECISION NOT NULL,
    "openness" DOUBLE PRECISION NOT NULL,
    "reason" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MoodState_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Memory" (
    "id" TEXT NOT NULL,
    "type" "MemoryType" NOT NULL,
    "content" TEXT NOT NULL,
    "importance" INTEGER NOT NULL,
    "tags" TEXT[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Memory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ConversationMessage" (
    "id" TEXT NOT NULL,
    "role" "MessageRole" NOT NULL,
    "content" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "moodAtTime" DOUBLE PRECISION NOT NULL,

    CONSTRAINT "ConversationMessage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AdaptationSettings" (
    "id" TEXT NOT NULL,
    "topicWeights" JSONB NOT NULL,
    "initiativeLevel" DOUBLE PRECISION NOT NULL,
    "formalityLevel" DOUBLE PRECISION NOT NULL,
    "responseLength" "ResponseLength" NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AdaptationSettings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LifeEvent" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "eventType" "EventType" NOT NULL,
    "moodImpact" DOUBLE PRECISION NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "happenedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LifeEvent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "MoodState_createdAt_idx" ON "MoodState"("createdAt");

-- CreateIndex
CREATE INDEX "Memory_createdAt_idx" ON "Memory"("createdAt");

-- CreateIndex
CREATE INDEX "ConversationMessage_createdAt_idx" ON "ConversationMessage"("createdAt");

-- CreateIndex
CREATE INDEX "LifeEvent_happenedAt_idx" ON "LifeEvent"("happenedAt");


-- Enforce application ranges at the database boundary.
ALTER TABLE "MoodState" ADD CONSTRAINT "MoodState_ranges" CHECK (
    "value" BETWEEN -1 AND 1 AND "energy" BETWEEN 0 AND 1 AND "openness" BETWEEN 0 AND 1
);
ALTER TABLE "Memory" ADD CONSTRAINT "Memory_importance_range" CHECK ("importance" BETWEEN 1 AND 5);
ALTER TABLE "ConversationMessage" ADD CONSTRAINT "ConversationMessage_mood_range" CHECK ("moodAtTime" BETWEEN -1 AND 1);
ALTER TABLE "AdaptationSettings" ADD CONSTRAINT "AdaptationSettings_ranges" CHECK (
    "initiativeLevel" BETWEEN 0 AND 1 AND "formalityLevel" BETWEEN 0 AND 1
);
ALTER TABLE "LifeEvent" ADD CONSTRAINT "LifeEvent_mood_impact_range" CHECK ("moodImpact" BETWEEN -0.5 AND 0.5);
