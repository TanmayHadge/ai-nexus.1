

// Simple hash for caching
async function hashString(str: string): Promise<string> {
    const buf = new TextEncoder().encode(str);
    const digest = await crypto.subtle.digest('SHA-256', buf);
    return Array.from(new Uint8Array(digest)).map(b => b.toString(16).padStart(2, '0')).join('').slice(0, 16);
}

const CACHE_KEY = 'nexus-answer-cache';
const CACHE_MAX = 200;

interface CacheEntry {
    response: string;
    createdAt: number;
}

function getCache(): Record<string, CacheEntry> {
    try {
        return JSON.parse(localStorage.getItem(CACHE_KEY) || '{}');
    } catch {
        return {};
    }
}

function setCache(cache: Record<string, CacheEntry>) {
    const entries = Object.entries(cache);
    // Keep only most recent 200
    if (entries.length > CACHE_MAX) {
        const sorted = entries.sort((a, b) => b[1].createdAt - a[1].createdAt).slice(0, CACHE_MAX);
        localStorage.setItem(CACHE_KEY, JSON.stringify(Object.fromEntries(sorted)));
    } else {
        localStorage.setItem(CACHE_KEY, JSON.stringify(cache));
    }
}

export async function getCachedResponse(prompt: string, model: string): Promise<string | null> {
    const key = await hashString(`${model}:${prompt}`);
    const cache = getCache();
    return cache[key]?.response ?? null;
}

export async function setCachedResponse(prompt: string, model: string, response: string) {
    const key = await hashString(`${model}:${prompt}`);
    const cache = getCache();
    cache[key] = { response, createdAt: Date.now() };
    setCache(cache);
}

// Token estimation (rough: 1 token ≈ 4 chars)
export function estimateTokens(text: string): number {
    return Math.ceil(text.length / 4);
}

export function compressPrompt(prompt: string, maxTokens = 800): string {
    const maxChars = maxTokens * 4;
    if (prompt.length <= maxChars) return prompt;
    return prompt.slice(0, maxChars) + '...';
}

export function buildSystemPrompt(): string {
    return 'You are a helpful AI study assistant for students. Give well-structured, medium-length answers with examples where applicable.';
}
