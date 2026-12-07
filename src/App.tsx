import React, { useEffect, useState } from 'react';
import { Toaster, toast } from 'react-hot-toast';
import { AnimatePresence, motion } from 'framer-motion';
import { Sidebar } from './components/layout/Sidebar';
import { TopBar } from './components/layout/TopBar';
import { NexusPage } from './pages/NexusPageV2';
import { NotebookPage } from './pages/NotebookPageV2';
import { ExamPage } from './pages/ExamPage';
import { QuizPage } from './pages/QuizPage';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { SettingsPage } from './pages/SettingsPage';
import { HistoryPage } from './pages/HistoryPage';
import { AutoNotesPage } from './pages/AutoNotesPage';
import { StudyModePage } from './pages/StudyModePage';
import { FlashcardsPage } from './pages/FlashcardsPage';
import { PublicPageView } from './pages/PublicPageView';
import { ApiConfigModal } from './components/ui/ApiConfigModal';
import { QuickCapture } from './components/ui/QuickCapture';
import { LoginOverlay } from './components/ui/LoginOverlay';
import { useAppStore } from './stores/appStore';
import { useNotebookStore } from './stores/notebookStore';
import { useStudyTracker } from './hooks/useStudyTracker';

const PAGE_MAP: Record<string, React.ReactNode> = {
  nexus: <NexusPage />,
  notebook: <NotebookPage />,
  exam: <ExamPage />,
  quiz: <QuizPage />,
  flashcards: <FlashcardsPage />,
  analytics: <AnalyticsPage />,
  settings: <SettingsPage />,
  history: <HistoryPage />,
  'auto-notes': <AutoNotesPage />,
  'study-mode': <StudyModePage />,
};

function App() {
  const [publicSlug, setPublicSlug] = useState<string | null>(null);

  const {
    currentPage, showApiConfig, theme, resetUsageIfNewDay,
    setShowApiConfig, setApiKeyCount, isAuthenticated
  } = useAppStore();
  const { loadAll } = useNotebookStore();

  // Initialize study tracking
  useStudyTracker();

  useEffect(() => {
    // Check for public hash route
    const hash = window.location.hash;
    if (hash.startsWith('#/p/')) {
      const slug = hash.replace('#/p/', '').split('?')[0];
      setPublicSlug(slug);
    }

    const handleHashChange = () => {
      const hash = window.location.hash;
      if (hash.startsWith('#/p/')) {
        setPublicSlug(hash.replace('#/p/', '').split('?')[0]);
      } else {
        setPublicSlug(null);
      }
    };

    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  useEffect(() => {
    // Apply theme on mount
    document.documentElement.className = theme === 'light' ? 'light' : '';
    // Reset daily count if new day
    resetUsageIfNewDay();
    // Load notebook data
    loadAll();
    void fetch('/api/ai/status')
      .then(async (response) => {
        if (!response.ok) throw new Error(`API status request failed (${response.status}).`);
        const status: unknown = await response.json();
        if (
          typeof status !== 'object' ||
          status === null ||
          !('keyCount' in status) ||
          typeof status.keyCount !== 'number' ||
          !Number.isInteger(status.keyCount) ||
          status.keyCount < 0
        ) {
          throw new Error('The server returned an invalid API status.');
        }
        setApiKeyCount(status.keyCount);
        if (status.keyCount === 0) setShowApiConfig(true);
      })
      .catch((error: unknown) => {
        console.error('Unable to check server API key configuration:', error);
        setApiKeyCount(0);
        setShowApiConfig(true);
        toast.error('Could not check server API keys. Restart the Vite dev server and check .env.local.');
      });
  }, []);

  if (publicSlug) {
    return <PublicPageView slug={publicSlug} />;
  }

  return (
    <div style={{ display: 'flex', height: '100vh', overflow: 'hidden' }}>
      <Sidebar />

      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden', minWidth: 0 }}>
        <TopBar />

        <main style={{ flex: 1, overflow: 'hidden', position: 'relative' }}>
          <AnimatePresence mode="wait">
            <motion.div
              key={currentPage}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.18, ease: 'easeInOut' }}
              style={{ height: '100%' }}
            >
              {PAGE_MAP[currentPage] || <NexusPage />}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      {/* Overlays */}
      <AnimatePresence>
        {showApiConfig && <ApiConfigModal />}
      </AnimatePresence>

      {/* Quick capture floating button */}
      <QuickCapture />

      {/* Toast notifications */}
      <Toaster
        position="bottom-right"
        toastOptions={{
          style: {
            background: 'var(--bg-card)',
            color: 'var(--text-primary)',
            border: '1px solid var(--border)',
            borderRadius: 10,
            fontSize: 13,
            fontFamily: 'Inter, sans-serif',
          },
          success: { iconTheme: { primary: '#34d399', secondary: 'transparent' } },
          error: { iconTheme: { primary: '#f87171', secondary: 'transparent' } },
        }}
      />

      {/* Login Overlay */}
      <AnimatePresence>
        {!isAuthenticated && <LoginOverlay />}
      </AnimatePresence>
    </div>
  );
}

export default App;
