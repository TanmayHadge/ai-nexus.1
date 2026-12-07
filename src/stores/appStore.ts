import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { indexedDBStorage } from '../lib/db';
import toast from 'react-hot-toast';

export type Theme = 'dark' | 'light';
export type Page = 'nexus' | 'notebook' | 'exam' | 'quiz' | 'flashcards' | 'analytics' | 'settings' | 'history' | 'auto-notes' | 'study-mode';

export interface HistoryEntry {
    id: string;
    question: string;
    responses: { model: string; content: string; error?: string }[];
    timestamp: number;
}

export interface User {
    name: string;
    avatar?: string;
    joinedAt: number;
}

interface AppState {
    theme: Theme;
    currentPage: Page;
    sidebarCollapsed: boolean;
    apiKeyCount: number | null;
    dailyUsage: {
        date: string;
        count: number;
    };
    dailyLimit: number;
    showApiConfig: boolean;
    history: HistoryEntry[];
    nexusState: {
        question: string;
        responses: any[];
        hasAnswers: boolean;
    };
    user: User | null;
    isAuthenticated: boolean;

    setTheme: (t: Theme) => void;
    toggleTheme: () => void;
    setCurrentPage: (p: Page) => void;
    toggleSidebar: () => void;
    setApiKeyCount: (count: number) => void;
    incrementUsage: () => boolean;
    resetUsageIfNewDay: () => void;
    setShowApiConfig: (v: boolean) => void;
    hasAnyApiKey: () => boolean;
    addHistory: (entry: Omit<HistoryEntry, 'id' | 'timestamp'>) => void;
    clearHistory: () => void;
    setNexusState: (state: Partial<AppState['nexusState']>) => void;
    login: (name: string) => void;
    logout: () => void;
    updateUser: (data: Partial<User>) => void;
}

export const useAppStore = create<AppState>()(
    persist(
        (set, get) => ({
            theme: 'dark',
            currentPage: 'nexus',
            sidebarCollapsed: false,
            apiKeyCount: null,
            dailyUsage: { date: '', count: 0 },
            dailyLimit: 50,
            showApiConfig: false,
            history: [],
            nexusState: { question: '', responses: [], hasAnswers: false },
            user: null,
            isAuthenticated: false,

            setTheme: (t) => {
                set({ theme: t });
                document.documentElement.className = t === 'light' ? 'light' : '';
            },
            toggleTheme: () => {
                const next = get().theme === 'dark' ? 'light' : 'dark';
                get().setTheme(next);
            },
            setCurrentPage: (p) => set({ currentPage: p }),
            toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
            setApiKeyCount: (count) => set({ apiKeyCount: count }),

            incrementUsage: () => {
                const { dailyUsage, dailyLimit } = get();
                const today = new Date().toDateString();
                if (dailyUsage.date !== today) {
                    set({ dailyUsage: { date: today, count: 1 } });
                    return true;
                }
                if (dailyUsage.count >= dailyLimit) return false;
                set({ dailyUsage: { ...dailyUsage, count: dailyUsage.count + 1 } });
                return true;
            },
            resetUsageIfNewDay: () => {
                const { dailyUsage } = get();
                const today = new Date().toDateString();
                if (dailyUsage.date !== today) {
                    set({ dailyUsage: { date: today, count: 0 } });
                }
            },
            setShowApiConfig: (v) => set({ showApiConfig: v }),
            hasAnyApiKey: () => (get().apiKeyCount ?? 0) > 0,
            addHistory: (entry) => set((s) => ({
                history: [
                    { ...entry, id: Date.now().toString(), timestamp: Date.now() },
                    ...s.history,
                ].slice(0, 50),
            })),
            clearHistory: () => set({ history: [] }),
            setNexusState: (state) => set((s) => ({ nexusState: { ...s.nexusState, ...state } })),
            login: (name) => set({
                user: { name, joinedAt: Date.now() },
                isAuthenticated: true
            }),
            logout: () => {
                set({ isAuthenticated: false });
                toast.success('Logged out successfully');
            },
            updateUser: (data) => set((s) => ({
                user: s.user ? { ...s.user, ...data } : null
            })),
        }),
        {
            name: 'nexus-global-db-v1',
            storage: createJSONStorage(() => indexedDBStorage),
            version: 1,
            migrate: (persistedState) => {
                if (typeof persistedState !== 'object' || persistedState === null) return {};
                const cleanState = { ...persistedState } as Record<string, unknown>;
                delete cleanState.apiKeys;
                delete cleanState.apiKeyCount;
                return cleanState;
            },
            partialize: ({ apiKeyCount: _apiKeyCount, ...state }) => state,
        }
    )
);
