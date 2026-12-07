import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Plus, X, Send, BookmarkPlus, RefreshCw } from 'lucide-react';
import { useAppStore } from '../../stores/appStore';
import { callAI, DEFAULT_MODEL } from '../../lib/ai';
import { SaveToNotebookModal } from './SaveToNotebookModal';
import toast from 'react-hot-toast';

export const QuickCapture: React.FC = () => {
    const [isOpen, setIsOpen] = useState(false);
    const [text, setText] = useState('');
    const [answer, setAnswer] = useState('');
    const [loading, setLoading] = useState(false);
    const [showSaveModal, setShowSaveModal] = useState(false);
    const textareaRef = useRef<HTMLTextAreaElement>(null);

    const { hasAnyApiKey, incrementUsage } = useAppStore();

    useEffect(() => {
        if (isOpen) setTimeout(() => textareaRef.current?.focus(), 100);
    }, [isOpen]);

    const handleClose = () => {
        setIsOpen(false);
        setText('');
        setAnswer('');
        setShowSaveModal(false);
    };

    const handleAsk = async () => {
        if (!text.trim()) return;
        if (!hasAnyApiKey()) { toast.error('Add your API key first!'); return; }
        if (!incrementUsage()) { toast.error('Daily limit reached!'); return; }

        setLoading(true);
        setAnswer('');
        const result = await callAI({ model: DEFAULT_MODEL, prompt: text, mode: 'low-token' });
        setLoading(false);
        if (result.content && !result.error) {
            setAnswer(result.content);
        } else {
            toast.error(result.error || 'AI failed to respond. Try again.');
        }
    };

    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) handleAsk();
    };

    // Build markdown content for the modal: preserves Q + formatted answer
    const notebookContent = `## Question\n\n${text}\n\n## Answer\n\n${answer}`;
    const notebookTopic = text.slice(0, 60) + (text.length > 60 ? '…' : '');

    return (
        <>
            {/* Floating trigger button */}
            <motion.button
                whileHover={{ scale: 1.1 }}
                whileTap={{ scale: 0.95 }}
                onClick={() => setIsOpen(true)}
                style={{
                    position: 'fixed', bottom: 28, right: 28, zIndex: 90,
                    width: 52, height: 52, borderRadius: '50%',
                    background: 'linear-gradient(135deg, rgba(255,255,255,0.22), rgba(180,180,180,0.15))',
                    border: '1px solid rgba(255,255,255,0.28)',
                    backdropFilter: 'blur(20px)',
                    cursor: 'pointer',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    boxShadow: '0 4px 20px rgba(0,0,0,0.4), inset 0 1px 0 rgba(255,255,255,0.3)',
                    color: 'var(--text-primary)',
                }}
                title="Quick Ask"
            >
                <Plus size={22} />
            </motion.button>

            {/* Quick Ask modal */}
            <AnimatePresence>
                {isOpen && (
                    <motion.div
                        initial={{ opacity: 0, scale: 0.9, y: 20 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.9, y: 20 }}
                        style={{
                            position: 'fixed', bottom: 90, right: 28, zIndex: 90,
                            background: 'var(--bg-card)',
                            backdropFilter: 'blur(40px)',
                            border: '1px solid var(--border)',
                            borderRadius: 16, padding: 18, width: 340,
                            boxShadow: '0 16px 48px rgba(0,0,0,0.5), inset 0 1px 0 rgba(255,255,255,0.15)',
                        }}
                    >
                        {/* Header */}
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                            <div style={{ fontSize: 14, fontWeight: 700 }}>⚡ Quick Ask</div>
                            <button className="btn-icon" onClick={handleClose}><X size={14} /></button>
                        </div>

                        {/* Input */}
                        <div style={{ position: 'relative' }}>
                            <textarea
                                ref={textareaRef}
                                className="input"
                                placeholder="Ask anything… (Ctrl+Enter to send)"
                                value={text}
                                onChange={(e) => { setText(e.target.value); setAnswer(''); }}
                                onKeyDown={handleKeyDown}
                                rows={3}
                                style={{ resize: 'none', fontSize: 13, paddingRight: 44 }}
                            />
                            <button
                                onClick={handleAsk}
                                disabled={loading || !text.trim()}
                                style={{
                                    position: 'absolute', right: 10, bottom: 10,
                                    background: 'rgba(255,255,255,0.15)',
                                    border: '1px solid rgba(255,255,255,0.2)',
                                    borderRadius: 8, padding: '5px 8px',
                                    cursor: loading ? 'not-allowed' : 'pointer',
                                    color: 'var(--text-primary)',
                                    display: 'flex', alignItems: 'center',
                                    opacity: !text.trim() ? 0.4 : 1,
                                }}
                            >
                                {loading ? <RefreshCw size={13} className="spin" /> : <Send size={13} />}
                            </button>
                        </div>

                        {/* Answer + Save button */}
                        <AnimatePresence>
                            {answer && (
                                <motion.div
                                    initial={{ opacity: 0, height: 0 }}
                                    animate={{ opacity: 1, height: 'auto' }}
                                    exit={{ opacity: 0, height: 0 }}
                                    style={{ marginTop: 12 }}
                                >
                                    {/* Answer card */}
                                    <div style={{
                                        background: 'rgba(255,255,255,0.05)',
                                        border: '1px solid rgba(255,255,255,0.10)',
                                        borderRadius: 10, padding: 12,
                                        fontSize: 13, lineHeight: 1.7,
                                        color: 'var(--text-primary)',
                                        maxHeight: 200, overflowY: 'auto',
                                        whiteSpace: 'pre-wrap',
                                        marginBottom: 8,
                                    }}>
                                        {answer}
                                    </div>

                                    {/* Save to Notebook button — opens full modal */}
                                    <button
                                        className="btn-primary"
                                        onClick={() => setShowSaveModal(true)}
                                        style={{
                                            width: '100%', fontSize: 12,
                                            display: 'flex', alignItems: 'center',
                                            justifyContent: 'center', gap: 6, height: 36,
                                        }}
                                    >
                                        <BookmarkPlus size={13} />
                                        Save to Notebook
                                    </button>
                                </motion.div>
                            )}
                        </AnimatePresence>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* SaveToNotebookModal — same modal used by AI synthesis */}
            <SaveToNotebookModal
                isOpen={showSaveModal}
                onClose={() => setShowSaveModal(false)}
                content={notebookContent}
                topic={notebookTopic}
                source="Quick Ask"
            />
        </>
    );
};
