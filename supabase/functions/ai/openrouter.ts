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
  type AiAttachment,
  type AiProvider,
  type AiRequest,
  type AiResult,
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

    let response: Response;
    try {
      response = await fetch(URL, {
        method: 'POST',
        headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(TIMEOUT_MS),
        body: JSON.stringify({
          model,
          max_tokens: request.maxTokens,
          messages: [{ role: 'system', content: request.system }, ...withAttachments(request)],
          response_format: {
            type: 'json_schema',
            json_schema: { name: 'answer', strict: true, schema: request.schema },
          },
          // Only send it to a provider of the model that supports the
          // answer schema; otherwise the answer could come back in any shape.
          provider: { require_parameters: true },
          // The price of the call is returned (usage.cost) for ai_usage.
          usage: { include: true },
        }),
      });
    } catch {
      throw new AiError('The AI service did not answer in time. Try again.', 504);
    }

    const body = (await response.json().catch(() => null)) as Completion | null;
    if (!response.ok || !body || body.error) {
      throw toAiError(response.status, body?.error?.message ?? '');
    }

    const choice = body.choices?.[0];
    if (choice?.message?.refusal) throw new AiError('The AI model declined this request.', 422);
    if (choice?.finish_reason === 'length') {
      throw new AiError('The AI answer was cut off because it became too long.', 502);
    }
    let json: unknown;
    try {
      json = JSON.parse(stripFence(choice?.message?.content ?? ''));
    } catch {
      throw new AiError('The AI answer could not be read.', 502);
    }

    return {
      json,
      model: body.model ?? model,
      inputTokens: body.usage?.prompt_tokens ?? 0,
      outputTokens: body.usage?.completion_tokens ?? 0,
      costEstimate: typeof body.usage?.cost === 'number' ? body.usage.cost : null,
    };
  }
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

function toAiError(status: number, reason: string): AiError {
  if (status === 401) {
    return new AiError("The server's AI key was rejected. Check the OPENROUTER_API_KEY secret.", 503);
  }
  if (status === 402) return new AiError('The AI service is out of credit.', 429);
  if (status === 403) return new AiError('The AI service refused this request.', 422);
  if (status === 404) return new AiError('The configured AI model does not exist.', 503);
  if (status === 429) return new AiError('The AI service is busy. Try again in a minute.', 429);
  if (status === 400) {
    // The service's reason (about the request's form), for the function
    // logs. No request content.
    console.error(`AI request rejected (400): ${reason}`);
    return new AiError(
      'The AI service could not accept this request. If it has a file, try a smaller or clearer one.',
      400,
    );
  }
  if (status === 408 || status === 504)
    return new AiError('The AI service did not answer in time. Try again.', 504);
  return new AiError(`The AI service returned an error (${status}).`, 502);
}
