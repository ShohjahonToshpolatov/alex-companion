import { Router } from "express";
import { listStoryArcs } from "../services/story-arcs";

export const storyArcsRouter = Router();
storyArcsRouter.get("/", async (_req, res) => {
  res.json(await listStoryArcs());
});
