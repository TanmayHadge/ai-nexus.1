import React, { useState, useRef, useCallback, useEffect } from 'react';
import { X } from 'lucide-react';

export interface StickyNoteData {
    id: string;
    text: string;
    color: string;       // hex
    x: number;           // px from left of container
    y: number;           // px from top  of container
    width: number;
    height: number;
}

const PRESET_COLORS = [
    { label: 'Yellow', hex: '#fde68a' },
    { label: 'Pink', hex: '#fda4af' },
    { label: 'Blue', hex: '#93c5fd' },
    { label: 'Green', hex: '#86efac' },
];

const uid = () => Math.random().toString(36).slice(2) + Date.now().toString(36);

/* ─────────────────────────────────────────── */
/* Individual sticky note                       */
/* ─────────────────────────────────────────── */
interface StickyNoteProps {
    note: StickyNoteData;
    onUpdate: (id: string, patch: Partial<StickyNoteData>) => void;
    onDelete: (id: string) => void;
    containerRef: React.RefObject<HTMLDivElement | null>;
}

const StickyNote: React.FC<StickyNoteProps> = ({ note, onUpdate, onDelete, containerRef }) => {
    const noteRef = useRef<HTMLDivElement>(null);
    const [localText, setLocalText] = useState(note.text);
    const customColorRef = useRef<HTMLInputElement>(null);

    // Sync text externally on blur
    const commitText = () => onUpdate(note.id, { text: localText });

    // ── DRAG ──────────────────────────────────
    const dragging = useRef(false);
    const dragOffset = useRef({ x: 0, y: 0 });

    const onDragStart = (e: React.MouseEvent) => {
        if ((e.target as HTMLElement).closest('.sticky-no-drag')) return;
        e.preventDefault();
        dragging.current = true;
        dragOffset.current = { x: e.clientX - note.x, y: e.clientY - note.y };
        window.addEventListener('mousemove', onDragMove);
        window.addEventListener('mouseup', onDragEnd);
    };

    const onDragMove = useCallback((e: MouseEvent) => {
        if (!dragging.current || !containerRef.current) return;
        const rect = containerRef.current.getBoundingClientRect();
        const x = Math.max(0, Math.min(e.clientX - dragOffset.current.x, rect.width - note.width));
        const y = Math.max(0, Math.min(e.clientY - dragOffset.current.y, rect.height - note.height));
        if (noteRef.current) {
            noteRef.current.style.left = `${x}px`;
            noteRef.current.style.top = `${y}px`;
        }
    }, [containerRef, note.width, note.height]);

    const onDragEnd = useCallback((e: MouseEvent) => {
        if (!dragging.current || !containerRef.current) return;
        dragging.current = false;
        window.removeEventListener('mousemove', onDragMove);
        window.removeEventListener('mouseup', onDragEnd);
        const rect = containerRef.current.getBoundingClientRect();
        const x = Math.max(0, Math.min(e.clientX - dragOffset.current.x, rect.width - note.width));
        const y = Math.max(0, Math.min(e.clientY - dragOffset.current.y, rect.height - note.height));
        onUpdate(note.id, { x, y });
    }, [containerRef, note.width, note.height, onDragMove, onUpdate, note.id]);

    // Clean up on unmount
    useEffect(() => () => {
        window.removeEventListener('mousemove', onDragMove);
        window.removeEventListener('mouseup', onDragEnd);
    }, [onDragMove, onDragEnd]);

    // ── RESIZE ────────────────────────────────
    const resizing = useRef(false);
    const resizeStart = useRef({ mouseX: 0, mouseY: 0, w: 0, h: 0 });

    const onResizeStart = (e: React.MouseEvent) => {
        e.preventDefault();
        e.stopPropagation();
        resizing.current = true;
        resizeStart.current = { mouseX: e.clientX, mouseY: e.clientY, w: note.width, h: note.height };
        window.addEventListener('mousemove', onResizeMove);
        window.addEventListener('mouseup', onResizeEnd);
    };

    const onResizeMove = useCallback((e: MouseEvent) => {
        if (!resizing.current || !noteRef.current) return;
        const w = Math.max(160, resizeStart.current.w + e.clientX - resizeStart.current.mouseX);
        const h = Math.max(120, resizeStart.current.h + e.clientY - resizeStart.current.mouseY);
        noteRef.current.style.width = `${w}px`;
        noteRef.current.style.height = `${h}px`;
    }, []);

    const onResizeEnd = useCallback((e: MouseEvent) => {
        if (!resizing.current) return;
        resizing.current = false;
        window.removeEventListener('mousemove', onResizeMove);
        window.removeEventListener('mouseup', onResizeEnd);
        const w = Math.max(160, resizeStart.current.w + e.clientX - resizeStart.current.mouseX);
        const h = Math.max(120, resizeStart.current.h + e.clientY - resizeStart.current.mouseY);
        onUpdate(note.id, { width: w, height: h });
    }, [onResizeMove, onUpdate, note.id]);

    useEffect(() => () => {
        window.removeEventListener('mousemove', onResizeMove);
        window.removeEventListener('mouseup', onResizeEnd);
    }, [onResizeMove, onResizeEnd]);

    // ── RENDER ────────────────────────────────
    // Darken the header slightly for contrast
    const darken = (hex: string) => {
        const n = parseInt(hex.slice(1), 16);
        const r = Math.max(0, (n >> 16) - 30);
        const g = Math.max(0, ((n >> 8) & 0xff) - 30);
        const b = Math.max(0, (n & 0xff) - 30);
        return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
    };

    return (
        <div
            ref={noteRef}
            onMouseDown={onDragStart}
            style={{
                position: 'absolute',
                left: note.x, top: note.y,
                width: note.width, height: note.height,
                zIndex: 50,
                borderRadius: 10,
                boxShadow: '0 6px 20px rgba(0,0,0,0.35), inset 0 1px 0 rgba(255,255,255,0.40)',
                display: 'flex', flexDirection: 'column',
                overflow: 'hidden',
                cursor: 'grab',
                userSelect: 'none',
                background: note.color,
                transition: 'box-shadow 0.15s',
            }}
        >
            {/* Header bar */}
            <div style={{
                background: darken(note.color),
                padding: '5px 8px',
                display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                flexShrink: 0, gap: 4,
            }}>
                {/* Color swatches */}
                <div className="sticky-no-drag" style={{ display: 'flex', gap: 4, position: 'relative' }}>
                    {PRESET_COLORS.map(({ hex }) => (
                        <button
                            key={hex}
                            onMouseDown={e => e.stopPropagation()}
                            onClick={() => { onUpdate(note.id, { color: hex }); setShowColorPicker(false); }}
                            style={{
                                width: 12, height: 12, borderRadius: '50%',
                                background: hex,
                                border: note.color === hex ? '2px solid rgba(0,0,0,0.5)' : '1.5px solid rgba(0,0,0,0.20)',
                                cursor: 'pointer', flexShrink: 0,
                            }}
                        />
                    ))}

                    {/* Custom color wheel */}
                    <div style={{ position: 'relative', width: 12, height: 12 }}>
                        <input
                            ref={customColorRef}
                            type="color"
                            value={note.color}
                            onMouseDown={e => e.stopPropagation()}
                            onChange={e => onUpdate(note.id, { color: e.target.value })}
                            style={{
                                position: 'absolute', inset: 0, opacity: 0,
                                cursor: 'pointer', width: '100%', height: '100%', border: 'none',
                            }}
                        />
                        <div
                            onMouseDown={e => e.stopPropagation()}
                            onClick={() => customColorRef.current?.click()}
                            title="Custom color"
                            style={{
                                width: 12, height: 12, borderRadius: '50%',
                                background: 'conic-gradient(red, yellow, lime, aqua, blue, magenta, red)',
                                border: '1.5px solid rgba(0,0,0,0.25)', cursor: 'pointer',
                            }}
                        />
                    </div>
                </div>

                {/* Delete button */}
                <button
                    className="sticky-no-drag"
                    onMouseDown={e => e.stopPropagation()}
                    onClick={() => onDelete(note.id)}
                    style={{
                        background: 'rgba(0,0,0,0.15)', border: 'none',
                        borderRadius: 5, cursor: 'pointer',
                        color: 'rgba(0,0,0,0.55)', display: 'flex',
                        alignItems: 'center', padding: '1px 3px',
                        transition: 'background 0.15s',
                    }}
                    onMouseEnter={e => (e.currentTarget.style.background = 'rgba(0,0,0,0.30)')}
                    onMouseLeave={e => (e.currentTarget.style.background = 'rgba(0,0,0,0.15)')}
                >
                    <X size={11} />
                </button>
            </div>

            {/* Text area */}
            <textarea
                className="sticky-no-drag"
                value={localText}
                onChange={e => setLocalText(e.target.value)}
                onBlur={commitText}
                onMouseDown={e => e.stopPropagation()}
                placeholder="Type your note…"
                style={{
                    flex: 1, border: 'none', outline: 'none',
                    background: 'transparent',
                    color: 'rgba(0,0,0,0.80)',
                    fontSize: 13, lineHeight: 1.55,
                    padding: '8px 10px',
                    resize: 'none',
                    fontFamily: 'Inter, sans-serif',
                    cursor: 'text',
                    userSelect: 'text',
                }}
            />

            {/* Resize handle */}
            <div
                className="sticky-no-drag"
                onMouseDown={onResizeStart}
                style={{
                    position: 'absolute', bottom: 0, right: 0,
                    width: 18, height: 18,
                    cursor: 'nwse-resize',
                    display: 'flex', alignItems: 'flex-end', justifyContent: 'flex-end',
                }}
            >
                <svg width="10" height="10" viewBox="0 0 10 10" style={{ opacity: 0.35 }}>
                    <path d="M10 0 L0 10" stroke="rgba(0,0,0,0.6)" strokeWidth="1.5" />
                    <path d="M10 4 L4 10" stroke="rgba(0,0,0,0.6)" strokeWidth="1.5" />
                    <path d="M10 8 L8 10" stroke="rgba(0,0,0,0.6)" strokeWidth="1.5" />
                </svg>
            </div>
        </div>
    );
};

