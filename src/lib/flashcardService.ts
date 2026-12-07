import { callAI, DEFAULT_MODEL, type ModelId } from './ai';

export interface GeneratedFlashcard {
    question: string;
    answer: string;
    tags: string[];
    difficulty: 'easy' | 'medium' | 'hard';
    style: 'qa' | 'cloze' | 'image-prompt';
}

export async function generateFlashcards(
    content: string,
    numCards: number,
    difficulty: 'easy' | 'medium' | 'hard' | 'mixed',
    style: 'qa' | 'cloze' | 'image-prompt' | 'mixed',
    model: ModelId = DEFAULT_MODEL
): Promise<GeneratedFlashcard[]> {
    const systemPrompt = `You are an expert tutor and flashcard creator. Your goal is to extract the most important information from the provided text and formulate it as effective flashcards for spaced repetition (like Anki).

STRICT RULES:
1. Generate exactly ${numCards} flashcards.
2. The user has requested difficulty: ${difficulty === 'mixed' ? 'a mix of easy, medium, and hard' : difficulty}.
3. The user has requested format: ${style === 'mixed' ? 'a mix of direct Q/A, cloze deletion, and image-prompt descriptions' : style}.
   - If style is "qa": provide direct questions and concise, clear answers.
   - If style is "cloze": The question should be a sentence with a key concept occluded by "{{c1::hidden text}}", and the answer should be the hidden text or an explanation.
   - If style is "image-prompt": The question should ask to identify or describe a visual concept mentioned, e.g., "Describe the diagram of X".
4. Output MUST be valid JSON format containing an array of exactly this structure:
   [{
      "question": "...",
      "answer": "...",
      "tags": ["tag1", "tag2"],
      "difficulty": "easy" | "medium" | "hard",
      "style": "qa" | "cloze" | "image-prompt"
   }]
5. Do NOT include markdown blocks like \`\`\`json. Return ONLY the raw JSON array.
`;

    const prompt = `${systemPrompt}\n\nText to convert into flashcards:\n\n${content}\n\nPlease generate the JSON array now.`;

    try {
        const response = await callAI({
            model,
            prompt,
            mode: 'detailed',
            useCache: false
        });

        const rawText = response.content.replace(/```json/gi, '').replace(/```/g, '').trim();
        const parsed = JSON.parse(rawText) as GeneratedFlashcard[];

        if (!Array.isArray(parsed)) {
            throw new Error("AI returned invalid JSON array");
        }

        return parsed.slice(0, numCards); // Ensure limit is respected
    } catch (error) {
        console.error("Flashcard generation failed:", error);
        throw new Error("Failed to generate flashcards. Please try again or select a different model.");
    }
}

export function exportToCSV(cards: GeneratedFlashcard[], deckName: string): string {
    // Anki standard CSV: Question,Answer,Tags
    let csvContent = ``;

    for (const card of cards) {
        // Escape quotes
        const q = card.question.replace(/"/g, '""');
        const a = card.answer.replace(/"/g, '""');
        const tags = [deckName.replace(/\s+/g, '_'), ...card.tags].join(' ');

        csvContent += `"${q}","${a}","${tags}"\n`;
    }

    return csvContent;
}

export function downloadCSV(csvContent: string, deckName: string) {
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `${deckName.replace(/[^a-z0-9]/gi, '_').toLowerCase()}_flashcards.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
}
