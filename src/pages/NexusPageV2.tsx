import React, { useState, useCallback } from 'react';
import { motion } from 'framer-motion';
import {
    Send, Check, Copy,
    BookmarkPlus, RefreshCw, AlertCircle, Sparkles, BookOpen
} from 'lucide-react';
import { callAI, synthesizeResponses, ALL_MODELS, MODEL_NAMES, MODEL_COLORS, type ModelId, type AIResponse } from '../lib/ai';
import { useAppStore } from '../stores/appStore';
import { useNotebookStore } from '../stores/notebookStore';
import { SaveToNotebookModal } from '../components/ui/SaveToNotebookModal';
import toast from 'react-hot-toast';

const SkeletonCard: React.FC<{ model: ModelId }> = ({ model }) => (
    <div className="card" style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
            <span style={{ width: 10, height: 10, borderRadius: '50%', background: MODEL_COLORS[model], display: 'inline-block' }} />
            <span style={{ fontSize: 13, fontWeight: 600, color: MODEL_COLORS[model] }}>{MODEL_NAMES[model]}</span>
            <span style={{ marginLeft: 'auto', display: 'flex', gap: 4 }}>
                <span className="typing-dot" /><span className="typing-dot" /><span className="typing-dot" />
            </span>
        </div>
        {[80, 60, 90, 50, 70].map((w, i) => (
            <div key={i} className="shimmer" style={{ height: 14, width: `${w}%` }} />
        ))}
    </div>
);

const ResponseCard: React.FC<{ response: AIResponse; question: string }> = ({ response, question }) => {
    const [copied, setCopied] = useState(false);
    const { notebooks } = useNotebookStore();
    const [targetNotebookId, setTargetNotebookId] = useState<string>(notebooks[0]?.id || '');

    const [showSaveModal, setShowSaveModal] = useState(false);

    const handleCopy = () => {
        navigator.clipboard.writeText(response.content);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
        toast.success('Copied to clipboard!');
    };

    const color = MODEL_COLORS[response.model] || '#888';
    const modelName = MODEL_NAMES[response.model] || response.model;

    return (
        <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className="card"
            style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 12, position: 'relative', overflow: 'hidden' }}
        >
            <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 3, background: color, borderRadius: '12px 12px 0 0' }} />
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, paddingTop: 4 }}>
                <span style={{ width: 10, height: 10, borderRadius: '50%', background: color, display: 'inline-block', boxShadow: `0 0 8px ${color}` }} />
                <span style={{ fontSize: 13, fontWeight: 700, color }}>{modelName}</span>
                {response.cached && (
                    <span className="badge" style={{ background: 'rgba(52,211,153,0.1)', color: 'var(--success)', fontSize: 9, marginLeft: 4 }}>
                        CACHED
                    </span>
                )}
                {response.error && <AlertCircle size={14} color="var(--danger)" style={{ marginLeft: 'auto' }} />}
            </div>
            {response.error ? (
                <div style={{
                    background: 'rgba(248,113,113,0.08)', border: '1px solid rgba(248,113,113,0.2)',
                    borderRadius: 8, padding: 12, fontSize: 13, color: 'var(--danger)'
                }}>
                    <strong>Error:</strong> {response.error}
                </div>
            ) : (
                <div style={{
                    fontSize: 14, lineHeight: 1.8, color: 'var(--text-primary)',
                    whiteSpace: 'pre-wrap', maxHeight: 300, overflowY: 'auto', flex: 1,
                }}>
                    {response.content}
                </div>
            )}
            {!response.error && response.content && (
                <div style={{ display: 'flex', gap: 8, paddingTop: 4, borderTop: '1px solid var(--border)' }}>
                    <button className="btn-ghost" style={{ fontSize: 12, padding: '5px 10px' }} onClick={handleCopy}>
                        {copied ? <><Check size={12} /> Copied</> : <><Copy size={12} /> Copy</>}
                    </button>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, flex: 1 }}>
                        <select
                            value={targetNotebookId}
                            onChange={(e) => setTargetNotebookId(e.target.value)}
                            style={{
                                fontSize: 11, background: 'var(--bg-secondary)', border: '1px solid var(--border)',
                                borderRadius: 6, padding: '4px 6px', color: 'var(--text-secondary)',
                                outline: 'none', maxWidth: 120
                            }}
                        >
                            {notebooks.map(n => <option key={n.id} value={n.id}>{n.name}</option>)}
                        </select>
                        <button className="btn-ghost" style={{ fontSize: 12, padding: '5px 10px', height: 28 }} onClick={() => setShowSaveModal(true)}>
                            <BookmarkPlus size={12} /> Save
                        </button>
                        <SaveToNotebookModal
                            isOpen={showSaveModal}
                            onClose={() => setShowSaveModal(false)}
                            content={response.content}
                            topic={question}
                            source={modelName}
                        />
                    </div>
                </div>
            )}
        </motion.div>
    );
};

