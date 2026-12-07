import React, { useState, useMemo } from 'react';
import { X, Save, Loader2 } from 'lucide-react';
import { useNotebookStore } from '../../stores/notebookStore';
import { parseMarkdownToTiptap } from '../../lib/utils/editor';
import toast from 'react-hot-toast';

interface SaveToNotebookModalProps {
    isOpen: boolean;
    onClose: () => void;
    content: string;
    topic: string;
    source?: string;
}

export const SaveToNotebookModal: React.FC<SaveToNotebookModalProps> = ({
    isOpen, onClose, content, topic, source = 'AI Synthesis'
}) => {
    const { notebooks, pages, createPage, updatePage, setActive } = useNotebookStore();

    const [selectedNotebookId, setSelectedNotebookId] = useState<string>(notebooks[0]?.id || '');
    const [selectedPageId, setSelectedPageId] = useState<string>('new');
    const [newPageTitle, setNewPageTitle] = useState(topic || 'New AI Note');
    const [isSaving, setIsSaving] = useState(false);

    // Filter pages for selected notebook
    const notebookPages = useMemo(() => {
        return pages.filter(p => p.notebookId === selectedNotebookId);
    }, [selectedNotebookId, pages]);

    if (!isOpen) return null;

    const handleSave = async () => {
        if (!selectedNotebookId) {
            toast.error('Please select a notebook');
            return;
        }

        setIsSaving(true);
        try {
            const parsed = parseMarkdownToTiptap(content);

            // Merge metadata into the tiptap structure
            parsed.content.push({ type: 'horizontalRule' });
            parsed.content.push({
                type: 'paragraph',
                content: [{
                    type: 'text',
                    text: `Source: ${source} | Topic: ${topic} | Saved: ${new Date().toLocaleString()}`,
                    marks: [{ type: 'textStyle', attrs: { color: 'var(--text-secondary)' } }]
                }]
            });

            const contentString = JSON.stringify(parsed);

            if (selectedPageId === 'new') {
                const notebook = notebooks.find(n => n.id === selectedNotebookId);
                if (!notebook) throw new Error('Notebook not found');

                const page = await createPage(selectedNotebookId, notebook.subjectId, newPageTitle || 'Untitled AI Note');
                await updatePage(page.id, { content: contentString });
                setActive(notebook.subjectId, selectedNotebookId, page.id);
            } else {
                const existingPage = pages.find(p => p.id === selectedPageId);
                if (existingPage) {
                    // Merging logic: append to bottom
                    let existingContent: any = { type: 'doc', content: [] };
                    try {
                        existingContent = JSON.parse(existingPage.content);
                    } catch (e) {
                        // Fallback if not JSON
                        existingContent = { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: existingPage.content }] }] };
                    }

                    const merged = {
                        ...existingContent,
                        content: [...existingContent.content, { type: 'horizontalRule' }, ...parsed.content]
                    };

                    await updatePage(existingPage.id, { content: JSON.stringify(merged) });
                }
            }

            toast.success('Successfully saved to notebook!');
            onClose();
        } catch (error) {
            console.error('Save failed:', error);
            toast.error('Failed to save to notebook');
        } finally {
            setIsSaving(false);
        }
    };

    return (
        <div className="modal-backdrop" onClick={(e) => e.target === e.currentTarget && onClose()}>
            <div className="fade-in" style={{
                background: 'var(--bg-card)', border: '1px solid var(--border)',
                backdropFilter: 'blur(40px)',
                borderRadius: 16, padding: 28, width: '100%', maxWidth: 450,
                maxHeight: '90vh', overflowY: 'auto',
            }}>
                {/* Header */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
                    <div>
                        <div style={{ fontSize: 18, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 10 }}>
                            <Save size={20} className="text-accent" /> Save to Notebook
                        </div>
                        <div style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 4 }}>
                            Save this result to a notebook page.
                        </div>
                    </div>
                    <button className="btn-icon" onClick={onClose}><X size={18} /></button>
                </div>

                {/* Form */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
                    {/* Notebook Selection */}
                    <div>
                        <label style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 8, display: 'block', textTransform: 'uppercase' }}>
                            Target Notebook
                        </label>
                        <select
                            className="input"
                            value={selectedNotebookId}
                            onChange={(e) => {
                                setSelectedNotebookId(e.target.value);
                                setSelectedPageId('new');
                            }}
                            style={{ width: '100%', height: 42 }}
                        >
                            {notebooks.map(nb => (
                                <option key={nb.id} value={nb.id}>{nb.name}</option>
                            ))}
                        </select>
                    </div>

                    {/* Page Selection */}
                    <div>
                        <label style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 8, display: 'block', textTransform: 'uppercase' }}>
                            Target Page
                        </label>
                        <select
                            className="input"
                            value={selectedPageId}
                            onChange={(e) => setSelectedPageId(e.target.value)}
                            style={{ width: '100%', height: 42 }}
                        >
                            <option value="new">+ Create New Page</option>
                            {notebookPages.map(p => (
                                <option key={p.id} value={p.id}>{p.title || 'Untitled'}</option>
                            ))}
                        </select>
                    </div>

                    {/* New Page Title (Conditional) */}
                    {selectedPageId === 'new' && (
                        <div className="fade-in">
                            <label style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 8, display: 'block', textTransform: 'uppercase' }}>
                                New Page Title
                            </label>
                            <input
                                className="input"
                                placeholder="Enter page title..."
                                value={newPageTitle}
                                onChange={(e) => setNewPageTitle(e.target.value)}
                                style={{ width: '100%', height: 42 }}
                            />
                        </div>
                    )}

                    <div style={{ marginTop: 12, display: 'flex', gap: 12 }}>
                        <button
                            className="btn-ghost"
                            style={{ flex: 1, height: 44 }}
                            onClick={onClose}
                        >
                            Cancel
                        </button>
                        <button
                            className="btn-primary"
                            style={{ flex: 2, height: 44, gap: 8 }}
                            onClick={handleSave}
                            disabled={isSaving}
                        >
                            {isSaving ? (
                                <Loader2 size={18} className="animate-spin" />
                            ) : (
                                <Save size={18} />
                            )}
                            {isSaving ? 'Saving...' : 'Save Now'}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};
