import React from 'react';
import { motion } from 'framer-motion';
import { useAppStore } from '../stores/appStore';
import { exportAllData, importAllData } from '../lib/db/persistence';
import { Key, Zap, Shield, Download, Upload, LogOut } from 'lucide-react';
import { MODEL_NAMES, MODEL_COLORS, type ModelId } from '../lib/ai';

const PROVIDERS: Array<{ id: ModelId; info: string }> = [
    { id: 'glm5', info: 'GLM-5.3 Flash (z-ai/glm-5.3-flash) via NVIDIA NIM' },
    { id: 'kimi', info: 'Kimi K3.1 Pro (moonshotai/kimi-k3.1-pro) via NVIDIA NIM' },
    { id: 'mistral', info: 'Mistral Large 4 (mistralai/mistral-large-4-1t-a52b) via NVIDIA NIM' },
    { id: 'minimax', info: 'Minimax M3.1 Flash (minimaxai/minimax-m3.1-flash) via NVIDIA NIM' },
];
export const SettingsPage: React.FC = () => {
    const { user, updateUser, dailyLimit, dailyUsage, logout, apiKeyCount } = useAppStore();
    const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) importAllData(file);
    };

    return (
        <div style={{ height: '100%', overflowY: 'auto', padding: 24 }}>
            <div style={{ maxWidth: 700, margin: '0 auto' }}>
                <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} style={{ marginBottom: 28 }}>
                    <div style={{ fontSize: 13, color: 'var(--accent)', fontWeight: 600, letterSpacing: '0.06em', marginBottom: 6 }}>SETTINGS</div>
                    <h1 style={{ fontSize: 28, fontWeight: 800 }}>
                        <span className="gradient-text">Configuration & Profile</span>
                    </h1>
                </motion.div>

                {/* User Profile */}
                <div className="card" style={{ padding: 24, marginBottom: 20 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 20 }}>
                        <div style={{ width: 10, height: 10, borderRadius: '50%', background: 'var(--accent)' }} />
                        <div style={{ fontSize: 15, fontWeight: 700 }}>Your Profile</div>
                    </div>

                    <div style={{ display: 'flex', gap: 24, alignItems: 'flex-start' }}>
                        <div style={{ textAlign: 'center' }}>
                            <div style={{
                                width: 80, height: 80, borderRadius: 24, background: 'var(--accent-glow)',
                                display: 'flex', alignItems: 'center', justifyContent: 'center',
                                fontSize: 32, fontWeight: 800, color: 'var(--accent)',
                                marginBottom: 12, border: '2px solid var(--border)'
                            }}>
                                {user?.name?.[0] || 'U'}
                            </div>
                            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Local Avatar</div>
                        </div>

                        <div style={{ flex: 1 }}>
                            <div style={{ marginBottom: 16 }}>
                                <label style={{ fontSize: 12, color: 'var(--text-muted)', display: 'block', marginBottom: 6 }}>NAME / NICKNAME</label>
                                <input
                                    className="input"
                                    value={user?.name || ''}
                                    onChange={(e) => updateUser({ name: e.target.value })}
                                />
                            </div>
                            <div style={{ fontSize: 11, color: 'var(--text-muted)', lineHeight: 1.5 }}>
                                <p>This name is used for AI personalization and display in the application. Changes are saved automatically to local storage.</p>
                            </div>
                        </div>
                    </div>
                </div>

                {/* API Keys */}
                <div className="card" style={{ padding: 24, marginBottom: 20 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 20 }}>
                        <Key size={18} color="var(--accent)" />
                        <div style={{ fontSize: 15, fontWeight: 700 }}>API Keys</div>
                        <div style={{ marginLeft: 'auto', fontSize: 12, color: 'var(--text-muted)' }}>
                            {apiKeyCount === null ? 'Checking server…' : `${apiKeyCount} of 4 keys configured`}
                        </div>
                    </div>
                    <p style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 16, lineHeight: 1.5 }}>
                        Keys are read from the server-side <code>.env.local</code> file and tried in order. They are not stored in your browser.
                    </p>
                    {PROVIDERS.map((p) => {
                        const color = MODEL_COLORS[p.id];
                        return (
                            <div key={p.id} style={{ marginBottom: 12, padding: 16, background: 'var(--bg-secondary)', borderRadius: 10, border: `1px solid ${color}44` }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                        <span style={{ width: 10, height: 10, borderRadius: '50%', background: color, display: 'inline-block' }} />
                                        <span style={{ fontWeight: 600, fontSize: 14 }}>{MODEL_NAMES[p.id]}</span>
                                    </div>
                                    <span style={{
                                        fontSize: 11,
                                        color: apiKeyCount === null ? 'var(--text-muted)' : apiKeyCount > 0 ? 'var(--success)' : 'var(--warning)',
                                        fontWeight: 600,
                                    }}>
                                        {apiKeyCount === null ? 'Checking server…' : apiKeyCount > 0 ? 'Server key pool' : 'Not configured'}
                                    </span>
                                </div>
                                <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{p.info} · integrate.api.nvidia.com</div>
                            </div>
                        );
                    })}
                </div>

                {/* Usage stats */}
                <div className="card" style={{ padding: 24, marginBottom: 20 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 16 }}>
                        <Zap size={18} color="var(--accent)" />
                        <div style={{ fontSize: 15, fontWeight: 700 }}>Usage & Limits</div>
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
                        <div style={{ background: 'var(--bg-secondary)', borderRadius: 10, padding: 16, textAlign: 'center' }}>
                            <div style={{ fontSize: 28, fontWeight: 800, color: 'var(--accent)' }}>{dailyUsage.count ?? 0}</div>
                            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Questions asked today</div>
                        </div>
                        <div style={{ background: 'var(--bg-secondary)', borderRadius: 10, padding: 16, textAlign: 'center' }}>
                            <div style={{ fontSize: 28, fontWeight: 800, color: 'var(--success)' }}>{dailyLimit - (dailyUsage.count ?? 0)}</div>
                            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Questions remaining</div>
                        </div>
                    </div>
                    <div style={{ marginTop: 14 }}>
                        <div className="progress-bar">
                            <div className="progress-fill" style={{
                                width: `${Math.min(100, ((dailyUsage.count ?? 0) / dailyLimit) * 100)}%`,
                                background: ((dailyUsage.count ?? 0) / dailyLimit) > 0.8
                                    ? 'linear-gradient(90deg, #f59e0b, #ef4444)'
                                    : 'linear-gradient(90deg, var(--accent), #60a5fa)'
                            }} />
                        </div>
                        <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 6 }}>
                            Daily limit: {dailyLimit} questions · Resets at midnight
                        </div>
                    </div>
                </div>

                {/* Persistence & Recovery */}
                <div className="card" style={{ padding: 24, marginTop: 20 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 20 }}>
                        <Shield size={18} color="var(--accent)" />
                        <div style={{ fontSize: 15, fontWeight: 700 }}>Persistence & Recovery</div>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14, marginBottom: 20 }}>
                        <button
                            className="btn-secondary"
                            onClick={exportAllData}
                            style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, padding: '12px' }}
                        >
                            <Download size={16} /> Export Data (Backup)
                        </button>
                        <div style={{ position: 'relative' }}>
                            <button
                                className="btn-secondary"
                                style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, padding: '12px', width: '100%' }}
                            >
                                <Upload size={16} /> Import Data (Restore)
                            </button>
                            <input
                                type="file"
                                accept=".json"
                                onChange={handleImport}
                                style={{ position: 'absolute', top: 0, left: 0, opacity: 0, width: '100%', height: '100%', cursor: 'pointer' }}
                            />
                        </div>
                    </div>

                    <div style={{ padding: 16, background: 'var(--bg-secondary)', borderRadius: 10, marginBottom: 16 }}>
                        <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 4 }}>Account Session</div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                            <div style={{ width: 32, height: 32, borderRadius: '50%', background: 'var(--accent-glow)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, color: 'var(--accent)' }}>
                                {user?.name?.[0] || 'U'}
                            </div>
                            <div style={{ flex: 1 }}>
                                <div style={{ fontSize: 14, fontWeight: 600 }}>{user?.name || 'Guest User'}</div>
                                <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Logged in via local session</div>
                            </div>
                            <button
                                className="btn-icon"
                                onClick={logout}
                                title="Logout"
                                style={{ color: 'var(--error)' }}
                            >
                                <LogOut size={18} />
                            </button>
                        </div>
                    </div>

                    <div style={{ fontSize: 11, color: 'var(--text-muted)', lineHeight: 1.5 }}>
                        <p><strong>Note:</strong> All data is stored in your browser's IndexedDB. Exporting a backup allows you to restore your notes and keys on another device or after clearing browser data.</p>
                    </div>
                </div>
            </div>
        </div>
    );
};
