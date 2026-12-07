import React from 'react';
import { motion } from 'framer-motion';
import { Trash2, Clock, ChevronDown, ChevronUp } from 'lucide-react';
import { useAppStore } from '../stores/appStore';
import { MODEL_NAMES, MODEL_COLORS, type ModelId } from '../lib/ai';

export const HistoryPage: React.FC = () => {
    const { history, clearHistory } = useAppStore();
    const [expanded, setExpanded] = React.useState<string | null>(null);

    if (history.length === 0) {
        return (
            <div style={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: 12, color: 'var(--text-muted)' }}>
                <div style={{ fontSize: 48 }}>📋</div>
                <div style={{ fontSize: 16, fontWeight: 600, color: 'var(--text-secondary)' }}>No history yet</div>
                <div style={{ fontSize: 13 }}>Questions you ask in AI Nexus will appear here</div>
            </div>
        );
    }

    return (
        <div style={{ height: '100%', overflowY: 'auto' }}>
            <div style={{ maxWidth: 900, margin: '0 auto', padding: '24px 24px 40px' }}>

                {/* Header */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
                    <div>
                        <h1 style={{ fontSize: 24, fontWeight: 800 }}>Query History</h1>
                        <div style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 2 }}>
                            {history.length} session{history.length !== 1 ? 's' : ''} · Last 50 saved
                        </div>
                    </div>
                    <button className="btn-ghost" style={{ fontSize: 12, display: 'flex', alignItems: 'center', gap: 6, color: 'var(--danger)' }}
                        onClick={clearHistory}>
                        <Trash2 size={13} /> Clear All
                    </button>
                </div>

                {/* List */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                    {history.map((entry, i) => {
                        const isOpen = expanded === entry.id;
                        const validResponses = entry.responses.filter(r => r.content && !r.error);
                        const time = new Date(entry.timestamp);
                        const timeStr = time.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });

                        return (
                            <motion.div
                                key={entry.id}
                                initial={{ opacity: 0, y: 8 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ delay: i * 0.04 }}
                                className="card"
                                style={{ padding: 0, overflow: 'hidden' }}
                            >
                                {/* Summary row */}
                                <button
                                    onClick={() => setExpanded(isOpen ? null : entry.id)}
                                    style={{
                                        width: '100%', textAlign: 'left', background: 'transparent',
                                        border: 'none', cursor: 'pointer', padding: '16px 20px',
                                        display: 'flex', alignItems: 'center', gap: 12,
                                        color: 'var(--text-primary)',
                                    }}
                                >
                                    <div style={{ flex: 1, minWidth: 0 }}>
                                        <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 4, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                            {entry.question}
                                        </div>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 11, color: 'var(--text-muted)' }}>
                                            <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                                                <Clock size={10} /> {timeStr}
                                            </span>
                                            <span>·</span>
                                            <span>{validResponses.length}/{entry.responses.length} models responded</span>
                                        </div>
                                    </div>
                                    {/* Model dots */}
                                    <div style={{ display: 'flex', gap: 4 }}>
                                        {entry.responses.map(r => (
                                            <span key={r.model} style={{
                                                width: 8, height: 8, borderRadius: '50%',
                                                background: r.error ? 'rgba(255,255,255,0.15)' : (MODEL_COLORS[r.model as ModelId] || '#888'),
                                                boxShadow: r.error ? 'none' : `0 0 6px ${MODEL_COLORS[r.model as ModelId] || '#888'}`,
                                            }} />
                                        ))}
                                    </div>
                                    {isOpen ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                                </button>

                                {/* Expanded responses */}
                                {isOpen && (
                                    <motion.div
                                        initial={{ opacity: 0, height: 0 }}
                                        animate={{ opacity: 1, height: 'auto' }}
                                        style={{ borderTop: '1px solid var(--border)', padding: '16px 20px' }}
                                    >
                                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 12 }}>
                                            {entry.responses.map(r => {
                                                const color = MODEL_COLORS[r.model as ModelId] || '#888';
                                                const name = MODEL_NAMES[r.model as ModelId] || r.model;
                                                return (
                                                    <div key={r.model} style={{
                                                        background: 'rgba(255,255,255,0.04)',
                                                        border: `1px solid ${r.error ? 'rgba(255,255,255,0.08)' : color + '33'}`,
                                                        borderRadius: 10, padding: 14,
                                                        position: 'relative', overflow: 'hidden',
                                                    }}>
                                                        {!r.error && <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 2, background: color }} />}
                                                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 8 }}>
                                                            <span style={{ width: 8, height: 8, borderRadius: '50%', background: r.error ? '#555' : color, display: 'inline-block' }} />
                                                            <span style={{ fontSize: 12, fontWeight: 600, color: r.error ? 'var(--text-muted)' : color }}>{name}</span>
                                                        </div>
                                                        <div style={{ fontSize: 12, lineHeight: 1.7, color: r.error ? 'var(--text-muted)' : 'var(--text-secondary)', maxHeight: 160, overflowY: 'auto', whiteSpace: 'pre-wrap' }}>
                                                            {r.error ? `Error: ${r.error}` : r.content}
                                                        </div>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    </motion.div>
                                )}
                            </motion.div>
                        );
                    })}
                </div>
            </div>
        </div>
    );
};
