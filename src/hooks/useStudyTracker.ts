import { useEffect, useRef } from 'react';
import { useAppStore } from '../stores/appStore';
import { useNotebookStore } from '../stores/notebookStore';
import { db } from '../lib/db';

export const useStudyTracker = () => {
    const { currentPage } = useAppStore();
    const { activeSubjectId, activePageId, pages } = useNotebookStore();
    const startTimeRef = useRef<number>(Date.now());

    useEffect(() => {
        // When the page or context changes, record the previous session
        const handleSessionEnd = async () => {
            const endTime = Date.now();
            const duration = Math.round((endTime - startTimeRef.current) / 1000); // seconds

            // Only record sessions longer than 5 seconds to avoid noise
            if (duration > 5) {
                const page = activePageId ? pages.find(p => p.id === activePageId) : null;

                try {
                    await db.studySessions.add({
                        id: Math.random().toString(36).slice(2) + Date.now().toString(36),
                        subjectId: activeSubjectId || page?.subjectId,
                        pageName: page?.title || currentPage,
                        duration,
                        createdAt: startTimeRef.current
                    });
                } catch (error) {
                    console.error('Failed to save study session:', error);
                }
            }

            // Reset start time for the next session
            startTimeRef.current = Date.now();
        };

        // Record session on unmount or beforeunload
        window.addEventListener('beforeunload', handleSessionEnd);

        return () => {
            handleSessionEnd();
            window.removeEventListener('beforeunload', handleSessionEnd);
        };
    }, [currentPage, activeSubjectId, activePageId]); // Re-run when context changes
};
