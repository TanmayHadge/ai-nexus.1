import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
    X, Send, BookOpen, BrainCircuit, Lightbulb,
    MessageCircle, AlertCircle, Copy, ThumbsDown
} from 'lucide-react';
import { useNotebookStore } from '../../stores/notebookStore';
import { db } from '../../lib/db';
import { interactWithTutor, type StudySession, type TutorMode, type ChatMessage } from '../../lib/tutor';
import toast from 'react-hot-toast';

interface StudyModePaneProps {
    pageId: string;
    onClose: () => void;
}

const uid = () => Math.random().toString(36).slice(2) + Date.now().toString(36);

export const StudyModePane: React.FC<StudyModePaneProps> = ({ pageId, onClose }) => {
    const { pages } = useNotebookStore();
    const page = pages.find(p => p.id === pageId);

    const [session, setSession] = useState<StudySession | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [inputValue, setInputValue] = useState('');
    const [isTyping, setIsTyping] = useState(false);

    const messagesEndRef = useRef<HTMLDivElement>(null);
    const inputRef = useRef<HTMLInputElement>(null);

    // Load or create session
    useEffect(() => {
        const initSession = async () => {
            if (!page) return;
            setIsLoading(true);

            try {
                // Find most recent session for this page
                const existing = await db.studySessions
                    .where('pageId').equals(pageId)
                    .reverse()
                    .first();

                if (existing) {
                    setSession(existing);
                } else {
                    const newSession: StudySession = {
                        id: uid(),
                        pageId,
                        mode: 'explain',
                        history: [{
                            id: uid(),
                            role: 'assistant',
                            content: `Hi! I'm your AI Study Tutor. I've read your notes on "${page.title}".\n\nHow can I help you study? We can focus on explanations, I can quiz you, or we can use the Socratic method to build your understanding.`,
                            timestamp: Date.now()
                        }],
                        currentDifficulty: 5,
                        stats: {
                            accuracy: 0,
                            questionsAsked: 0,
                            correctAnswers: 0,
                            startTime: Date.now(),
                            timeSpentMs: 0
                        },
                        createdAt: Date.now(),
                        updatedAt: Date.now()
                    };
                    await db.studySessions.add(newSession);
                    setSession(newSession);
                }
            } catch (err) {
                console.error("Failed to init study session", err);
                toast.error("Could not load study session.");
            } finally {
                setIsLoading(false);
            }
        };

        initSession();

        // Cleanup: save elapsed time
        return () => {
            setSession(current => {
                if (current) {
                    const elapsed = Date.now() - current.stats.startTime;
                    const updated = {
                        ...current,
                        stats: {
                            ...current.stats,
                            timeSpentMs: current.stats.timeSpentMs + elapsed,
                            startTime: Date.now() // reset for next mount
                        },
                        updatedAt: Date.now()
                    };
                    db.studySessions.put(updated).catch(console.error);
                }
                return current;
            });
        };
    }, [pageId, page]);

    // Scroll to bottom on new message
    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [session?.history]);

    const handleSend = async () => {
        if (!inputValue.trim() || !session || !page) return;

        const userMsg: ChatMessage = {
            id: uid(),
            role: 'user',
            content: inputValue.trim(),
            timestamp: Date.now()
        };

        const updatedSession = {
            ...session,
            history: [...session.history, userMsg]
        };

        setSession(updatedSession);
        setInputValue('');
        setIsTyping(true);

        try {
            // Strip HTML from page content to save tokens
            const rawText = page.content.replace(/<[^>]*>?/gm, ' ') || page.title;

            const { reply, newDifficulty, isCorrect } = await interactWithTutor(
                updatedSession,
                rawText,
                userMsg.content
            );

            const aiMsg: ChatMessage = {
                id: uid(),
                role: 'assistant',
                content: reply,
                timestamp: Date.now(),
                isCorrect // tag if evaluating a quiz
            };

            const finalSession: StudySession = {
                ...updatedSession,
                history: [...updatedSession.history, aiMsg],
                currentDifficulty: newDifficulty,
                stats: {
                    ...updatedSession.stats,
                    questionsAsked: isCorrect !== undefined ? updatedSession.stats.questionsAsked + 1 : updatedSession.stats.questionsAsked,
                    correctAnswers: isCorrect ? updatedSession.stats.correctAnswers + 1 : updatedSession.stats.correctAnswers,
                },
                updatedAt: Date.now()
            };

            // recalculate accuracy
            if (finalSession.stats.questionsAsked > 0) {
                finalSession.stats.accuracy = Math.round((finalSession.stats.correctAnswers / finalSession.stats.questionsAsked) * 100);
            }

            setSession(finalSession);
            await db.studySessions.put(finalSession);

            // Limit stored sessions to 10 to save space
            const count = await db.studySessions.count();
            if (count > 20) {
                const oldest = await db.studySessions.orderBy('createdAt').first();
                if (oldest) await db.studySessions.delete(oldest.id);
            }

        } catch (err: any) {
            console.error("Tutor error:", err);
            toast.error("The tutor encountered an error.");

            // Remove the user message optimistically added if it failed
            setSession(session);
        } finally {
            setIsTyping(false);
            // Re-focus input
            setTimeout(() => inputRef.current?.focus(), 100);
        }
    };

    const handleModeChange = async (mode: TutorMode) => {
        if (!session) return;
        const updated = { ...session, mode, updatedAt: Date.now() };
        setSession(updated);
        await db.studySessions.put(updated);
        toast.success(`Switched to ${mode} mode`);
    };

    const formatTime = (ms: number) => {
        const mins = Math.floor(ms / 60000);
        return `${mins}m`;
    };

    if (!page) return null;

    return (
        <div style={{
            width: '100%', height: '100%', display: 'flex', flexDirection: 'column',
            background: 'var(--bg-card)', borderLeft: '1px solid var(--border)',
            position: 'relative'
        }}>
            {/* Header */}
            <div style={{
                padding: '16px 20px', borderBottom: '1px solid var(--border)',
                display: 'flex', flexDirection: 'column', gap: 12
            }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--text-primary)' }}>
                        <BrainCircuit size={18} className="gradient-text" />
                        <span style={{ fontWeight: 600, fontSize: 15 }}>AI Study Tutor</span>
                    </div>
                    <button className="btn-icon" onClick={onClose}><X size={18} /></button>
                </div>

                {/* Modes */}
                <div style={{ display: 'flex', gap: 8, background: 'var(--bg-secondary)', padding: 4, borderRadius: 8 }}>
                    <button
                        className={`btn-ghost ${session?.mode === 'explain' ? 'active' : ''}`}
                        style={{ flex: 1, fontSize: 12, padding: '6px' }}
                        onClick={() => handleModeChange('explain')}
                    >
                        <BookOpen size={14} /> Explain
                    </button>
                    <button
                        className={`btn-ghost ${session?.mode === 'quiz' ? 'active' : ''}`}
                        style={{ flex: 1, fontSize: 12, padding: '6px' }}
                        onClick={() => handleModeChange('quiz')}
                    >
                        <AlertCircle size={14} /> Quiz
                    </button>
                    <button
                        className={`btn-ghost ${session?.mode === 'socratic' ? 'active' : ''}`}
                        style={{ flex: 1, fontSize: 12, padding: '6px' }}
                        onClick={() => handleModeChange('socratic')}
                    >
                        <Lightbulb size={14} /> Socratic
                    </button>
                </div>

                {/* Stats */}
                {session && (
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: 'var(--text-muted)' }}>
                        <div title="Difficulty Level (1-10)">Lvl {session.currentDifficulty}</div>
                        <div>Accuracy: {session.stats.accuracy}%</div>
                        <div>Time: {formatTime(session.stats.timeSpentMs)}</div>
                    </div>
                )}
            </div>

            {/* Chat Area */}
            <div style={{ flex: 1, overflowY: 'auto', padding: 20, display: 'flex', flexDirection: 'column', gap: 16 }}>
                {isLoading ? (
                    <div style={{ opacity: 0.5, fontSize: 13, textAlign: 'center', marginTop: 40 }}>Loading session...</div>
                ) : (
                    <AnimatePresence>
                        {session?.history.map((msg) => (
                            <motion.div
                                key={msg.id}
                                initial={{ opacity: 0, y: 10 }}
                                animate={{ opacity: 1, y: 0 }}
                                style={{
                                    alignSelf: msg.role === 'user' ? 'flex-end' : 'flex-start',
                                    maxWidth: '85%',
                                    display: 'flex', flexDirection: 'column', gap: 4
                                }}
                            >
                                <div style={{
                                    padding: '12px 16px',
                                    borderRadius: 16,
                                    borderBottomRightRadius: msg.role === 'user' ? 4 : 16,
                                    borderBottomLeftRadius: msg.role === 'assistant' ? 4 : 16,
                                    background: msg.role === 'user' ? 'var(--accent)' : 'var(--bg-secondary)',
                                    color: msg.role === 'user' ? '#fff' : 'var(--text-primary)',
                                    fontSize: 14, lineHeight: 1.5,
                                    border: msg.role === 'assistant' ? '1px solid var(--border)' : 'none',
                                    whiteSpace: 'pre-wrap'
                                }}>
                                    {msg.content}
                                </div>
                                {msg.role === 'assistant' && (
                                    <div style={{ display: 'flex', gap: 12, paddingLeft: 8 }}>
                                        <button className="btn-ghost" style={{ padding: 0, height: 'auto', fontSize: 10, color: 'var(--text-muted)' }} title="Verify Source">
                                            <Copy size={10} style={{ marginRight: 4 }} /> Verify
                                        </button>
                                        <button className="btn-ghost" style={{ padding: 0, height: 'auto', fontSize: 10, color: 'var(--text-muted)' }} title="Flag inaccuracy">
                                            <ThumbsDown size={10} style={{ marginRight: 4 }} /> Flag
                                        </button>
                                        {msg.isCorrect !== undefined && (
                                            <span style={{ fontSize: 10, color: msg.isCorrect ? 'var(--success)' : 'var(--danger)', fontWeight: 600 }}>
                                                {msg.isCorrect ? 'Correct!' : 'Incorrect'}
                                            </span>
                                        )}
                                    </div>
                                )}
                            </motion.div>
                        ))}
                        {isTyping && (
                            <motion.div
                                initial={{ opacity: 0 }} animate={{ opacity: 1 }}
                                style={{
                                    alignSelf: 'flex-start', padding: '12px 16px', borderRadius: 16,
                                    background: 'var(--bg-secondary)', border: '1px solid var(--border)'
                                }}
                            >
                                <div className="typing-indicator">
                                    <span></span><span></span><span></span>
                                </div>
                            </motion.div>
                        )}
                        <div ref={messagesEndRef} />
                    </AnimatePresence>
                )}
            </div>

            {/* Input Area */}
            <div style={{ padding: '16px 20px', borderTop: '1px solid var(--border)', background: 'var(--bg-primary)' }}>
                <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                    <input
                        ref={inputRef}
                        type="text"
                        className="input"
                        placeholder="Ask a question or reply..."
                        value={inputValue}
                        onChange={(e) => setInputValue(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && handleSend()}
                        disabled={isTyping}
                        style={{
                            width: '100%', paddingRight: 40, borderRadius: 24, fontSize: 14
                        }}
                    />
                    <button
                        className="btn-icon"
                        onClick={handleSend}
                        disabled={!inputValue.trim() || isTyping}
                        style={{
                            position: 'absolute', right: 4, width: 32, height: 32,
                            background: inputValue.trim() ? 'var(--accent)' : 'transparent',
                            color: inputValue.trim() ? '#fff' : 'var(--text-muted)',
                            borderRadius: '50%'
                        }}
                    >
                        <Send size={14} style={{ marginLeft: inputValue.trim() ? 2 : 0 }} />
                    </button>
                </div>
            </div>
        </div>
    );
};
