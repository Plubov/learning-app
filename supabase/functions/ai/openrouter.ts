/**
 * Adapter for OpenRouter, a service that forwards one API to many model
 * providers. The only file that knows its API. The key comes from the
 * function secret OPENROUTER_API_KEY and never leaves the server (CLAUDE.md
 * rule 3).
 *
 * A tier is sent here with AI_PROVIDER_<TIER>=openrouter; its model must then
 * be named with AI_MODEL_<TIER> (an OpenRouter model id, as listed on
 * openrouter.ai/models). There is no default model: a wrong guess would cost
 * money or fail later, so a missing setting fails at once.
 *
 * Plain fetch instead of an SDK: one POST request is all that is needed.
 */
import {
  AiError,
  shortReason,
  type AiAttachment,
  type AiProvider,
  type AiRequest,
  type AiResult,
  type AiUsage,
  type Tier,
} from './provider.ts';

const URL = 'https://openrouter.ai/api/v1/chat/completions';

export const MODEL_SECRETS: Record<Tier, string> = {
  plan: 'AI_MODEL_PLAN',
  light: 'AI_MODEL_LIGHT',
  read: 'AI_MODEL_READ',
};

/** As in anthropic.ts: Edge Functions must answer within 150 seconds. */
const TIMEOUT_MS = 135_000;

/**
 * Extra output room for models that must think before they answer
 * ("reasoning"). Their hidden thinking counts against max_tokens, so without
 * it a long lesson ran out of room before the answer was complete. Only
 * tokens that are actually used are paid for.
 */
const REASONING_ROOM = 12_000;

/** A model's thinking budget where it is set in tokens (Qwen, Gemini). */
const REASONING_BUDGET = 1024;

type ContentPart =
  | { type: 'text'; text: string }
  | { type: 'image_url'; image_url: { url: string } }
  | { type: 'file'; file: { filename: string; file_data: string } };

type Message = { role: 'system' | 'user' | 'assistant'; content: string | ContentPart[] };

type Completion = {
  model?: string;
  choices?: {
    finish_reason?: string | null;
    message?: { content?: string | null; refusal?: string | null };
    /** A provider failure after the answer had started (HTTP status still 200). */
    error?: { code?: number; message?: string };
  }[];
  usage?: { prompt_tokens?: number; completion_tokens?: number; cost?: number };
  error?: { code?: number; message?: string };
};

export class OpenRouterProvider implements AiProvider {
  /** @param model a model chosen by the learner (already checked against the allowed list). */
  constructor(private readonly model: string | null = null) {}

  modelFor(tier: Tier): string {
    return this.model ?? Deno.env.get(MODEL_SECRETS[tier]) ?? '';
  }

  async complete(request: AiRequest): Promise<AiResult> {
    const apiKey = Deno.env.get('OPENROUTER_API_KEY');
    if (!apiKey) throw new AiError('AI is not set up yet: the server has no OpenRouter key.', 503);
    const model = this.modelFor(request.tier);
    if (!model) {
      throw new AiError(`AI is not set up yet: ${MODEL_SECRETS[request.tier]} names no model.`, 503);
    }

    const thinking = await thinkingOf(model);
    let response: Response;
    try {
      response = await fetch(URL, {
        method: 'POST',
        headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(TIMEOUT_MS),
        body: JSON.stringify({
          model,
          max_tokens: request.maxTokens + thinking.room,
          // Our tasks need writing, not puzzling: thinking is switched off
          // where the model allows it, else kept short (see thinkingOf).
          ...(thinking.reasoning ? { reasoning: thinking.reasoning } : {}),
          messages: [{ role: 'system', content: request.system }, ...withAttachments(request)],
          response_format: {
            type: 'json_schema',
            json_schema: { name: 'answer', strict: true, schema: request.schema },
          },
          provider: {
            // Only send it to a provider of the model that supports the
            // answer schema; otherwise the answer could come back in any shape.
            require_parameters: true,
            // The fastest provider first: a lesson must be written within
            // the function's time limit, and slow providers ran out of it.
            sort: 'throughput',
          },
          // The price of the call is returned (usage.cost) for ai_usage.
          usage: { include: true },
        }),
      });
    } catch (error) {
      const timedOut = error instanceof DOMException && error.name === 'TimeoutError';
      throw new AiError(
        'The AI service did not answer in time. Try again.',
        504,
        undefined,
        timedOut ? `timeout after ${TIMEOUT_MS / 1000} s` : shortReason(`network: ${String(error)}`),
      );
    }

    const body = (await response.json().catch(() => null)) as Completion | null;
    const usage = {
      inputTokens: body?.usage?.prompt_tokens ?? 0,
      outputTokens: body?.usage?.completion_tokens ?? 0,
      costEstimate: typeof body?.usage?.cost === 'number' ? body.usage.cost : null,
    };
    const choice = body?.choices?.[0];
    // OpenRouter reports a provider failure during the answer with HTTP 200
    // and an error in the body; its code is the real status.
    const failure = body?.error ?? choice?.error;
    if (!response.ok || !body || failure) {
      const status = failure?.code ?? response.status;
      throw toAiError(status, failure?.message ?? (body ? '' : 'no readable body'), usage);
    }

    if (choice?.message?.refusal) {
      throw new AiError('The AI model declined this request.', 422, usage, 'refused');
    }
    if (choice?.finish_reason === 'length') {
      // A cut-off answer was still paid for: its usage goes into ai_usage.
      throw new AiError('The AI answer was cut off because it became too long.', 502, usage, 'cut off');
    }
    const text = choice?.message?.content ?? '';
    let json: unknown;
    try {
      json = JSON.parse(stripFence(text));
    } catch {
      throw new AiError(
        'The AI answer could not be read.',
        502,
        usage,
        text.trim() === '' ? `empty answer (finish ${choice?.finish_reason ?? 'unknown'})` : 'not JSON',
      );
    }

    return { json, model: body.model ?? model, ...usage };
  }
}

