import React from 'react';
import { motion } from 'framer-motion';
import {
    Zap, BookOpen, GraduationCap, BrainCircuit, BarChart3,
    Settings, ChevronLeft, ChevronRight, Sun, Moon, History, FileText, Lightbulb, Layers
} from 'lucide-react';
import { useAppStore, type Page } from '../../stores/appStore';
import { NexusLogo } from '../ui/NexusLogo';

const NAV_ITEMS: { id: Page; label: string; icon: React.ReactNode; badge?: string }[] = [
    { id: 'nexus', label: 'AI Nexus', icon: <Zap size={18} />, badge: 'HOT' },
    { id: 'notebook', label: 'Notebook', icon: <BookOpen size={18} /> },
    { id: 'exam', label: 'Exam Prep', icon: <GraduationCap size={18} /> },
    { id: 'quiz', label: 'Quiz', icon: <BrainCircuit size={18} /> },
    { id: 'flashcards', label: 'Flashcards', icon: <Layers size={18} />, badge: 'NEW' },
    { id: 'analytics', label: 'Analytics', icon: <BarChart3 size={18} /> },
    { id: 'auto-notes', label: 'Auto Notes', icon: <FileText size={18} /> },
    { id: 'study-mode', label: 'Study Mode', icon: <Lightbulb size={18} /> },
    { id: 'history', label: 'History', icon: <History size={18} /> },
    { id: 'settings', label: 'Settings', icon: <Settings size={18} /> },
];

export const Sidebar: React.FC = () => {
    const { currentPage, setCurrentPage, sidebarCollapsed, toggleSidebar, theme, toggleTheme, dailyUsage, dailyLimit } =
        useAppStore();

    const usagePct = Math.min(100, ((dailyUsage.count ?? 0) / dailyLimit) * 100);

    return (
        <motion.aside
            animate={{ width: sidebarCollapsed ? 60 : 260 }}
            transition={{ duration: 0.25, ease: 'easeInOut' }}
            style={{
                display: 'flex',
                flexDirection: 'column',
                height: '100vh',
                flexShrink: 0,
                overflow: 'hidden',
                position: 'relative',
            }}
        >
            {/* Logo */}
            <div style={{
                padding: sidebarCollapsed ? '20px 12px' : '20px 16px',
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                borderBottom: '1px solid var(--border)',
            }}>
                <NexusLogo size={34} />
                {!sidebarCollapsed && (
                    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.05 }}>
                        <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--text-primary)', lineHeight: 1.2, letterSpacing: '-0.02em' }}>
                            AI Nexus
                        </div>
                        <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Study Platform</div>
                    </motion.div>
                )}
            </div>

            {/* Nav items */}
            <nav style={{ padding: '12px 8px', flex: 1, overflowY: 'auto' }}>
                {NAV_ITEMS.map((item) => (
                    <div
                        key={item.id}
                        className={`sidebar-item ${currentPage === item.id ? 'active' : ''}`}
                        style={{
                            justifyContent: sidebarCollapsed ? 'center' : 'flex-start',
                            padding: sidebarCollapsed ? '10px' : undefined,
                            marginBottom: 2,
                            position: 'relative',
                        }}
                        onClick={() => setCurrentPage(item.id)}
                        title={sidebarCollapsed ? item.label : undefined}
                    >
                        <span style={{ flexShrink: 0 }}>{item.icon}</span>
                        {!sidebarCollapsed && (
                            <motion.span initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.05 }}
                                style={{ flex: 1 }}>
                                {item.label}
                            </motion.span>
                        )}
                        {!sidebarCollapsed && item.badge && (
                            <span className="badge" style={{
                                background: 'linear-gradient(135deg, #ef4444, #f97316)',
                                color: 'white', fontSize: 9
                            }}>{item.badge}</span>
                        )}
                    </div>
                ))}
            </nav>

            {/* Bottom section */}
            <div style={{ padding: '12px 8px', borderTop: '1px solid var(--border)' }}>
                {/* Usage bar */}
                {!sidebarCollapsed && (
                    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}
                        style={{ marginBottom: 12, padding: '0 4px' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4, fontSize: 11, color: 'var(--text-muted)' }}>
                            <span>Daily Usage</span>
                            <span style={{ color: usagePct > 80 ? 'var(--danger)' : 'var(--text-muted)' }}>
                                {dailyUsage.count ?? 0}/{dailyLimit}
                            </span>
                        </div>
                        <div className="progress-bar">
                            <div className="progress-fill" style={{
                                width: `${usagePct}%`,
                                background: usagePct > 80
                                    ? 'linear-gradient(90deg, #f59e0b, #ef4444)'
                                    : 'linear-gradient(90deg, var(--accent), #60a5fa)'
                            }} />
                        </div>
                    </motion.div>
                )}

                {/* Theme toggle */}
                <button
                    className="btn-icon"
                    onClick={toggleTheme}
                    style={{ width: '100%', justifyContent: sidebarCollapsed ? 'center' : 'flex-start', gap: 8 }}
                    title="Toggle theme"
                >
                    {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
                    {!sidebarCollapsed && <motion.span initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                        {theme === 'dark' ? 'Light Mode' : 'Dark Mode'}
                    </motion.span>}
                </button>
            </div>

            {/* Collapse toggle */}
            <button
                onClick={toggleSidebar}
                style={{
                    position: 'absolute', right: -12, top: '50%', transform: 'translateY(-50%)',
                    width: 24, height: 24, borderRadius: '50%',
                    background: 'var(--bg-card)', border: '1px solid var(--border)',
                    color: 'var(--text-secondary)', cursor: 'pointer',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    zIndex: 10, transition: 'all 0.2s',
                }}
            >
                {sidebarCollapsed ? <ChevronRight size={12} /> : <ChevronLeft size={12} />}
            </button>
        </motion.aside>
    );
};
