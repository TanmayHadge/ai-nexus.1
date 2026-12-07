import React from 'react';
import { X, Zap } from 'lucide-react';
import { useAppStore } from '../../stores/appStore';
import { ALL_MODELS, MODEL_NAMES, MODEL_COLORS } from '../../lib/ai';

export const ApiConfigModal: React.FC = () => {
    const { setShowApiConfig, apiKeyCount } = useAppStore();

    return (
        <div className="modal-backdrop" onClick={(e) => e.target === e.currentTarget && setShowApiConfig(false)}>
            <div className="fade-in" style={{
                background: 'var(--bg-card)', border: '1px solid var(--border)',
                backdropFilter: 'blur(40px)',
                borderRadius: 16, padding: 28, width: '100%', maxWidth: 500,
                maxHeight: '90vh', overflowY: 'auto',
            }}>
                {/* Header */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
                    <div>
                        <div style={{ fontSize: 18, fontWeight: 700 }}>⚙️ Configuration</div>
                        <div style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 2 }}>
                            {apiKeyCount === null ? 'Checking server keys…' : `${apiKeyCount} of 4 server keys configured`}
                        </div>
                    </div>
                    <button className="btn-icon" onClick={() => setShowApiConfig(false)}><X size={18} /></button>
                </div>

                {/* Active Models */}
                <div style={{ marginBottom: 24 }}>
                    <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 10, textTransform: 'uppercase', letterSpacing: '0.06em', display: 'flex', alignItems: 'center', gap: 6 }}>
                        <Zap size={13} /> Active AI Models
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                        {ALL_MODELS.map((id) => (
                            <div key={id} style={{
                                background: 'rgba(255,255,255,0.05)', border: `1px solid ${MODEL_COLORS[id]}44`,
                                borderRadius: 10, padding: '10px 12px',
                            }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 2 }}>
                                    <span style={{ width: 8, height: 8, borderRadius: '50%', background: MODEL_COLORS[id], display: 'inline-block' }} />
                                    <div style={{ fontSize: 13, fontWeight: 600 }}>{MODEL_NAMES[id]}</div>
                                </div>
                                <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                                    {apiKeyCount === null ? 'Checking server…' : apiKeyCount > 0 ? 'NVIDIA server key pool' : 'Set NVIDIA_API_KEY_1–4 in .env.local'}
                                </div>
                            </div>
                        ))}
                    </div>
                </div>



                <div style={{ marginTop: 20 }}>
                    <button className="btn-primary" style={{ width: '100%' }} onClick={() => setShowApiConfig(false)}>
                        Close
                    </button>
                </div>
            </div >
        </div >
    );
};
