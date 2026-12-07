import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Layers, Brain, BookOpen, Plus, Loader2, PlayCircle, Clock } from 'lucide-react';
import { db, type Deck, type Flashcard, type Subject, type Notebook, type Page } from '../lib/db';
import { useNotebookStore } from '../stores/notebookStore';
import { FlashcardGenModal } from '../components/notebook/FlashcardGenModal';

export const FlashcardsPage: React.FC = () => {
    const [decks, setDecks] = useState<(Deck & { counts: { new: number, learning: number, review: number, total: number } })[]>([]);
    const [isLoading, setIsLoading] = useState(true);

    const { subjects, notebooks, pages, loadAll } = useNotebookStore();

    // Page selection state
    const [isSelectingPage, setIsSelectingPage] = useState(false);
    const [selectedSubject, setSelectedSubject] = useState<string>('');
    const [selectedNotebook, setSelectedNotebook] = useState<string>('');
    const [selectedPage, setSelectedPage] = useState<Page | null>(null);

    const [showGenModal, setShowGenModal] = useState(false);

    useEffect(() => {
        loadAll();
        loadDecks();
    }, []);

    const loadDecks = async () => {
        setIsLoading(true);
        try {
            const allDecks = await db.decks.toArray();
            const allCards = await db.flashcards.toArray();

            const decksWithCounts = allDecks.map(deck => {
                const deckCards = allCards.filter(c => c.deckId === deck.id);
                return {
                    ...deck,
                    counts: {
                        new: deckCards.filter(c => c.status === 'new').length,
                        learning: deckCards.filter(c => c.status === 'learning').length,
                        review: deckCards.filter(c => c.status === 'review').length,
                        total: deckCards.length
                    }
                };
            });

            // Sort by most recently created
            setDecks(decksWithCounts.sort((a, b) => b.createdAt - a.createdAt));
        } catch (error) {
            console.error("Failed to load decks", error);
        } finally {
            setIsLoading(false);
        }
    };

    const handleSelectPage = (pageId: string) => {
        const page = pages.find(p => p.id === pageId);
        if (page) {
            setSelectedPage(page);
            setShowGenModal(true);
            setIsSelectingPage(false);
        }
    };

    return (
        <div style={{ padding: 32, height: '100%', overflowY: 'auto', background: 'var(--bg-primary)' }}>
            <div style={{ maxWidth: 1000, margin: '0 auto' }}>
                <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 40 }}>
                    <div>
                        <h1 style={{ fontSize: 32, fontWeight: 800, color: 'var(--text-primary)', marginBottom: 8, display: 'flex', alignItems: 'center', gap: 12 }}>
                            <div style={{ width: 44, height: 44, borderRadius: 12, background: 'linear-gradient(135deg, #7c6af7, #60a5fa)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                <Layers size={24} />
                            </div>
                            Flashcards
                        </h1>
                        <p style={{ color: 'var(--text-secondary)', fontSize: 15 }}>Master your notes with AI-generated spaced repetition.</p>
                    </div>
                    <button
                        className="btn-primary"
                        style={{ padding: '12px 20px', fontSize: 14 }}
                        onClick={() => setIsSelectingPage(true)}
                    >
                        <Plus size={18} style={{ marginRight: 8 }} /> Create Flashcards
                    </button>
                </header>

                {/* --- Decks Dashboard --- */}
                {isLoading ? (
                    <div style={{ display: 'flex', justifyContent: 'center', padding: 60 }}>
                        <Loader2 size={32} className="spinner" color="var(--accent)" />
                    </div>
                ) : decks.length === 0 ? (
                    <div style={{ textAlign: 'center', padding: '80px 20px', background: 'var(--bg-card)', borderRadius: 24, border: '1px dashed var(--border)' }}>
                        <div style={{ display: 'inline-flex', padding: 20, borderRadius: '50%', background: 'rgba(96, 165, 250, 0.1)', color: 'var(--accent)', marginBottom: 20 }}>
                            <Brain size={48} />
                        </div>
                        <h3 style={{ fontSize: 20, fontWeight: 700, marginBottom: 8 }}>No flashcards yet!</h3>
                        <p style={{ color: 'var(--text-secondary)', maxWidth: 400, margin: '0 auto 24px' }}>
                            Generate your first set of AI flashcards from any notebook page by clicking Create Flashcards.
                        </p>
                        <button className="btn-primary" onClick={() => setIsSelectingPage(true)}>
                            Create Flashcards
                        </button>
                    </div>
                ) : (
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: 20 }}>
                        {decks.map(deck => (
                            <motion.div
                                key={deck.id}
                                className="card"
                                initial={{ opacity: 0, y: 10 }}
                                animate={{ opacity: 1, y: 0 }}
                                style={{ padding: 20, display: 'flex', flexDirection: 'column' }}
                            >
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 16 }}>
                                    <h3 style={{ fontSize: 18, fontWeight: 700, color: 'var(--text-primary)', margin: 0, lineHeight: 1.2 }}>{deck.name}</h3>
                                    <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)', background: 'var(--bg-secondary)', padding: '4px 8px', borderRadius: 8 }}>
                                        {deck.counts.total} cards
                                    </span>
                                </div>

                                <div style={{ display: 'flex', gap: 12, marginBottom: 24 }}>
                                    <div style={{ flex: 1, background: 'rgba(59, 130, 246, 0.1)', color: '#3b82f6', padding: '8px 12px', borderRadius: 8, textAlign: 'center' }}>
                                        <div style={{ fontSize: 20, fontWeight: 800 }}>{deck.counts.new}</div>
                                        <div style={{ fontSize: 11, textTransform: 'uppercase', fontWeight: 600 }}>New</div>
                                    </div>
                                    <div style={{ flex: 1, background: 'rgba(245, 158, 11, 0.1)', color: '#f59e0b', padding: '8px 12px', borderRadius: 8, textAlign: 'center' }}>
                                        <div style={{ fontSize: 20, fontWeight: 800 }}>{deck.counts.learning}</div>
                                        <div style={{ fontSize: 11, textTransform: 'uppercase', fontWeight: 600 }}>Learn</div>
                                    </div>
                                    <div style={{ flex: 1, background: 'rgba(16, 185, 129, 0.1)', color: '#10b981', padding: '8px 12px', borderRadius: 8, textAlign: 'center' }}>
                                        <div style={{ fontSize: 20, fontWeight: 800 }}>{deck.counts.review}</div>
                                        <div style={{ fontSize: 11, textTransform: 'uppercase', fontWeight: 600 }}>Review</div>
                                    </div>
                                </div>

                                <button
                                    className="btn-primary"
                                    style={{ width: '100%', padding: '12px', display: 'flex', justifyContent: 'center' }}
                                    disabled={deck.counts.total === 0}
                                    onClick={() => alert('Flashcard Review Mode is coming soon!')}
                                >
                                    <PlayCircle size={18} style={{ marginRight: 8 }} /> Study Now
                                </button>
                            </motion.div>
                        ))}
                    </div>
                )}
            </div>

            {/* --- Page Selector Modal --- */}
            <AnimatePresence>
                {isSelectingPage && (
                    <div style={{
                        position: 'fixed', inset: 0, zIndex: 1000,
                        background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(8px)',
                        display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20
                    }}>
                        <motion.div
                            initial={{ opacity: 0, scale: 0.95 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={{ opacity: 0, scale: 0.95 }}
                            className="card"
                            style={{ width: '100%', maxWidth: 500, padding: 24 }}
                        >
                            <h2 style={{ fontSize: 20, fontWeight: 700, marginBottom: 16 }}>Select a Page for Flashcards</h2>

                            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                                <div>
                                    <label style={{ display: 'block', fontSize: 13, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 8 }}>Subject</label>
                                    <select className="input" value={selectedSubject} onChange={e => { setSelectedSubject(e.target.value); setSelectedNotebook(''); }} style={{ width: '100%', padding: 12 }}>
                                        <option value="">-- Choose Subject --</option>
                                        {subjects.map(s => <option key={s.id} value={s.id}>{s.emoji} {s.name}</option>)}
                                    </select>
                                </div>

                                {selectedSubject && (
                                    <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }}>
                                        <label style={{ display: 'block', fontSize: 13, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 8 }}>Notebook</label>
                                        <select className="input" value={selectedNotebook} onChange={e => setSelectedNotebook(e.target.value)} style={{ width: '100%', padding: 12 }}>
                                            <option value="">-- Choose Notebook --</option>
                                            {notebooks.filter(n => n.subjectId === selectedSubject).map(n => <option key={n.id} value={n.id}>{n.name}</option>)}
                                        </select>
                                    </motion.div>
                                )}

                                {selectedNotebook && (
                                    <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }}>
                                        <label style={{ display: 'block', fontSize: 13, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 8 }}>Page</label>
                                        <div style={{ maxHeight: 200, overflowY: 'auto', border: '1px solid var(--border)', borderRadius: 12, background: 'var(--bg-secondary)' }}>
                                            {pages.filter(p => p.notebookId === selectedNotebook).map(p => (
                                                <button
                                                    key={p.id}
                                                    onClick={() => handleSelectPage(p.id)}
                                                    style={{
                                                        width: '100%', padding: '12px 16px', background: 'transparent', border: 'none',
                                                        borderBottom: '1px solid var(--border)', display: 'flex', alignItems: 'center', gap: 12,
                                                        color: 'var(--text-primary)', textAlign: 'left', cursor: 'pointer'
                                                    }}
                                                    className="hover-highlight"
                                                >
                                                    <BookOpen size={16} color="var(--accent)" />
                                                    <div style={{ flex: 1, fontWeight: 500 }}>{p.title || 'Untitled'}</div>
                                                </button>
                                            ))}
                                        </div>
                                    </motion.div>
                                )}
                            </div>

                            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 24 }}>
                                <button className="btn-ghost" onClick={() => setIsSelectingPage(false)}>Cancel</button>
                            </div>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>

            {/* --- Generation Modal --- */}
            {selectedPage && (
                <FlashcardGenModal
                    isOpen={showGenModal}
                    onClose={() => {
                        setShowGenModal(false);
                        loadDecks(); // reload decks after generating
                    }}
                    page={selectedPage}
                />
            )}
        </div>
    );
};
