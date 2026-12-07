import { callAI, DEFAULT_MODEL, type ModelId } from './ai';

const AUTO_NOTES_MODEL: ModelId = DEFAULT_MODEL;
const MAX_CHARS_PER_CALL = 20000;
const RECURSION_CHUNK_SIZE = 15000;



/**
 * A robust chunker that tries to split by paragraphs or sentences
 */
function splitIntoChunks(text: string, maxLen: number): string[] {
    const chunks: string[] = [];
    let current = '';

    // Split roughly by double newlines or single newlines
    const paragraphs = text.split(/\n\s*\n/);

    for (const p of paragraphs) {
        if ((current.length + p.length) > maxLen) {
            if (current) chunks.push(current.trim());

            // If a single paragraph is still too big, brute-force split it
            if (p.length > maxLen) {
                let pRemaining = p;
                while (pRemaining.length > 0) {
                    chunks.push(pRemaining.substring(0, maxLen).trim());
                    pRemaining = pRemaining.substring(maxLen);
                }
                current = '';
            } else {
                current = p + '\n\n';
            }
        } else {
            current += p + '\n\n';
        }
    }
    if (current.trim()) {
        chunks.push(current.trim());
    }

    return chunks;
}

const buildStrictPrompt = (text: string, isChunk: boolean = false) => `
Convert the following AI answer into structured study notes.

STRICT RULES:
- Output valid Markdown
- Use the following sections exactly

# Summary
# Key Concepts
# Definitions
# Examples
# Formulas
# Exam Questions
# References

${isChunk ? '' : `Include YAML frontmatter exactly like this:

---
title: "Generated Title Here"
tags: ["tag1", "tag2"]
source: "AI Synthesis"
model: "${AUTO_NOTES_MODEL}"
timestamp: "${new Date().toISOString()}"
---`}

Content:
${text}
`;

const buildMergePrompt = (chunks: string[]) => `
Merge the following structured note chunks into a single, cohesive master study notes document.

STRICT RULES:
- Output valid Markdown
- Consolidate common sections (combine all summaries, group all definitions together, etc.)
- Use the following sections exactly:

# Summary
# Key Concepts
# Definitions
# Examples
# Formulas
# Exam Questions
# References

Include YAML frontmatter exactly like this:

---
title: "Generated Master Title Here"
tags: ["tag1", "tag2"]
source: "AI Synthesis"
model: "${AUTO_NOTES_MODEL}"
timestamp: "${new Date().toISOString()}"
---

Chunks to merge:
${chunks.map((c, i) => `\n--- CHUNK ${i + 1} ---\n${c}`).join('\n')}
`;

export async function convertToAutoNotes(rawText: string): Promise<string> {
    const trimmedText = rawText.trim();
    if (!trimmedText) throw new Error('No text provided');

    // Recursion base case: fits in one chunk
    if (trimmedText.length <= RECURSION_CHUNK_SIZE) {
        const result = await callAI({
            model: AUTO_NOTES_MODEL,
            prompt: buildStrictPrompt(trimmedText, false),
            mode: 'detailed',
            useCache: false
            // temperature is fixed locally in callOpenAICompatible, so we rely on prompt strictness
        });

        if (result.error) throw new Error(result.error);
        return result.content;
    }

    // Recursion step: chunk > format each > merge
    const chunks = splitIntoChunks(trimmedText, RECURSION_CHUNK_SIZE);

    // We limit parallel processing to 3 to avoid hammering the rate limit
    const formattedChunks: string[] = [];
    for (const chunk of chunks) {
        const result = await callAI({
            model: AUTO_NOTES_MODEL,
            prompt: buildStrictPrompt(chunk, true),
            mode: 'detailed',
            useCache: false
        });
        if (result.error) throw new Error(`Chunk failed: ${result.error}`);
        formattedChunks.push(result.content);
    }

    // Merge chunks
    // If the combined formatted chunks are gigantic, trim safely to fit the context limit
    const combinedChunksText = formattedChunks.join('\n\n');
    let safeCombined = combinedChunksText;
    if (safeCombined.length > MAX_CHARS_PER_CALL) {
        safeCombined = safeCombined.substring(0, MAX_CHARS_PER_CALL) + "... [Truncated for merge context]";
    }

    const mergeResult = await callAI({
        model: AUTO_NOTES_MODEL,
        prompt: buildMergePrompt(formattedChunks),
        mode: 'detailed',
        useCache: false
    });

    if (mergeResult.error) throw new Error(`Merge failed: ${mergeResult.error}`);
    return mergeResult.content;
}

export function extractTitleFromNotes(markdown: string): string {
    // Try to extract from YAML frontmatter
    const titleMatch = markdown.match(/title:\s*"?([^"\n]+)"?/);
    if (titleMatch && titleMatch[1]) return titleMatch[1].trim();

    // Fallback: first Header 1
    const h1Match = markdown.match(/^#\s+(.+)$/m);
    if (h1Match && h1Match[1]) return h1Match[1].trim();

    return 'Auto-Generated Study Notes';
}
