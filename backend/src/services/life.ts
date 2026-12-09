import { ArcStatus, EventType, type Prisma } from "@prisma/client";
import { updateMood, withMoodTransaction } from "./mood";
import { readStages } from "./story-arcs";

const sixHours = 6 * 60 * 60 * 1000;

const templates = {
  WORK: [
    "Fixed a tricky bug at work",
    "Had a code review with the team",
    "Deployed a new feature",
  ],
  SOCIAL: [
    "Had coffee with Daniel",
    "Texted Sophie about weekend plans",
    "Called James to catch up",
  ],
  HOBBY: [
    "Watched Arsenal match",
    "Discovered a new indie band",
    "Read a book at the park",
  ],
  NEWS_REACTION: [
    "Read about something happening in London",
    "Saw an interesting tech article",
    "Checked the football scores",
  ],
} satisfies Record<EventType, string[]>;

function pickEventType(): EventType {
  const roll = Math.random();
  if (roll < 0.30) return EventType.WORK;
  if (roll < 0.65) return EventType.SOCIAL;
  if (roll < 0.90) return EventType.HOBBY;
  return EventType.NEWS_REACTION;
}

async function advanceStoryArc(tx: Prisma.TransactionClient, now: number) {
  const active = await tx.storyArc.findMany({ where: { status: ArcStatus.ARC_ACTIVE }, orderBy: { id: "asc" } });
  if (!active.length) return null;

  const arc = active[Math.floor(Math.random() * active.length)];
  const stages = readStages(arc);
  const next = stages[arc.stage];
  if (!next) return null;

  const stage = arc.stage + 1;
  const eventType = arc.character === "Alex" ? EventType.HOBBY : EventType.SOCIAL;
  const event = await tx.lifeEvent.create({ data: {
    ...next, eventType, createdAt: new Date(now), happenedAt: new Date(now),
  } });
  await tx.memory.create({ data: {
    type: arc.character === "Alex" ? "CHARACTER_EVENT" : "FRIEND_EVENT",
    content: next.description,
    importance: 3,
    tags: [arc.title, arc.character.toLowerCase()],
  } });
  await tx.storyArc.update({ where: { id: arc.id }, data: {
    stage, summary: stages.slice(0, stage).map((step) => step.title).join(". ") + ".",
    status: stage === stages.length ? ArcStatus.ARC_RESOLVED : ArcStatus.ARC_ACTIVE,
  } });
  const mood = await updateMood(next.moodImpact, next.title, tx);
  return { event, mood };
}

export function recordDailyLife(force = false) {
  return withMoodTransaction(async (tx) => {
    const now = Date.now();
    const cutoff = now - sixHours;
    const recent = await tx.lifeEvent.findFirst({
      where: { createdAt: { gte: new Date(cutoff) } },
      select: { id: true },
    });
    if (recent && !force) return null;
    if (force || Math.random() < 0.7) {
      const step = await advanceStoryArc(tx, now);
      if (step) return step;
    }

    const eventType = pickEventType();
    const options = templates[eventType];
    const title = options[Math.floor(Math.random() * options.length)];
    const event = await tx.lifeEvent.create({ data: {
      title,
      description: title + ".",
      eventType,
      moodImpact: Math.random() * 0.4 - 0.15,
      createdAt: new Date(now),
      happenedAt: new Date(cutoff + Math.floor(Math.random() * sixHours)),
    } });

    const mood = await updateMood(event.moodImpact, event.title, tx);
    await tx.memory.create({ data: {
      type: event.eventType === EventType.SOCIAL ? "FRIEND_EVENT" : "CHARACTER_EVENT",
      content: event.description,
      importance: 2,
      tags: [event.eventType.toLowerCase()],
    } });
    return { event, mood };
  });
}
