import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { PLATFORMS, type captionRequestSchema, type CaptionsDto } from "@postroom/shared";
import { z } from "zod";
import { env } from "../../env";
import { AppError } from "../../lib/errors";
import { logger } from "../../lib/logger";
import { listBestCaptions } from "../analytics/insights";

const MODEL = "claude-opus-5-6";
const TIMEOUT_MS = 60_000;

const answerSchema = z.object({
  captions: z.array(z.string()).describe("Three different captions, ready to post, without hashtags"),
  hashtags: z.array(z.string()).describe("Five to eight relevant hashtags, each starting with #"),
});

const SYSTEM = `You write social media captions for a creator.
Write in the language of the topic. Stay within the character limit. Never invent facts, numbers, offers or quotes that the topic does not contain. The three captions should take clearly different angles.
Past captions, when given, show the creator's voice: match it without copying their content.`;

function describe({ topic, tone, platforms }: z.output<typeof captionRequestSchema>, voice: string[]): string {
  const limit = Math.min(2200, ...platforms.map((id) => PLATFORMS[id].maxBody));
  return [
    `Topic or draft:\n${topic}`,
    `Tone: ${tone}`,
    platforms.length > 0 && `Platforms: ${platforms.map((id) => PLATFORMS[id].name).join(", ")}`,
    `Character limit per caption, counting hashtags that may be added later: ${limit}`,
    voice.length > 0 && `Past captions:\n${voice.map((caption) => `- ${caption}`).join("\n")}`,
  ]
    .filter(Boolean)
    .join("\n\n");
}

const unusable = () => new AppError(502, "ai_failed", "No caption came back. Reword the topic and try again.");

export async function writeCaptions(
  workspaceId: string,
  request: z.output<typeof captionRequestSchema>,
): Promise<CaptionsDto> {
  if (!env.ANTHROPIC_API_KEY) {
    throw new AppError(409, "ai_not_set_up", "Caption writing is not set up on this server");
  }
  const client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY, timeout: TIMEOUT_MS, maxRetries: 1 });
  try {
    const response = await client.beta.messages.parse({
      model: MODEL,
      max_tokens: 16_000,
      // Retries on another model if a safety filter declines a harmless topic.
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      system: SYSTEM,
      output_config: { effort: "low", format: betaZodOutputFormat(answerSchema) },
      messages: [{ role: "user", content: describe(request, await listBestCaptions(workspaceId)) }],
    });
    const answer = response.parsed_output;
    if (response.stop_reason !== "end_turn" || !answer || answer.captions.length === 0) throw unusable();
    return {
      captions: answer.captions.slice(0, 3),
      hashtags: answer.hashtags.map((tag) => `#${tag.replace(/[^\p{L}\p{N}_]/gu, "")}`).filter((tag) => tag.length > 1),
    };
  } catch (error) {
    if (error instanceof AppError) throw error;
    logger.error({ err: error }, "Writing captions failed");
    if (error instanceof Anthropic.AuthenticationError || error instanceof Anthropic.PermissionDeniedError) {
      throw new AppError(502, "ai_failed", "The caption service rejected this server's API key");
    }
    if (error instanceof Anthropic.RateLimitError) {
      throw new AppError(503, "ai_busy", "The caption service is busy. Try again in a minute.");
    }
    if (error instanceof Anthropic.APIConnectionError) {
      throw new AppError(503, "ai_unreachable", "The caption service could not be reached. Try again in a minute.");
    }
    throw unusable();
  }
}
