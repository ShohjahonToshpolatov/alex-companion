import type { ConversationMessage, MoodState, Prisma } from "@prisma/client";
import { Router, type RequestHandler, type Response } from "express";
import { z } from "zod";
import { db } from "../db";
import { applySignal, creditOpener, evaluateOverdueOpeners } from "../services/adaptation";
import { generateReply } from "../services/ai";
import { recordDailyLife } from "../services/life";
import { recall } from "../services/memory";
import { analyzeSentiment, calculateMoodLabel, latestMood, updateMood, withMoodTransaction } from "../services/mood";
import { AIConfigurationError, checkAIConfiguration } from "../services/providers";
import { readNews } from "../services/news";
import { SETTINGS_ID, SLUG } from "../types";

export const chat = Router();
const messageInput = z.object({ message: z.string().trim().min(1).max(4000) }).strict();
const orderBy: Prisma.ConversationMessageOrderByWithRelationInput[] = [
  { createdAt: "desc" }, { id: "desc" },
];
const sentimentPrefix = "User message: ";
const noChange = "No sentiment-driven mood change";
const latestMessage = (client: Prisma.TransactionClient = db) =>
  client.conversationMessage.findFirst({ orderBy });

function describeChange(before: number, after: number, reason: string) {
  return { before, after, delta: Number((after - before).toFixed(10)), reason };
}

async function describeSavedTurn(user: ConversationMessage) {
  const mood = await db.moodState.findFirst({
    where: { createdAt: { lte: user.createdAt } }, orderBy,
  });
  if (mood?.createdAt.getTime() === user.createdAt.getTime() && mood.reason.startsWith(sentimentPrefix)) {
    const previous = await db.moodState.findFirst({
      where: { createdAt: { lt: mood.createdAt } }, orderBy,
    });
    return {
      mood,
      moodChange: describeChange(previous?.value ?? mood.value, mood.value, mood.reason),
    };
  }
  return {
    mood: mood ?? await latestMood(),
    moodChange: describeChange(user.moodAtTime, user.moodAtTime, noChange),
  };
}

chat.get("/", async (_req, res) => {
  const history = (await db.conversationMessage.findMany({ orderBy, take: 51 })).reverse();
  const entries = await Promise.all(history.slice(-50).map(async (entry, index, visible) => {
    const previous = index === 0 && history.length > visible.length ? history[0] : visible[index - 1];
    if (entry.role !== "ASSISTANT" || previous?.role !== "USER") return entry;
    const { moodChange } = await describeSavedTurn(previous);
    return { ...entry, moodChange, moodLabel: calculateMoodLabel(entry.moodAtTime) };
  }));
  res.json(entries);
});

let sending = false;
function whileIdle(handler: RequestHandler): RequestHandler {
  return async (req, res, next) => {
    if (sending) {
      res.status(409).json({ error: "Alex is already replying. Try again in a moment." });
      return;
    }
    sending = true;
    try {
      await handler(req, res, next);
    } finally {
      sending = false;
    }
  };
}

async function replyTo(
  res: Response,
  turn: { user: ConversationMessage; mood: MoodState; moodChange: ReturnType<typeof describeChange> },
) {
  const { user, mood, moodChange } = turn;
  let result: Awaited<ReturnType<typeof generateReply>>;
  try {
    checkAIConfiguration();
    const [profile, settings, memories, history] = await Promise.all([
      db.characterProfile.findUniqueOrThrow({ where: { id: SLUG } }),
      db.adaptationSettings.findUniqueOrThrow({ where: { id: SETTINGS_ID } }),
      recall(user.content),
      db.conversationMessage.findMany({ where: { createdAt: { lt: user.createdAt } }, orderBy, take: 12 }),
    ]);
    const weights = settings.topicWeights as Record<string, number>;
    const news = weights.news > 0 ? await readNews() : null;
    const headlines = news?.status === "live" ? news.articles.slice(0, 4) : [];
    result = await generateReply({
      profile, mood, settings, memories, history: history.reverse(), message: user.content,
      headlines: headlines.map(({ title, url, source }) => ({ title, url, source: source.name })),
    });
  } catch (error) {
    const missingKey = error instanceof AIConfigurationError;
    res.status(missingKey ? 503 : 502).json({
      messages: [user], mood, moodChange,
      error: missingKey ? error.message + " Your message was saved." : "The AI providers could not reply. Your message was saved. Use Retry to try again.",
    });
    return;
  }

  const assistant = await withMoodTransaction(async (tx) => {
    if ((await latestMessage(tx))?.id !== user.id) return null;
    const entry = await tx.conversationMessage.create({ data: {
      role: "ASSISTANT", content: result.reply, moodAtTime: user.moodAtTime,
      topic: result.topic, sources: result.sources, fictionalLife: result.fictionalLife,
      createdAt: new Date(Math.max(Date.now(), user.createdAt.getTime() + 1)),
    } });
    for (const fact of result.memories) {
      const existing = await tx.memory.findFirst({
        where: { type: "USER_FACT", content: { equals: fact.content, mode: "insensitive" } },
        select: { id: true },
      });
      if (!existing) await tx.memory.create({ data: { type: "USER_FACT", ...fact } });
    }
    return entry;
  });
  if (!assistant) {
    res.status(409).json({ error: "This message was already answered. Reload the conversation." });
    return;
  }
  res.status(201).json({ messages: [user, { ...assistant, moodChange, moodLabel: mood.label }], mood, moodChange });
}

