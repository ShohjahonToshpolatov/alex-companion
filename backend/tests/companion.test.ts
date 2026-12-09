import type { ConversationMessage, Prisma } from "@prisma/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { analyzeSentiment, calculateMoodLabel } from "../src/services/mood";
import { applySignal } from "../src/services/adaptation";
import { verifyReplySources } from "../src/services/ai";
import { recordDailyLife } from "../src/services/life";

const { transaction } = vi.hoisted(() => ({ transaction: vi.fn() }));
vi.mock("../src/db", () => ({ db: { $transaction: transaction } }));

afterEach(() => vi.restoreAllMocks());

describe("mood", () => {
  it.each([
    ["Great, thanks!", .10], ["Awful and worried", -.10],
    ["Отлично, спасибо!", .10], ["Грустно и плохо", -.10],
    ["Zoʻr, rahmat!", .10], ["Yomon, g’azab!", -.10],
    ["good nice fun great wonderful excited", .20],
    ["bad awful hate angry upset worried", -.20],
    ["goodness and badly", 0],
  ])("scores %s", (message, score) => {
    expect(analyzeSentiment(message)).toBe(score);
  });

  it.each([
    [.8001, "ecstatic"], [.8, "happy"], [.5001, "happy"], [.5, "neutral"],
    [.1001, "neutral"], [.1, "melancholy"], [-.2999, "melancholy"], [-.3, "sad"],
    [-.5999, "sad"], [-.6, "distressed"], [-1, "distressed"],
  ])("labels %s as %s", (value, label) => {
    expect(calculateMoodLabel(value)).toBe(label);
  });
});

function adaptationFixture(football = 1) {
  const settings = {
    topicWeights: { technology: 1, music: 1, football, travel: 1, news: 1 },
    initiativeLevel: .6, formalityLevel: .2, responseLength: "MEDIUM",
  };
  const message = { id: "reply", topic: "football", feedback: null, feedbackImpact: 0 } as ConversationMessage;
  const tx = {
    adaptationSettings: {
      findUniqueOrThrow: async () => settings,
      update: vi.fn(async ({ data }) => Object.assign(settings, data)),
    },
    conversationMessage: {
      update: vi.fn(async ({ data }) => Object.assign(message, data)),
      updateMany: vi.fn(async () => ({ count: 0 })),
    },
    adaptationLog: { create: vi.fn(), createMany: vi.fn() },
  };
  return { settings, message, tx, client: tx as unknown as Prisma.TransactionClient };
}

describe("adaptation", () => {
  it.each([[1.95, 1, 2], [.25, -1, .2]] as const)(
    "clamps %s with %s to %s and clears the actual effect", async (start, value, bound) => {
      const { message, settings, client } = adaptationFixture(start);
      await applySignal({ kind: "feedback", message, value }, client);
      expect(settings.topicWeights.football).toBe(bound);
      await applySignal({ kind: "feedback", message, value: 0 }, client);
      expect(settings.topicWeights.football).toBe(start);
    },
  );

  it("does not stack the same vote and reverses it before applying the opposite vote", async () => {
    const { message, settings, client, tx } = adaptationFixture();
    await applySignal({ kind: "feedback", message, value: 1 }, client);
    await applySignal({ kind: "feedback", message, value: 1 }, client);
    expect(settings.topicWeights.football).toBe(1.1);
    expect(tx.adaptationLog.createMany).toHaveBeenCalledTimes(1);
    await applySignal({ kind: "feedback", message, value: -1 }, client);
    expect(settings.topicWeights.football).toBe(.9);
  });

  it.each([
    ["please answer shorter", "SHORT", .2], ["ответь короче", "SHORT", .2],
    ["qisqaroq", "SHORT", .2], ["подробнее", "LONG", .2], ["batafsilroq", "LONG", .2],
    ["more formal", "MEDIUM", .35], ["формальнее", "MEDIUM", .35], ["rasmiyroq", "MEDIUM", .35],
    ["less formal", "MEDIUM", .05],
  ])("applies %s", async (message, length, formality) => {
    const { client, settings } = adaptationFixture();
    await applySignal({ kind: "style", message }, client);
    expect(settings.responseLength).toBe(length);
    expect(settings.formalityLevel).toBe(formality);
  });

  it("caps formality at .7 and resets every setting with a single reset log", async () => {
    const { client, settings, tx } = adaptationFixture(1.7);
    for (let i = 0; i < 5; i++) await applySignal({ kind: "style", message: "more formal and more detail" }, client);
    await applySignal({ kind: "opener", responded: true }, client);
    expect(settings.formalityLevel).toBe(.7);
    await applySignal({ kind: "reset" }, client);
    expect(settings).toEqual({
      topicWeights: { technology: 1, music: 1, football: 1, travel: 1, news: 1 },
      initiativeLevel: .6, formalityLevel: .2, responseLength: "MEDIUM",
    });
    expect(tx.adaptationLog.create).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({
      data: expect.objectContaining({ signal: "reset" }),
    }));
  });
});

it("retains only exact, unique source URLs and removes inline URLs", () => {
  const source = { title: "An article", url: "https://example.org/actual", source: "Example" };
  const result = verifyReplySources({
    topic: "news", sourceUrls: [source.url, source.url + "?copy=1", source.url, "https://elsewhere.test/item"],
    reply: "Real reported news. https://elsewhere.test/item", fictionalLife: false, memories: [],
  }, [source]);
  expect(result.sources).toEqual([source]);
  expect(result.reply).toBe("Real reported news.");
});

it("advances an active arc one stage at a time and never advances it after resolution", async () => {
  vi.spyOn(Math, "random").mockReturnValue(0);
  const arc = {
    id: "arc", character: "Daniel", status: "ARC_ACTIVE", stage: 0, title: "Interview",
    stages: [
      { title: "Practice", description: "Daniel rehearsed.", moodImpact: .05 },
      { title: "Interview", description: "Daniel interviewed.", moodImpact: .1 },
    ],
  };
  const tx = {
    $executeRaw: vi.fn(),
    storyArc: {
      findMany: vi.fn(async ({ where }) => arc.status === where.status ? [arc] : []),
      update: vi.fn(async ({ data }) => Object.assign(arc, data)),
    },
    lifeEvent: { findFirst: vi.fn().mockResolvedValue(null), create: vi.fn(async ({ data }) => data) },
    memory: { create: vi.fn() },
    moodState: {
      findFirstOrThrow: vi.fn().mockResolvedValue({ value: .6, energy: .7, openness: .8, createdAt: new Date(0) }),
      create: vi.fn(async ({ data }) => data),
    },
  };
  transaction.mockImplementation(async (callback) => callback(tx));
  await recordDailyLife(true);
  expect(arc.stage).toBe(1);
  await recordDailyLife(true);
  expect(arc).toMatchObject({ stage: 2, status: "ARC_RESOLVED" });
  await recordDailyLife(true);
  expect(tx.storyArc.update).toHaveBeenCalledTimes(2);
  expect(arc.stage).toBe(2);
  expect(tx.lifeEvent.create).toHaveBeenCalledTimes(3);
});
