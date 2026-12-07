import { create } from 'zustand';
import { db } from '../lib/db';
import type { Subject, Notebook, Page, RecycleBinItem } from '../lib/db';
import { callAI, DEFAULT_MODEL } from '../lib/ai';
import { useAppStore } from './appStore';

interface NotebookState {
    subjects: Subject[];
    notebooks: Notebook[];
    pages: Page[];
    activeSubjectId: string | null;
    activeNotebookId: string | null;
    activePageId: string | null;
    recycleBin: RecycleBinItem[];
    searchQuery: string;
    isLoading: boolean;

    loadAll: () => Promise<void>;
    createSubject: (name: string, emoji: string, color: string) => Promise<Subject>;
    createNotebook: (subjectId: string, name: string) => Promise<Notebook>;
    createPage: (notebookId: string, subjectId: string, title: string, initialContent?: string, optionalParams?: Partial<Page>) => Promise<Page>;
    updatePage: (id: string, patch: Partial<Page>) => Promise<void>;
    deletePage: (id: string) => Promise<void>;
    deleteNotebook: (id: string) => Promise<void>;
    deleteSubject: (id: string) => Promise<void>;
    setActive: (subjectId?: string | null, notebookId?: string | null, pageId?: string | null) => void;
    setSearchQuery: (q: string) => void;
    searchPages: (q: string) => Page[];
    restoreItem: (id: string) => Promise<void>;
    emptyRecycleBin: () => Promise<void>;
    permanentlyDelete: (id: string) => Promise<void>;
    combinePages: (pageIds: string[], options: { removeDuplicates: boolean; deleteOriginals: boolean }) => Promise<void>;
    removeDuplicates: (pageId: string) => Promise<void>;
}

const uid = () => Math.random().toString(36).slice(2) + Date.now().toString(36);

