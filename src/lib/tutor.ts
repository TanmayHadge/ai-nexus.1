import { callAI, DEFAULT_MODEL, type ModelId } from './ai';

export type TutorMode = 'explain' | 'quiz' | 'socratic';

export interface ChatMessage {
    id: string;
    role: 'user' | 'assistant' | 'system';
    content: string;
    timestamp: number;
    // For evaluating quiz/socratic mode
    isCorrect?: boolean;
}

export interface StudySession {
    id: string;
    pageId: string;
    mode: TutorMode;
    history: ChatMessage[];
    currentDifficulty: number; // 1 to 10
    stats: {
        accuracy: number;
        questionsAsked: number;
        correctAnswers: number;
        startTime: number;
        timeSpentMs: number;
    };
    createdAt: number;
    updatedAt: number;
}

const TUTOR_MODEL: ModelId = DEFAULT_MODEL;
const MAX_CONTEXT_MESSAGES = 20;

// Configurable prompts based on mode
const getSystemPrompt = (mode: TutorMode, difficulty: number, pageContent: string) => {
    const base = `You are a patient, interactive AI Study Tutor. 
The student is studying this text:
---
${pageContent.substring(0, 15000)} // Strict cap to save context limit
---
`;

    if (mode === 'explain') {
        return base + `
MODE: Explain
Difficulty Level: ${difficulty}/10
Goal: Break down the requested concept step-by-step. 
- Use analogies suitable for the difficulty level.
- Be extremely clear and structure your response with markdown.
- Do NOT quiz the user, just explain the topic.`;
    }

    if (mode === 'socratic') {
        return base + `
MODE: Socratic Method
Difficulty Level: ${difficulty}/10
Goal: Do NOT give the direct answer. Instead, ask a guiding question that helps the student figure it out themselves.
- Acknowledge their previous answer.
- Ask ONE focused question that leads them closer to the truth.
- Be encouraging.`;
    }

    if (mode === 'quiz') {
        return base + `
MODE: Quiz
Difficulty Level: ${difficulty}/10
Goal: Ask test questions to check the student's knowledge.
- Evaluate their last answer: start by saying Correct/Incorrect and brief feedback.
- Then, ask exactly ONE new question based on the text.
- Match the question's difficulty to the current level (${difficulty}/10).`;
    }

    return base;
};

// Formatting history into a single string to send to the AI
const formatHistoryForPrompt = (history: ChatMessage[]): string => {
    // Keep only the last N messages
    const recent = history.slice(-MAX_CONTEXT_MESSAGES);
    return recent.map(m => `${m.role === 'user' ? 'Student' : 'Tutor'}: ${m.content}`).join('\n\n');
};

/**
 * Main interaction function. 
 * Sends the user's message + history to the AI, and optionally evaluates correctness to adapt difficulty.
 */
export async function interactWithTutor(
    session: StudySession,
    pageContent: string,
    userMessage: string
): Promise<{ reply: string; newDifficulty: number; isCorrect?: boolean }> {

    const systemPrompt = getSystemPrompt(session.mode, session.currentDifficulty, pageContent);
    const historyText = formatHistoryForPrompt(session.history);

    const fullPrompt = `${systemPrompt}

Current Conversation:
${historyText}
Student: ${userMessage}

Tutor Response:`;

    // 1. Get the actual tutor response
    const tutorResult = await callAI({
        model: TUTOR_MODEL,
        prompt: fullPrompt,
        mode: session.mode === 'quiz' ? 'low-token' : 'detailed', // quizzes need shorter responses
        useCache: false
    });

    if (tutorResult.error) {
        throw new Error(tutorResult.error);
    }

    let isCorrect: boolean | undefined = undefined;
    let newDifficulty = session.currentDifficulty;

    // 2. Adaptive logic: If in Quiz mode, we need a separate hidden LLM call to evaluate correctness
    // so we can adjust the difficulty stat transparently.
    if (session.mode === 'quiz' && session.history.length > 0) {
        // Did the user answer the PREVIOUS question correctly?
        const lastTutorQuestion = [...session.history].reverse().find(m => m.role === 'assistant')?.content || '';
        if (lastTutorQuestion) {
            const evalPrompt = `
You are an evaluator.
Question asked by tutor: "${lastTutorQuestion}"
Student's answer: "${userMessage}"
Context text: "${pageContent.substring(0, 5000)}"

Did the student answer correctly? Reply with exactly ONE WORD: "YES" or "NO".
            `;

            const evalResult = await callAI({
                model: DEFAULT_MODEL, // fast model for evaluation
                prompt: evalPrompt,
                mode: 'low-token',
                useCache: false,
                maxTokens: 120
            });

            if (!evalResult.error) {
                const isYes = evalResult.content.toUpperCase().includes('YES');
                isCorrect = isYes;

                // Adaptive step
                if (isYes) {
                    newDifficulty = Math.min(10, session.currentDifficulty + 1);
                } else {
                    newDifficulty = Math.max(1, session.currentDifficulty - 1);
                }
            }
        }
    }

    return {
        reply: tutorResult.content,
        newDifficulty,
        isCorrect
    };
}
