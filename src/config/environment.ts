import "server-only";
import { z } from "zod";
import { getPublicEnv, type PublicEnv } from "./public-env";

const serverEnvSchema = z.object({
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1, "SUPABASE_SERVICE_ROLE_KEY is required"),
  OPENAI_API_KEY: z.string().min(1, "OPENAI_API_KEY is required"),
  OPENAI_MODEL: z.string().min(1).default("gpt-4o-mini"),
  APP_BASE_URL: z.string().url().optional().default("http://localhost:3000"),
});

export type ServerEnv = PublicEnv & z.infer<typeof serverEnvSchema>;

/**
 * Validates and returns server-only + public environment variables.
 * Protected by `server-only` so secrets can never be bundled into client code.
 */
export function getServerEnv(): ServerEnv {
  const publicEnv = getPublicEnv();
  const parsed = serverEnvSchema.safeParse({
    SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY,
    OPENAI_API_KEY: process.env.OPENAI_API_KEY,
    OPENAI_MODEL: process.env.OPENAI_MODEL || undefined,
    APP_BASE_URL: process.env.APP_BASE_URL || undefined,
  });

  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
      .join("; ");
    throw new Error(`Invalid server environment configuration: ${details}`);
  }

  return {
    ...publicEnv,
    ...parsed.data,
  };
}

/**
 * Validates only the OpenAI server configuration (useful when testing AI extraction independently).
 */
export function getOpenAIEnv(): { apiKey: string; model: string } {
  const parsed = serverEnvSchema
    .pick({ OPENAI_API_KEY: true, OPENAI_MODEL: true })
    .safeParse({
      OPENAI_API_KEY: process.env.OPENAI_API_KEY,
      OPENAI_MODEL: process.env.OPENAI_MODEL || undefined,
    });

  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
      .join("; ");
    throw new Error(`Invalid OpenAI environment configuration: ${details}`);
  }

  return {
    apiKey: parsed.data.OPENAI_API_KEY,
    model: parsed.data.OPENAI_MODEL,
  };
}
