import Dexie, { type EntityTable } from 'dexie';
import type { StudySession } from '../tutor';

export interface Subject {
    id: string;
    name: string;
    emoji: string;
    color: string;
    createdAt: number;
}

export interface Notebook {
    id: string;
    subjectId: string;
    name: string;
    createdAt: number;
}

export interface Page {
    id: string;
    notebookId: string;
    subjectId: string;
    title: string;
    content: string; // TipTap JSON string
    tags: string[];
    starred: boolean;
    createdAt: number;
    updatedAt: number;
    stickyNotes?: string; // JSON array of StickyNoteData
    rawSource?: string; // Raw AI response or uploaded file content
    model?: string; // e.g. "llama3"
    query?: string; // The prompt that generated this page
}

export interface CachedAnswer {
    id: string;
    promptHash: string;
    model: string;
    response: string;
    createdAt: number;
}

export interface QuizResult {
    id: string;
    topic: string;
    score: number;
    total: number;
    weakTopics: string[];
    createdAt: number;
}

export interface RecycleBinItem {
    id: string; // same as original page/notebook ID
    type: 'page' | 'notebook';
    itemData: any; // the full Page or Notebook object
    deletedAt: number;
}

export interface KeyValue {
    key: string;
    value: any;
}

export interface PublishedPage {
    slug: string; // the /p/{slug} identifier
    originalPageId: string;
    content: string; // TipTap JSON snapshot at time of publish
    title: string;
    password?: string; // stored plainly or simple hash for local sim
    expiresAt?: number; // timestamp
    createdAt: number;
}

export interface PageAnalytics {
    id: string; // typically same as slug
    slug: string;
    views: number;
    lastReferrers: string[]; // array of referrers like "direct", "twitter.com"
    lastViewedAt: number;
}

export interface Deck {
    id: string;
    name: string;
    description?: string;
    createdAt: number;
}

export type FlashcardStatus = 'new' | 'learning' | 'review';

export interface Flashcard {
    id: string;
    deckId: string;
    pageId?: string;
    sourceBlockId?: string;
    question: string;
    answer: string;
    tags: string[];
    difficulty: 'easy' | 'medium' | 'hard' | string;
    style: 'qa' | 'cloze' | 'image-prompt' | string;
    status: FlashcardStatus;
    ease: number;
    interval: number;
    nextReview: number;
    createdAt: number;
    updatedAt: number;
}

class NexusDB extends Dexie {
    subjects!: EntityTable<Subject, 'id'>;
    notebooks!: EntityTable<Notebook, 'id'>;
    pages!: EntityTable<Page, 'id'>;
    cachedAnswers!: EntityTable<CachedAnswer, 'id'>;
    quizResults!: EntityTable<QuizResult, 'id'>;
    studySessions!: EntityTable<StudySession, 'id'>;
    recycleBin!: EntityTable<RecycleBinItem, 'id'>;
    keyvalue!: EntityTable<KeyValue, 'key'>;
    publishedPages!: EntityTable<PublishedPage, 'slug'>;
    pageAnalytics!: EntityTable<PageAnalytics, 'id'>;
    decks!: EntityTable<Deck, 'id'>;
    flashcards!: EntityTable<Flashcard, 'id'>;

