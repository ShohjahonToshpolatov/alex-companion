import { Router } from "express";
import { db } from "../db";
import { memoryInput } from "../types";

export const memory = Router();
memory.get("/", async (_req, res) => {
  res.json(await db.memory.findMany({ take: 100, orderBy: { createdAt: "desc" } }));
});
memory.post("/", async (req, res) => {
  res.status(201).json(await db.memory.create({ data: memoryInput.parse(req.body) }));
});
memory.delete("/:id", async (req, res) => {
  const result = await db.memory.deleteMany({ where: { id: req.params.id } });
  if (!result.count) {
    res.status(404).json({ error: "Memory not found." });
    return;
  }
  res.sendStatus(204);
});
