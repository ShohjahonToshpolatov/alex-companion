import { Router } from "express";
import { readNews } from "../services/news";

export const news = Router();
news.get("/", async (_req, res) => { res.json(await readNews()); });
