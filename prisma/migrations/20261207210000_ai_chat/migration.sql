-- Gaaffii AI: seenaa ergaa fi ajaja mirkaneessa barbaadu
CREATE TABLE "ai_log" (
    "id" SERIAL NOT NULL,
    "ts" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "userId" INTEGER NOT NULL,
    "question" TEXT NOT NULL,
    "answer" TEXT,
    "tools" TEXT,
    "inputTokens" INTEGER,
    "outputTokens" INTEGER,
    "error" TEXT,
    CONSTRAINT "ai_log_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "ai_log_userId_ts_idx" ON "ai_log"("userId", "ts");

CREATE TABLE "ai_action" (
    "id" SERIAL NOT NULL,
    "ts" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "userId" INTEGER NOT NULL,
    "kind" TEXT NOT NULL,
    "payload" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'proposed',
    "result" TEXT,
    "decidedAt" TIMESTAMP(3),
    CONSTRAINT "ai_action_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "ai_action_userId_ts_idx" ON "ai_action"("userId", "ts");

INSERT INTO "setting" ("key", "value", "label", "description") VALUES
  ('ai_enabled', '1', 'Gaaffii AI', '1 = Gaaffii AI ni mul''ata (ANTHROPIC_API_KEY barbaachisa); 0 = dhokata'),
  ('ai_daily_limit', '40', 'Gaaffii AI: daangaa guyyaa', 'Ergaa fayyadamaan tokko guyyaatti erguu danda''u (bulchaaf dachaa 3)')
ON CONFLICT ("key") DO NOTHING;
