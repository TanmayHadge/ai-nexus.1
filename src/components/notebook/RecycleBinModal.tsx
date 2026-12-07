import React, { useState } from 'react';
import { X, Trash2, RotateCcw, AlertTriangle, BookOpen, File } from 'lucide-react';
import { useNotebookStore } from '../../stores/notebookStore';
import type { Page, Notebook } from '../../lib/db';
import toast from 'react-hot-toast';

interface RecycleBinModalProps { onClose: () => void; }

export const RecycleBinModal: React.FC<RecycleBinModalProps> = ({ onClose }) => {
    const { recycleBin, restoreItem, permanentlyDelete, emptyRecycleBin } = useNotebookStore();
    const [confirmEmpty, setConfirmEmpty] = useState(false);

    const daysLeft = (deletedAt: number) => {
        const msLeft = 30 * 24 * 60 * 60 * 1000 - (Date.now() - deletedAt);
        return Math.max(0, Math.ceil(msLeft / (24 * 60 * 60 * 1000)));
    };

    const handleRestore = async (id: string) => {
        await restoreItem(id);
        toast.success('Item restored!');
    };

    const handleDelete = async (id: string) => {
        await permanentlyDelete(id);
        toast.success('Permanently deleted');
    };

    const handleEmpty = async () => {
        await emptyRecycleBin();
        setConfirmEmpty(false);
        toast.success('Recycle bin emptied');
    };

    return (
        <div className="modal-backdrop" onClick={(e) => e.target === e.currentTarget && onClose()}>
            <div className="fade-in" style={{
                background: 'var(--bg-card)', border: '1px solid var(--border)',
                backdropFilter: 'blur(40px)', borderRadius: 18,
                padding: 28, width: '100%', maxWidth: 520,
                maxHeight: '80vh', overflowY: 'auto',
                boxShadow: '0 24px 64px rgba(0,0,0,0.55)',
            }}>
                {/* Header */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 18, fontWeight: 700 }}>
                        <Trash2 size={20} style={{ color: 'var(--danger)' }} />
                        Recycle Bin
                    </div>
                    <button className="btn-icon" onClick={onClose}><X size={18} /></button>
                </div>
                <p style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 20 }}>
                    Items are automatically removed after 30 days.
                </p>

                {/* Empty state */}
                {recycleBin.length === 0 && (
                    <div style={{
                        textAlign: 'center', padding: '48px 0',
                        color: 'var(--text-muted)', fontSize: 14,
                    }}>
                        <Trash2 size={40} style={{ marginBottom: 12, opacity: 0.4 }} />
                        <div>Recycle bin is empty</div>
                    </div>
                )}

                {/* Items list */}
                {recycleBin.length > 0 && (
                    <>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 20 }}>
                            {recycleBin.map((item) => {
                                const isPage = item.type === 'page';
                                const data = item.itemData as (Page | Notebook);
                                const name = isPage ? (data as Page).title || 'Untitled Page' : (data as Notebook).name;
                                const days = daysLeft(item.deletedAt);

                                return (
                                    <div key={item.id} style={{
                                        display: 'flex', alignItems: 'center', gap: 12,
                                        background: 'rgba(255,255,255,0.04)',
                                        border: '1px solid var(--border)',
                                        borderRadius: 12, padding: '12px 14px',
                                        transition: 'background 0.15s',
                                    }}>
                                        {/* Icon */}
                                        <div style={{
                                            width: 36, height: 36, borderRadius: 9,
                                            background: isPage ? 'rgba(99,102,241,0.15)' : 'rgba(245,158,11,0.15)',
                                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                                            flexShrink: 0,
                                        }}>
                                            {isPage
                                                ? <File size={16} style={{ color: '#818cf8' }} />
                                                : <BookOpen size={16} style={{ color: '#f59e0b' }} />
                                            }
                                        </div>

                                        {/* Info */}
                                        <div style={{ flex: 1, minWidth: 0 }}>
                                            <div style={{
                                                fontSize: 14, fontWeight: 600,
                                                overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                                            }}>{name}</div>
                                            <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2, display: 'flex', gap: 8 }}>
                                                <span>{isPage ? 'Page' : 'Notebook'}</span>
                                                <span>·</span>
                                                <span style={{ color: days <= 5 ? 'var(--danger)' : 'inherit' }}>
                                                    {days === 0 ? 'Expires today' : `${days}d left`}
                                                </span>
                                            </div>
                                        </div>

                                        {/* Actions */}
                                        <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
                                            <button
                                                onClick={() => handleRestore(item.id)}
                                                title="Restore"
                                                style={{
                                                    display: 'flex', alignItems: 'center', gap: 5,
                                                    padding: '5px 10px', borderRadius: 8,
                                                    border: '1px solid rgba(99,102,241,0.35)',
                                                    background: 'rgba(99,102,241,0.12)',
                                                    color: '#818cf8', fontSize: 12,
                                                    fontFamily: 'Inter, sans-serif',
                                                    cursor: 'pointer', transition: 'all 0.15s',
                                                }}
                                                onMouseEnter={e => (e.currentTarget.style.background = 'rgba(99,102,241,0.25)')}
                                                onMouseLeave={e => (e.currentTarget.style.background = 'rgba(99,102,241,0.12)')}
                                            >
                                                <RotateCcw size={12} /> Restore
                                            </button>
                                            <button
                                                onClick={() => handleDelete(item.id)}
                                                title="Delete permanently"
                                                style={{
                                                    display: 'flex', alignItems: 'center',
                                                    padding: '5px 8px', borderRadius: 8,
                                                    border: '1px solid rgba(239,68,68,0.30)',
                                                    background: 'rgba(239,68,68,0.10)',
                                                    color: 'var(--danger)', fontSize: 12,
                                                    cursor: 'pointer', transition: 'all 0.15s',
                                                }}
                                                onMouseEnter={e => (e.currentTarget.style.background = 'rgba(239,68,68,0.25)')}
                                                onMouseLeave={e => (e.currentTarget.style.background = 'rgba(239,68,68,0.10)')}
                                            >
                                                <Trash2 size={12} />
                                            </button>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>

                        {/* Empty all */}
                        {!confirmEmpty ? (
                            <button
                                onClick={() => setConfirmEmpty(true)}
                                style={{
                                    width: '100%', display: 'flex', alignItems: 'center',
                                    justifyContent: 'center', gap: 7,
                                    padding: '10px', borderRadius: 10,
                                    border: '1px solid rgba(239,68,68,0.30)',
                                    background: 'transparent',
                                    color: 'var(--danger)', fontSize: 13,
                                    fontFamily: 'Inter, sans-serif',
                                    cursor: 'pointer', transition: 'all 0.15s',
                                }}
                                onMouseEnter={e => (e.currentTarget.style.background = 'rgba(239,68,68,0.08)')}
                                onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
                            >
                                <Trash2 size={14} /> Empty Recycle Bin
                            </button>
                        ) : (
                            <div style={{
                                background: 'rgba(239,68,68,0.10)',
                                border: '1px solid rgba(239,68,68,0.35)',
                                borderRadius: 12, padding: '14px 16px',
                            }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12, color: 'var(--danger)', fontWeight: 600, fontSize: 13 }}>
                                    <AlertTriangle size={15} /> This cannot be undone. Delete everything?
                                </div>
                                <div style={{ display: 'flex', gap: 8 }}>
                                    <button className="btn-ghost" style={{ flex: 1, height: 36 }} onClick={() => setConfirmEmpty(false)}>Cancel</button>
                                    <button
                                        onClick={handleEmpty}
                                        style={{
                                            flex: 2, height: 36, borderRadius: 9,
                                            border: '1px solid rgba(239,68,68,0.6)',
                                            background: 'rgba(239,68,68,0.25)',
                                            color: 'var(--danger)', fontSize: 13,
                                            fontFamily: 'Inter, sans-serif', fontWeight: 600,
                                            cursor: 'pointer',
                                        }}
                                    >
                                        Yes, delete all
                                    </button>
                                </div>
                            </div>
                        )}
                    </>
                )}
            </div>
        </div>
    );
};
