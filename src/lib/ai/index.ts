// Unified AI adapter — model requests are sent through the server-side NVIDIA proxy.
import { getCachedResponse, setCachedResponse, compressPrompt, buildSystemPrompt } from '../usageControl';

export type ModelId = 'glm5' | 'kimi' | 'mistral' | 'minimax';

export const ALL_MODELS: ModelId[] = ['glm5', 'kimi', 'mistral', 'minimax'];
export const DEFAULT_MODEL: ModelId = 'minimax';

const NVIDIA_MODEL_SLUGS: Record<ModelId, string> = {
    glm5: 'z-ai/glm-5.3-flash',
    kimi: 'moonshotai/kimi-k3.1-pro',
    mistral: 'mistralai/mistral-large-4-1t-a52b',
    minimax: 'minimaxai/minimax-m3.1-flash',
};

export interface AIMessage {
    role: 'user' | 'assistant' | 'system';
    content: string;
}

export interface AIRequestOptions {
    model: ModelId;
    prompt: string;
    mode?: 'low-token' | 'detailed';
    useCache?: boolean;
    useSystemKey?: boolean;
    temperature?: number;
    maxTokens?: number;
}

export interface AIResponse {
    model: ModelId;
    content: string;
    error?: string;
    cached?: boolean;
    tokens?: number;
}

export const MODEL_NAMES: Record<ModelId, string> = {
    glm5: 'GLM-5.3 Flash',
    kimi: 'Kimi K3.1 Pro',
    mistral: 'Mistral Large 4',
    minimax: 'Minimax M3.1 Flash',
};

export const MODEL_COLORS: Record<ModelId, string> = {
    glm5: '#a855f7',
    kimi: '#22c55e',
    mistral: '#f97316',
    minimax: '#06b6d4',
};

const REASONING_EFFORT_BY_MODEL: Partial<Record<ModelId, 'low' | 'medium' | 'high'>> = {
    kimi: 'low',
    mistral: 'low',
};

function extractTextFromJsonPayload(data: any): string {
    const msg = data?.choices?.[0]?.message;
    const content = typeof msg?.content === 'string' ? msg.content.trim() : '';
    if (content) return content;
    const reasoning = typeof msg?.reasoning_content === 'string' ? msg.reasoning_content.trim() : '';
    return reasoning || 'No response';
}

async function readSseCompletion(
    res: Response,
    resetIdleTimer: () => void,
): Promise<string> {
    if (!res.body) {
        const data = await res.json();
        return extractTextFromJsonPayload(data);
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let content = '';
    let reasoning = '';

    while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        resetIdleTimer();
        buffer += decoder.decode(value, { stream: true });

        const lines = buffer.split(/\r?\n/);
        buffer = lines.pop() ?? '';

        for (const line of lines) {
            const trimmed = line.trim();
            if (!trimmed.startsWith('data:')) continue;
            const dataStr = trimmed.slice(5).trim();
            if (!dataStr || dataStr === '[DONE]') continue;
            try {
                const parsed = JSON.parse(dataStr);
                const delta = parsed?.choices?.[0]?.delta;
                if (typeof delta?.content === 'string') {
                    content += delta.content;
                }
                if (typeof delta?.reasoning_content === 'string') {
                    reasoning += delta.reasoning_content;
                }
                const message = parsed?.choices?.[0]?.message;
                if (!content && typeof message?.content === 'string') {
                    content += message.content;
                }
            } catch {
                // Ignore incomplete or non-JSON SSE lines
            }
        }
    }

    return content.trim() || reasoning.trim() || 'No response';
}

