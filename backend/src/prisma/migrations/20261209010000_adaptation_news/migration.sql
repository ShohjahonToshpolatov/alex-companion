ALTER TABLE "ConversationMessage"
    ADD COLUMN "topic" TEXT,
    ADD COLUMN "sources" JSONB,
    ADD COLUMN "feedback" INTEGER,
    ADD COLUMN "feedbackImpact" DOUBLE PRECISION NOT NULL DEFAULT 0,
    ADD COLUMN "fictionalLife" BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN "isOpener" BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN "openerEvaluatedAt" TIMESTAMP(3),
    ADD CONSTRAINT "ConversationMessage_feedback_check" CHECK ("feedback" IN (-1, 1));

CREATE TABLE "AdaptationLog" (
    "id" TEXT NOT NULL,
    "signal" TEXT NOT NULL,
    "field" TEXT NOT NULL,
    "before" DOUBLE PRECISION NOT NULL,
    "after" DOUBLE PRECISION NOT NULL,
    "reason" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AdaptationLog_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "AdaptationLog_createdAt_idx" ON "AdaptationLog"("createdAt");

UPDATE "AdaptationSettings" SET
  "initiativeLevel" = GREATEST(0.2, LEAST(1, "initiativeLevel")),
  "formalityLevel" = GREATEST(0, LEAST(0.7, "formalityLevel")),
  "topicWeights" = (
    SELECT jsonb_object_agg(key, GREATEST(0.2, LEAST(2, COALESCE(("topicWeights"->>key)::float, 1))))
    FROM unnest(ARRAY['technology', 'music', 'football', 'travel', 'news']) AS keys(key)
  );
