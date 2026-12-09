import { z } from "zod";

export const SLUG = "alex-morgan";
export const SETTINGS_ID = "alex-settings";
export const topics = ["technology", "music", "football", "travel", "news"] as const;
export const topicWeights = z.object({
  technology: z.number().min(0.2).max(2),
  music: z.number().min(0.2).max(2),
  football: z.number().min(0.2).max(2),
  travel: z.number().min(0.2).max(2),
  news: z.number().min(0.2).max(2),
}).strict();

export const adaptationInput = z.object({
  topicWeights,
  initiativeLevel: z.number().min(0.2).max(1),
  formalityLevel: z.number().min(0).max(0.7),
  responseLength: z.enum(["SHORT", "MEDIUM", "LONG"]),
}).strict();

export const memoryInput = z.object({
  type: z.enum(["USER_FACT", "CHARACTER_EVENT", "FRIEND_EVENT"]),
  content: z.string().trim().min(1).max(1000),
  importance: z.number().int().min(1).max(5),
  tags: z.array(z.string().trim().min(1).max(40)).max(10).default([]),
}).strict();