async function callNvidia(
    prompt: string,
    systemPrompt: string,
    maxTokens: number,
    model: ModelId,
    temperature = 0.7,
): Promise<string> {
    const controller = new AbortController();
    const modelSlug = NVIDIA_MODEL_SLUGS[model];
    const reasoningEffort = REASONING_EFFORT_BY_MODEL[model];
    let idleTimeoutId: ReturnType<typeof setTimeout> | undefined;
    let totalTimeoutId: ReturnType<typeof setTimeout> | undefined;
    let timedOutReason = 'Request timed out.';

    const resetIdleTimer = () => {
        if (idleTimeoutId) clearTimeout(idleTimeoutId);
        idleTimeoutId = setTimeout(() => {
            timedOutReason = 'Request timed out waiting for model response.';
            controller.abort();
        }, 45_000);
    };

    totalTimeoutId = setTimeout(() => {
        timedOutReason = 'Request timed out (120s).';
        controller.abort();
    }, 120_000);
    resetIdleTimer();

    try {
        const body: Record<string, unknown> = {
            model: modelSlug,
            messages: [
                { role: 'system', content: systemPrompt },
                { role: 'user', content: prompt },
            ],
            max_tokens: maxTokens,
            temperature,
            stream: true,
        };
        if (reasoningEffort) {
            body.reasoning_effort = reasoningEffort;
        }

        const res = await fetch('/api/ai/chat/completions', {
            method: 'POST',
            signal: controller.signal,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body),
        });

        if (!res.ok) {
            if (res.status === 429) throw new Error('RATE_LIMIT');
            const errBody = await res.text();
            let parsedError: string | undefined;
            try {
                const parsed = JSON.parse(errBody);
                if (typeof parsed?.error === 'string' && parsed.error.trim()) {
                    parsedError = parsed.error;
                }
            } catch {
                // Non-JSON error body
            }
            if (parsedError) throw new Error(parsedError);
            throw new Error(`API error ${res.status}: ${errBody.slice(0, 180)}`);
        }

        const contentType = res.headers.get('content-type') || '';
        if (contentType.includes('text/event-stream')) {
            return await readSseCompletion(res, resetIdleTimer);
        }

        const data = await res.json();
        return extractTextFromJsonPayload(data);
    } catch (error) {
        if (error instanceof Error && error.name === 'AbortError') {
            throw new Error(timedOutReason);
        }
        throw error;
    } finally {
        if (idleTimeoutId) clearTimeout(idleTimeoutId);
        if (totalTimeoutId) clearTimeout(totalTimeoutId);
    }
}

export async function callAI(options: AIRequestOptions): Promise<AIResponse> {
    const { model, prompt, mode = 'detailed', useCache = true, temperature = 0.7 } = options;
    const maxTokens = options.maxTokens ?? (mode === 'low-token' ? 500 : 2048);
    const compressedPrompt = compressPrompt(prompt, mode === 'low-token' ? 400 : 1000);
    const systemPrompt = buildSystemPrompt();

    if (useCache) {
        const cached = await getCachedResponse(compressedPrompt, model);
        if (cached) return { model, content: cached, cached: true };
    }

    try {
        const content = await callNvidia(
            compressedPrompt,
            systemPrompt,
            maxTokens,
            model,
            temperature,
        );

        if (useCache) await setCachedResponse(compressedPrompt, model, content);
        return { model, content };
    } catch (error) {
        const msg = error instanceof Error ? error.message : String(error);
        return {
            model,
            content: '',
            error: msg.includes('RATE_LIMIT')
                ? 'All API keys are currently rate-limited. Please wait a minute and try again.'
                : msg,
        };
    }
}

export async function callMultipleAI(
    prompt: string,
    models: ModelId[],
    mode: 'low-token' | 'detailed' = 'detailed'
): Promise<AIResponse[]> {
    const results = await Promise.allSettled(models.map((m) => callAI({ model: m, prompt, mode })));
    return results.map((r, i) =>
        r.status === 'fulfilled' ? r.value : { model: models[i], content: '', error: 'Request failed' }
    );
}

export async function synthesizeResponses(
    originalQuestion: string,
    responses: AIResponse[],
    mode: 'low-token' | 'detailed' = 'detailed'
): Promise<AIResponse | null> {
    const validResponses = responses.filter((r) => r.content && !r.error);
    if (validResponses.length === 0) return null;

    const combined = validResponses
        .map((r) => `[${MODEL_NAMES[r.model]}]:\n${r.content}`)
        .join('\n\n---\n\n');

    const summaryPrompt = `You are synthesizing multiple AI answers for a student's question.

Original Question: "${originalQuestion}"

Responses from different AI models:
${combined}

Create a single BEST answer that:
1. Combines the strongest points from all responses
2. Removes redundancy
3. Is well-structured with clear sections
4. Is exam-ready with key points highlighted
5. Includes a brief summary at the end

Format it clearly with headers and bullet points.`;

    return callAI({ model: DEFAULT_MODEL, prompt: summaryPrompt, mode, useCache: false });
}
