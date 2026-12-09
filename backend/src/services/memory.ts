import { db } from "../db";

export async function recall(message: string) {
  const words = new Set(message.toLowerCase().match(/[a-z]{3,}/g) ?? []);
  const candidates = await db.memory.findMany({ take: 100, orderBy: { createdAt: "desc" } });
  const score = (memory: typeof candidates[number]) =>
    memory.importance + memory.tags.filter((tag) => tag.toLowerCase().split(/\W+/).some((word) => words.has(word))).length * 3;
  return candidates.sort((left, right) => score(right) - score(left)).slice(0, 8);
}
