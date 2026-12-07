import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useEditor, EditorContent } from '@tiptap/react';
import { Node, mergeAttributes } from '@tiptap/core';
import StarterKit from '@tiptap/starter-kit';
import Placeholder from '@tiptap/extension-placeholder';
import Underline from '@tiptap/extension-underline';
import TextStyle from '@tiptap/extension-text-style';
import Color from '@tiptap/extension-color';
import Highlight from '@tiptap/extension-highlight';
import TaskList from '@tiptap/extension-task-list';
import TaskItem from '@tiptap/extension-task-item';
import {
    Plus, Trash2, Search, FolderPlus,
    BookOpen, File, Globe, DownloadCloud, FileText, Brain,
    Bold, Italic, Underline as UnderlineIcon,
    Heading1, Heading2, List, ListOrdered,
    Quote, Code,
    CheckSquare, Layers, Square, StickyNote as StickyNoteIcon
} from 'lucide-react';
import { useNotebookStore } from '../stores/notebookStore';
import toast from 'react-hot-toast';
import { SelectionPopup } from '../components/notebook/SelectionPopup';
import { HighlighterPicker } from '../components/notebook/HighlighterPicker';
import { StickyNotesLayer, triggerAddNote } from '../components/notebook/StickyNotesLayer';
import { RecycleBinModal } from '../components/notebook/RecycleBinModal';
import { PublishModal } from '../components/notebook/PublishModal';
import { FlashcardGenModal } from '../components/notebook/FlashcardGenModal';

const StickyNoteNode = Node.create({
    name: 'stickyNote',
    group: 'block',
    content: 'block+',
    parseHTML() { return [{ tag: 'div.sticky-note' }]; },
    renderHTML({ HTMLAttributes }) { return ['div', mergeAttributes(HTMLAttributes, { class: 'sticky-note' }), 0]; },
});

const ToolbarButton: React.FC<{
    onClick: () => void;
    active?: boolean;
    children: React.ReactNode;
    title?: string
}> = ({ onClick, active, children, title }) => (
    <button
        onClick={onClick}
        title={title}
        className={`btn-icon ${active ? 'active' : ''}`}
        style={{
            width: 32, height: 32,
            background: active ? 'var(--accent-glow)' : 'transparent',
            color: active ? 'var(--accent)' : 'var(--text-secondary)'
        }}
    >
        {children}
    </button>
);

