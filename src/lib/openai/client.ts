import "server-only";
import OpenAI from "openai";
import { getOpenAIEnv } from "@/config/environment";

export interface AICompletionRequest {
  systemPrompt: string;
  userContent: string;
  model?: string;
  maxTokens?: number;
}

export interface AICompletionClient {
  completeJson(request: AICompletionRequest): Promise<{
    rawText: string;
    model: string;
  }>;
}

const DEFAULT_TIMEOUT_MS = 15_000;

export function createOpenAICompletionClient(): AICompletionClient {
  const { apiKey, model: defaultModel } = getOpenAIEnv();
  const openai = new OpenAI({
    apiKey,
    timeout: DEFAULT_TIMEOUT_MS,
    maxRetries: 1,
  });

  return {
    async completeJson(request: AICompletionRequest) {
      const model = request.model ?? defaultModel;
      const response = await openai.chat.completions.create({
        model,
        temperature: 0,
        max_tokens: request.maxTokens ?? 1200,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: request.systemPrompt },
          { role: "user", content: request.userContent },
        ],
      });

      const rawText = response.choices[0]?.message?.content ?? "";
      return {
        rawText,
        model: response.model ?? model,
      };
    },
  };
}
