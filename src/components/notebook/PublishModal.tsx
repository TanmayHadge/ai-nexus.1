import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
    X, Globe, Lock, Clock, ShieldCheck,
    Copy, ExternalLink, CheckCircle2
} from 'lucide-react';
import { db } from '../../lib/db';
import type { Page } from '../../lib/db';
import toast from 'react-hot-toast';

interface PublishModalProps {
    isOpen: boolean;
    onClose: () => void;
    page: Page;
}

const uid = () => Math.random().toString(36).slice(2, 8);

export const PublishModal: React.FC<PublishModalProps> = ({ isOpen, onClose, page }) => {
    const [slug, setSlug] = useState('');
    const [password, setPassword] = useState('');
    const [expiresInDays, setExpiresInDays] = useState<number>(0); // 0 = never
    const [isPublishing, setIsPublishing] = useState(false);

    const [existingPublish, setExistingPublish] = useState<any>(null);
    const [copied, setCopied] = useState(false);

    useEffect(() => {
        if (isOpen && page) {
            // Generate a random default slug based on title
            const baseSlug = (page.title || 'untitled').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
            setSlug(`${baseSlug}-${uid()}`);

            // Check if already published
            db.publishedPages.where('originalPageId').equals(page.id).first().then(existing => {
                if (existing) {
                    setExistingPublish(existing);
                    setSlug(existing.slug);
                    if (existing.password) setPassword(existing.password);
                    // Calculate days left if expiration exists
                    if (existing.expiresAt) {
                        const days = Math.ceil((existing.expiresAt - Date.now()) / (1000 * 60 * 60 * 24));
                        setExpiresInDays(Math.max(1, days));
                    } else {
                        setExpiresInDays(0);
                    }
                } else {
                    setExistingPublish(null);
                }
            });
        } else {
            setSlug('');
            setPassword('');
            setExpiresInDays(0);
            setExistingPublish(null);
            setCopied(false);
        }
    }, [isOpen, page]);

    const handlePublish = async () => {
        if (!slug.trim()) {
            toast.error("A URL slug is required");
            return;
        }

        setIsPublishing(true);
        try {
            // Check if slug is taken by another page
            const existingSlug = await db.publishedPages.get(slug);
            if (existingSlug && existingSlug.originalPageId !== page.id) {
                toast.error("This custom URL is already taken. Please choose another one.");
                setIsPublishing(false);
                return;
            }

            const expiresAt = expiresInDays > 0
                ? Date.now() + (expiresInDays * 24 * 60 * 60 * 1000)
                : undefined;

            const publishedData = {
                slug: slug.trim(),
                originalPageId: page.id,
                content: page.content,
                title: page.title || 'Untitled',
                password: password.trim() || undefined,
                expiresAt,
                createdAt: existingPublish ? existingPublish.createdAt : Date.now()
            };

            // If updating and slug changed, delete old one
            if (existingPublish && existingPublish.slug !== slug) {
                await db.publishedPages.delete(existingPublish.slug);
                await db.pageAnalytics.delete(existingPublish.slug); // wipe analytics on URL change
            }

            await db.publishedPages.put(publishedData);

            // Init analytics if new
            if (!existingPublish || (existingPublish && existingPublish.slug !== slug)) {
                await db.pageAnalytics.put({
                    id: slug.trim(),
                    slug: slug.trim(),
                    views: 0,
                    lastReferrers: [],
                    lastViewedAt: Date.now()
                });
            }

            toast.success(existingPublish ? "Publish settings updated!" : "Page published to the web!");
            setExistingPublish(publishedData);

        } catch (error) {
            console.error(error);
            toast.error("Failed to publish page");
        } finally {
            setIsPublishing(false);
        }
    };

    const handleUnpublish = async () => {
        if (!existingPublish) return;
        try {
            await db.publishedPages.delete(existingPublish.slug);
            await db.pageAnalytics.delete(existingPublish.slug);
            setExistingPublish(null);
            toast.success("Page unpublished. It is no longer accessible.");
        } catch (error) {
            toast.error("Failed to unpublish");
        }
    };

    const copyLink = () => {
        const url = `${window.location.origin}/#/p/${slug}`;
        navigator.clipboard.writeText(url);
        setCopied(true);
        toast.success("Link copied to clipboard!");
        setTimeout(() => setCopied(false), 2000);
    };

    const openLink = () => {
        window.open(`/#/p/${slug}`, '_blank');
    };

    if (!isOpen) return null;

    return (
        <AnimatePresence>
            <div className="modal-backdrop" onClick={(e) => e.target === e.currentTarget && onClose()}>
                <motion.div
                    initial={{ opacity: 0, scale: 0.95, y: 10 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.95, y: 10 }}
                    className="card"
                    style={{
                        width: '100%', maxWidth: 500, padding: 32,
                        position: 'relative', overflow: 'hidden'
                    }}
                >
                    <button className="btn-icon" onClick={onClose} style={{ position: 'absolute', top: 16, right: 16 }}>
                        <X size={18} />
                    </button>

                    <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 24 }}>
                        <div style={{
                            width: 48, height: 48, borderRadius: 12,
                            background: `linear-gradient(135deg, ${existingPublish ? 'var(--success)' : 'var(--accent)'}, ${existingPublish ? '#22c55e' : '#60a5fa'})`,
                            display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff'
                        }}>
                            <Globe size={24} />
                        </div>
                        <div>
                            <h2 style={{ fontSize: 20, fontWeight: 700, margin: 0 }}>
                                {existingPublish ? 'Published Settings' : 'Publish to Web'}
                            </h2>
                            <p style={{ fontSize: 13, color: 'var(--text-secondary)', margin: '4px 0 0 0' }}>
                                Share a read-only snapshot of this note with anyone.
                            </p>
                        </div>
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
                        {/* URL Slug Setting */}
                        <div>
                            <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 8, color: 'var(--text-secondary)' }}>
                                Public URL
                            </label>
                            <div style={{ display: 'flex', alignItems: 'center', background: 'var(--bg-secondary)', borderRadius: 8, border: '1px solid var(--border)', overflow: 'hidden' }}>
                                <span style={{ padding: '0 12px', color: 'var(--text-muted)', fontSize: 13, borderRight: '1px solid var(--border)' }}>
                                    /p/
                                </span>
                                <input
                                    type="text"
                                    className="input"
                                    value={slug}
                                    onChange={e => setSlug(e.target.value.replace(/[^a-z0-9-]/g, '').toLowerCase())}
                                    style={{ flex: 1, border: 'none', background: 'transparent', padding: '10px 12px', fontSize: 14 }}
                                />
                            </div>
                            <p style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 6 }}>
                                Only lowercase letters, numbers, and hyphens.
                            </p>
                        </div>

                        {/* Password Setting */}
                        <div>
                            <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, fontWeight: 600, marginBottom: 8, color: 'var(--text-secondary)' }}>
                                <Lock size={14} /> Password Protection
                            </label>
                            <input
                                type="text"
                                className="input"
                                placeholder="Leave blank for public access"
                                value={password}
                                onChange={e => setPassword(e.target.value)}
                                style={{ width: '100%', padding: '10px 12px' }}
                            />
                        </div>

                        {/* Expiration Setting */}
                        <div>
                            <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, fontWeight: 600, marginBottom: 8, color: 'var(--text-secondary)' }}>
                                <Clock size={14} /> Link Expiry
                            </label>
                            <select
                                className="input"
                                value={expiresInDays}
                                onChange={e => setExpiresInDays(Number(e.target.value))}
                                style={{ width: '100%', padding: '10px 12px', appearance: 'none' }}
                            >
                                <option value={0}>Never expire</option>
                                <option value={1}>1 Day</option>
                                <option value={7}>7 Days</option>
                                <option value={30}>30 Days</option>
                            </select>
                        </div>

                        {/* Actions */}
                        <div style={{ marginTop: 8, paddingTop: 20, borderTop: '1px solid var(--border)', display: 'flex', flexDirection: 'column', gap: 12 }}>
                            {existingPublish ? (
                                <>
                                    <div style={{ background: 'rgba(34, 197, 94, 0.1)', padding: 16, borderRadius: 8, border: '1px solid rgba(34, 197, 94, 0.2)', display: 'flex', flexDirection: 'column', gap: 12 }}>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--success)', fontWeight: 600, fontSize: 13 }}>
                                            <CheckCircle2 size={16} /> Live at {window.location.host}/#/p/{existingPublish.slug}
                                        </div>
                                        <div style={{ display: 'flex', gap: 8 }}>
                                            <button className="btn-secondary" style={{ flex: 1, padding: '8px', fontSize: 13 }} onClick={copyLink}>
                                                {copied ? <CheckCircle2 size={14} /> : <Copy size={14} />} {copied ? 'Copied' : 'Copy'}
                                            </button>
                                            <button className="btn-secondary" style={{ flex: 1, padding: '8px', fontSize: 13 }} onClick={openLink}>
                                                <ExternalLink size={14} /> Visit
                                            </button>
                                        </div>
                                    </div>

                                    <div style={{ display: 'flex', gap: 12 }}>
                                        <button
                                            className="btn-ghost"
                                            style={{ flex: 1, color: 'var(--danger)' }}
                                            onClick={handleUnpublish}
                                        >
                                            Unpublish
                                        </button>
                                        <button
                                            className="btn-primary"
                                            style={{ flex: 1 }}
                                            onClick={handlePublish}
                                            disabled={isPublishing}
                                        >
                                            {isPublishing ? 'Updating...' : 'Update Settings'}
                                        </button>
                                    </div>
                                </>
                            ) : (
                                <button
                                    className="btn-primary"
                                    style={{ width: '100%', padding: '12px' }}
                                    onClick={handlePublish}
                                    disabled={isPublishing}
                                >
                                    <ShieldCheck size={16} style={{ marginRight: 8 }} />
                                    {isPublishing ? 'Publishing...' : 'Publish to Web'}
                                </button>
                            )}
                        </div>

                    </div>
                </motion.div>
            </div>
        </AnimatePresence>
    );
};
