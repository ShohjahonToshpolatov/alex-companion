import { Router } from "express";
import { recordDailyLife } from "../services/life";

export const demoToolsEnabled = () => process.env.ENABLE_DEMO_TOOLS === "true";
export const life = Router();

life.post("/advance", async (_req, res) => {
  if (!demoToolsEnabled()) {
    res.status(404).json({ error: "Demo tools are disabled." });
    return;
  }
  res.json(await recordDailyLife(true));
});
