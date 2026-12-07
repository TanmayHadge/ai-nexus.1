import React from 'react';
import { Search, Bell, Key } from 'lucide-react';
import { useAppStore } from '../../stores/appStore';

const PAGE_TITLES: Record<string, { title: string; subtitle: string }> = {
    nexus: { title: '🤖 AI Nexus', subtitle: 'Ask once, get answers from 4 AI models' },
    notebook: { title: '📓 Notebook', subtitle: 'Your Notion-style study space' },
    exam: { title: '🎓 Exam Prep', subtitle: 'Generate practice questions & analyze papers' },
    quiz: { title: '🧠 Quiz Mode', subtitle: 'Test your knowledge with AI-generated quizzes' },
    flashcards: { title: '🃏 Flashcards', subtitle: 'Spaced repetition flashcard system' },
    analytics: { title: '📊 Analytics', subtitle: 'Track your study progress' },
    settings: { title: '⚙️ Settings', subtitle: 'Configure API keys & preferences' },
};

export const TopBar: React.FC = () => {
    const { currentPage, setShowApiConfig, hasAnyApiKey, user } = useAppStore();
    const info = PAGE_TITLES[currentPage] || PAGE_TITLES.nexus;

    return (
        <header style={{
            height: 60,
            display: 'flex',
            alignItems: 'center',
            padding: '0 20px',
            gap: 16,
            flexShrink: 0,
        }}>
            <div style={{ flex: 1 }}>
                <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-primary)' }}>{info.title}</div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{info.subtitle}</div>
            </div>



            {/* Search hint */}
            <div style={{
                display: 'flex', alignItems: 'center', gap: 8,
                background: 'var(--bg-card)', border: '1px solid var(--border)',
                borderRadius: 8, padding: '6px 12px', cursor: 'pointer',
                color: 'var(--text-muted)', fontSize: 13, minWidth: 160,
            }}>
                <Search size={14} />
                <span>Search notes...</span>
                <kbd style={{
                    marginLeft: 'auto', fontSize: 10, color: 'var(--text-muted)',
                    background: 'var(--bg-hover)', borderRadius: 4, padding: '1px 5px',
                    border: '1px solid var(--border)'
                }}>Ctrl+K</kbd>
            </div>

            {/* API Key config button */}
            <button
                className="btn-icon"
                onClick={() => setShowApiConfig(true)}
                title="Configure API Keys"
                style={{
                    position: 'relative',
                    color: hasAnyApiKey() ? 'var(--success)' : 'var(--warning)',
                }}
            >
                <Key size={17} />
                {!hasAnyApiKey() && (
                    <span style={{
                        position: 'absolute', top: 2, right: 2,
                        width: 7, height: 7, borderRadius: '50%',
                        background: 'var(--warning)', border: '1px solid var(--bg-secondary)',
                    }} />
                )}
            </button>

            <button className="btn-icon" title="Notifications">
                <Bell size={17} />
            </button>

            {/* User Avatar */}
            <div style={{
                width: 34, height: 34,
                borderRadius: '50%',
                background: 'var(--accent-glow)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 14,
                fontWeight: 700,
                color: 'var(--accent)',
                border: '1px solid var(--accent-glow)',
                marginLeft: 4
            }} title={user?.name}>
                {user?.name?.[0] || 'U'}
            </div>
        </header>
    );
};