export const useNotebookStore = create<NotebookState>((set, get) => ({
    subjects: [],
    notebooks: [],
    pages: [],
    activeSubjectId: null,
    activeNotebookId: null,
    activePageId: null,
    recycleBin: [],
    searchQuery: '',
    isLoading: false,

    loadAll: async () => {
        set({ isLoading: true });
        // Auto-cleanup items older than 30 days
        const thirtyDaysAgo = Date.now() - 30 * 24 * 60 * 60 * 1000;
        const oldTrash = await db.recycleBin.where('deletedAt').below(thirtyDaysAgo).toArray();
        for (const item of oldTrash) await db.recycleBin.delete(item.id);

        let [subjects, notebooks, pages, recycleBin] = await Promise.all([
            db.subjects.orderBy('createdAt').toArray(),
            db.notebooks.orderBy('createdAt').toArray(),
            db.pages.orderBy('updatedAt').reverse().toArray(),
            db.recycleBin.orderBy('deletedAt').reverse().toArray(),
        ]);

        // Seed default subject if none exist
        if (subjects.length === 0) {
            const general: Subject = { id: uid(), name: 'General', emoji: '📚', color: '#7C6AF7', createdAt: Date.now() };
            await db.subjects.add(general);
            subjects = [general];
        }

        const state = get();
        set({
            subjects, notebooks, pages, recycleBin, isLoading: false,
            activeSubjectId: state.activeSubjectId || subjects[0]?.id || null,
            activeNotebookId: state.activeNotebookId || (notebooks.find(n => n.subjectId === (state.activeSubjectId || subjects[0]?.id))?.id || null)
        });
    },

    createSubject: async (name, emoji, color) => {
        const subject: Subject = { id: uid(), name, emoji, color, createdAt: Date.now() };
        await db.subjects.add(subject);
        set((s) => ({ subjects: [...s.subjects, subject] }));
        return subject;
    },

    createNotebook: async (subjectId, name) => {
        const notebook: Notebook = { id: uid(), subjectId, name, createdAt: Date.now() };
        await db.notebooks.add(notebook);
        set((s) => ({ notebooks: [...s.notebooks, notebook] }));
        return notebook;
    },

    createPage: async (notebookId, subjectId, title, initialContent = '', optionalParams = {}) => {
        const page: Page = {
            id: uid(),
            notebookId,
            subjectId,
            title,
            content: initialContent,
            tags: [],
            starred: false,
            createdAt: Date.now(),
            updatedAt: Date.now(),
            ...optionalParams
        };
        await db.pages.add(page);
        set((s) => ({ pages: [page, ...s.pages] }));
        return page;
    },

    updatePage: async (id, patch) => {
        await db.pages.update(id, { ...patch, updatedAt: Date.now() });
        set((s) => ({
            pages: s.pages.map((p) => (p.id === id ? { ...p, ...patch, updatedAt: Date.now() } : p)),
        }));
    },

    deletePage: async (id) => {
        const page = get().pages.find(p => p.id === id);
        if (!page) return;
        const binItem: RecycleBinItem = { id: uid(), type: 'page', itemData: page, deletedAt: Date.now() };
        await db.recycleBin.add(binItem);
        await db.pages.delete(id);
        set((s) => ({
            pages: s.pages.filter((p) => p.id !== id),
            recycleBin: [binItem, ...s.recycleBin],
            activePageId: s.activePageId === id ? null : s.activePageId,
        }));
    },

    deleteNotebook: async (id) => {
        const notebook = get().notebooks.find(n => n.id === id);
        if (!notebook) return;

        // Move to recycle bin
        const binItem: RecycleBinItem = { id: uid(), type: 'notebook', itemData: notebook, deletedAt: Date.now() };
        await db.recycleBin.add(binItem);

        await db.pages.where('notebookId').equals(id).delete();
        await db.notebooks.delete(id);
        set((s) => ({
            notebooks: s.notebooks.filter((n) => n.id !== id),
            pages: s.pages.filter((p) => p.notebookId !== id),
            recycleBin: [binItem, ...s.recycleBin],
            activeNotebookId: s.activeNotebookId === id ? null : s.activeNotebookId,
        }));
    },

    deleteSubject: async (id) => {
        const nbIds = get().notebooks.filter((n) => n.subjectId === id).map((n) => n.id);
        for (const nbId of nbIds) await db.pages.where('notebookId').equals(nbId).delete();
        await db.notebooks.where('subjectId').equals(id).delete();
        await db.subjects.delete(id);
        set((s) => ({
            subjects: s.subjects.filter((sub) => sub.id !== id),
            notebooks: s.notebooks.filter((n) => n.subjectId !== id),
            pages: s.pages.filter((p) => p.subjectId !== id),
        }));
    },

    setActive: (subjectId, notebookId, pageId) => {
        set((s) => ({
            activeSubjectId: subjectId !== undefined ? subjectId : s.activeSubjectId,
            activeNotebookId: notebookId !== undefined ? notebookId : s.activeNotebookId,
            activePageId: pageId !== undefined ? pageId : s.activePageId,
        }));
    },

    setSearchQuery: (q) => set({ searchQuery: q }),

    searchPages: (q) => {
        if (!q.trim()) return [];
        const lower = q.toLowerCase();
        return get().pages.filter(
            (p) =>
                p.title.toLowerCase().includes(lower) ||
                p.content.toLowerCase().includes(lower) ||
                p.tags.some((t) => t.toLowerCase().includes(lower))
        );
    },

    restoreItem: async (id) => {
        const binItem = await db.recycleBin.get(id);
        if (!binItem) return;

        await db.recycleBin.delete(id);

        const state = get();
        if (binItem.type === 'page') {
            const parsedData = binItem.itemData as Page;
            // Check if notebook still exists, if not, put it in the first available notebook
            let targetNbId = parsedData.notebookId;
            let targetSubId = parsedData.subjectId;
            if (!state.notebooks.find(n => n.id === targetNbId)) {
                if (state.notebooks.length > 0) {
                    targetNbId = state.notebooks[0].id;
                    targetSubId = state.notebooks[0].subjectId;
                } else {
                    return; // Nowhere to put it
                }
            }
            const restoredPage = { ...parsedData, notebookId: targetNbId, subjectId: targetSubId };
            await db.pages.add(restoredPage);
            set(s => ({ pages: [restoredPage, ...s.pages], recycleBin: s.recycleBin.filter(b => b.id !== id) }));
        } else if (binItem.type === 'notebook') {
            const parsedData = binItem.itemData as Notebook;
            let targetSubId = parsedData.subjectId;
            if (!state.subjects.find(s => s.id === targetSubId)) {
                if (state.subjects.length > 0) targetSubId = state.subjects[0].id;
                else return;
            }
            const restoredNb = { ...parsedData, subjectId: targetSubId };
            await db.notebooks.add(restoredNb);
            set(s => ({ notebooks: [restoredNb, ...s.notebooks], recycleBin: s.recycleBin.filter(b => b.id !== id) }));
        }
    },

    permanentlyDelete: async (id) => {
        await db.recycleBin.delete(id);
        set(s => ({ recycleBin: s.recycleBin.filter(b => b.id !== id) }));
    },

    emptyRecycleBin: async () => {
        await db.recycleBin.clear();
        set({ recycleBin: [] });
    },

    combinePages: async (pageIds: string[], options: { removeDuplicates: boolean; deleteOriginals: boolean }) => {
        const state = get();
        const pagesToCombine = state.pages
            .filter(p => pageIds.includes(p.id))
            .sort((a, b) => pageIds.indexOf(a.id) - pageIds.indexOf(b.id));

        if (pagesToCombine.length < 2) return;

        const firstPage = pagesToCombine[0];
        const combinedNodes: any[] = [];
        const seenParagraphs = new Set<string>();

        for (const p of pagesToCombine) {
            let contentObj: any = { type: 'doc', content: [] };
            try {
                contentObj = JSON.parse(p.content);
            } catch (e) {
                contentObj = { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: p.content }] }] };
            }

            // Separator between pages if not first
            if (combinedNodes.length > 0) {
                combinedNodes.push({ type: 'horizontalRule' });
                combinedNodes.push({
                    type: 'paragraph',
                    content: [{
                        type: 'text',
                        text: `Merged from: ${p.title || 'Untitled'}`,
                        marks: [{ type: 'textStyle', attrs: { color: 'var(--text-secondary)' } }]
                    }]
                });
            }

            if (contentObj.content) {
                for (const node of contentObj.content) {
                    if (options.removeDuplicates) {
                        const str = JSON.stringify(node);
                        if (seenParagraphs.has(str)) continue;
                        seenParagraphs.add(str);
                    }
                    combinedNodes.push(node);
                }
            }
        }

        const combinedContent = JSON.stringify({ type: 'doc', content: combinedNodes });
        const newPage = await state.createPage(
            firstPage.notebookId,
            firstPage.subjectId,
            `Combined (${pagesToCombine.length} pages)`,
            combinedContent
        );

        if (options.deleteOriginals) {
            for (const pId of pageIds) {
                await state.deletePage(pId);
            }
        }

        // Always set the new combined page as active
        state.setActive(firstPage.subjectId, firstPage.notebookId, newPage.id);
    },

    removeDuplicates: async (pageId) => {
        const state = get();
        const page = state.pages.find(p => p.id === pageId);
        if (!page) return;

        const { hasAnyApiKey } = useAppStore.getState();
        if (!hasAnyApiKey()) return;

        try {
            // Very naive duplicate removal using AI
            const prompt = `Remove exact duplicate sentences or paragraphs from this text, keep formatting if possible:\n${page.content.slice(0, 3000)}`;
            const result = await callAI({ model: DEFAULT_MODEL, prompt });
            if (!result.error && result.content) {
                // Wrap in minimal valid tiptap json
                const newContent = JSON.stringify({
                    type: "doc",
                    content: [{ type: "paragraph", content: [{ type: "text", text: result.content }] }]
                });
                await state.updatePage(pageId, { content: newContent });
            }
        } catch (e) { }
    }
}));