    constructor() {
        super('NexusDB');
        this.version(1).stores({
            subjects: 'id, createdAt',
            notebooks: 'id, subjectId, createdAt',
            pages: 'id, notebookId, subjectId, createdAt',
            cachedAnswers: 'id, promptHash, model, createdAt', // Renamed from 'cache'
            quizResults: 'id, createdAt',
            keyvalue: 'key' // Renamed from 'keyValue'
        });

        // Version 2: Added recycleBin and updated existing schemas
        this.version(2).stores({
            subjects: 'id, name, createdAt', // Added name
            notebooks: 'id, subjectId, name, createdAt', // Added name
            pages: 'id, notebookId, subjectId, title, starred, updatedAt, *tags', // Added title, starred, updatedAt, tags
            cachedAnswers: 'id, promptHash, model, createdAt',
            quizResults: 'id, topic, createdAt', // Added topic
            studySessions: 'id, subjectId, createdAt', // New table
            recycleBin: 'id, type, deletedAt', // New table
            keyvalue: 'key',
        }).upgrade(_tx => {
            console.log('Upgrading Dexie DB to v2 to add Recycle Bin, Study Sessions, and update existing schemas');
        });

        // Version 3: adds stickyNotes? field to Page (no index changes needed)
        this.version(3).stores({
            subjects: 'id, name, createdAt',
            notebooks: 'id, subjectId, name, createdAt',
            pages: 'id, notebookId, subjectId, title, starred, updatedAt, *tags',
            cachedAnswers: 'id, promptHash, model, createdAt',
            quizResults: 'id, topic, createdAt',
            studySessions: 'id, subjectId, createdAt',
            recycleBin: 'id, type, deletedAt',
            keyvalue: 'key',
        }).upgrade(_tx => {
            console.log('Upgrading Dexie DB to v3 to support sticky notes');
        });

        // Version 4: Added rawSource, model, query to pages (no index changes needed)
        this.version(4).stores({
            subjects: 'id, name, createdAt',
            notebooks: 'id, subjectId, name, createdAt',
            pages: 'id, notebookId, subjectId, title, starred, updatedAt, *tags',
            cachedAnswers: 'id, promptHash, model, createdAt',
            quizResults: 'id, topic, createdAt',
            studySessions: 'id, subjectId, createdAt',
            recycleBin: 'id, type, deletedAt',
            keyvalue: 'key',
        }).upgrade(_tx => {
            console.log('Upgrading Dexie DB to v4 to support Auto Notes metadata (rawSource, model, query)');
        });

        // Version 5: Real StudySession schema replacing the 'any' stub
        this.version(5).stores({
            subjects: 'id, name, createdAt',
            notebooks: 'id, subjectId, name, createdAt',
            pages: 'id, notebookId, subjectId, title, starred, updatedAt, *tags',
            cachedAnswers: 'id, promptHash, model, createdAt',
            quizResults: 'id, topic, createdAt',
            studySessions: 'id, pageId, mode, createdAt', // Changed index
            recycleBin: 'id, type, deletedAt',
            keyvalue: 'key',
        }).upgrade(_tx => {
            console.log('Upgrading Dexie DB to v5 to support Study Mode tutor sessions');
        });

        // Version 6: Add Public Page Sharing and Analytics
        this.version(6).stores({
            subjects: 'id, name, createdAt',
            notebooks: 'id, subjectId, name, createdAt',
            pages: 'id, notebookId, subjectId, title, starred, updatedAt, *tags',
            cachedAnswers: 'id, promptHash, model, createdAt',
            quizResults: 'id, topic, createdAt',
            studySessions: 'id, pageId, mode, createdAt',
            recycleBin: 'id, type, deletedAt',
            keyvalue: 'key',
            publishedPages: 'slug, originalPageId', // using slug as primary key
            pageAnalytics: 'id, slug',
        }).upgrade(_tx => {
            console.log('Upgrading Dexie DB to v6 to support Published Pages');
        });

        this.version(7).stores({
            subjects: 'id, name, createdAt',
            notebooks: 'id, subjectId, name, createdAt',
            pages: 'id, notebookId, subjectId, title, starred, updatedAt, *tags',
            cachedAnswers: 'id, promptHash, model, createdAt',
            quizResults: 'id, topic, createdAt',
            studySessions: 'id, pageId, mode, createdAt',
            recycleBin: 'id, type, deletedAt',
            keyvalue: 'key',
            publishedPages: 'slug, originalPageId',
            pageAnalytics: 'id, slug',
            decks: 'id, name, createdAt',
            flashcards: 'id, deckId, pageId, status, nextReview, createdAt',
        }).upgrade(_tx => {
            console.log('Upgrading Dexie DB to v7 to support Flashcards and Decks');
        });

        // Version 8: Add Lectures
        this.version(8).stores({
            subjects: 'id, name, createdAt',
            notebooks: 'id, subjectId, name, createdAt',
            pages: 'id, notebookId, subjectId, title, starred, updatedAt, *tags',
            cachedAnswers: 'id, promptHash, model, createdAt',
            quizResults: 'id, topic, createdAt',
            studySessions: 'id, pageId, mode, createdAt',
            recycleBin: 'id, type, deletedAt',
            keyvalue: 'key',
            publishedPages: 'slug, originalPageId',
            pageAnalytics: 'id, slug',
            decks: 'id, name, createdAt',
            flashcards: 'id, deckId, pageId, status, nextReview, createdAt',
            lectures: 'id, pageId, status, createdAt',
        }).upgrade(_tx => {
            console.log('Upgrading Dexie DB to v8 to support Lecture Mode');
        });
    }
}

export const db = new NexusDB();

// Custom storage adapter for Zustand to use IndexedDB
export const indexedDBStorage = {
    getItem: async (name: string): Promise<string | null> => {
        const item = await db.keyvalue.get(name);
        return item ? item.value : null;
    },
    setItem: async (name: string, value: string): Promise<void> => {
        await db.keyvalue.put({ key: name, value });
    },
    removeItem: async (name: string): Promise<void> => {
        await db.keyvalue.delete(name);
    },
};
