import React, { useState, useRef, useCallback } from 'react';
import { Editor } from '@tiptap/react';
import { Highlighter, Pipette, X } from 'lucide-react';

// Preset colors — stored as hex values in Tiptap highlight mark
const PRESET_COLORS = [
    { label: 'Yellow', hex: '#fde68a', textColor: '#5a3e00' },
    { label: 'Green', hex: '#86efac', textColor: '#065f46' },
    { label: 'Blue', hex: '#93c5fd', textColor: '#1e3a5f' },
    { label: 'Pink', hex: '#f9a8d4', textColor: '#7c1a4a' },
    { label: 'Purple', hex: '#c4b5fd', textColor: '#3b0764' },
];

interface HighlighterPickerProps {
    editor: Editor | null;
}

export const HighlighterPicker: React.FC<HighlighterPickerProps> = ({ editor }) => {
    const [open, setOpen] = useState(false);
    const [customColor, setCustomColor] = useState('#fde68a');
    const colorInputRef = useRef<HTMLInputElement>(null);

    // CRITICAL: prevent any mousedown inside this component from blurring the editor
    const preventBlur = (e: React.MouseEvent) => e.preventDefault();

    const toggle = useCallback(() => setOpen(o => !o), []);

    const applyColor = useCallback((hex: string) => {
        if (!editor) return;
        const { from, to } = editor.state.selection;
        if (from === to) { setOpen(false); return; }

        const currentColor = editor.getAttributes('highlight').color;
        if (currentColor === hex) {
            editor.chain().focus().unsetHighlight().run();
        } else {
            editor.chain().focus().setHighlight({ color: hex }).run();
        }
        setOpen(false);
    }, [editor]);

    const removeHighlight = useCallback(() => {
        if (!editor) return;
        editor.chain().focus().unsetHighlight().run();
        setOpen(false);
    }, [editor]);

    const applyCustom = useCallback(() => {
        applyColor(customColor);
    }, [applyColor, customColor]);

    const activeColor = editor?.getAttributes('highlight')?.color ?? null;
    const isActive = editor?.isActive('highlight') ?? false;

    return (
        // onMouseDown preventDefault on the entire wrapper — nothing inside can blur the editor
        <div style={{ position: 'relative' }} onMouseDown={preventBlur}>
            {/* Toolbar button */}
            <button
                onClick={toggle}
                title="Highlight text"
                className="btn-icon"
                style={{
                    width: 32, height: 32, position: 'relative',
                    background: open || isActive ? 'var(--accent-glow)' : 'transparent',
                    color: open || isActive ? 'var(--accent)' : 'var(--text-secondary)',
                }}
            >
                <Highlighter size={18} />
                {/* Active color dot */}
                {activeColor && (
                    <span style={{
                        position: 'absolute', bottom: 3, right: 3,
                        width: 6, height: 6, borderRadius: '50%',
                        background: activeColor,
                        border: '1px solid rgba(0,0,0,0.3)',
                    }} />
                )}
            </button>

            {/* Dropdown panel */}
            {open && (
                <div style={{
                    position: 'absolute', top: 'calc(100% + 6px)',
                    left: '50%', transform: 'translateX(-50%)',
                    zIndex: 300,
                    background: 'rgba(16, 16, 20, 0.97)',
                    backdropFilter: 'blur(32px) saturate(160%)',
                    WebkitBackdropFilter: 'blur(32px) saturate(160%)',
                    border: '1px solid rgba(255,255,255,0.16)',
                    borderRadius: 14,
                    padding: '12px 14px',
                    boxShadow: '0 20px 60px rgba(0,0,0,0.65), inset 0 1px 0 rgba(255,255,255,0.18)',
                    minWidth: 220,
                    animation: 'fadeIn 0.14s ease forwards',
                }}>
                    <div style={{
                        fontSize: 10, fontWeight: 700, color: 'rgba(255,255,255,0.38)',
                        letterSpacing: '0.06em', textTransform: 'uppercase', marginBottom: 10,
                    }}>
                        Highlight color
                    </div>

                    {/* Preset color swatches */}
                    <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
                        {PRESET_COLORS.map(({ label, hex }) => {
                            const isSel = activeColor === hex;
                            return (
                                <button
                                    key={hex}
                                    title={label}
                                    onClick={() => applyColor(hex)}
                                    style={{
                                        width: 28, height: 28, borderRadius: '50%',
                                        background: hex, border: 'none',
                                        outline: isSel ? `3px solid rgba(255,255,255,0.85)` : '2px solid rgba(255,255,255,0.15)',
                                        outlineOffset: isSel ? 2 : 0,
                                        cursor: 'pointer', transition: 'all 0.15s ease',
                                        transform: isSel ? 'scale(1.2)' : 'scale(1)',
                                        boxShadow: isSel ? `0 0 12px ${hex}88` : 'none',
                                        flexShrink: 0,
                                    }}
                                />
                            );
                        })}
                    </div>

                    {/* Divider */}
                    <div style={{ height: 1, background: 'rgba(255,255,255,0.09)', marginBottom: 10 }} />

                    {/* Custom color row */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
                        <Pipette size={13} style={{ color: 'rgba(255,255,255,0.42)', flexShrink: 0 }} />
                        <span style={{ fontSize: 12, color: 'rgba(255,255,255,0.50)', flex: 1 }}>
                            Custom
                        </span>

                        {/* Color swatch that opens native picker */}
                        <div
                            style={{ position: 'relative', width: 28, height: 28, flexShrink: 0 }}
                            onClick={() => colorInputRef.current?.click()}
                        >
                            <input
                                ref={colorInputRef}
                                type="color"
                                value={customColor}
                                onChange={e => setCustomColor(e.target.value)}
                                style={{
                                    position: 'absolute', inset: 0, opacity: 0,
                                    width: '100%', height: '100%', cursor: 'pointer', border: 'none',
                                }}
                            />
                            <div style={{
                                width: 28, height: 28, borderRadius: '50%',
                                background: customColor,
                                border: '2px solid rgba(255,255,255,0.30)',
                                cursor: 'pointer',
                            }} />
                        </div>

                        <button
                            onClick={applyCustom}
                            style={{
                                padding: '4px 11px', borderRadius: 7, cursor: 'pointer',
                                border: '1px solid rgba(255,255,255,0.22)',
                                background: 'rgba(255,255,255,0.11)',
                                color: '#fff', fontSize: 11,
                                fontFamily: 'Inter, sans-serif', fontWeight: 600,
                            }}
                        >
                            Apply
                        </button>
                    </div>

                    {/* Remove highlight */}
                    {isActive && (
                        <>
                            <div style={{ height: 1, background: 'rgba(255,255,255,0.09)', marginBottom: 8 }} />
                            <button
                                onClick={removeHighlight}
                                style={{
                                    width: '100%', display: 'flex', alignItems: 'center',
                                    gap: 7, padding: '6px 8px', borderRadius: 8,
                                    border: '1px solid rgba(255,255,255,0.08)',
                                    background: 'transparent',
                                    color: 'rgba(255,255,255,0.50)', fontSize: 12,
                                    fontFamily: 'Inter, sans-serif', cursor: 'pointer',
                                }}
                            >
                                <X size={12} /> Remove highlight
                            </button>
                        </>
                    )}
                </div>
            )}
        </div>
    );
};
