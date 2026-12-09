import "dotenv/config";
import cors from "cors";
import express, { type ErrorRequestHandler } from "express";
import { ZodError } from "zod";
import { db } from "./db";
import { adaptation } from "./routes/adaptation";
import { chat } from "./routes/chat";
import { demoToolsEnabled, life } from "./routes/life";
import { memory } from "./routes/memory";
import { moodRouter } from "./routes/mood";
import { news } from "./routes/news";
import { storyArcsRouter } from "./routes/story-arcs";
import { SLUG } from "./types";

const app = express();
app.disable("x-powered-by");
app.use(cors({ origin: process.env.FRONTEND_URL || "http://localhost:3000" }));
app.use(express.json({ limit: "32kb" }));
app.get("/api/health", (_req, res) => { res.json({ status: "ok" }); });
app.get("/api/character", async (_req, res) => {
  res.json(await db.characterProfile.findUniqueOrThrow({ where: { id: SLUG } }));
});
app.use("/api/adaptation", adaptation);
app.use("/api/chat", chat);
app.get("/api/config", (_req, res) => { res.json({ demoTools: demoToolsEnabled() }); });
app.use("/api/life", life);
app.use("/api/memory", memory);
app.use("/api/mood", moodRouter);
app.use("/api/news", news);
app.use("/api/story-arcs", storyArcsRouter);
app.use((_req, res) => { res.status(404).json({ error: "Endpoint not found." }); });

const handleError: ErrorRequestHandler = (error, _req, res, _next) => {
  if (error instanceof ZodError) {
    res.status(400).json({ error: "Invalid input.", issues: error.issues });
    return;
  }
  if (error.type === "entity.parse.failed" || error.type === "entity.too.large") {
    res.status(error.status).json({ error: "Invalid or oversized JSON body." });
    return;
  }
  console.error(error instanceof Error ? error.name : "UnknownError");
  res.status(500).json({ error: "The request failed. Check the backend and database setup." });
};
app.use(handleError);

const server = app.listen(Number(process.env.PORT || 4000), process.env.HOST || "127.0.0.1", () => {
  console.log("Alex API listening on port", process.env.PORT || 4000);
});
for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.once(signal, () => { server.close(() => { void db.$disconnect(); }); });
}
