import type { AdaptationLog, ChatResult, LifeEvent, Memory, Message, Mood, MoodExplanation, News, Profile, Settings, StoryArc } from "../types";

export class ApiError extends Error {
  constructor(message: string, public readonly payload?: Partial<ChatResult>) {
    super(message);
  }
}

async function request<T>(path: string, method = "GET", body?: unknown): Promise<T> {
  const base = import.meta.env.VITE_API_URL || "/api";
  const response = await fetch(base + path, {
    method,
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (response.status === 204) return undefined as T;
  const payload = await response.json().catch(() => null);
  if (!response.ok || payload === null) throw new ApiError(payload?.error || "Could not reach the companion API.", payload ?? undefined);
  return payload as T;
}

export const api = {
  character: () => request<Profile>("/character"),
  chat: () => request<Message[]>("/chat"),
  send: (message: string) => request<ChatResult>("/chat", "POST", { message }),
  opener: () => request<{ opener: Message | null }>("/chat/opener"),
  feedback: (id: string, value: 1 | -1 | 0) =>
    request<{ id: string; feedback: 1 | -1 | null; settings: Settings }>("/chat/" + encodeURIComponent(id) + "/feedback", "POST", { value }),
  config: () => request<{ demoTools: boolean }>("/config"),
  advanceLife: () => request<{ event: LifeEvent; mood: Mood }>("/life/advance", "POST"),
  retryChat: () => request<ChatResult>("/chat/retry", "POST"),
  mood: async () => {
    const dashboard = await request<{ state: Mood; events: LifeEvent[] }>("/mood");
    try {
      const explanations = await request<MoodExplanation[]>("/mood/explain");
      return { ...dashboard, explanations, explanationsError: "" };
    } catch {
      return { ...dashboard, explanations: undefined, explanationsError: "Could not load mood changes." };
    }
  },
  storyArcs: () => request<StoryArc[]>("/story-arcs"),
  news: () => request<News>("/news"),
  adaptation: () => request<Settings>("/adaptation"),
  adaptationLog: () => request<AdaptationLog[]>("/adaptation/log"),
  resetAdaptation: () => request<Settings>("/adaptation/reset", "POST"),
  saveAdaptation: (settings: Settings) => request<Settings>("/adaptation", "PUT", settings),
  memories: () => request<Memory[]>("/memory"),
  addMemory: (content: string) => request<Memory>("/memory", "POST", { type: "USER_FACT", content, importance: 3 }),
  removeMemory: (id: string) => request<void>("/memory/" + encodeURIComponent(id), "DELETE"),
};
