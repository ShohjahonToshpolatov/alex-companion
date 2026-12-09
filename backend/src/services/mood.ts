import type { MoodState, Prisma } from "@prisma/client";
import { db } from "../db";

const newestFirst: Prisma.MoodStateOrderByWithRelationInput[] = [
  { createdAt: "desc" }, { id: "desc" },
];
const positiveWords = new Set(["great", "happy", "love", "amazing", "good", "wonderful", "excited", "fun", "nice", "thanks",
  "отлично", "рад", "рада", "люблю", "класс", "спасибо", "хорошо", "супер", "прекрасно", "замечательно", "счастлив", "доволен",
  "zo'r", "ajoyib", "yaxshi", "rahmat", "xursand", "quvonch", "quvondim", "mamnun", "go'zal", "chiroyli", "sevinch", "baxtli",
]);
const negativeWords = new Set(["sad", "bad", "terrible", "awful", "hate", "angry", "frustrated", "upset", "worried", "scared",
  "грустно", "плохо", "ужасно", "злой", "устал", "устала", "ненавижу", "печально", "страшно", "обидно", "тревожно", "разочарован",
  "yomon", "afsus", "charchadim", "g'azab", "xafa", "qayg'u", "qo'rqaman", "dahshat", "bezovta", "achchiq", "og'ir", "ranjidim",
]);

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

export const latestMood = (client: Prisma.TransactionClient = db) =>
  client.moodState.findFirstOrThrow({ orderBy: newestFirst });

export const moodHistory = () => db.moodState.findMany({ orderBy: newestFirst, take: 20 });

export function calculateMoodLabel(value: number): string {
  if (value > 0.8) return "ecstatic";
  if (value > 0.5) return "happy";
  if (value > 0.1) return "neutral";
  if (value > -0.3) return "melancholy";
  if (value > -0.6) return "sad";
  return "distressed";
}

export function analyzeSentiment(message: string): number {
  const words = message.normalize("NFC").toLowerCase().replace(/[’‘ʻʼ`]/g, "'").match(/\p{L}+(?:'\p{L}+)*/gu) ?? [];
  let positive = 0;
  let negative = 0;
  for (const word of words) {
    if (positiveWords.has(word)) positive++;
    if (negativeWords.has(word)) negative++;
  }
  return (Math.min(positive, 4) - Math.min(negative, 4)) / 20;
}

export function withMoodTransaction<T>(action: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
  return db.$transaction(async (tx) => {
    // Serialize mood writes and the life-event cooldown check across backend processes.
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(76153, 1)`;
    return action(tx);
  }, { isolationLevel: "ReadCommitted" });
}

function nextMoodTime(previous: MoodState | null): Date {
  return new Date(Math.max(Date.now(), (previous?.createdAt.getTime() ?? 0) + 1));
}

export function updateMood(delta: number, reason: string, tx?: Prisma.TransactionClient, notBefore = 0): Promise<MoodState> {
  async function apply(client: Prisma.TransactionClient): Promise<MoodState> {
    const previous = await latestMood(client);
    const value = clamp(previous.value + delta, -1, 1);
    const shift = clamp(delta * 0.25, -0.05, 0.05);
    return client.moodState.create({ data: {
      value,
      label: calculateMoodLabel(value),
      energy: clamp(previous.energy + shift, 0, 1),
      openness: clamp(previous.openness + shift, 0, 1),
      reason,
      createdAt: new Date(Math.max(nextMoodTime(previous).getTime(), notBefore)),
    } });
  }
  return tx ? apply(tx) : withMoodTransaction(apply);
}

export function resetMood(): Promise<MoodState> {
  return withMoodTransaction(async (tx) => {
    const previous = await tx.moodState.findFirst({ orderBy: newestFirst });
    return tx.moodState.create({ data: {
      value: 0.6,
      energy: 0.7,
      openness: 0.8,
      label: "happy",
      reason: "Reset to default",
      createdAt: nextMoodTime(previous),
    } });
  });
}
