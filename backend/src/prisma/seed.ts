import { storyArcs } from "./story-arcs";
import { db } from "../db";
import { SETTINGS_ID, SLUG } from "../types";

async function seed() {
  await db.$transaction([
    ...storyArcs.map((arc) => db.storyArc.upsert({ where: { id: arc.id }, create: arc, update: {} })),
    db.characterProfile.upsert({
      where: { id: SLUG },
      update: {},
      create: {
        id: SLUG,
        name: "Alex Morgan",
        age: 24,
        city: "London",
        country: "UK",
        bio: "Junior software developer at a startup. Loves indie music and football.",
        personality: "Warm, curious, casually witty, and a little self-deprecating.",
        interests: ["technology", "music", "football", "travel", "news"],
        friends: [
          { name: "Daniel", relationship: "Best friend", description: "25, works in finance" },
          { name: "Sophie", relationship: "Colleague", description: "23, designer" },
          { name: "James", relationship: "University friend", description: "24, teacher" },
        ],
      },
    }),
    db.moodState.upsert({
      where: { id: "alex-initial-mood" },
      update: {},
      create: { id: "alex-initial-mood", value: 0.6, label: "happy", energy: 0.7, openness: 0.8, reason: "Starting the day in a good mood." },
    }),
    db.adaptationSettings.upsert({
      where: { id: SETTINGS_ID },
      update: {},
      create: {
        id: SETTINGS_ID,
        topicWeights: { technology: 1, music: 1, football: 1, travel: 1, news: 1 },
        initiativeLevel: 0.6,
        formalityLevel: 0.2,
        responseLength: "MEDIUM",
      },
    }),
  ]);
}

seed().catch((error) => {
  console.error(error);
  process.exitCode = 1;
}).finally(() => db.$disconnect());