/* ─────────────────────────────────────────── */
/* Layer that renders all sticky notes          */
/* ─────────────────────────────────────────── */
interface StickyNotesLayerProps {
    pageId: string;
    initialData: string | undefined;   // JSON string
    onSave: (json: string) => void;    // called whenever notes change
    containerRef: React.RefObject<HTMLDivElement | null>;
}

export const StickyNotesLayer: React.FC<StickyNotesLayerProps> = ({
    pageId, initialData, onSave, containerRef,
}) => {
    const [notes, setNotes] = useState<StickyNoteData[]>(() => {
        try { return JSON.parse(initialData || '[]'); }
        catch { return []; }
    });

    // Reset when page changes
    useEffect(() => {
        try { setNotes(JSON.parse(initialData || '[]')); }
        catch { setNotes([]); }
    }, [pageId]);

    const persist = useCallback((updated: StickyNoteData[]) => {
        onSave(JSON.stringify(updated));
    }, [onSave]);

    const addNote = () => {
        const container = containerRef.current;
        const x = container ? Math.min(80, container.clientWidth - 220) : 80;
        const y = container ? Math.min(80, container.clientHeight - 200) : 80;
        const note: StickyNoteData = {
            id: uid(), text: '', color: '#fde68a',
            x, y, width: 220, height: 160,
        };
        const updated = [...notes, note];
        setNotes(updated);
        persist(updated);
    };

    const updateNote = useCallback((id: string, patch: Partial<StickyNoteData>) => {
        setNotes(prev => {
            const updated = prev.map(n => n.id === id ? { ...n, ...patch } : n);
            persist(updated);
            return updated;
        });
    }, [persist]);

    const deleteNote = useCallback((id: string) => {
        setNotes(prev => {
            const updated = prev.filter(n => n.id !== id);
            persist(updated);
            return updated;
        });
    }, [persist]);

    return (
        <>
            {/* "Add Sticky Note" toolbar button — rendered separately via portal-like approach.
                We expose addNote via a data attribute; NotebookPageV2 calls it from the toolbar. */}
            <button
                id={`add-sticky-${pageId}`}
                data-add-sticky="true"
                onClick={addNote}
                style={{ display: 'none' }}
                aria-hidden="true"
            />

            {/* Sticky notes overlay — sits on top of the editor content */}
            {notes.map(note => (
                <StickyNote
                    key={note.id}
                    note={note}
                    onUpdate={updateNote}
                    onDelete={deleteNote}
                    containerRef={containerRef}
                />
            ))}
        </>
    );
};

// Export a helper so the toolbar button can trigger the hidden button
export const triggerAddNote = (pageId: string) => {
    const btn = document.getElementById(`add-sticky-${pageId}`);
    btn?.click();
};
