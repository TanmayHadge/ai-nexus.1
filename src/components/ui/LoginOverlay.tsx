import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Sparkles, ArrowRight, Shield } from 'lucide-react';
import { useAppStore } from '../../stores/appStore';
import { NexusLogo } from './NexusLogo';

export const LoginOverlay: React.FC = () => {
    const [name, setName] = useState('');
    const { login, isAuthenticated } = useAppStore();

    if (isAuthenticated) return null;

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (name.trim()) {
            login(name.trim());
        }
    };

    return (
        <div style={{
            position: 'fixed',
            inset: 0,
            zIndex: 9999,
            background: 'rgba(0,0,0,0.85)',
            backdropFilter: 'blur(20px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 20
        }}>
            <motion.div
                initial={{ opacity: 0, scale: 0.9, y: 20 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                style={{
                    width: '100%',
                    maxWidth: 440,
                    background: 'var(--bg-card)',
                    border: '1px solid var(--border)',
                    borderRadius: 24,
                    padding: 40,
                    textAlign: 'center',
                    boxShadow: '0 25px 50px -12px rgba(0,0,0,0.5)',
                    position: 'relative',
                    overflow: 'hidden'
                }}
            >
                {/* Decorative background glow */}
                <div style={{
                    position: 'absolute',
                    top: -100,
                    left: '50%',
                    transform: 'translateX(-50%)',
                    width: 300,
                    height: 300,
                    background: 'radial-gradient(circle, var(--accent-glow) 0%, transparent 70%)',
                    zIndex: 0,
                    pointerEvents: 'none'
                }} />

                <div style={{ position: 'relative', zIndex: 1 }}>
                    <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 24 }}>
                        <NexusLogo size={60} />
                    </div>

                    <h2 style={{ fontSize: 24, fontWeight: 800, marginBottom: 8 }}>Welcome to AI Nexus</h2>
                    <p style={{ color: 'var(--text-muted)', fontSize: 14, marginBottom: 32 }}>
                        Your personalized AI study partner. All data is stored locally and securely on your device.
                    </p>

                    <form onSubmit={handleSubmit}>
                        <div style={{ marginBottom: 20, textAlign: 'left' }}>
                            <label style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-muted)', marginLeft: 4, marginBottom: 8, display: 'block' }}>
                                WHAT SHOULD WE CALL YOU?
                            </label>
                            <input
                                type="text"
                                className="input"
                                placeholder="Enter your name..."
                                value={name}
                                onChange={(e) => setName(e.target.value)}
                                autoFocus
                                style={{
                                    padding: '16px 20px',
                                    fontSize: 16,
                                    borderRadius: 16,
                                    background: 'var(--bg-secondary)',
                                    border: '2px solid var(--border)',
                                    marginBottom: 8
                                }}
                            />
                        </div>

                        <button
                            type="submit"
                            className="btn-primary"
                            disabled={!name.trim()}
                            style={{
                                width: '100%',
                                padding: '16px',
                                fontSize: 16,
                                fontWeight: 700,
                                borderRadius: 16,
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: 10
                            }}
                        >
                            Start Learning <ArrowRight size={18} />
                        </button>
                    </form>

                    <div style={{ marginTop: 32, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 20 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11, color: 'var(--text-muted)' }}>
                            <Shield size={14} /> 100% Private
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11, color: 'var(--text-muted)' }}>
                            <Sparkles size={14} /> AI Powered
                        </div>
                    </div>
                </div>
            </motion.div>
        </div>
    );
};
