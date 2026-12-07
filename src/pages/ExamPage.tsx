import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Upload, Sparkles, Copy, RefreshCw, TrendingUp, Download, BookOpen } from 'lucide-react';
import { useNotebookStore } from '../stores/notebookStore';
import { useAppStore } from '../stores/appStore';
import { callAI, DEFAULT_MODEL } from '../lib/ai';
import { extractTextFromFile } from '../lib/parser';
import toast from 'react-hot-toast';

type QuestionType = '2-mark' | '5-mark' | '10-mark' | 'HOTS' | 'case-study' | 'MCQ' | 'definition';

const QUESTION_TYPES: { id: QuestionType; label: string; description: string }[] = [
    { id: '2-mark', label: '2-Mark Questions', description: 'Short definitions and basic recall' },
    { id: '5-mark', label: '5-Mark Questions', description: 'Explain with examples' },
    { id: '10-mark', label: '10-Mark Questions', description: 'Detailed long answers' },
    { id: 'HOTS', label: 'HOTS Questions', description: 'Higher-order thinking' },
    { id: 'case-study', label: 'Case Study', description: 'Application-based scenarios' },
    { id: 'MCQ', label: 'MCQs', description: 'Multiple choice questions' },
    { id: 'definition', label: 'Definitions', description: 'Key term definitions' },
];

