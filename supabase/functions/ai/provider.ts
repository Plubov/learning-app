/**
 * The provider-agnostic AI layer (CLAUDE.md rule 4). Everything outside the
 * adapter files talks to an AiProvider and never names a company or a model.
 *
 * A request asks for a *tier*, not a model:
 *   'plan'  - the strong model, used once per course plan, and wherever a
 *             mistake is costly: checking homework
 *   'light' - the small, cheap model for lesson content, practice and chat
 *   'read'  - the model that reads uploaded files into text: many pages, so
 *             speed and price matter, but formulas and handwriting must be right
 * Each tier goes to its own provider, and the provider decides which model
 * the tier means. The standard comes from the function's secrets:
 *   AI_PROVIDER_<TIER>  'anthropic' or 'openrouter' (default: AI_PROVIDER,
 *                       else 'anthropic')
 *   AI_MODEL_<TIER>     the model, in that provider's naming
 * so, e.g., the cheap 'light' tasks can run on another service than plans.
 * A learner may also pick their own model for 'light' and 'plan' from the
 * allowed lists (AI_LIGHT_MODELS, AI_PLAN_MODELS; stored in profiles);
 * getProvider() is the one place that applies that choice.
 */
import { AnthropicProvider } from './anthropic.ts';
import { OpenRouterProvider } from './openrouter.ts';

export type Tier = 'plan' | 'light' | 'read';

export type AiMessage = { role: 'user' | 'assistant'; content: string };

/** A file the model should look at: an image or a PDF, as base64. */
export type AiAttachment = { mediaType: string; base64: string };

export type AiRequest = {
  tier: Tier;
  system: string;
  messages: AiMessage[];
  /** Files shown to the model together with the first message, in this order. */
  attachments?: AiAttachment[];
  /** JSON Schema the answer must follow. */
  schema: Record<string, unknown>;
  maxTokens: number;
};

export type AiResult = {
  /** The parsed answer; still unchecked beyond the schema. */
  json: unknown;
  model: string;
  inputTokens: number;
  outputTokens: number;
  /** US dollars, or null when the model's price is not known. */
  costEstimate: number | null;
};

export interface AiProvider {
  /** The model a tier resolves to (also needed to log a failed call). */
  modelFor(tier: Tier): string;
  complete(request: AiRequest): Promise<AiResult>;
}

/** What a call used; failed calls can have used (and cost) tokens too. */
export type AiUsage = Pick<AiResult, 'inputTokens' | 'outputTokens' | 'costEstimate'>;

/** A failure with the HTTP status and message the app should see. */
export class AiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    /** Set when the model answered but the answer could not be used. */
    readonly usage?: AiUsage,
    /**
     * Why it failed, for ai_usage.error (comparing models): the service's
     * code and message, "timeout", "cut off". Never request or answer text.
     */
    readonly detail?: string,
  ) {
    super(message);
  }
}

/** Shortens a reason for ai_usage.error (the column holds at most 500 characters). */
export function shortReason(reason: string): string {
  const flat = reason.replace(/\s+/g, ' ').trim();
  return flat.length > 480 ? `${flat.slice(0, 480)}…` : flat;
}

const PROVIDER_SECRETS: Record<Tier, string> = {
  plan: 'AI_PROVIDER_PLAN',
  light: 'AI_PROVIDER_LIGHT',
  read: 'AI_PROVIDER_READ',
};

/** The adapter a tier is sent to. */
function providerFor(tier: Tier): AiProvider {
  const name = Deno.env.get(PROVIDER_SECRETS[tier]) || Deno.env.get('AI_PROVIDER') || 'anthropic';
  if (name === 'anthropic') return new AnthropicProvider();
  if (name === 'openrouter') return new OpenRouterProvider();
  throw new AiError(`Unknown AI provider "${name}"`, 500);
}

/** The tiers a learner may choose a model for; 'read' (files) always uses the standard. */
export type ChoosableTier = 'light' | 'plan';
export const CHOOSABLE_TIERS: readonly ChoosableTier[] = ['light', 'plan'];

/** The learner's own models (OpenRouter ids, already checked against the allowed lists). */
export type ModelChoices = Partial<Record<ChoosableTier, string>>;

/**
 * Sends each request to the provider of its tier: the learner's own model
 * when they chose one for that tier, else the server's standard.
 */
export function getProvider(choices: ModelChoices = {}): AiProvider {
  const pick = (tier: Tier) => {
    const chosen = tier === 'read' ? undefined : choices[tier];
    return chosen ? new OpenRouterProvider(chosen) : providerFor(tier);
  };
  return {
    modelFor: (tier) => pick(tier).modelFor(tier),
    complete: (request) => pick(request.tier).complete(request),
  };
}

const ALLOWED_SECRETS: Record<ChoosableTier, string> = {
  light: 'AI_LIGHT_MODELS',
  plan: 'AI_PLAN_MODELS',
};

/** The OpenRouter models learners may choose for a tier (secret AI_<TIER>_MODELS, comma-separated). */
export function allowedModels(tier: ChoosableTier): string[] {
  return (Deno.env.get(ALLOWED_SECRETS[tier]) ?? '')
    .split(',')
    .map((id) => id.trim())
    .filter((id) => id !== '');
}
