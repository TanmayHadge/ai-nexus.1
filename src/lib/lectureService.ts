import { callAI, DEFAULT_MODEL, type ModelId } from './ai';
import { generateFlashcards, type GeneratedFlashcard } from './flashcardService';

export interface LectureConfig {
    topic: string;
    audience: string;
    durationMinutes: number;
    included: {
        lesson: boolean;
        slides: boolean;
        diagrams: boolean;
        flashcards: boolean;
        quiz: boolean;
    };
    sourceText: string;
}

export interface LectureOutline {
    title: string;
    modules: {
        title: string;
        objectives: string[];
        subtopics: string[];
        estimatedMinutes: number;
    }[];
}

export interface LectureLesson {
    moduleTitle: string;
    content: string; // Markdown text
    speakerNotes: string;
}

export interface LectureSlide {
    title: string;
    bullets: string[];
    imagePrompt?: string;
}

export interface LectureDiagram {
    moduleTitle: string;
    mermaidCode: string;
    caption: string;
}

export interface LectureQuiz {
    question: string;
    options: string[];
    correctAnswer: string;
    explanation: string;
}

// 1. Estimate generic tokens & cost
export function estimateLectureCost(config: LectureConfig): { tokens: number; dollars: string } {
    let baseTokens = config.sourceText.length / 4 + 1000; // Outline
    if (config.included.lesson) baseTokens += (config.durationMinutes * 150);
    if (config.included.slides) baseTokens += (config.durationMinutes * 50);
    if (config.included.diagrams) baseTokens += 2000;
    if (config.included.flashcards) baseTokens += 1500;
    if (config.included.quiz) baseTokens += 1000;

    const estCost = (baseTokens / 1000000) * 0.15; // assuming rough mixed model blend
    return { tokens: Math.round(baseTokens), dollars: estCost < 0.01 ? '<$0.01' : `$${estCost.toFixed(2)}` };
}

// 2. Generate Outline
export async function generateLectureOutline(config: LectureConfig, model: ModelId = DEFAULT_MODEL): Promise<LectureOutline> {
    const prompt = `You are an expert instructional designer. Create a course outline based on the following source material.
    
    Topic: ${config.topic}
    Audience: ${config.audience}
    Target Duration: ${config.durationMinutes} minutes

    Source Material:
    """${config.sourceText.slice(0, 15000)}"""

    Return ONLY a raw, complete JSON object with the following schema:
    {
      "title": "Course Title",
      "modules": [
        {
          "title": "Module Title",
          "objectives": ["obj1", "obj2"],
          "subtopics": ["sub1", "sub2"],
          "estimatedMinutes": 10
        }
      ]
    }
    Make sure the total estimated minutes adds up exactly to ${config.durationMinutes}. Output NO markdown formatting around the JSON.`;

    const res = await callAI({ prompt, model });
    let cleaned = res.content.replace(/```json/g, '').replace(/```/g, '').trim();
    return JSON.parse(cleaned);
}

// 3. Generate Lesson Text
export async function generateLectureLessons(config: LectureConfig, outline: LectureOutline, model: ModelId = DEFAULT_MODEL): Promise<LectureLesson[]> {
    const prompt = `You are a master teacher. Expand the following module outline into full, detailed lesson text and speaker notes. Tailor it to a ${config.audience} audience.
    
    Source Material limit (use as factual basis):
    """${config.sourceText.slice(0, 5000)}..."""
    
    Outline Module to expand:
    ${JSON.stringify(outline.modules)}

    Return ONLY a raw JSON array of objects conforming to this schema:
    [
      {
        "moduleTitle": "Exact Module Title from outline",
        "content": "Full markdown formatted lecture text explaining the subtopics with examples.",
        "speakerNotes": "Brief bulleted script for the presenter."
      }
    ]
    Output NO markdown formatting around the JSON.`;

    const res = await callAI({ prompt, model });
    let cleaned = res.content.replace(/```json/g, '').replace(/```/g, '').trim();
    return JSON.parse(cleaned);
}

// 4. Generate Slides
export async function generateLectureSlides(lessons: LectureLesson[], model: ModelId = DEFAULT_MODEL): Promise<LectureSlide[]> {
    const prompt = `Convert the following lesson content into high-impact presentation slides. Extract the core points into punchy bullets. Do not overwhelm the slides with text.

    Lessons:
    ${JSON.stringify(lessons).slice(0, 12000)}

    Return ONLY a raw JSON array of objects conforming to this schema:
    [
      {
        "title": "Slide Headline",
        "bullets": ["Point 1", "Point 2"],
        "imagePrompt": "A visual description for an AI image generator (optional)"
      }
    ]
    Output NO markdown formatting around the JSON.`;

    const res = await callAI({ prompt, model });
    let cleaned = res.content.replace(/```json/g, '').replace(/```/g, '').trim();
    return JSON.parse(cleaned);
}

// 5. Generate Diagrams
export async function generateLectureDiagrams(outline: LectureOutline, model: ModelId = DEFAULT_MODEL): Promise<LectureDiagram[]> {
    const prompt = `You are a technical diagrammer. Look at this course outline and generate 2-3 Mermaid.js diagrams that visually explain the hardest concepts. Only generate flowcharts (graph TD/LR) or sequenceDiagrams.

    Outline:
    ${JSON.stringify(outline)}

    Return ONLY a raw JSON array of objects conforming to this schema:
    [
      {
        "moduleTitle": "Which module this connects to",
        "mermaidCode": "graph TD\\nA-->B",
        "caption": "What this diagram shows"
      }
    ]
    Output NO markdown formatting around the JSON. Ensure the mermaidCode is correctly escaped, raw text.`;

    const res = await callAI({ prompt, model });
    let cleaned = res.content.replace(/```json/g, '').replace(/```/g, '').trim();
    return JSON.parse(cleaned);
}

// 6. Generate Quiz
export async function generateLectureQuiz(config: LectureConfig, model: ModelId = DEFAULT_MODEL): Promise<LectureQuiz[]> {
    const prompt = `Create a 5-question multiple choice quiz testing the core concepts of this material for a ${config.audience} audience.

    Material:
    ${config.sourceText.slice(0, 10000)}

    Return ONLY a raw JSON array of objects conforming to this schema:
    [
      {
        "question": "The question text",
        "options": ["A", "B", "C", "D"],
        "correctAnswer": "The exact string of the correct option",
        "explanation": "Why this is correct"
      }
    ]
    Output NO markdown formatting around the JSON.`;

    const res = await callAI({ prompt, model });
    let cleaned = res.content.replace(/```json/g, '').replace(/```/g, '').trim();
    return JSON.parse(cleaned);
}

// 7. Flashcards fallback (reuse existing logic, just a wrapper for pipeline usage)
export async function generateLectureFlashcards(config: LectureConfig, model: ModelId = DEFAULT_MODEL): Promise<GeneratedFlashcard[]> {
    return generateFlashcards(config.sourceText, 10, 'mixed', 'mixed', model);
}
