import React, { useEffect, useRef, useState, useCallback } from 'react';
import { Editor } from '@tiptap/react';
import { callAI, DEFAULT_MODEL } from '../../lib/ai';
import {
    BookOpen, Lightbulb, BookmarkPlus, Loader2, X, Sparkles,
    Scissors, AlignLeft, MessageSquare, List, Wand2, RefreshCw, Check
} from 'lucide-react';
import toast from 'react-hot-toast';

interface PopupPosition { top: number; left: number; }

interface SelectionPopupProps {
    editor: Editor | null;
    containerRef: React.RefObject<HTMLDivElement | null>;
}

type PopupState = 'idle' | 'loading' | 'result';
type ActiveTab = 'define' | 'rewrite';

const REWRITE_OPTIONS = [
    { id: 'shorter', label: 'Make shorter', icon: Scissors, prompt: (t: string) => `Rewrite the following text to be more concise. Keep the core meaning. Return only the rewritten text, no explanation:\n\n"${t}"` },
    { id: 'expand', label: 'Expand explanation', icon: AlignLeft, prompt: (t: string) => `Expand this text with more detail and explanation. Return only the expanded text, no preamble:\n\n"${t}"` },
    { id: 'simplify', label: 'Simplify language', icon: MessageSquare, prompt: (t: string) => `Rewrite this in simple, easy-to-understand language (grade 8 level). Return only the simplified text:\n\n"${t}"` },
    { id: 'bullets', label: 'Convert to bullets', icon: List, prompt: (t: string) => `Convert this text into a clear bulleted list. Return only the bullet points, starting each with "• ":\n\n"${t}"` },
];

