export interface AppEnv {
  GEMINI_API_KEY?: string;
  CREATOR_HMAC_SECRET?: string;
  HYDROGEN_MODEL?: string;
  HYDROGEN_MODELS?: string;
  NEON_MODEL?: string;
  FALLBACK_MODEL?: string;
  MINIGAME_MODEL?: string;
  WORLD_STATE_PATH?: string;
}

export function resolveRuntimeEnv(): AppEnv {
  // October is human-only. A leftover deployment secret must never enable paid AI.
  return {
    GEMINI_API_KEY: undefined,
    CREATOR_HMAC_SECRET: process.env.CREATOR_HMAC_SECRET?.trim() || undefined,
    HYDROGEN_MODEL: process.env.HYDROGEN_MODEL?.trim() || "gemini-4-hydrogen",
    HYDROGEN_MODELS: process.env.HYDROGEN_MODELS?.trim() || undefined,
    NEON_MODEL: process.env.NEON_MODEL?.trim() || "gemini-4-hydrogen",
    FALLBACK_MODEL: process.env.FALLBACK_MODEL?.trim() || "gemini-3.5-flash-lite",
    MINIGAME_MODEL: process.env.MINIGAME_MODEL?.trim() || undefined,
    WORLD_STATE_PATH: process.env.WORLD_STATE_PATH?.trim() || undefined,
  };
}