const SummaryPanel: React.FC<{ responses: AIResponse[]; question: string; mode: 'low-token' | 'detailed' }> = ({ responses, question, mode }) => {
    const [summary, setSummary] = useState<string>('');
    const [loading, setLoading] = useState(false);
    const [copied, setCopied] = useState(false);

    const [showSaveModal, setShowSaveModal] = useState(false);

    const generateSummary = async () => {
        const validResponses = responses.filter(r => r.content && !r.error);
        if (validResponses.length === 0) {
            toast.error('Need at least one successful model response to synthesize.');
            return;
        }
        setLoading(true);
        setSummary('');
        const result = await synthesizeResponses(question, responses, mode);
        setLoading(false);
        if (result?.content) setSummary(result.content);
        else if (result?.error) toast.error(`Synthesis failed: ${result.error}`);
    };

    return (
        <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            style={{
                background: 'var(--bg-card)',
                border: '1px solid var(--border)', borderRadius: 16, padding: 24, marginTop: 8,
            }}
        >
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16 }}>
                <div style={{ width: 40, height: 40, borderRadius: 12, background: 'var(--accent-glow)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <Sparkles size={20} className="gradient-text" />
                </div>
                <div>
                    <h3 style={{ fontSize: 18, fontWeight: 700, margin: 0 }}>Smart Synthesis</h3>
                    <p style={{ fontSize: 13, color: 'var(--text-secondary)', margin: 0 }}>Combine all model insights into one master answer</p>
                </div>
                <button
                    className="btn-primary"
                    onClick={generateSummary}
                    disabled={loading}
                    style={{ marginLeft: 'auto' }}
                >
                    {loading ? <RefreshCw size={14} className="spin" /> : <><Sparkles size={14} /> Synthesize Answers</>}
                </button>
            </div>

            {summary && (
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                    <div style={{
                        background: 'var(--bg-primary)', border: '1px solid var(--border)',
                        borderRadius: 12, padding: 20, fontSize: 15, lineHeight: 1.8,
                        color: 'var(--text-primary)', marginBottom: 16, whiteSpace: 'pre-wrap'
                    }}>
                        {summary}
                    </div>
                    <div style={{ display: 'flex', gap: 12 }}>
                        <button className="btn-ghost" onClick={() => {
                            navigator.clipboard.writeText(summary);
                            setCopied(true);
                            setTimeout(() => setCopied(false), 2000);
                        }}>
                            {copied ? 'Copied!' : <><BookOpen size={14} /> Copy Summary</>}
                        </button>
                        <button className="btn-ghost" onClick={() => setShowSaveModal(true)}>
                            <BookmarkPlus size={14} /> Save to Notebook
                        </button>
                    </div>
                    <SaveToNotebookModal
                        isOpen={showSaveModal}
                        onClose={() => setShowSaveModal(false)}
                        content={summary}
                        topic={question}
                        source="AI Synthesis"
                    />
                </motion.div>
            )}
        </motion.div>
    );
};

