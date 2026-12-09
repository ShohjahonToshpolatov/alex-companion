import { Router } from "express";
import { db } from "../db";
import { adaptationLog, applySignal } from "../services/adaptation";
import { adaptationInput, SETTINGS_ID } from "../types";

export const adaptation = Router();

adaptation.get("/", async (_req, res) => {
  res.json(await db.adaptationSettings.findUniqueOrThrow({ where: { id: SETTINGS_ID } }));
});
adaptation.put("/", async (req, res) => {
  res.json(await applySignal({ kind: "manual", settings: adaptationInput.parse(req.body) }));
});
adaptation.get("/log", async (_req, res) => {
  res.json(await adaptationLog());
});
adaptation.post("/reset", async (_req, res) => {
  res.json(await applySignal({ kind: "reset" }));
});