export const ExamPage: React.FC = () => {
    const { pages, notebooks, createPage, updatePage } = useNotebookStore();
    const { hasAnyApiKey, setShowApiConfig, incrementUsage } = useAppStore();

    const [selectedPageIds, setSelectedPageIds] = useState<string[]>([]);
    const [selectedTypes, setSelectedTypes] = useState<QuestionType[]>(['2-mark', '5-mark', '10-mark']);
    const [uploadedText, setUploadedText] = useState('');
    const [uploadedFileName, setUploadedFileName] = useState('');
    const [topicInput, setTopicInput] = useState('');
    const [generatedQuestions, setGeneratedQuestions] = useState('');
    const [paperAnalysis, setPaperAnalysis] = useState('');
    const [loading, setLoading] = useState(false);
    const [analyzeLoading, setAnalyzeLoading] = useState(false);
    const [source, setSource] = useState<'notes' | 'topic' | 'upload'>('topic');

    const getValidModel = () =>
        DEFAULT_MODEL;

    const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        try {
            toast.loading('Reading file...');
            const text = await extractTextFromFile(file);
            setUploadedText(text);
            setUploadedFileName(file.name);
            setSource('upload');
            toast.dismiss();
            toast.success(`Loaded: ${file.name}`);
        } catch (err) {
            console.error('Extraction error:', err);
            toast.dismiss();
            const msg = err instanceof Error ? err.message : 'Could not read file';
            toast.error(msg);
        }
    };

    const buildContent = () => {
        if (source === 'topic' && topicInput) return `Topic: ${topicInput}`;
        if (source === 'upload' && uploadedText) return uploadedText.slice(0, 3000);
        if (source === 'notes') {
            const selected = pages.filter((p) => selectedPageIds.includes(p.id));
            return selected.map((p) => `${p.title}:\n${p.content.replace(/<[^>]*>/g, '')}`).join('\n\n').slice(0, 3000);
        }
        return '';
    };

    const generateQuestionsHandler = async () => {
        if (!hasAnyApiKey()) { setShowApiConfig(true); return; }
        if (!incrementUsage()) { toast.error('Daily limit reached!'); return; }
        const content = buildContent();
        if (!content) { toast.error('Please provide content (topic, notes, or upload)'); return; }
        const model = getValidModel();
        if (!model) { toast.error('No API key configured'); return; }

        const typesList = selectedTypes.map((t) => {
            const found = QUESTION_TYPES.find((qt) => qt.id === t);
            return found ? `- ${found.label}` : '';
        }).join('\n');

        const prompt = `Generate exam questions for a student based on this content:
${content}

Generate the following types of questions:
${typesList}

Format clearly with question numbers. For each question type, provide 3-5 questions.
Make them exam-ready and appropriate for Indian board exams (CBSE/ICSE level).`;

        setLoading(true);
        const result = await callAI({ model, prompt });
        setLoading(false);
        if (result.error) { toast.error(result.error); return; }
        setGeneratedQuestions(result.content);
    };

    const analyzePaper = async () => {
        if (!uploadedText) { toast.error('Upload a question paper first'); return; }
        if (!hasAnyApiKey()) { setShowApiConfig(true); return; }
        if (!incrementUsage()) { toast.error('Daily limit reached!'); return; }
        const model = getValidModel();
        if (!model) return;

        const prompt = `Analyze this exam paper/question set and provide:
1. Topic frequency chart (which topics appear most)
2. Question type distribution
3. Important chapters (ranked by frequency)
4. Predicted important topics for next exam
5. Difficulty pattern analysis
6. Preparation strategy recommendations

Paper content:
${uploadedText.slice(0, 4000)}`;

        setAnalyzeLoading(true);
        const result = await callAI({ model, prompt });
        setAnalyzeLoading(false);
        if (result.error) { toast.error(result.error); return; }
        setPaperAnalysis(result.content);
    };

    const toggleType = (type: QuestionType) => {
        setSelectedTypes((prev) => prev.includes(type) ? prev.filter((t) => t !== type) : [...prev, type]);
    };

    return (
        <div style={{ height: '100%', overflowY: 'auto', padding: '24px' }}>
            <div style={{ maxWidth: 900, margin: '0 auto' }}>

                {/* Header */}
                <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} style={{ marginBottom: 28 }}>
                    <div style={{ fontSize: 13, color: 'var(--accent)', fontWeight: 600, letterSpacing: '0.06em', marginBottom: 6 }}>EXAM PREPARATION</div>
                    <h1 style={{ fontSize: 28, fontWeight: 800, marginBottom: 6 }}>
                        <span className="gradient-text">Generate Practice Questions</span>
                    </h1>
                    <p style={{ fontSize: 14, color: 'var(--text-secondary)' }}>
                        AI generates exam-ready questions from your notes, topics, or uploaded papers.
                    </p>
                </motion.div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20, marginBottom: 20 }}>
                    {/* Source selector */}
                    <div className="card" style={{ padding: 20 }}>
                        <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 12, color: 'var(--text-secondary)' }}>📥 Content Source</div>
                        <div style={{ display: 'flex', gap: 6, marginBottom: 16 }}>
                            {(['topic', 'notes', 'upload'] as const).map((s) => (
                                <button key={s} onClick={() => setSource(s)} style={{
                                    flex: 1, padding: '6px 8px', borderRadius: 8, fontSize: 12, fontWeight: 600, cursor: 'pointer',
                                    border: `1px solid ${source === s ? 'var(--accent)' : 'var(--border)'}`,
                                    background: source === s ? 'var(--accent-glow)' : 'transparent',
                                    color: source === s ? 'var(--accent)' : 'var(--text-muted)',
                                }}>
                                    {s === 'topic' ? '✏️ Topic' : s === 'notes' ? '📓 Notes' : '📄 Upload'}
                                </button>
                            ))}
                        </div>

                        {source === 'topic' && (
                            <input className="input" placeholder="e.g. Cell Division, French Revolution..."
                                value={topicInput} onChange={(e) => setTopicInput(e.target.value)} />
                        )}

                        {source === 'notes' && (
                            <div style={{ maxHeight: 200, overflowY: 'auto' }}>
                                {pages.length === 0 ? (
                                    <div style={{ color: 'var(--text-muted)', fontSize: 13 }}>No notes yet. Go to Notebook to create some!</div>
                                ) : (
                                    pages.map((p) => (
                                        <label key={p.id} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 0', cursor: 'pointer', fontSize: 13 }}>
                                            <input type="checkbox" checked={selectedPageIds.includes(p.id)}
                                                onChange={() => setSelectedPageIds((prev) => prev.includes(p.id) ? prev.filter((id) => id !== p.id) : [...prev, p.id])} />
                                            {p.title}
                                        </label>
                                    ))
                                )}
                            </div>
                        )}

                        {source === 'upload' && (
                            <div>
                                <label style={{ cursor: 'pointer', display: 'block' }}>
                                    <input type="file" accept=".pdf,.txt,.doc,.docx,.jpg,.jpeg,.png,.webp" style={{ display: 'none' }} onChange={handleFileUpload} />
                                    <div style={{
                                        border: '2px dashed var(--border)', borderRadius: 10, padding: 20, textAlign: 'center',
                                        color: 'var(--text-muted)', fontSize: 13, cursor: 'pointer',
                                        transition: 'border-color 0.2s',
                                    }}>
                                        <Upload size={20} style={{ marginBottom: 8 }} />
                                        <div>{uploadedFileName || 'Click to upload PDF, DOCX, or TXT'}</div>
                                    </div>
                                </label>
                                {uploadedText && (
                                    <div style={{ marginTop: 8, fontSize: 11, color: 'var(--success)' }}>
                                        ✓ {uploadedText.length} characters extracted
                                    </div>
                                )}
                            </div>
                        )}
                    </div>

                    {/* Question types */}
                    <div className="card" style={{ padding: 20 }}>
                        <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 12, color: 'var(--text-secondary)' }}>📋 Question Types</div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                            {QUESTION_TYPES.map((qt) => {
                                const selected = selectedTypes.includes(qt.id);
                                return (
                                    <label key={qt.id} style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer', padding: '6px 8px', borderRadius: 6, background: selected ? 'var(--accent-glow)' : 'transparent', transition: 'background 0.2s' }}>
                                        <input type="checkbox" checked={selected} onChange={() => toggleType(qt.id)} />
                                        <div>
                                            <div style={{ fontSize: 13, fontWeight: 600, color: selected ? 'var(--accent)' : 'var(--text-primary)' }}>{qt.label}</div>
                                            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{qt.description}</div>
                                        </div>
                                    </label>
                                );
                            })}
                        </div>
                    </div>
                </div>

                {/* Generate button */}
                <div style={{ display: 'flex', gap: 12, marginBottom: 24 }}>
                    <button className="btn-primary" style={{ flex: 1, gap: 8, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '12px' }}
                        onClick={generateQuestionsHandler} disabled={loading}>
                        {loading ? <RefreshCw size={16} /> : <Sparkles size={16} />}
                        {loading ? 'Generating Questions...' : 'Generate Exam Questions'}
                    </button>
                    {uploadedText && (
                        <button className="btn-ghost" style={{ gap: 8, display: 'flex', alignItems: 'center', padding: '12px 20px' }}
                            onClick={analyzePaper} disabled={analyzeLoading}>
                            <TrendingUp size={16} />
                            {analyzeLoading ? 'Analyzing...' : 'Analyze Paper Patterns'}
                        </button>
                    )}
                </div>

                {/* Generated questions */}
                {generatedQuestions && (
                    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="card" style={{ padding: 24, marginBottom: 20 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                            <div style={{ fontSize: 15, fontWeight: 700 }}>📝 Generated Questions</div>
                            <div style={{ display: 'flex', gap: 6 }}>
                                <button className="btn-ghost" style={{ fontSize: 11, gap: 4, display: 'flex', alignItems: 'center', padding: '4px 8px' }}
                                    onClick={async () => {
                                        const nb = notebooks[0];
                                        if (!nb) { toast.error('Create a notebook first'); return; }
                                        const p = await createPage(nb.id, nb.subjectId, 'Generated Exam Questions');
                                        await updatePage(p.id, { content: JSON.stringify({ type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: generatedQuestions }] }] }) });
                                        toast.success('Saved to Notebook!');
                                    }}>
                                    <BookOpen size={12} /> Save
                                </button>
                                <button className="btn-ghost" style={{ fontSize: 11, gap: 4, display: 'flex', alignItems: 'center', padding: '4px 8px' }}
                                    onClick={() => {
                                        const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([generatedQuestions], { type: 'text/plain' })); a.download = 'exam_questions.txt'; a.click(); toast.success('Downloaded!');
                                    }}>
                                    <Download size={12} /> TXT
                                </button>
                                <button className="btn-ghost" style={{ fontSize: 11, gap: 4, display: 'flex', alignItems: 'center', padding: '4px 8px' }}
                                    onClick={() => navigator.clipboard.writeText(generatedQuestions).then(() => toast.success('Copied!'))}>
                                    <Copy size={12} /> Copy
                                </button>
                            </div>
                        </div>
                        <div style={{ fontSize: 14, lineHeight: 2, whiteSpace: 'pre-wrap', color: 'var(--text-primary)' }}>
                            {generatedQuestions}
                        </div>
                    </motion.div>
                )}

                {/* Paper analysis */}
                {paperAnalysis && (
                    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}
                        style={{
                            background: 'linear-gradient(135deg, rgba(124,106,247,0.08), rgba(96,165,250,0.06))',
                            border: '1px solid rgba(124,106,247,0.25)', borderRadius: 16, padding: 24
                        }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                            <div style={{ fontSize: 15, fontWeight: 700 }}>📊 Paper Pattern Analysis</div>
                            <button className="btn-ghost" style={{ fontSize: 11, gap: 4, display: 'flex', alignItems: 'center', padding: '4px 8px' }}
                                onClick={() => navigator.clipboard.writeText(paperAnalysis).then(() => toast.success('Copied!'))}>
                                <Copy size={12} /> Copy
                            </button>
                        </div>
                        <div style={{ fontSize: 14, lineHeight: 2, whiteSpace: 'pre-wrap', color: 'var(--text-primary)' }}>
                            {paperAnalysis}
                        </div>
                    </motion.div>
                )}
            </div>
        </div>
    );
};
