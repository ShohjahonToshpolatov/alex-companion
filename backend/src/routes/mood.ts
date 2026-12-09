import { Router } from "express";
import { db } from "../db";
import { recordDailyLife } from "../services/life";
import { latestMood, moodHistory, resetMood } from "../services/mood";

export const moodRouter = Router();

moodRouter.get("/", async (_req, res) => {
  await recordDailyLife();
  const [state, events] = await Promise.all([
    latestMood(), db.lifeEvent.findMany({ take: 5, orderBy: { happenedAt: "desc" } }),
  ]);
  res.json({ state, events });
});

moodRouter.get("/current", async (_req, res) => {
  res.json(await latestMood());
});

moodRouter.get("/history", async (_req, res) => {
  res.json(await moodHistory());
});

moodRouter.post("/reset", async (_req, res) => {
  res.json(await resetMood());
});

moodRouter.get("/explain", async (_req, res) => {
  const states = await db.moodState.findMany({
    orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: 11,
  });
  res.json(states.slice(0, 10).map(({ id, createdAt, value, reason }, index) => ({
    createdAt, value, reason,
    initial: id === "alex-initial-mood",
    delta: Number((value - (states[index + 1]?.value ?? value)).toFixed(10)),
  })));
});