export const SelectionPopup: React.FC<SelectionPopupProps> = ({ editor, containerRef }) => {
    const [visible, setVisible] = useState(false);
    const [position, setPosition] = useState<PopupPosition>({ top: 0, left: 0 });
    const [selectedText, setSelectedText] = useState('');

    // Define tab state
    const [defineState, setDefineState] = useState<PopupState>('idle');
    const [defineResult, setDefineResult] = useState('');
    const [defineType, setDefineType] = useState<'define' | 'explain' | null>(null);

    // Rewrite tab state
    const [rewriteState, setRewriteState] = useState<PopupState>('idle');
    const [rewriteResult, setRewriteResult] = useState('');
    const [showCustomInput, setShowCustomInput] = useState(false);
    const [customPrompt, setCustomPrompt] = useState('');

    const [activeTab, setActiveTab] = useState<ActiveTab>('define');

    const popupRef = useRef<HTMLDivElement>(null);
    const selectionRangeRef = useRef<Range | null>(null);
    const customInputRef = useRef<HTMLTextAreaElement>(null);

    const hide = useCallback(() => {
        setVisible(false);
        setDefineState('idle'); setDefineResult(''); setDefineType(null);
        setRewriteState('idle'); setRewriteResult('');
        setShowCustomInput(false); setCustomPrompt('');
        setActiveTab('define');
    }, []);

    const handleMouseUp = useCallback((e: MouseEvent) => {
        if (popupRef.current?.contains(e.target as Node)) return;
        setTimeout(() => {
            const selection = window.getSelection();
            if (!selection || selection.isCollapsed || !selection.toString().trim()) {
                if (!popupRef.current?.contains(e.target as Node)) hide();
                return;
            }
            const text = selection.toString().trim();
            if (text.length < 1) return;
            const range = selection.getRangeAt(0);
            selectionRangeRef.current = range.cloneRange();
            const rect = range.getBoundingClientRect();
            const container = containerRef.current;
            if (!container) return;
            const containerRect = container.getBoundingClientRect();
            const popupWidth = 320;
            let left = rect.left - containerRect.left + rect.width / 2 - popupWidth / 2;
            left = Math.max(8, Math.min(left, containerRect.width - popupWidth - 8));
            const top = rect.top - containerRect.top - 12;
            setSelectedText(text);
            setPosition({ top, left });
            setDefineState('idle'); setDefineResult(''); setDefineType(null);
            setRewriteState('idle'); setRewriteResult('');
            setShowCustomInput(false); setCustomPrompt('');
            setActiveTab('define');
            setVisible(true);
        }, 10);
    }, [hide, containerRef]);

    const handleKeyDown = useCallback((e: KeyboardEvent) => { if (e.key === 'Escape') hide(); }, [hide]);

    const handleClickOutside = useCallback((e: MouseEvent) => {
        if (popupRef.current && !popupRef.current.contains(e.target as Node)) hide();
    }, [hide]);

    useEffect(() => {
        const container = containerRef.current;
        if (!container) return;
        container.addEventListener('mouseup', handleMouseUp);
        document.addEventListener('keydown', handleKeyDown);
        document.addEventListener('mousedown', handleClickOutside);
        return () => {
            container.removeEventListener('mouseup', handleMouseUp);
            document.removeEventListener('keydown', handleKeyDown);
            document.removeEventListener('mousedown', handleClickOutside);
        };
    }, [handleMouseUp, handleKeyDown, handleClickOutside, containerRef]);

    // ── DEFINE TAB ──────────────────────────────────────────
    const callDefine = async () => {
        if (!selectedText) return;
        setDefineState('loading'); setDefineType('define');
        const prompt = `Define this term in ONE short line (max 12 words) for a student. Format: "term (brief meaning)". Term: "${selectedText}"`;
        const res = await callAI({ model: DEFAULT_MODEL, prompt, mode: 'low-token', useCache: true });
        if (res.error) { toast.error('AI error: ' + res.error); setDefineState('idle'); }
        else { setDefineResult(res.content.replace(/^["']|["']$/g, '').trim()); setDefineState('result'); }
    };

    const callExplain = async () => {
        if (!selectedText) return;
        setDefineState('loading'); setDefineType('explain');
        const prompt = `Explain "${selectedText}" in 2-3 sentences for a student. Be concise and clear.`;
        const res = await callAI({ model: DEFAULT_MODEL, prompt, mode: 'low-token', useCache: true });
        if (res.error) { toast.error('AI error: ' + res.error); setDefineState('idle'); }
        else { setDefineResult(res.content.trim()); setDefineState('result'); }
    };

    const handleSaveMeaning = () => {
        if (!editor || !defineResult) return;
        editor.chain().focus().run();
        const selection = window.getSelection();
        if (selectionRangeRef.current && selection) {
            selection.removeAllRanges();
            selection.addRange(selectionRangeRef.current);
            const range = selectionRangeRef.current;
            range.collapse(false);
            selection.removeAllRanges();
            selection.addRange(range);
        }
        editor.commands.insertContent(` [${defineResult}]`);
        toast.success('Meaning saved to document');
        hide();
    };

    // ── REWRITE TAB ─────────────────────────────────────────
    const runRewrite = async (prompt: string) => {
        setRewriteState('loading'); setRewriteResult('');
        const res = await callAI({ model: DEFAULT_MODEL, prompt, mode: 'low-token', useCache: false });
        if (res.error) { toast.error('AI error: ' + res.error); setRewriteState('idle'); }
        else { setRewriteResult(res.content.trim()); setRewriteState('result'); }
    };

    const handleRewriteOption = (opt: typeof REWRITE_OPTIONS[0]) => {
        setShowCustomInput(false);
        runRewrite(opt.prompt(selectedText));
    };

    const handleCustomRewrite = () => {
        if (!customPrompt.trim()) return;
        const prompt = `${customPrompt.trim()}\n\nText: "${selectedText}"\n\nReturn only the result, no preamble.`;
        runRewrite(prompt);
        setShowCustomInput(false);
    };

    const handleApplyRewrite = () => {
        if (!editor || !rewriteResult || !selectionRangeRef.current) return;
        editor.chain().focus().run();
        const selection = window.getSelection();
        if (selection && selectionRangeRef.current) {
            selection.removeAllRanges();
            selection.addRange(selectionRangeRef.current);
        }
        // deleteSelection + insertContent replaces the selected text
        editor.chain().focus().deleteSelection().insertContent(rewriteResult).run();
        toast.success('Text replaced!');
        hide();
    };

    if (!visible) return null;

    const isLoading = defineState === 'loading' || rewriteState === 'loading';

    return (
        <div
            ref={popupRef}
            className="selection-popup"
            style={{
                position: 'absolute',
                top: position.top,
                left: position.left,
                zIndex: 200,
                width: 320,
                transform: 'translateY(-100%)',
                marginTop: -8,
            }}
        >
            <div className="selection-popup-arrow" />

            {/* Header */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 7, marginBottom: 10 }}>
                <Sparkles size={13} style={{ color: 'var(--accent)', flexShrink: 0 }} />
                <span style={{
                    fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)',
                    maxWidth: 230, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: 1
                }}>"{selectedText}"</span>
                {isLoading && <Loader2 size={12} style={{ animation: 'spin 1s linear infinite', color: 'var(--text-muted)', flexShrink: 0 }} />}
                <button onClick={hide} style={{
                    background: 'transparent', border: 'none', cursor: 'pointer',
                    color: 'var(--text-muted)', padding: 2, display: 'flex', alignItems: 'center'
                }}><X size={13} /></button>
            </div>

            {/* Tabs */}
            <div style={{ display: 'flex', gap: 4, marginBottom: 10 }}>
                {(['define', 'rewrite'] as ActiveTab[]).map(tab => (
                    <button key={tab} onClick={() => setActiveTab(tab)} className="selection-popup-tab"
                        style={{
                            background: activeTab === tab ? 'rgba(255,255,255,0.14)' : 'transparent',
                            borderColor: activeTab === tab ? 'rgba(255,255,255,0.28)' : 'rgba(255,255,255,0.10)',
                            color: activeTab === tab ? '#fff' : 'rgba(255,255,255,0.55)',
                            fontWeight: activeTab === tab ? 600 : 400,
                        }}>
                        {tab === 'define' ? <><BookOpen size={11} /> Define</> : <><Wand2 size={11} /> Rewrite</>}
                    </button>
                ))}
            </div>

            {/* ── DEFINE TAB CONTENT ── */}
            {activeTab === 'define' && (
                <>
                    {defineState !== 'loading' && (
                        <div style={{ display: 'flex', gap: 5, marginBottom: defineResult ? 10 : 0 }}>
                            <button className="selection-popup-btn"
                                onClick={callDefine}
                                style={{ background: defineType === 'define' && defineState === 'result' ? 'rgba(255,255,255,0.14)' : undefined }}>
                                <BookOpen size={12} /> Define
                            </button>
                            <button className="selection-popup-btn"
                                onClick={callExplain}
                                style={{ background: defineType === 'explain' && defineState === 'result' ? 'rgba(255,255,255,0.14)' : undefined }}>
                                <Lightbulb size={12} /> Explain
                            </button>
                            {defineState === 'result' && (
                                <button className="selection-popup-btn selection-popup-btn-save" onClick={handleSaveMeaning}>
                                    <BookmarkPlus size={12} /> Save
                                </button>
                            )}
                        </div>
                    )}
                    {defineState === 'loading' && (
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 0', color: 'var(--text-secondary)', fontSize: 13 }}>
                            <Loader2 size={14} style={{ animation: 'spin 1s linear infinite' }} /> Asking AI…
                        </div>
                    )}
                    {defineState === 'result' && defineResult && (
                        <div className="selection-popup-result">{defineResult}</div>
                    )}
                </>
            )}

            {/* ── REWRITE TAB CONTENT ── */}
            {activeTab === 'rewrite' && (
                <>
                    {rewriteState === 'idle' && !showCustomInput && (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                            {REWRITE_OPTIONS.map(opt => {
                                const Icon = opt.icon;
                                return (
                                    <button key={opt.id} className="selection-popup-rewrite-btn"
                                        onClick={() => handleRewriteOption(opt)}>
                                        <Icon size={13} style={{ flexShrink: 0 }} />
                                        {opt.label}
                                    </button>
                                );
                            })}
                            <button className="selection-popup-rewrite-btn selection-popup-rewrite-custom"
                                onClick={() => { setShowCustomInput(true); setTimeout(() => customInputRef.current?.focus(), 50); }}>
                                <Wand2 size={13} style={{ flexShrink: 0 }} />
                                Custom instruction…
                            </button>
                        </div>
                    )}

                    {rewriteState === 'idle' && showCustomInput && (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
                            <textarea
                                ref={customInputRef}
                                className="selection-popup-custom-input"
                                placeholder="e.g. Rewrite in formal academic tone…"
                                value={customPrompt}
                                onChange={e => setCustomPrompt(e.target.value)}
                                onKeyDown={e => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) handleCustomRewrite(); }}
                                rows={3}
                            />
                            <div style={{ display: 'flex', gap: 6 }}>
                                <button className="selection-popup-btn" style={{ flex: 1, justifyContent: 'center' }}
                                    onClick={() => setShowCustomInput(false)}>Cancel</button>
                                <button className="selection-popup-btn selection-popup-btn-save" style={{ flex: 2, justifyContent: 'center' }}
                                    onClick={handleCustomRewrite} disabled={!customPrompt.trim()}>
                                    <Wand2 size={12} /> Apply
                                </button>
                            </div>
                        </div>
                    )}

                    {rewriteState === 'loading' && (
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '10px 0', color: 'var(--text-secondary)', fontSize: 13 }}>
                            <Loader2 size={14} style={{ animation: 'spin 1s linear infinite' }} />
                            Rewriting with AI…
                        </div>
                    )}

                    {rewriteState === 'result' && rewriteResult && (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                            <div className="selection-popup-result" style={{ maxHeight: 160, overflowY: 'auto' }}>
                                {rewriteResult}
                            </div>
                            <div style={{ display: 'flex', gap: 6 }}>
                                <button className="selection-popup-btn" style={{ flex: 1, justifyContent: 'center' }}
                                    onClick={() => { setRewriteState('idle'); setRewriteResult(''); setActiveRewriteId(null); }}>
                                    <RefreshCw size={12} /> Retry
                                </button>
                                <button className="selection-popup-btn selection-popup-btn-save" style={{ flex: 2, justifyContent: 'center' }}
                                    onClick={handleApplyRewrite}>
                                    <Check size={12} /> Replace text
                                </button>
                            </div>
                        </div>
                    )}
                </>
            )}
        </div>
    );
};
