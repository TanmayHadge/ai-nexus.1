import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { FileText, ArrowRight, Play } from 'lucide-react';
import { AutoNotesModal } from '../components/notebook/AutoNotesModal';
import { DEFAULT_MODEL } from '../lib/ai';

export const AutoNotesPage: React.FC = () => {
    const [inputText, setInputText] = useState('');
    const [isModalOpen, setIsModalOpen] = useState(false);

    const handleConvert = () => {
        if (!inputText.trim()) return;
        setIsModalOpen(true);
    };

    return (
        <div style={{ height: '100%', overflowY: 'auto', padding: '24px' }}>
            <div style={{ maxWidth: 900, margin: '0 auto' }}>
                {/* Header */}
                <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} style={{ marginBottom: 28 }}>
                    <div style={{ fontSize: 13, color: 'var(--accent)', fontWeight: 600, letterSpacing: '0.06em', marginBottom: 6 }}>STUDY TOOLS</div>
                    <h1 style={{ fontSize: 28, fontWeight: 800, marginBottom: 6 }}>
                        <span className="gradient-text">Auto Notes Converter</span>
                    </h1>
                    <p style={{ fontSize: 14, color: 'var(--text-secondary)' }}>
                        Paste any long AI answer, article, or raw text here. We'll automatically structure it into a perfect study guide with summaries, definitions, formulas, and mock questions.
                    </p>
                </motion.div>

                {/* Main Input Area */}
                <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="card" style={{ padding: 24 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16 }}>
                        <FileText size={18} color="var(--accent)" />
                        <span style={{ fontSize: 14, fontWeight: 600 }}>Raw Content</span>
                    </div>

                    <textarea
                        className="input"
                        placeholder="Paste your raw text or AI answers here... (Example: Explain quantum mechanics in detail...)"
                        value={inputText}
                        onChange={(e) => setInputText(e.target.value)}
                        style={{
                            width: '100%', height: 300, resize: 'vertical',
                            fontFamily: 'monospace', fontSize: 13, lineHeight: 1.6,
                            marginBottom: 24, padding: 16
                        }}
                    />

                    <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                        <button
                            className="btn-primary"
                            onClick={handleConvert}
                            disabled={!inputText.trim()}
                            style={{ padding: '12px 24px', fontSize: 14 }}
                        >
                            <Play size={16} /> Convert to Structured Notes <ArrowRight size={16} />
                        </button>
                    </div>
                </motion.div>

                {/* Information cards */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 16, marginTop: 24 }}>
                    <div className="card" style={{ padding: 16 }}>
                        <div style={{ fontWeight: 600, fontSize: 13, marginBottom: 4 }}>🧠 AI Structuring</div>
                        <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Automatically detects and groups definitions, formulas, and concepts.</div>
                    </div>
                    <div className="card" style={{ padding: 16 }}>
                        <div style={{ fontWeight: 600, fontSize: 13, marginBottom: 4 }}>✂️ Auto-Chunking</div>
                        <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Paste massive documents (up to 20k characters); we process them recursively.</div>
                    </div>
                    <div className="card" style={{ padding: 16 }}>
                        <div style={{ fontWeight: 600, fontSize: 13, marginBottom: 4 }}>💾 1-Click Save</div>
                        <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Export straight into to your Notebook library or download as PDF/Markdown.</div>
                    </div>
                </div>

                {/* The Modal Handler */}
                <AutoNotesModal
                    isOpen={isModalOpen}
                    onClose={() => setIsModalOpen(false)}
                    rawText={inputText}
                    query={inputText.substring(0, 100) + "..."}
                    sourceModel={DEFAULT_MODEL}
                />
            </div>
        </div>
    );
};
