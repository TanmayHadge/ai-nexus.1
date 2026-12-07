import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import {
    X, Save, FileDown, Download, AlertTriangle, BookOpen,
    Loader2, Edit3, Type
} from 'lucide-react';
import { useNotebookStore } from '../../stores/notebookStore';
import toast from 'react-hot-toast';
import { convertToAutoNotes, extractTitleFromNotes } from '../../lib/autoNotes';
import { DEFAULT_MODEL } from '../../lib/ai';
// @ts-ignore
import stringSimilarity from 'string-similarity';
// @ts-ignore
import html2pdf from 'html2pdf.js';

interface AutoNotesModalProps {
    isOpen: boolean;
    onClose: () => void;
    rawText: string;
    query?: string;
    sourceModel?: string;
}

export const AutoNotesModal: React.FC<AutoNotesModalProps> = ({
    isOpen,
    onClose,
    rawText,
    query = 'AI Synthesis',
    sourceModel = DEFAULT_MODEL,
}) => {
    const { pages, notebooks, createPage, setActive } = useNotebookStore();

    const [isConverting, setIsConverting] = useState(true);
    const [markdownText, setMarkdownText] = useState('');
    const [title, setTitle] = useState('Generated Study Notes');
    const [targetNotebookId, setTargetNotebookId] = useState<string>('');

    // Dedup warning
    const [similarityWarning, setSimilarityWarning] = useState<string | null>(null);

    // Provide default notebook selection
    useEffect(() => {
        if (notebooks.length > 0 && !targetNotebookId) {
            setTargetNotebookId(notebooks[0].id);
        }
    }, [notebooks, targetNotebookId]);

    // Perform AI conversion
    useEffect(() => {
        if (!isOpen) return;

        let isMounted = true;
        const process = async () => {
            setIsConverting(true);
            try {
                // Check if we have a draft in localStorage
                const draftKey = `autonotes_draft_${query.slice(0, 20)}`;
                const cachedDraft = localStorage.getItem(draftKey);
                if (cachedDraft) {
                    const parsed = JSON.parse(cachedDraft);
                    setMarkdownText(parsed.markdownText);
                    setTitle(parsed.title);
                    setIsConverting(false);
                    return;
                }

                // Call the actual AI converter
                const finalMarkdown = await convertToAutoNotes(Math.min(rawText.length, 20000) === rawText.length ? rawText : rawText.substring(0, 20000));
                if (!isMounted) return;

                setMarkdownText(finalMarkdown);
                setTitle(extractTitleFromNotes(finalMarkdown));
            } catch (err: any) {
                if (!isMounted) return;
                console.error('AutoNotes conversion error:', err);
                toast.error('AI conversion failed — fallback notes created');
                // Fallback notes
                const fallback = `## Summary\n\n${rawText}`;
                setMarkdownText(fallback);
                setTitle('Fallback Study Notes');
            } finally {
                if (isMounted) setIsConverting(false);
            }
        };

        process();

        return () => {
            isMounted = false;
        };
    }, [isOpen, rawText, query]);

    // Auto-save draft every 10s
    useEffect(() => {
        if (!isOpen || isConverting || !markdownText) return;

        const interval = setInterval(() => {
            const draftKey = `autonotes_draft_${query.slice(0, 20)}`;
            localStorage.setItem(draftKey, JSON.stringify({ markdownText, title }));
        }, 10000);

        return () => clearInterval(interval);
    }, [isOpen, isConverting, markdownText, title, query]);

    // Watch for similarities whenever title or markdown changes
    useEffect(() => {
        if (!markdownText || !title || pages.length === 0) return;

        let warning = null;
        for (const p of pages) {
            const titleSim = stringSimilarity.compareTwoStrings(title.toLowerCase(), p.title.toLowerCase());
            const contentSim = stringSimilarity.compareTwoStrings(
                markdownText.substring(0, 500).toLowerCase(),
                p.content.substring(0, 500).toLowerCase()
            );

            if (titleSim > 0.85 || contentSim > 0.85) {
                warning = `Similar page exists: "${p.title}"`;
                break;
            }
        }
        setSimilarityWarning(warning);
    }, [title, markdownText, pages]);

    const handleSaveAsPage = async () => {
        if (!targetNotebookId) {
            toast.error('Please select or create a notebook first');
            return;
        }

        const nb = notebooks.find(n => n.id === targetNotebookId);
        if (!nb) return;

        try {
            // Tiptap JSON format mock for text injection
            const tiptapJson = JSON.stringify({
                type: 'doc',
                content: [{
                    type: 'paragraph',
                    content: [{ type: 'text', text: markdownText }]
                }]
            });

            const newPage = await createPage(
                nb.id,
                nb.subjectId,
                title,
                tiptapJson,
                {
                    rawSource: rawText,
                    model: sourceModel,
                    query: query
                }
            );

            // Cleanup draft
            const draftKey = `autonotes_draft_${query.slice(0, 20)}`;
            localStorage.removeItem(draftKey);

            toast.success('Saved as new Notebook Page!');
            setActive(nb.subjectId, nb.id, newPage.id);
            onClose();
        } catch (err) {
            toast.error('Failed to save notebook page');
        }
    };

    const handleExportMD = () => {
        const blob = new Blob([markdownText], { type: 'text/markdown' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${title.replace(/[^a-z0-9]/gi, '_').toLowerCase()}.md`;
        a.click();
        URL.revokeObjectURL(url);
        toast.success('Downloaded Markdown');
    };

    const handleExportPDF = () => {
        toast.loading('Generating PDF...', { id: 'pdfExport' });

        // Render a temporary div for html2pdf
        const tempDiv = document.createElement('div');
        tempDiv.style.fontFamily = 'sans-serif';
        tempDiv.style.padding = '20px';
        tempDiv.style.lineHeight = '1.6';

        // Very basic markdown to HTML for PDF
        let htmlStr = markdownText
            .replace(/^### (.*$)/gim, '<h3>$1</h3>')
            .replace(/^## (.*$)/gim, '<h2>$1</h2>')
            .replace(/^# (.*$)/gim, '<h1>$1</h1>')
            .replace(/\n\n/g, '<br/><br/>');

        tempDiv.innerHTML = `<h1>${title}</h1><hr/>${htmlStr}`;

        html2pdf()
            .set({
                margin: 1,
                filename: `${title.replace(/[^a-z0-9]/gi, '_').toLowerCase()}.pdf`,
                image: { type: 'jpeg', quality: 0.98 },
                html2canvas: { scale: 2 },
                jsPDF: { unit: 'in', format: 'letter', orientation: 'portrait' }
            })
            .from(tempDiv)
            .save()
            .then(() => {
                toast.success('Downloaded PDF', { id: 'pdfExport' });
            })
            .catch(() => {
                toast.error('Failed to generate PDF', { id: 'pdfExport' });
            });
    };

    if (!isOpen) return null;

    return (
        <div className="modal-backdrop" style={{ zIndex: 100 }} onClick={(e) => e.target === e.currentTarget && onClose()}>
            <motion.div
                initial={{ opacity: 0, scale: 0.95, y: 10 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                style={{
                    background: 'var(--bg-card)', border: '1px solid var(--border)',
                    boxShadow: '0 24px 64px rgba(0,0,0,0.5)', borderRadius: 16,
                    width: '95vw', maxWidth: 1400, height: '90vh',
                    display: 'flex', flexDirection: 'column', overflow: 'hidden'
                }}
            >
                {/* Header */}
                <div style={{
                    padding: '16px 24px', borderBottom: '1px solid var(--border)',
                    display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                    background: 'var(--bg-primary)'
                }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                        <div style={{ padding: 8, background: 'var(--accent-glow)', borderRadius: 8, color: 'var(--accent)' }}>
                            <BookOpen size={20} />
                        </div>
                        <div>
                            <input
                                value={title}
                                onChange={e => setTitle(e.target.value)}
                                style={{
                                    fontSize: 18, fontWeight: 700, border: 'none', background: 'transparent',
                                    outline: 'none', color: 'var(--text-primary)', width: 400
                                }}
                            />
                            <div style={{ fontSize: 13, color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 6 }}>
                                <Type size={12} /> Auto-Generated Study Notes
                            </div>
                        </div>
                    </div>

                    <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                        {similarityWarning && (
                            <div style={{
                                display: 'flex', alignItems: 'center', gap: 6, fontSize: 12,
                                color: '#f59e0b', background: 'rgba(245,158,11,0.1)',
                                padding: '6px 12px', borderRadius: 8, border: '1px solid rgba(245,158,11,0.3)'
                            }}>
                                <AlertTriangle size={14} /> {similarityWarning}
                            </div>
                        )}
                        <select
                            value={targetNotebookId}
                            onChange={(e) => setTargetNotebookId(e.target.value)}
                            className="input"
                            style={{ width: 180, height: 36, padding: '0 10px', fontSize: 13 }}
                        >
                            <option value="">Select Notebook...</option>
                            {notebooks.map(n => <option key={n.id} value={n.id}>{n.name}</option>)}
                        </select>
                        <button className="btn-primary" onClick={handleSaveAsPage} disabled={isConverting || !targetNotebookId}>
                            <Save size={16} /> Save as Page
                        </button>
                        <button className="btn-icon" onClick={onClose}><X size={20} /></button>
                    </div>
                </div>

                {/* Body - Two Panes */}
                <div style={{ display: 'flex', flex: 1, overflow: 'hidden' }}>
                    {/* Left Pane - Raw Source */}
                    <div style={{
                        width: '35%', borderRight: '1px solid var(--border)',
                        display: 'flex', flexDirection: 'column', background: 'var(--bg-primary)'
                    }}>
                        <div style={{ padding: '12px 16px', borderBottom: '1px solid var(--border)', fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)' }}>
                            RAW SOURCE (READ-ONLY)
                        </div>
                        <div style={{ flex: 1, overflowY: 'auto', padding: 16, fontSize: 13, lineHeight: 1.6, color: 'var(--text-muted)', whiteSpace: 'pre-wrap' }}>
                            {rawText}
                        </div>
                    </div>

                    {/* Right Pane - Editable Markdown */}
                    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', position: 'relative' }}>
                        <div style={{
                            padding: '12px 16px', borderBottom: '1px solid var(--border)', fontSize: 12, fontWeight: 600,
                            color: 'var(--text-secondary)', display: 'flex', justifyContent: 'space-between', alignItems: 'center'
                        }}>
                            <div>STRUCTURED NOTES (EDITABLE MARKDOWN)</div>
                            <div style={{ display: 'flex', gap: 8 }}>
                                <button className="btn-ghost" style={{ fontSize: 11, padding: '4px 8px' }} onClick={handleExportMD} disabled={isConverting}>
                                    <FileDown size={14} /> Export MD
                                </button>
                                <button className="btn-ghost" style={{ fontSize: 11, padding: '4px 8px' }} onClick={handleExportPDF} disabled={isConverting}>
                                    <Download size={14} /> Export PDF
                                </button>
                            </div>
                        </div>

                        {isConverting ? (
                            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', color: 'var(--text-secondary)' }}>
                                <Loader2 size={32} className="spin" style={{ marginBottom: 16 }} />
                                <div style={{ fontWeight: 600 }}>Structuring Notes...</div>
                                <div style={{ fontSize: 12, marginTop: 8 }}>This may take 10-20 seconds depending on length.</div>
                            </div>
                        ) : (
                            <textarea
                                value={markdownText}
                                onChange={(e) => setMarkdownText(e.target.value)}
                                style={{
                                    flex: 1, width: '100%', border: 'none', outline: 'none', resize: 'none',
                                    padding: '24px 40px', fontSize: 14, lineHeight: 1.8, fontFamily: 'monospace',
                                    background: 'transparent', color: 'var(--text-primary)'
                                }}
                            />
                        )}
                        {!isConverting && (
                            <div style={{ position: 'absolute', bottom: 16, right: 24, fontSize: 11, color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 6 }}>
                                <Edit3 size={12} /> Auto-saving draft locally
                            </div>
                        )}
                    </div>
                </div>
            </motion.div>
        </div>
    );
};