chat.post("/", whileIdle(async (req, res) => {
  const { message } = messageInput.parse(req.body);
  await recordDailyLife();
  const turn = await withMoodTransaction(async (tx) => {
    const previous = await latestMessage(tx);
    if (previous?.role === "USER") return { pending: previous };

    const before = await latestMood(tx);
    const delta = analyzeSentiment(message);
    const reason = delta === 0 ? noChange : sentimentPrefix + (delta > 0 ? "positive words detected" : "negative words detected");
    const notBefore = (previous?.createdAt.getTime() ?? 0) + 1;
    const mood = delta === 0 ? before : await updateMood(delta, reason, tx, notBefore);
    // A sentiment change shares its timestamp with the user message for retry and history.
    const createdAt = delta === 0
      ? new Date(Math.max(Date.now(), notBefore, mood.createdAt.getTime() + 1))
      : mood.createdAt;
    const user = await tx.conversationMessage.create({ data: {
      role: "USER", content: message, moodAtTime: mood.value, createdAt,
    } });
    await applySignal({ kind: "style", message }, tx);
    await creditOpener(tx, previous, user.createdAt);
    return { user, mood, moodChange: describeChange(before.value, mood.value, reason) };
  });

  if (turn.pending) {
    res.status(409).json({ messages: [turn.pending], error: "Alex still owes a reply to your previous message. Use Retry first." });
    return;
  }
  await replyTo(res, turn);
}));

chat.post("/retry", whileIdle(async (_req, res) => {
  const user = await latestMessage();
  if (user?.role !== "USER") {
    res.status(409).json({ error: "There is no unanswered message to retry." });
    return;
  }
  await replyTo(res, { user, ...await describeSavedTurn(user) });
}));

let opening = false;
const openerIdleMs = 30 * 60 * 1000;

function canOpen(last: ConversationMessage | null) {
  // Leave unanswered user turns available for the retry endpoint.
  return !last || (last.role === "ASSISTANT" && Date.now() - last.createdAt.getTime() > openerIdleMs);
}

function lifeTopicWeight(event: { title: string; description: string }, weights: Record<string, number>) {
  const text = event.title + " " + event.description;
  if (/football|arsenal|match/i.test(text)) return weights.football;
  if (/band|record|music/i.test(text)) return weights.music;
  if (/travel|trip/i.test(text)) return weights.travel;
  if (/bug|app|feature|code|design|tech/i.test(text)) return weights.technology;
  return 1;
}

chat.get("/opener", async (_req, res) => {
  res.set("Cache-Control", "no-store");
  if (sending || opening) {
    res.json({ opener: null });
    return;
  }
  opening = true;
  try {
    await evaluateOverdueOpeners();
    const [last, settings] = await Promise.all([
      latestMessage(),
      db.adaptationSettings.findUniqueOrThrow({ where: { id: SETTINGS_ID } }),
    ]);
    if (!canOpen(last) || Math.random() >= settings.initiativeLevel) {
      res.json({ opener: null });
      return;
    }

    checkAIConfiguration();
    await recordDailyLife();
    const weights = settings.topicWeights as Record<string, number>;
    const [profile, mood, event, news] = await Promise.all([
      db.characterProfile.findUniqueOrThrow({ where: { id: SLUG } }),
      latestMood(),
      db.lifeEvent.findFirst({ orderBy: [{ createdAt: "desc" }, { id: "desc" }] }),
      weights.news > 1 ? readNews() : Promise.resolve(null),
    ]);

    const headline = news?.status === "live" ? news.articles[0] : undefined;
    const candidates: { title: string; description: string; url?: string; weight: number }[] = [];
    if (event) candidates.push({ title: event.title, description: event.description, weight: lifeTopicWeight(event, weights) ?? 0 });
    if (headline) candidates.push({
      title: headline.title, description: headline.description ?? headline.title, url: headline.url, weight: weights.news,
    });

    let roll = Math.random() * candidates.reduce((total, item) => total + item.weight, 0);
    const topic = candidates.find((item) => (roll -= item.weight) < 0);
    if (!topic) {
      res.json({ opener: null });
      return;
    }

    const result = await generateReply({
      profile, mood, settings, memories: [], history: [],
      headlines: topic.url && headline ? [{ title: topic.title, url: topic.url, source: headline.source.name }] : [],
      message: "Start a conversation about the chosen topic.",
      openingTopic: topic,
    });
    if (topic.url && !result.sources.length) {
      res.json({ opener: null });
      return;
    }
    const opener = await withMoodTransaction(async (tx) => {
      const current = await latestMessage(tx);
      if (current?.id !== last?.id || !canOpen(current)) return null;
      return tx.conversationMessage.create({ data: {
        role: "ASSISTANT", content: result.reply, moodAtTime: mood.value,
        topic: result.topic, sources: result.sources, fictionalLife: !topic.url, isOpener: true,
      } });
    });
    res.json({ opener });
  } catch {
    res.json({ opener: null });
  } finally {
    opening = false;
  }
});

const feedbackInput = z.object({ value: z.union([z.literal(1), z.literal(-1), z.literal(0)]) }).strict();

chat.post("/:id/feedback", async (req, res) => {
  const { value } = feedbackInput.parse(req.body);
  const { id } = req.params;
  const updated = await withMoodTransaction(async (tx) => {
    const message = await tx.conversationMessage.findUnique({ where: { id } });
    if (message?.role !== "ASSISTANT") return null;
    const settings = await applySignal({ kind: "feedback", message, value }, tx);
    return { id, feedback: value || null, settings };
  });
  if (!updated) {
    res.status(404).json({ error: "Alex’s message was not found." });
    return;
  }
  res.json(updated);
});