export const NexusPage: React.FC = () => {
    const [selectedModels, setSelectedModels] = useState<ModelId[]>(ALL_MODELS);
    const [mode, setMode] = useState<'low-token' | 'detailed'>('detailed');
    const [loading, setLoading] = useState(false);
    const { incrementUsage, hasAnyApiKey, setShowApiConfig, dailyUsage, dailyLimit, addHistory, nexusState, setNexusState } = useAppStore();
    const { loadAll } = useNotebookStore();
    const { question, responses, hasAnswers } = nexusState;
    const setQuestion = (q: string) => setNexusState({ question: q });

    const toggleModel = (id: ModelId) => {
        setSelectedModels(prev =>
            prev.includes(id) ? prev.filter(m => m !== id) : [...prev, id]
        );
    };

    const handleAsk = useCallback(async () => {
        if (!question.trim()) return;
        if (!hasAnyApiKey()) { setShowApiConfig(true); return; }
        if (!incrementUsage()) { toast.error('Daily limit reached!'); return; }
        setLoading(true);
        setNexusState({ responses: [], hasAnswers: true });
        await loadAll();
        const currentResponses: AIResponse[] = [];
        let completed = 0;
        selectedModels.forEach(async (modelId) => {
            try {
                const result = await callAI({ model: modelId, prompt: question, mode });
                currentResponses.push(result);
                setNexusState({ responses: [...currentResponses] });
            } catch (err) {
                currentResponses.push({ model: modelId, content: '', error: err instanceof Error ? err.message : 'Unknown error' });
                setNexusState({ responses: [...currentResponses] });
            } finally {
                completed++;
                if (completed === selectedModels.length) {
                    setLoading(false);
                    addHistory({ question, responses: currentResponses.map(r => ({ model: r.model, content: r.content, error: r.error })) });
                }
            }
        });
    }, [question, selectedModels, mode, hasAnyApiKey, incrementUsage, setShowApiConfig, loadAll, addHistory, setNexusState]);

    const usageLeft = dailyLimit - (dailyUsage.count ?? 0);
    console.log('Usage left:', usageLeft);

    return (
        <div style={{ height: '100%', display: 'flex', flexDirection: 'column', overflowY: 'auto' }}>
            <div style={{ maxWidth: 1200, margin: '0 auto', padding: '24px 24px 40px', width: '100%' }}>
                <div style={{ textAlign: 'center', marginBottom: 32 }}>
                    <h1 style={{ fontSize: 36, fontWeight: 800, marginBottom: 8 }}><span className="gradient-text">Ask Once. Get 4 Answers.</span></h1>
                </div>
                <div className="card" style={{ padding: 20, marginBottom: 20 }}>
                    <textarea
                        value={question}
                        onChange={(e) => setQuestion(e.target.value)}
                        placeholder="Ask any study question..."
                        style={{ width: '100%', background: 'transparent', border: 'none', outline: 'none', color: 'var(--text-primary)', fontSize: 15, lineHeight: 1.7, resize: 'none', minHeight: 80 }}
                    />
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 12, flexWrap: 'wrap' }}>
                        <button className="btn-primary" onClick={handleAsk} disabled={loading || !question.trim() || selectedModels.length === 0}>
                            {loading ? <RefreshCw size={14} className="spin" /> : <Send size={14} />} Ask All Models
                        </button>
                        <div style={{ display: 'flex', gap: 8, marginLeft: 8 }}>
                            {ALL_MODELS.map(id => (
                                <button
                                    key={id}
                                    onClick={() => toggleModel(id)}
                                    style={{
                                        padding: '6px 12px', borderRadius: 20, fontSize: 12, fontWeight: 600,
                                        border: `1px solid ${selectedModels.includes(id) ? MODEL_COLORS[id] : 'var(--border)'}`,
                                        background: selectedModels.includes(id) ? `${MODEL_COLORS[id]}15` : 'transparent',
                                        color: selectedModels.includes(id) ? MODEL_COLORS[id] : 'var(--text-secondary)',
                                        transition: 'all 0.2s', cursor: 'pointer'
                                    }}
                                >
                                    {MODEL_NAMES[id]}
                                </button>
                            ))}
                        </div>
                        <div style={{ marginLeft: 'auto', display: 'flex', gap: 6 }}>
                            <button
                                className={mode === 'low-token' ? 'btn-primary' : 'btn-ghost'}
                                onClick={() => setMode('low-token')}
                                style={{ fontSize: 11, padding: '4px 10px' }}
                            >Fast</button>
                            <button
                                className={mode === 'detailed' ? 'btn-primary' : 'btn-ghost'}
                                onClick={() => setMode('detailed')}
                                style={{ fontSize: 11, padding: '4px 10px' }}
                            >Smart</button>
                        </div>
                    </div>
                </div>
                {hasAnswers && !loading && (
                    <div style={{ marginBottom: 24 }}>
                        <SummaryPanel responses={responses} question={question} mode={mode} />
                    </div>
                )}
                {loading && <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 16 }}>{selectedModels.map(m => <SkeletonCard key={m} model={m} />)}</div>}
                {hasAnswers && !loading && <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 16 }}>{responses.map(r => <ResponseCard key={r.model} response={r} question={question} />)}</div>}
            </div>
        </div>
    );
};
