import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Lock, FileText, AlertCircle, ArrowRight, ShieldAlert, DownloadCloud } from 'lucide-react';
import { db } from '../lib/db';
import type { PublishedPage } from '../lib/db';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Highlight from '@tiptap/extension-highlight';
import TaskList from '@tiptap/extension-task-list';
import TaskItem from '@tiptap/extension-task-item';

export const PublicPageView: React.FC<{ slug: string }> = ({ slug }) => {
    const [pageData, setPageData] = useState<PublishedPage | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [passwordInput, setPasswordInput] = useState('');
    const [isUnlocked, setIsUnlocked] = useState(false);

    useEffect(() => {
        const fetchPage = async () => {
            try {
                const data = await db.publishedPages.get(slug);
                if (!data) {
                    setError("Page not found");
                    return;
                }

                if (data.expiresAt && Date.now() > data.expiresAt) {
                    setError("This link has expired");
                    return;
                }

                setPageData(data);

                if (!data.password) {
                    setIsUnlocked(true);
                    logAnalyticsView(data.slug);
                }
            } catch (err) {
                console.error(err);
                setError("Failed to load page");
            } finally {
                setIsLoading(false);
            }
        };
        fetchPage();
    }, [slug]);

    const logAnalyticsView = async (targetSlug: string) => {
        try {
            const analytics = await db.pageAnalytics.get(targetSlug);
            if (analytics) {
                await db.pageAnalytics.put({
                    ...analytics,
                    views: analytics.views + 1,
                    lastViewedAt: Date.now()
                });
            }
        } catch (e) {
            console.error("Failed to log view", e);
        }
    };

    const handleUnlock = (e: React.FormEvent) => {
        e.preventDefault();
        if (pageData && pageData.password === passwordInput) {
            setIsUnlocked(true);
            logAnalyticsView(pageData.slug);
        } else {
            setError("Incorrect password");
        }
    };

    const editor = useEditor({
        extensions: [
            StarterKit,
            Highlight.configure({ multicolor: true }),
            TaskList,
            TaskItem.configure({ nested: true }),
        ],
        content: isUnlocked && pageData ? pageData.content : '',
        editable: false,
    }, [isUnlocked, pageData]);

    // Update editor content robustly
    useEffect(() => {
        if (isUnlocked && pageData && editor) {
            try {
                const content = JSON.parse(pageData.content);
                editor.commands.setContent(content);
            } catch (e) {
                editor.commands.setContent(pageData.content);
            }
        }
    }, [isUnlocked, pageData, editor]);

    const handleDownloadText = () => {
        if (!editor || !pageData) return;
        const text = editor.getText();
        const blob = new Blob([text], { type: 'text/plain' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${pageData.title || 'Untitled_Note'}.txt`;
        a.click();
        URL.revokeObjectURL(url);
    };

    const handleDownloadPDF = () => {
        window.print();
    };

    if (isLoading) {
        return (
            <div style={{ height: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--bg-primary)' }}>
                <div style={{ padding: '12px 24px', borderRadius: 100, background: 'var(--bg-card)', border: '1px solid var(--border)', fontSize: 13, fontWeight: 600 }}>
                    Loading Page...
                </div>
            </div>
        );
    }

    if (error && !pageData) {
        return (
            <div style={{ height: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--bg-primary)' }}>
                <div style={{ textAlign: 'center' }}>
                    <AlertCircle size={48} color="var(--danger)" style={{ margin: '0 auto 16px', opacity: 0.8 }} />
                    <h2 style={{ fontSize: 24, fontWeight: 700, marginBottom: 8 }}>{error}</h2>
                    <p style={{ color: 'var(--text-secondary)', fontSize: 14 }}>
                        The page may have been unpublished, expired, or the URL is incorrect.
                    </p>
                </div>
            </div>
        );
    }

    if (pageData && !isUnlocked) {
        return (
            <div style={{ height: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--bg-primary)' }}>
                <motion.div
                    initial={{ opacity: 0, scale: 0.95, y: 10 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    className="card"
                    style={{ width: '100%', maxWidth: 400, padding: 32, textAlign: 'center' }}
                >
                    <div style={{
                        width: 56, height: 56, borderRadius: 16, background: 'rgba(96, 165, 250, 0.1)',
                        display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 20px',
                        border: '1px solid rgba(96, 165, 250, 0.2)'
                    }}>
                        <ShieldAlert size={28} color="var(--accent)" />
                    </div>
                    <h2 style={{ fontSize: 20, fontWeight: 700, marginBottom: 8 }}>Protected Page</h2>
                    <p style={{ color: 'var(--text-secondary)', fontSize: 14, marginBottom: 24 }}>
                        '{pageData.title}' requires a password to view.
                    </p>

                    <form onSubmit={handleUnlock}>
                        <input
                            type="password"
                            className="input"
                            placeholder="Enter password"
                            value={passwordInput}
                            onChange={(e) => {
                                setPasswordInput(e.target.value);
                                setError(null); // clear error on type
                            }}
                            style={{ width: '100%', marginBottom: 12, padding: '12px 16px', fontSize: 15 }}
                            autoFocus
                        />
                        {error && <div style={{ color: 'var(--danger)', fontSize: 13, marginBottom: 16, textAlign: 'left' }}>{error}</div>}
                        <button type="submit" className="btn-primary" style={{ width: '100%', padding: '12px' }}>
                            Unlock Page <ArrowRight size={16} style={{ marginLeft: 8 }} />
                        </button>
                    </form>
                </motion.div>
            </div>
        );
    }

    // View: Read-Only Content
    return (
        <div style={{ height: '100vh', display: 'flex', flexDirection: 'column', background: 'var(--bg-primary)', overflow: 'hidden' }}>
            {/* Minimal Header */}
            <div style={{
                padding: '16px 24px', background: 'var(--bg-card)', borderBottom: '1px solid var(--border)',
                display: 'flex', alignItems: 'center', justifyContent: 'space-between', zIndex: 10
            }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <div style={{
                        width: 32, height: 32, borderRadius: 8, background: 'linear-gradient(135deg, #7c6af7, #60a5fa)',
                        display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff'
                    }}>
                        <FileText size={16} />
                    </div>
                    <h1 style={{ fontSize: 16, fontWeight: 700, margin: 0, color: 'var(--text-primary)' }}>
                        {pageData?.title || 'Untitled Page'}
                    </h1>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <button
                            className="btn-ghost"
                            onClick={handleDownloadText}
                            style={{ padding: '4px 8px', fontSize: 12, height: 28 }}
                            title="Download as Text"
                        >
                            <FileText size={12} /> TXT
                        </button>
                        <button
                            className="btn-ghost"
                            onClick={handleDownloadPDF}
                            style={{ padding: '4px 8px', fontSize: 12, height: 28 }}
                            title="Export to PDF"
                        >
                            <DownloadCloud size={12} /> PDF
                        </button>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: 'var(--text-muted)', fontSize: 12 }}>
                        <Lock size={12} /> Read Only • AI Nexus
                    </div>
                </div>
            </div>

            {/* Document Content */}
            <div style={{ flex: 1, overflowY: 'auto' }}>
                <div style={{ maxWidth: 800, margin: '0 auto', padding: '60px 40px', background: 'var(--bg-card)', minHeight: '100%', boxShadow: 'var(--shadow-sm)' }}>
                    <h1 style={{ fontSize: 42, fontWeight: 800, marginBottom: 40, lineHeight: 1.2 }}>{pageData?.title}</h1>
                    <div className="tiptap-editor notebook-content" style={{ pointerEvents: 'none' }}>
                        <EditorContent editor={editor} />
                    </div>
                </div>
            </div>
        </div>
    );
};
