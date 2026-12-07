import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Save, Download, Brain, Loader2, Edit3, Check, RefreshCw } from 'lucide-react';
import { db, type Flashcard, type Deck } from '../../lib/db';
import { generateFlashcards, exportToCSV, downloadCSV, type GeneratedFlashcard } from '../../lib/flashcardService';
import { DEFAULT_MODEL } from '../../lib/ai';
import type { Page } from '../../lib/db';
import toast from 'react-hot-toast';

interface FlashcardGenModalProps {
    isOpen: boolean;
    onClose: () => void;
    page: Page;
}

export const FlashcardGenModal: React.FC<FlashcardGenModalProps> = ({ isOpen, onClose, page }) => {
    const [step, setStep] = useState<'settings' | 'generating' | 'preview'>('settings');

    const [numCards, setNumCards] = useState<number>(3);
    const [difficulty, setDifficulty] = useState<'easy' | 'medium' | 'hard' | 'mixed'>('mixed');
    const [style, setStyle] = useState<'qa' | 'cloze' | 'image-prompt' | 'mixed'>('mixed');

    const [generatedCards, setGeneratedCards] = useState<GeneratedFlashcard[]>([]);
    const [editingIndex, setEditingIndex] = useState<number | null>(null);
    const [editForm, setEditForm] = useState<GeneratedFlashcard | null>(null);

    const handleGenerate = async () => {
        if (!page.content || page.content.length < 50) {
            toast.error("Not enough content to generate cards.");
            return;
        }

        setStep('generating');
        try {
            // Strip out TipTap JSON to raw text roughly
            let rawText = '';
            try {
                const parsed = JSON.parse(page.content);
                const extractText = (node: any) => {
                    if (node.text) rawText += node.text + ' ';
                    if (node.content) node.content.forEach(extractText);
                };
                if (parsed.content) parsed.content.forEach(extractText);
            } catch {
                rawText = page.content;
            }

            const cards = await generateFlashcards(
                rawText.slice(0, 15000), // safety truncate
                numCards,
                difficulty,
                style,
                DEFAULT_MODEL
            );

            setGeneratedCards(cards);
            setStep('preview');
        } catch (e: any) {
            toast.error(e.message || "Failed to generate flashcards.");
            setStep('settings');
        }
    };

    const handleSaveEdit = () => {
        if (editingIndex !== null && editForm) {
            const updated = [...generatedCards];
            updated[editingIndex] = editForm;
            setGeneratedCards(updated);
            setEditingIndex(null);
            setEditForm(null);
        }
    };

    const handleExportCSV = () => {
        const csv = exportToCSV(generatedCards, page.title || "Deck");
        downloadCSV(csv, page.title || "Deck");
        toast.success("CSV Exported successfully!");
    };

    const handleSaveToSRS = async () => {
        try {
            // 1. Ensure a Deck exists for this Page/Subject or create one
            const defaultDeckName = `${page.title || 'Untitled'} Notes`;
            let targetDeck: Deck | undefined = await db.decks.where('name').equals(defaultDeckName).first();

            let deckId = targetDeck?.id;
            if (!deckId) {
                deckId = crypto.randomUUID();
                await db.decks.add({
                    id: deckId,
                    name: defaultDeckName,
                    createdAt: Date.now()
                });
            }

            // 2. Save all generated cards
            const cardsToSave: Flashcard[] = generatedCards.map(c => ({
                id: crypto.randomUUID(),
                deckId: deckId as string,
                pageId: page.id,
                question: c.question,
                answer: c.answer,
                tags: c.tags,
                difficulty: c.difficulty,
                style: c.style,
                status: 'new',
                ease: 2.5,
                interval: 0,
                nextReview: Date.now(),
                createdAt: Date.now(),
                updatedAt: Date.now()
            }));

            await db.flashcards.bulkAdd(cardsToSave);
            toast.success(`Saved ${cardsToSave.length} cards to SRS deck "${defaultDeckName}"!`);
            onClose();
        } catch (err: any) {
            toast.error("Failed to save to SRS: " + err.message);
        }
    };

    if (!isOpen) return null;

    return (
        <AnimatePresence>
            <div style={{
                position: 'fixed', inset: 0, zIndex: 99999,
                background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(8px)',
                display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20
            }}>
                <motion.div
                    initial={{ opacity: 0, scale: 0.95, y: 10 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.95, y: 10 }}
                    className="card"
                    style={{
                        width: '100%', maxWidth: step === 'preview' ? 800 : 400,
                        maxHeight: '90vh', display: 'flex', flexDirection: 'column',
                        overflow: 'hidden', padding: 0
                    }}
                >
                    {/* Header */}
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '20px 24px', borderBottom: '1px solid var(--border)' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                            <div style={{ width: 32, height: 32, borderRadius: 8, background: 'rgba(245, 158, 11, 0.1)', color: '#f59e0b', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                <Brain size={18} />
                            </div>
                            <h2 style={{ fontSize: 18, fontWeight: 700, margin: 0 }}>Generate Flashcards</h2>
                        </div>
                        <button className="btn-icon" onClick={onClose}><X size={20} /></button>
                    </div>

                    {/* Content */}
                    <div style={{ padding: 24, overflowY: 'auto', flex: 1 }}>
                        {step === 'settings' && (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
                                <div>
                                    <label style={{ display: 'block', fontSize: 13, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 8 }}>Number of Cards (Max 20)</label>
                                    <input
                                        type="number" className="input" min="1" max="20"
                                        value={numCards} onChange={e => setNumCards(e.target.valueAsNumber || 1)}
                                        style={{ width: '100%', padding: '10px 14px' }}
                                    />
                                </div>
                                <div>
                                    <label style={{ display: 'block', fontSize: 13, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 8 }}>Difficulty Level</label>
                                    <select className="input" value={difficulty} onChange={e => setDifficulty(e.target.value as any)} style={{ width: '100%', padding: '10px 14px' }}>
                                        <option value="mixed">Mixed (All levels)</option>
                                        <option value="easy">Easy (Definitions & Basics)</option>
                                        <option value="medium">Medium (Concepts & Apps)</option>
                                        <option value="hard">Hard (Deep synthesis)</option>
                                    </select>
                                </div>
                                <div>
                                    <label style={{ display: 'block', fontSize: 13, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 8 }}>Card Format</label>
                                    <select className="input" value={style} onChange={e => setStyle(e.target.value as any)} style={{ width: '100%', padding: '10px 14px' }}>
                                        <option value="mixed">Mixed Styles</option>
                                        <option value="qa">Direct Q&A Structure</option>
                                        <option value="cloze">Cloze Deletion (Fill in blank)</option>
                                        <option value="image-prompt">Visual Prompts (Descriptions)</option>
                                    </select>
                                </div>
                                <button className="btn-primary" onClick={handleGenerate} style={{ width: '100%', padding: 14, marginTop: 10 }}>
                                    <Brain size={18} style={{ marginRight: 8 }} /> Generate with AI
                                </button>
                            </div>
                        )}

                        {step === 'generating' && (
                            <div style={{ textAlign: 'center', padding: '40px 0', color: 'var(--text-secondary)' }}>
                                <Loader2 size={40} className="spinner" style={{ margin: '0 auto 16px', color: 'var(--accent)' }} />
                                <div style={{ fontSize: 16, fontWeight: 600, color: 'var(--text-primary)', marginBottom: 8 }}>Generating Flashcards...</div>
                                <div style={{ fontSize: 13 }}>Analyzing your notes ({page.title || 'Untitled'})</div>
                            </div>
                        )}

                        {step === 'preview' && (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                                {generatedCards.map((card, i) => (
                                    <div key={i} style={{ padding: 16, border: '1px solid var(--border)', borderRadius: 12, background: 'var(--bg-hover)' }}>
                                        {editingIndex === i && editForm ? (
                                            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                                                <input className="input" value={editForm.question} onChange={e => setEditForm({ ...editForm, question: e.target.value })} placeholder="Question..." />
                                                <textarea className="input" value={editForm.answer} onChange={e => setEditForm({ ...editForm, answer: e.target.value })} placeholder="Answer..." rows={2} />
                                                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 4 }}>
                                                    <button className="btn-ghost" onClick={() => setEditingIndex(null)} style={{ padding: '6px 12px', fontSize: 12 }}>Cancel</button>
                                                    <button className="btn-primary" onClick={handleSaveEdit} style={{ padding: '6px 12px', fontSize: 12 }}><Check size={14} style={{ marginRight: 6 }} /> Save</button>
                                                </div>
                                            </div>
                                        ) : (
                                            <>
                                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 }}>
                                                    <div style={{ fontSize: 15, fontWeight: 600, color: 'var(--text-primary)' }}>Q: {card.question}</div>
                                                    <button className="btn-icon" onClick={() => { setEditingIndex(i); setEditForm(card); }} style={{ opacity: 0.6 }}><Edit3 size={16} /></button>
                                                </div>
                                                <div style={{ fontSize: 14, color: 'var(--text-secondary)', padding: 12, background: 'var(--bg-card)', borderRadius: 8, marginBottom: 12 }}>
                                                    A: {card.answer}
                                                </div>
                                                <div style={{ display: 'flex', gap: 6 }}>
                                                    <span style={{ fontSize: 10, padding: '2px 8px', borderRadius: 4, background: 'var(--bg-primary)', border: '1px solid var(--border)', color: 'var(--text-muted)', textTransform: 'uppercase' }}>{card.difficulty}</span>
                                                    <span style={{ fontSize: 10, padding: '2px 8px', borderRadius: 4, background: 'var(--bg-primary)', border: '1px solid var(--border)', color: 'var(--text-muted)', textTransform: 'uppercase' }}>{card.style}</span>
                                                    {card.tags.map(t => (
                                                        <span key={t} style={{ fontSize: 10, padding: '2px 8px', borderRadius: 4, background: 'rgba(124,106,247,0.1)', color: 'var(--accent)' }}>#{t}</span>
                                                    ))}
                                                </div>
                                            </>
                                        )}
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>

                    {/* Footer Actions (Preview Only) */}
                    {step === 'preview' && (
                        <div style={{ padding: '16px 24px', borderTop: '1px solid var(--border)', background: 'var(--bg-secondary)', display: 'flex', gap: 12, justifyContent: 'flex-end' }}>
                            <button className="btn-ghost" onClick={() => setStep('settings')}>
                                <RefreshCw size={16} style={{ marginRight: 8 }} /> Regenerate
                            </button>
                            <button className="btn-ghost" onClick={handleExportCSV}>
                                <Download size={16} style={{ marginRight: 8 }} /> Export CSV
                            </button>
                            <button className="btn-primary" onClick={handleSaveToSRS}>
                                <Save size={16} style={{ marginRight: 8 }} /> Save to SRS
                            </button>
                        </div>
                    )}
                </motion.div>
            </div>
        </AnimatePresence>
    );
};
