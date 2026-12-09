import Anthropic from "@anthropic-ai/sdk";

export type AIMessage = { role: "user" | "assistant"; content: string };

const keyNames = {
  gemini: "GEMINI_API_KEY",
  groq: "GROQ_API_KEY",
  anthropic: "ANTHROPIC_API_KEY",
} as const;
type Provider = keyof typeof keyNames;

export class AIConfigurationError extends Error {}

function configuredProviders() {
  const names = (process.env.AI_PROVIDER || "gemini").split(",").map((name) => name.trim().toLowerCase()).filter(Boolean);
  const configured = [...new Set(names)].flatMap((name) => {
    if (!Object.hasOwn(keyNames, name)) return [];
    const provider = name as Provider;
    const key = process.env[keyNames[provider]]?.trim();
    return key ? [{ provider, key }] : [];
  });
  if (!configured.length) {
    throw new AIConfigurationError(
      "No AI provider key is configured for AI_PROVIDER. Set GEMINI_API_KEY, GROQ_API_KEY, or ANTHROPIC_API_KEY for a selected provider.",
    );
  }
  return configured;
}

export function checkAIConfiguration(): void {
  configuredProviders();
}

async function post(url: string, headers: Record<string, string>, body: unknown) {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) throw new Error("Provider returned HTTP " + response.status);
  return response.json();
}

async function generateWith(provider: Provider, key: string, system: string, messages: AIMessage[], maxTokens: number): Promise<string> {
  switch (provider) {
    case "gemini": {
      const model = encodeURIComponent(process.env.GEMINI_MODEL || "gemini-2.5-flash");
      const response = await post(
        "https://generativelanguage.googleapis.com/v1beta/models/" + model + ":generateContent",
        { "x-goog-api-key": key },
        {
          systemInstruction: { parts: [{ text: system }] },
          contents: messages.map(({ role, content }) => ({
            role: role === "assistant" ? "model" : "user", parts: [{ text: content }],
          })),
          generationConfig: {
            maxOutputTokens: maxTokens,
            responseMimeType: "application/json",
            ...(model === "gemini-2.5-flash" ? { thinkingConfig: { thinkingBudget: 0 } } : {}),
          },
        },
      );
      const parts: { text?: string; thought?: boolean }[] = response.candidates?.[0]?.content?.parts ?? [];
      return parts.filter((part) => !part.thought).map((part) => part.text ?? "").join("");
    }
    case "groq": {
      const response = await post("https://api.groq.com/openai/v1/chat/completions", { Authorization: "Bearer " + key }, {
        model: process.env.GROQ_MODEL || "llama-3.3-70b-versatile",
        messages: [{ role: "system", content: system }, ...messages],
        max_completion_tokens: maxTokens,
      });
      return response.choices?.[0]?.message?.content ?? "";
    }
    case "anthropic": {
      const client = new Anthropic({ apiKey: key, timeout: 15_000, maxRetries: 0 });
      const response = await client.messages.create({
        model: process.env.ANTHROPIC_MODEL || "claude-haiku-4-5",
        system,
        messages,
        max_tokens: maxTokens,
      });
      return response.content.flatMap((block) => block.type === "text" ? [block.text] : []).join("");
    }
  }
}

export async function generate(system: string, messages: AIMessage[], maxTokens: number): Promise<string> {
  for (const { provider, key } of configuredProviders()) {
    try {
      const text = (await generateWith(provider, key, system, messages, maxTokens)).trim();
      if (text) return text;
    } catch {
      // Provider responses can contain request details. Log only the provider name.
      console.warn("AI request failed for provider:", provider);
    }
  }
  throw new Error("The configured AI providers could not generate a reply.");
}
