import type { AdaptationSettings, ConversationMessage, Prisma } from "@prisma/client";
import type { z } from "zod";
import { db } from "../db";
import { SETTINGS_ID, topics, type adaptationInput, topicWeights } from "../types";
import { withMoodTransaction } from "./mood";

type Settings = z.infer<typeof adaptationInput>;
type Topic = typeof topics[number];
type Signal =
  | { kind: "feedback"; message: ConversationMessage; value: -1 | 0 | 1 }
  | { kind: "style"; message: string }
  | { kind: "opener"; responded: boolean }
  | { kind: "manual"; settings: Settings }
  | { kind: "reset" };

const replyLengths = ["SHORT", "MEDIUM", "LONG"] as const;
const initial: Settings = {
  topicWeights: { technology: 1, music: 1, football: 1, travel: 1, news: 1 },
  initiativeLevel: 0.6, formalityLevel: 0.2, responseLength: "MEDIUM",
};
const thirtyMinutes = 30 * 60_000;
const oneDay = 24 * 60 * 60_000;
const clamp = (value: number, min: number, max: number) => Number(Math.max(min, Math.min(max, value)).toFixed(2));
const phrase = (pattern: string, text: string) =>
  new RegExp("(?:^|[^\\p{L}])(?:" + pattern + ")(?=$|[^\\p{L}])", "u").test(text);

function changes(before: Settings, after: Settings) {
  return [
    ...topics.map((topic) => ({ field: "topic " + topic, before: before.topicWeights[topic], after: after.topicWeights[topic] })),
    { field: "initiative", before: before.initiativeLevel, after: after.initiativeLevel },
    { field: "formality", before: before.formalityLevel, after: after.formalityLevel },
    { field: "reply length", before: replyLengths.indexOf(before.responseLength), after: replyLengths.indexOf(after.responseLength) },
  ].filter((change) => change.before !== change.after);
}

export function applySignal(signal: Signal, tx?: Prisma.TransactionClient): Promise<AdaptationSettings> {
  async function apply(client: Prisma.TransactionClient) {
    const row = await client.adaptationSettings.findUniqueOrThrow({ where: { id: SETTINGS_ID } });
    const before: Settings = {
      topicWeights: topicWeights.parse(row.topicWeights), initiativeLevel: row.initiativeLevel,
      formalityLevel: row.formalityLevel, responseLength: row.responseLength,
    };
    let after = { ...before, topicWeights: { ...before.topicWeights } };
    let reason: string = signal.kind;

    switch (signal.kind) {
      case "feedback": {
        const { message, value } = signal;
        if ((message.feedback ?? 0) === value) return row;
        const topic = topics.find((item) => item === message.topic);
        let impact = 0;
        if (topic) {
          const baseline = clamp(before.topicWeights[topic] - message.feedbackImpact, 0.2, 2);
          after.topicWeights[topic] = clamp(baseline + value * 0.1, 0.2, 2);
          impact = Number((after.topicWeights[topic] - baseline).toFixed(2));
          reason = (value === 1 ? "Thumbs up on" : value === -1 ? "Thumbs down on" : "Cleared feedback on") + " a " + topic + " message";
        }
        await client.conversationMessage.update({
          where: { id: message.id }, data: { feedback: value || null, feedbackImpact: impact },
        });
        break;
      }
      case "style": {
        const text = signal.message.normalize("NFC").toLowerCase();
        const shorter = phrase("shorter|short|короче|кратко|qisqaroq|qisqa", text);
        const longer = phrase("longer|more detail(?:s)?|подробнее|длиннее|batafsilroq|uzunroq", text);
        const formal = phrase("more formal|формальнее|официальнее|rasmiyroq", text);
        const casual = phrase("casual|less formal|неформально|менее формально|norasmiyroq|erkinroq", text);
        const length = replyLengths.indexOf(before.responseLength) + Number(longer) - Number(shorter);
        after.responseLength = replyLengths[clamp(length, 0, 2)];
        after.formalityLevel = clamp(before.formalityLevel + (Number(formal) - Number(casual)) * 0.15, 0, 0.7);
        reason = "User requested a different reply style";
        break;
      }
      case "opener":
        after.initiativeLevel = clamp(before.initiativeLevel + (signal.responded ? 0.05 : -0.05), 0.2, 1);
        reason = signal.responded ? "User replied to Alex’s opener within 30 minutes" : "Alex’s opener went unanswered for 24 hours";
        break;
      case "manual":
        after = signal.settings;
        reason = "Changed in Preferences";
        for (const topic of topics) {
          if (before.topicWeights[topic] !== after.topicWeights[topic]) await clearFeedbackImpact(client, topic);
        }
        break;
      case "reset":
        after = initial;
        await clearFeedbackImpact(client);
        break;
    }

    const entries = changes(before, after);
    if (signal.kind === "reset") {
      await client.adaptationLog.create({ data: {
        signal: "reset", field: "all", before: entries.length, after: 0, reason: "Restored initial adaptation settings",
      } });
    } else if (entries.length) {
      await client.adaptationLog.createMany({ data: entries.map((entry) => ({ ...entry, signal: signal.kind, reason })) });
    }

    return entries.length
      ? client.adaptationSettings.update({ where: { id: SETTINGS_ID }, data: after })
      : row;
  }
  return tx ? apply(tx) : withMoodTransaction(apply);
}

function clearFeedbackImpact(tx: Prisma.TransactionClient, topic?: Topic) {
  return tx.conversationMessage.updateMany({
    where: { topic, feedbackImpact: { not: 0 } },
    data: { feedbackImpact: 0 },
  });
}

export async function creditOpener(tx: Prisma.TransactionClient, previous: ConversationMessage | null, now: Date) {
  if (!previous?.isOpener || previous.openerEvaluatedAt || now.getTime() - previous.createdAt.getTime() > thirtyMinutes) return;
  await applySignal({ kind: "opener", responded: true }, tx);
  await tx.conversationMessage.update({ where: { id: previous.id }, data: { openerEvaluatedAt: now } });
}

export async function evaluateOverdueOpeners() {
  await withMoodTransaction(async (tx) => {
    const now = new Date();
    const openers = await tx.conversationMessage.findMany({
      where: { isOpener: true, openerEvaluatedAt: null, createdAt: { lte: new Date(now.getTime() - oneDay) } },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    });
    for (const opener of openers) {
      const reply = await tx.conversationMessage.findFirst({
        where: { role: "USER", createdAt: { gt: opener.createdAt, lte: new Date(opener.createdAt.getTime() + oneDay) } },
        select: { id: true },
      });
      if (!reply) await applySignal({ kind: "opener", responded: false }, tx);
      await tx.conversationMessage.update({ where: { id: opener.id }, data: { openerEvaluatedAt: now } });
    }
  });
}

export const adaptationLog = () => db.adaptationLog.findMany({
  orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: 20,
});
