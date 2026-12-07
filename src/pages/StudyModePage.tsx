import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { BookOpen, BrainCircuit, ArrowLeft } from 'lucide-react';
import { useNotebookStore } from '../stores/notebookStore';
import { StudyModePane } from '../components/notebook/StudyModePane';
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Highlight from '@tiptap/extension-highlight';
import TaskList from '@tiptap/extension-task-list';
import TaskItem from '@tiptap/extension-task-item';

export const StudyModePage: React.FC = () => {
    const { pages, subjects, notebooks, loadAll } = useNotebookStore();
    const [selectedPageId, setSelectedPageId] = useState<string | null>(null);

    useEffect(() => {
        loadAll();
    }, []);

    const selectedPage = pages.find(p => p.id === selectedPageId);

    // Read-only editor for the left pane
    const editor = useEditor({
        extensions: [
            StarterKit,
            Highlight.configure({ multicolor: true }),
            TaskList,
            TaskItem.configure({ nested: true }),
        ],
        content: selectedPage ? selectedPage.content : '',
        editable: false,
    }, [selectedPageId]);

    // Update editor content when page changes
    useEffect(() => {
        if (selectedPage && editor) {
            try {
                const content = JSON.parse(selectedPage.content);
                editor.commands.setContent(content);
            } catch (e) {
                editor.commands.setContent(selectedPage.content);
            }
        }
    }, [selectedPageId, selectedPage, editor]);

    // View: Page Selection
    if (!selectedPageId || !selectedPage) {
        return (
            <div style={{ padding: 40, height: '100%', overflowY: 'auto' }}>
                <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} style={{ marginBottom: 32 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 8 }}>
                        <div style={{ width: 40, height: 40, borderRadius: 12, background: 'var(--accent)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff' }}>
                            <BrainCircuit size={20} />
                        </div>
                        <h1 style={{ fontSize: 28, fontWeight: 800 }}>Study Mode</h1>
                    </div>
                    <p style={{ fontSize: 15, color: 'var(--text-secondary)' }}>
                        Select a notebook page to begin an interactive AI tutoring session.
                    </p>
                </motion.div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: 20 }}>
                    {pages.map(page => {
                        const notebook = notebooks.find(n => n.id === page.notebookId);
                        const subject = subjects.find(s => s.id === page.subjectId);

                        return (
                            <motion.div
                                key={page.id}
                                whileHover={{ y: -4, scale: 1.01 }}
                                className="card"
                                onClick={() => setSelectedPageId(page.id)}
                                style={{
                                    padding: 20, cursor: 'pointer', border: '1px solid var(--border)',
                                    display: 'flex', flexDirection: 'column', gap: 12
                                }}
                            >
                                <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
                                    <h3 style={{ fontSize: 16, fontWeight: 600, color: 'var(--text-primary)' }}>{page.title || 'Untitled Page'}</h3>
                                    <BookOpen size={16} color="var(--text-muted)" />
                                </div>
                                <div style={{ fontSize: 13, color: 'var(--text-secondary)', display: 'flex', gap: 8, alignItems: 'center' }}>
                                    {subject && <span>{subject.emoji} {subject.name}</span>}
                                    {notebook && <span>• {notebook.name}</span>}
                                </div>
                                <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 'auto' }}>
                                    Updated {new Date(page.updatedAt).toLocaleDateString()}
                                </div>
                            </motion.div>
                        );
                    })}

                    {pages.length === 0 && (
                        <div style={{ gridColumn: '1 / -1', padding: 40, textAlign: 'center', color: 'var(--text-muted)', background: 'var(--bg-secondary)', borderRadius: 16 }}>
                            You have no notebook pages yet. Create one first!
                        </div>
                    )}
                </div>
            </div>
        );
    }

    // View: Active Study Session (Split Pane)
    return (
        <div style={{ display: 'flex', height: '100%', flexDirection: 'column', overflow: 'hidden' }}>
            {/* Top Bar for back navigation */}
            <div style={{
                padding: '12px 24px', borderBottom: '1px solid var(--border)', background: 'var(--bg-card)',
                display: 'flex', alignItems: 'center', gap: 16
            }}>
                <button className="btn-ghost" onClick={() => setSelectedPageId(null)} style={{ padding: '8px 12px' }}>
                    <ArrowLeft size={16} /> Back to Selection
                </button>
                <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{selectedPage.title}</div>
            </div>

            {/* Split Pane Content */}
            <div style={{ display: 'flex', flex: 1, overflow: 'hidden' }}>
                {/* Left: Read-Only Content */}
                <div style={{ flex: 1, overflowY: 'auto', padding: '40px 10%', background: 'var(--bg-primary)' }}>
                    <div className="tiptap-editor notebook-content" style={{ pointerEvents: 'none' }}>
                        <EditorContent editor={editor} />
                    </div>
                </div>

                {/* Right: Study Mode Tutor */}
                <div style={{ width: 450, flexShrink: 0, borderLeft: '1px solid var(--border)', background: 'var(--bg-card)' }}>
                    <StudyModePane
                        pageId={selectedPageId}
                        onClose={() => setSelectedPageId(null)}
                    />
                </div>
            </div>
        </div>
    );
};
