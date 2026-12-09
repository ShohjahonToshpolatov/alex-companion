export interface Profile {
  name: string;
  age: number;
  city: string;
  country: string;
  bio: string;
  personality: string;
  interests: string[];
  friends: { name: string; relationship: string; description: string }[];
}

export interface Mood {
  value: number;
  label: string;
  energy: number;
  openness: number;
  reason: string;
}

export interface LifeEvent {
  id: string;
  title: string;
  description: string;
  happenedAt: string;
}

export interface MoodChange {
  before: number;
  after: number;
  delta: number;
  reason: string;
}

export interface MoodExplanation {
  initial?: boolean;
  createdAt: string;
  value: number;
  delta: number;
  reason: string;
}

export interface ChatResult {
  messages: Message[];
  mood: Mood;
  moodChange: MoodChange;
}

export function formatMoodDelta(delta: number): string {
  return (delta < 0 ? "−" : "+") + Math.abs(delta).toFixed(2);
}

export interface Message {
  id: string;
  role: "USER" | "ASSISTANT";
  content: string;
  createdAt: string;
  moodAtTime: number;
  moodChange?: MoodChange;
  moodLabel?: string;
  topic?: string | null;
  sources?: { title: string; url: string; source: string }[] | null;
  fictionalLife?: boolean;
  feedback?: 1 | -1 | null;
}

export interface Memory {
  id: string;
  type: "USER_FACT" | "CHARACTER_EVENT" | "FRIEND_EVENT";
  content: string;
  importance: number;
  tags: string[];
  createdAt: string;
}

export interface Settings {
  topicWeights: Record<"technology" | "music" | "football" | "travel" | "news", number>;
  initiativeLevel: number;
  formalityLevel: number;
  responseLength: "SHORT" | "MEDIUM" | "LONG";
}

export interface News {
  title: string;
  status: "live" | "cached" | "unconfigured" | "unavailable";
  articles: { title: string; description: string | null; url: string; publishedAt: string; source: { name: string } }[];
}

export interface StoryArc {
  id: string;
  title: string;
  character: string;
  status: "ARC_ACTIVE" | "ARC_RESOLVED";
  stage: number;
  total: number;
  summary: string;
  description: string | null;
}

export interface AdaptationLog {
  id: string;
  signal: string;
  field: string;
  before: number;
  after: number;
  reason: string;
  createdAt: string;
}