export const NotebookPage: React.FC = () => {
    const {
        subjects, notebooks, pages, activePageId, recycleBin,
        createNotebook, createPage, updatePage, deletePage, deleteNotebook,
        setActive, loadAll, activeNotebookId, activeSubjectId,
        combinePages, removeDuplicates
    } = useNotebookStore();

    const [searchQuery, setSearchQuery] = useState('');
    const [isCreatingNotebook, setIsCreatingNotebook] = useState(false);
    const [newNotebookName, setNewNotebookName] = useState('');
    const [isSelectionMode, setIsSelectionMode] = useState(false);
    const [selectedPageIds, setSelectedPageIds] = useState<Set<string>>(new Set());
    const [showCombineModal, setShowCombineModal] = useState(false);
    const [combineOptions, setCombineOptions] = useState({ removeDuplicates: true, deleteOriginals: false });
    const [showRecycleBin, setShowRecycleBin] = useState(false);
    const [showPublishModal, setShowPublishModal] = useState(false);
    const [showFlashcardModal, setShowFlashcardModal] = useState(false);
    const saveTimeout = useRef<number | null>(null);
    const editorContainerRef = useRef<HTMLDivElement>(null);

    const extensions = useMemo(() => [
        StarterKit,
        Placeholder.configure({ placeholder: 'Start writing your master notes...' }),
        Underline,
        TextStyle,
        Color,
        Highlight.configure({ multicolor: true }),
        TaskList,
        TaskItem.configure({ nested: true }),
        StickyNoteNode
    ], []);

    const activePage = useMemo(() => pages.find(p => p.id === activePageId), [pages, activePageId]);

    const editor = useEditor({
        extensions,
        content: activePage ? activePage.content : '',
        onUpdate: ({ editor }) => {
            if (!activePageId) return;
            const content = JSON.stringify(editor.getJSON());
            if (saveTimeout.current) window.clearTimeout(saveTimeout.current);
            saveTimeout.current = window.setTimeout(() => {
                updatePage(activePageId, { content });
            }, 1000);
        },
    });

    const handleDownloadText = () => {
        if (!editor || !activePage) return;
        const text = editor.getText();
        const blob = new Blob([text], { type: 'text/plain' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${activePage.title || 'Untitled_Note'}.txt`;
        a.click();
        URL.revokeObjectURL(url);
        toast.success('Downloaded as Text');
    };

    const handleDownloadPDF = () => {
        if (!activePage) return;
        window.print();
    };

    useEffect(() => {
        loadAll();
    }, []);

    useEffect(() => {
        if (activePage && editor && !editor.isFocused) {
            try {
                const content = JSON.parse(activePage.content);
                editor.commands.setContent(content);
            } catch (e) {
                editor.commands.setContent(activePage.content);
            }
        }
    }, [activePageId]);

    const handleCreateNotebook = async () => {
        if (!newNotebookName.trim()) {
            toast.error('Enter a name for the notebook');
            return;
        }
        if (!activeSubjectId && subjects.length > 0) {
            // Fallback to first subject if none active
            await createNotebook(subjects[0].id, newNotebookName);
        } else if (activeSubjectId) {
            await createNotebook(activeSubjectId, newNotebookName);
        } else {
            toast.error('Could not find a subject to add notebook to.');
            return;
        }

        setNewNotebookName('');
        setIsCreatingNotebook(false);
        toast.success('Notebook created!');
    };

    const handleCreatePage = async () => {
        let nbId = activeNotebookId;
        let subId = activeSubjectId;

        if (!nbId && notebooks.length > 0) {
            nbId = notebooks[0].id;
            subId = notebooks[0].subjectId;
        }

        if (!nbId || !subId) {
            toast.error('Select or create a notebook first!');
            return;
        }

        const page = await createPage(nbId, subId, 'Untitled Page');
        setActive(subId, nbId, page.id);
        toast.success('Page created!');
    };

    const filteredPages = useMemo(() => {
        let result = pages;
        if (activeNotebookId && !isSelectionMode) {
            result = result.filter(p => p.notebookId === activeNotebookId);
        }
        if (searchQuery.trim()) {
            const low = searchQuery.toLowerCase();
            result = result.filter(p => p.title.toLowerCase().includes(low));
        }
        return result;
    }, [pages, activeNotebookId, searchQuery, isSelectionMode]);

    const togglePageSelection = (id: string, e: React.MouseEvent) => {
        e.stopPropagation();
        const next = new Set(selectedPageIds);
        if (next.has(id)) next.delete(id);
        else next.add(id);
        setSelectedPageIds(next);
    };

    const handleCombineAction = async () => {
        if (selectedPageIds.size < 2) {
            toast.error('Select at least 2 pages to combine');
            return;
        }
        await combinePages(Array.from(selectedPageIds), combineOptions);
        setIsSelectionMode(false);
        setSelectedPageIds(new Set());
        setShowCombineModal(false);
        toast.success('Pages merged successfully!');
    };

    return (
        <div style={{ display: 'flex', height: '100%', overflow: 'hidden', background: 'var(--bg-primary)' }}>
            {/* Sidebar */}
            <div style={{
                width: 280, borderRight: '1px solid var(--border)',
                display: 'flex', flexDirection: 'column', background: 'var(--bg-secondary)'
            }}>
                <div style={{ padding: 16, borderBottom: '1px solid var(--border)' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
                        <h2 style={{ fontSize: 16, fontWeight: 700, margin: 0 }}>Notebooks</h2>
                        <div style={{ display: 'flex', gap: 4 }}>
                            <button
                                className={`btn-icon ${isSelectionMode ? 'active' : ''}`}
                                onClick={() => {
                                    setIsSelectionMode(!isSelectionMode);
                                    setSelectedPageIds(new Set());
                                }}
                                title="Select multiple pages to merge"
                                style={{ background: isSelectionMode ? 'rgba(124,106,247,0.1)' : 'transparent', color: isSelectionMode ? 'var(--accent)' : 'inherit' }}
                            >
                                <Layers size={18} />
                            </button>
                            <button className="btn-icon" onClick={() => setIsCreatingNotebook(true)}><FolderPlus size={18} /></button>
                            {/* Recycle Bin button with badge */}
                            <button
                                className="btn-icon"
                                onClick={() => setShowRecycleBin(true)}
                                title="Recycle Bin"
                                style={{ position: 'relative' }}
                            >
                                <Trash2 size={16} />
                                {recycleBin.length > 0 && (
                                    <span style={{
                                        position: 'absolute', top: 2, right: 2,
                                        width: 8, height: 8, borderRadius: '50%',
                                        background: 'var(--danger)',
                                        border: '1.5px solid var(--bg-primary)',
                                    }} />
                                )}
                            </button>
                        </div>
                    </div>

                    <div className="search-box" style={{ position: 'relative' }}>
                        <Search size={14} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-secondary)' }} />
                        <input
                            className="input"
                            placeholder="Search pages..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            style={{ paddingLeft: 32, height: 36, fontSize: 13 }}
                        />
                    </div>
                </div>

                <div style={{ flex: 1, overflowY: 'auto', padding: '12px 0' }}>
                    {isCreatingNotebook && (
                        <div style={{ padding: '0 16px 12px' }}>
                            <input
                                autoFocus
                                className="input"
                                placeholder="Notebook name..."
                                value={newNotebookName}
                                onChange={(e) => setNewNotebookName(e.target.value)}
                                onKeyDown={(e) => e.key === 'Enter' && handleCreateNotebook()}
                                style={{ marginBottom: 8 }}
                            />
                            <div style={{ display: 'flex', gap: 8 }}>
                                <button className="btn-primary" style={{ flex: 1, height: 32, fontSize: 12 }} onClick={handleCreateNotebook}>Create</button>
                                <button className="btn-ghost" style={{ flex: 1, height: 32, fontSize: 12 }} onClick={() => setIsCreatingNotebook(false)}>Cancel</button>
                            </div>
                        </div>
                    )}

                    {subjects.map(sub => (
                        <div key={sub.id}>
                            <div style={{
                                padding: '8px 16px', fontSize: 11, fontWeight: 700,
                                color: 'var(--text-secondary)', textTransform: 'uppercase',
                                letterSpacing: '0.05em', display: 'flex', alignItems: 'center', gap: 6
                            }}>
                                <span>{sub.emoji}</span> {sub.name}
                            </div>
                            {notebooks.filter(n => n.subjectId === sub.id).map(nb => (
                                <div key={nb.id} style={{ marginBottom: 2 }}>
                                    <div
                                        onClick={() => setActive(sub.id, nb.id)}
                                        style={{
                                            padding: '8px 16px 8px 32px', cursor: 'pointer', fontSize: 13,
                                            background: activeNotebookId === nb.id ? 'rgba(124,106,247,0.1)' : 'transparent',
                                            color: activeNotebookId === nb.id ? 'var(--accent)' : 'var(--text-primary)',
                                            display: 'flex', alignItems: 'center', gap: 8, fontWeight: activeNotebookId === nb.id ? 600 : 400
                                        }}
                                    >
                                        <BookOpen size={14} style={{ flexShrink: 0 }} />
                                        <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{nb.name}</span>
                                        {/* Delete notebook */}
                                        <button
                                            className="btn-icon"
                                            style={{ opacity: 0, transition: 'opacity 0.15s', width: 24, height: 24, flexShrink: 0 }}
                                            title="Delete notebook"
                                            onMouseEnter={e => (e.currentTarget.style.opacity = '1')}
                                            onMouseLeave={e => (e.currentTarget.style.opacity = '0')}
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                if (confirm(`Delete notebook "${nb.name}"? Its pages will also be deleted.`)) {
                                                    deleteNotebook(nb.id);
                                                    toast.success('Notebook moved to recycle bin');
                                                }
                                            }}
                                        >
                                            <Trash2 size={13} style={{ color: 'var(--danger)' }} />
                                        </button>
                                    </div>
                                    {activeNotebookId === nb.id && (
                                        <div style={{ paddingLeft: 44 }}>
                                            {filteredPages.map(p => (
                                                <div
                                                    key={p.id}
                                                    onClick={(e) => isSelectionMode ? togglePageSelection(p.id, e) : setActive(sub.id, nb.id, p.id)}
                                                    style={{
                                                        padding: '6px 12px', cursor: 'pointer', fontSize: 13,
                                                        color: activePageId === p.id ? 'var(--accent)' : 'var(--text-secondary)',
                                                        borderLeft: `2px solid ${activePageId === p.id ? 'var(--accent)' : 'transparent'}`,
                                                        display: 'flex', alignItems: 'center', gap: 8,
                                                        background: selectedPageIds.has(p.id) ? 'rgba(124,106,247,0.05)' : 'transparent'
                                                    }}
                                                >
                                                    {isSelectionMode ? (
                                                        selectedPageIds.has(p.id) ?
                                                            <CheckSquare size={13} className="text-accent" /> :
                                                            <Square size={13} style={{ opacity: 0.5 }} />
                                                    ) : (
                                                        <File size={13} />
                                                    )}
                                                    <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                                        {p.title || 'Untitled'}
                                                    </span>
                                                </div>
                                            ))}
                                            <button
                                                className="btn-ghost"
                                                onClick={handleCreatePage}
                                                style={{ width: '100%', justifyContent: 'flex-start', padding: '6px 12px', fontSize: 12, height: 'auto' }}
                                            >
                                                <Plus size={14} /> New Page
                                            </button>
                                        </div>
                                    )}
                                </div>
                            ))}
                        </div>
                    ))}
                </div>
            </div>

            {/* Editor Area */}
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', position: 'relative' }}>
                {activePage ? (
                    <>
                        {/* Editor Header */}
                        <div style={{
                            padding: '12px 24px', borderBottom: '1px solid var(--border)',
                            display: 'flex', alignItems: 'center', gap: 16, background: 'var(--bg-secondary)'
                        }}>
                            <div style={{ flex: 1 }}>
                                <input
                                    value={activePage.title}
                                    onChange={(e) => updatePage(activePage.id, { title: e.target.value })}
                                    style={{
                                        width: '100%', background: 'transparent', border: 'none',
                                        fontSize: 24, fontWeight: 800, color: 'var(--text-primary)',
                                        outline: 'none'
                                    }}
                                    placeholder="Page Title"
                                />
                                <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 4 }}>
                                    Last updated {new Date(activePage.updatedAt).toLocaleString()}
                                </div>
                            </div>
                            <div style={{ display: 'flex', gap: 8 }}>
                                <button
                                    className="btn-ghost"
                                    onClick={() => setShowFlashcardModal(true)}
                                    style={{ padding: '6px 12px', fontSize: 13, height: 32 }}
                                    title="Generate Flashcards with AI"
                                >
                                    <Brain size={14} /> Flashcards
                                </button>
                                <button
                                    className="btn-ghost"
                                    onClick={handleDownloadText}
                                    style={{ padding: '6px 12px', fontSize: 13, height: 32 }}
                                    title="Download as Text"
                                >
                                    <FileText size={14} /> TXT
                                </button>
                                <button
                                    className="btn-ghost"
                                    onClick={handleDownloadPDF}
                                    style={{ padding: '6px 12px', fontSize: 13, height: 32 }}
                                    title="Export to PDF"
                                >
                                    <DownloadCloud size={14} /> PDF
                                </button>
                                <button
                                    className="btn-primary"
                                    onClick={() => setShowPublishModal(true)}
                                    style={{ padding: '6px 12px', fontSize: 13, height: 32 }}
                                >
                                    <Globe size={14} /> Publish
                                </button>
                                <button
                                    className="btn-ghost"
                                    onClick={() => {
                                        setIsSelectionMode(true);
                                        setSelectedPageIds(new Set());
                                    }}
                                    title="Bulk selection"
                                >
                                    <Layers size={16} /> Select
                                </button>
                                <button className="btn-ghost" onClick={() => {
                                    if (confirm('Move this page to the recycle bin?')) {
                                        deletePage(activePageId!);
                                        toast.success('Page moved to recycle bin');
                                    }
                                }} style={{ color: 'var(--danger)' }}>
                                    <Trash2 size={16} />
                                </button>
                            </div>
                        </div>

                        {/* Editor Toolbar */}
                        <div style={{
                            padding: '8px 24px', borderBottom: '1px solid var(--border)',
                            display: 'flex', alignItems: 'center', gap: 4, background: 'var(--bg-primary)',
                            overflowX: 'auto', position: 'sticky', top: 0, zIndex: 10
                        }}>
                            <ToolbarButton
                                onClick={() => editor?.chain().focus().toggleBold().run()}
                                active={editor?.isActive('bold')}
                            ><Bold size={18} /></ToolbarButton>
                            <ToolbarButton
                                onClick={() => editor?.chain().focus().toggleItalic().run()}
                                active={editor?.isActive('italic')}
                            ><Italic size={18} /></ToolbarButton>
                            <ToolbarButton
                                onClick={() => editor?.chain().focus().toggleUnderline().run()}
                                active={editor?.isActive('underline')}
                            ><UnderlineIcon size={18} /></ToolbarButton>

                            <div style={{ width: 1, height: 20, background: 'var(--border)', margin: '0 8px' }} />

                            <ToolbarButton
                                onClick={() => editor?.chain().focus().toggleHeading({ level: 1 }).run()}
                                active={editor?.isActive('heading', { level: 1 })}
                            ><Heading1 size={18} /></ToolbarButton>
                            <ToolbarButton
                                onClick={() => editor?.chain().focus().toggleHeading({ level: 2 }).run()}
                                active={editor?.isActive('heading', { level: 2 })}
                            ><Heading2 size={18} /></ToolbarButton>

                            <div style={{ width: 1, height: 20, background: 'var(--border)', margin: '0 8px' }} />

                            <ToolbarButton
                                onClick={() => editor?.chain().focus().toggleBulletList().run()}
                                active={editor?.isActive('bulletList')}
                            ><List size={18} /></ToolbarButton>
                            <ToolbarButton
                                onClick={() => editor?.chain().focus().toggleOrderedList().run()}
                                active={editor?.isActive('orderedList')}
                            ><ListOrdered size={18} /></ToolbarButton>
                            <ToolbarButton
                                onClick={() => editor?.chain().focus().toggleTaskList().run()}
                                active={editor?.isActive('taskList')}
                            ><CheckSquare size={18} /></ToolbarButton>

                            <div style={{ width: 1, height: 20, background: 'var(--border)', margin: '0 8px' }} />

                            <ToolbarButton
                                onClick={() => editor?.chain().focus().toggleBlockquote().run()}
                                active={editor?.isActive('blockquote')}
                            ><Quote size={18} /></ToolbarButton>
                            <ToolbarButton
                                onClick={() => editor?.chain().focus().toggleCodeBlock().run()}
                                active={editor?.isActive('codeBlock')}
                            ><Code size={18} /></ToolbarButton>
                            <HighlighterPicker editor={editor ?? null} />

                            <div style={{ width: 1, height: 20, background: 'var(--border)', margin: '0 8px' }} />

                            {/* Add Sticky Note button */}
                            <ToolbarButton
                                onClick={() => activePageId && triggerAddNote(activePageId)}
                                title="Add Sticky Note"
                            >
                                <StickyNoteIcon size={18} />
                            </ToolbarButton>
                        </div>

                        {/* Editor Content Area */}
                        <div
                            ref={editorContainerRef}
                            className="tiptap-editor notebook-content"
                            style={{ flex: 1, overflowY: 'auto', padding: '40px 10%', position: 'relative' }}
                        >
                            <EditorContent editor={editor} />
                            <SelectionPopup editor={editor} containerRef={editorContainerRef} />
                            {activePageId && (
                                <StickyNotesLayer
                                    key={activePageId}
                                    pageId={activePageId}
                                    initialData={activePage?.stickyNotes}
                                    onSave={(json) => updatePage(activePageId, { stickyNotes: json })}
                                    containerRef={editorContainerRef}
                                />
                            )}
                        </div>
                    </>
                ) : (
                    <div style={{
                        flex: 1, display: 'flex', flexDirection: 'column',
                        alignItems: 'center', justifyContent: 'center', color: 'var(--text-secondary)'
                    }}>
                        <div style={{
                            width: 64, height: 64, borderRadius: 20,
                            background: 'var(--bg-secondary)', display: 'flex',
                            alignItems: 'center', justifyContent: 'center', marginBottom: 16
                        }}>
                            <BookOpen size={32} />
                        </div>
                        <h3 style={{ fontSize: 18, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 8 }}>Select or Create a Page</h3>
                        <p style={{ maxWidth: 300, textAlign: 'center', fontSize: 14 }}>
                            Choose a notebook from the sidebar or create a new one to start writing your notes.
                        </p>
                        {subjects.length > 0 && notebooks.length === 0 && (
                            <button className="btn-primary" style={{ marginTop: 16 }} onClick={() => setIsCreatingNotebook(true)}>
                                <Plus size={16} /> Create Your First Notebook
                            </button>
                        )}
                    </div>
                )}
            </div>

            {/* Selection Status Bar */}
            {
                isSelectionMode && selectedPageIds.size > 0 && (
                    <div style={{
                        position: 'absolute', bottom: 24, left: '50%', transform: 'translateX(-50%)',
                        background: 'var(--bg-card)', border: '1px solid var(--border)', padding: '12px 24px',
                        borderRadius: 100, display: 'flex', alignItems: 'center', gap: 24, boxShadow: 'var(--shadow-lg)',
                        zIndex: 100
                    }}>
                        <div style={{ fontSize: 14, fontWeight: 600 }}>
                            {selectedPageIds.size} pages selected
                        </div>
                        <div style={{ display: 'flex', gap: 8 }}>
                            <button
                                className="btn-primary"
                                style={{ padding: '8px 20px', borderRadius: 100 }}
                                onClick={() => setShowCombineModal(true)}
                            >
                                <Layers size={16} /> Combine Pages
                            </button>
                            <button
                                className="btn-ghost"
                                style={{ padding: '8px 20px', borderRadius: 100 }}
                                onClick={() => {
                                    setIsSelectionMode(false);
                                    setSelectedPageIds(new Set());
                                }}
                            >
                                Cancel
                            </button>
                        </div>
                    </div>
                )
            }

            {/* Combine Confirmation Modal */}
            {
                showCombineModal && (
                    <div className="modal-backdrop" onClick={(e) => e.target === e.currentTarget && setShowCombineModal(false)}>
                        <div className="fade-in" style={{
                            background: 'var(--bg-card)', border: '1px solid var(--border)',
                            borderRadius: 16, padding: 24, width: '100%', maxWidth: 400
                        }}>
                            <h3 style={{ fontSize: 18, fontWeight: 700, marginBottom: 8 }}>Combine {selectedPageIds.size} Pages</h3>
                            <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 20 }}>
                                These pages will be merged sequentially into a new page.
                            </p>

                            <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginBottom: 24 }}>
                                <label style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer', fontSize: 14 }}>
                                    <input
                                        type="checkbox"
                                        checked={combineOptions.removeDuplicates}
                                        onChange={(e) => setCombineOptions(prev => ({ ...prev, removeDuplicates: e.target.checked }))}
                                    />
                                    Remove duplicate paragraphs
                                </label>
                                <label style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer', fontSize: 14 }}>
                                    <input
                                        type="checkbox"
                                        checked={combineOptions.deleteOriginals}
                                        onChange={(e) => setCombineOptions(prev => ({ ...prev, deleteOriginals: e.target.checked }))}
                                    />
                                    Delete original pages after merging
                                </label>
                            </div>

                            <div style={{ display: 'flex', gap: 12 }}>
                                <button className="btn-ghost" style={{ flex: 1 }} onClick={() => setShowCombineModal(false)}>Cancel</button>
                                <button className="btn-primary" style={{ flex: 2 }} onClick={handleCombineAction}>
                                    Start Merging
                                </button>
                            </div>
                        </div>
                    </div>
                )
            }

            {/* Recycle Bin Modal */}
            {showRecycleBin && <RecycleBinModal onClose={() => setShowRecycleBin(false)} />}

            {/* Publish Modal */}
            {activePage && (
                <PublishModal
                    isOpen={showPublishModal}
                    onClose={() => setShowPublishModal(false)}
                    page={activePage}
                />
            )}

            {/* Flashcard Modal */}
            {activePage && (
                <FlashcardGenModal
                    isOpen={showFlashcardModal}
                    onClose={() => setShowFlashcardModal(false)}
                    page={activePage}
                />
            )}

        </div >
    );
};