type Thinking = { reasoning: Record<string, unknown> | null; room: number };

/** OpenRouter's description of a model's thinking (GET /api/v1/models, field reasoning). */
type ReasoningInfo = {
  mandatory?: boolean;
  supported_efforts?: string[];
  supports_max_tokens?: boolean;
};

/** Each model's thinking, from OpenRouter's public model list; refreshed hourly. */
let reasoningInfo: { at: number; byId: Map<string, ReasoningInfo | null> } | null = null;

async function loadReasoningInfo(): Promise<Map<string, ReasoningInfo | null> | null> {
  if (reasoningInfo && Date.now() - reasoningInfo.at < 60 * 60 * 1000) return reasoningInfo.byId;
  try {
    const response = await fetch('https://openrouter.ai/api/v1/models', { signal: AbortSignal.timeout(8000) });
    if (!response.ok) return null;
    const list = ((await response.json()) as { data?: { id?: string; reasoning?: ReasoningInfo }[] }).data ?? [];
    const byId = new Map<string, ReasoningInfo | null>();
    for (const m of list) if (m.id) byId.set(m.id, m.reasoning ?? null);
    reasoningInfo = { at: Date.now(), byId };
    return byId;
  } catch {
    return null;
  }
}

/**
 * How a model is asked to think. A model that does not think gets nothing
 * extra, as before. One that may skip thinking is told to skip it (DeepSeek
 * thought for some 14,000 tokens per lesson even at "low" and ran out of
 * time). One that must think thinks as little as it allows and gets extra
 * room for it. If the list cannot be read, nothing is sent, with room.
 */
async function thinkingOf(model: string): Promise<Thinking> {
  const byId = await loadReasoningInfo();
  const info = byId ? byId.get(model) : undefined;
  if (info === null) return { reasoning: null, room: 0 };
  // Not known (list unreadable or model missing): no setting is sent, since
  // a model that does not know it would find no provider (require_parameters);
  // the room covers thinking in case the model does think.
  if (info === undefined) return { reasoning: null, room: REASONING_ROOM };
  if (info && !info.mandatory) {
    return { reasoning: info.supported_efforts?.includes('none') ? { effort: 'none' } : { enabled: false }, room: 0 };
  }
  const efforts = info.supported_efforts ?? [];
  const least = ['none', 'minimal', 'low'].find((effort) => efforts.includes(effort));
  const reasoning = least
    ? { effort: least, exclude: true }
    : info.supports_max_tokens
      ? { max_tokens: REASONING_BUDGET, exclude: true }
      : { effort: 'low', exclude: true };
  return { reasoning, room: REASONING_ROOM };
}

/** Some models wrap JSON in a ```json fence even when asked for JSON only. */
function stripFence(text: string): string {
  const match = /^\s*```(?:json)?\s*([\s\S]*?)\s*```\s*$/.exec(text);
  return match ? match[1] : text;
}

function filePart(file: AiAttachment, index: number): ContentPart {
  const url = `data:${file.mediaType};base64,${file.base64}`;
  if (file.mediaType === 'application/pdf') {
    return { type: 'file', file: { filename: `file-${index + 1}.pdf`, file_data: url } };
  }
  if (file.mediaType.startsWith('image/')) return { type: 'image_url', image_url: { url } };
  throw new AiError('This kind of file cannot be read. Use a photo (JPEG, PNG) or a PDF.', 400);
}

/** The messages in this API's form; attachments go in front of the first message's text. */
function withAttachments(request: AiRequest): Message[] {
  const files = request.attachments ?? [];
  return request.messages.map((message, i) =>
    i === 0 && files.length > 0
      ? {
          role: message.role,
          content: [...files.map(filePart), { type: 'text', text: message.content }],
        }
      : message,
  );
}

function toAiError(status: number, reason: string, usage?: AiUsage): AiError {
  const failed = userError(status);
  return new AiError(failed.message, failed.status, usage, shortReason(`${status} ${reason}`));
}

function userError(status: number): AiError {
  if (status === 401) {
    return new AiError("The server's AI key was rejected. Check the OPENROUTER_API_KEY secret.", 503);
  }
  if (status === 402) return new AiError('The AI service is out of credit.', 429);
  if (status === 403) return new AiError('The AI service refused this request.', 422);
  if (status === 404) return new AiError('The configured AI model does not exist.', 503);
  if (status === 429) return new AiError('The AI service is busy. Try again in a minute.', 429);
  if (status === 400) {
    return new AiError(
      'The AI service could not accept this request. If it has a file, try a smaller or clearer one.',
      400,
    );
  }
  if (status === 408 || status === 504)
    return new AiError('The AI service did not answer in time. Try again.', 504);
  return new AiError(`The AI service returned an error (${status}).`, 502);
}
