import type { StoryArc } from "@prisma/client";
import { z } from "zod";
import { db } from "../db";

const stages = z.array(z.object({
  title: z.string(),
  description: z.string(),
  moodImpact: z.number().min(-0.5).max(0.5),
})).min(1);

export function readStages(arc: StoryArc) {
  return stages.parse(arc.stages);
}

export async function listStoryArcs() {
  const arcs = await db.storyArc.findMany({ orderBy: [{ updatedAt: "desc" }, { id: "asc" }] });
  return arcs.map((arc) => {
    const steps = readStages(arc);
    return {
      id: arc.id, title: arc.title, character: arc.character, status: arc.status,
      stage: arc.stage, total: steps.length, summary: arc.summary,
      description: steps[arc.stage - 1]?.description ?? null,
    };
  });
}
