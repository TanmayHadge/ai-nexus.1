import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, GraduationCap, PlayCircle, Loader2, Save, Download, FileText, Check, LayoutTemplate, Workflow, Brain } from 'lucide-react';
import { db } from '../../lib/db';
import type { Page, Lecture } from '../../lib/db';
import toast from 'react-hot-toast';
import {
    type LectureConfig, type LectureOutline, type LectureLesson, type LectureSlide, type LectureDiagram, type LectureQuiz,
    estimateLectureCost, generateLectureOutline, generateLectureLessons, generateLectureSlides, generateLectureDiagrams, generateLectureQuiz, generateLectureFlashcards
} from '../../lib/lectureService';

interface LectureGenModalProps {
    isOpen: boolean;
    onClose: () => void;
    page: Page;
}

export const LectureGenModal: React.FC<LectureGenModalProps> = ({ isOpen, onClose, page }) => {
    const [step, setStep] = useState<'config' | 'outline' | 'generating' | 'preview'>('config');

    // Config State
    const [audience, setAudience] = useState('High School Level');
    const [duration, setDuration] = useState(15);
    const [included, setIncluded] = useState({
        lesson: true,
        slides: true,
        diagrams: true,
        flashcards: true,
        quiz: true
    });
    const est = estimateLectureCost({
        topic: page.title || 'Untitled',
        audience,
        durationMinutes: duration,
        included,
        sourceText: page.content
    });

    // Pipeline State
    const [progressTask, setProgressTask] = useState('');
    const [outline, setOutline] = useState<LectureOutline | null>(null);
    const [lessons, setLessons] = useState<LectureLesson[]>([]);
    const [slides, setSlides] = useState<LectureSlide[]>([]);
    const [diagrams, setDiagrams] = useState<LectureDiagram[]>([]);
    const [quiz, setQuiz] = useState<LectureQuiz[]>([]);
    const [flashcards, setFlashcards] = useState<any[]>([]);

    // Preview State
    const [activeTab, setActiveTab] = useState<'outline' | 'lesson' | 'slides' | 'diagrams' | 'quiz'>('outline');

    const handleGenerateOutline = async () => {
        setStep('generating');
        setProgressTask('Analyzing topic and structuring course syllabus...');

        try {
            const config: LectureConfig = {
                topic: page.title || 'Untitled',
                audience,
                durationMinutes: duration,
                included,
                sourceText: page.content
            };

            const generatedOutline = await generateLectureOutline(config);
            setOutline(generatedOutline);
            setStep('outline'); // Paused for user review
        } catch (e: any) {
            toast.error("Outline generation failed: " + e.message);
            setStep('config');
        }
    };

    const handleRunPipeline = async () => {
        if (!outline) return;
        setStep('generating');

        const config: LectureConfig = {
            topic: page.title || 'Untitled',
            audience,
            durationMinutes: duration,
            included,
            sourceText: page.content
        };

        try {
            if (included.lesson) {
                setProgressTask('Expanding modules into detailed lesson notes...');
                setLessons(await generateLectureLessons(config, outline));
            }
            if (included.slides) {
                setProgressTask('Condensing lessons into slide presentations...');
                // we technically need lessons generated to generate slides well, so await above.
                setSlides(await generateLectureSlides(lessons));
            }
            if (included.diagrams) {
                setProgressTask('Drawing Mermaid.js diagrams for complex concepts...');
                setDiagrams(await generateLectureDiagrams(outline));
            }
            if (included.quiz) {
                setProgressTask('Constructing assessment quizzes...');
                setQuiz(await generateLectureQuiz(config));
            }
            if (included.flashcards) {
                setProgressTask('Extracting targeted flashcards for SRS review...');
                setFlashcards(await generateLectureFlashcards(config));
            }

            setProgressTask('Compiling course material...');
            setStep('preview');
        } catch (e: any) {
            toast.error("Pipeline failed midway: " + e.message);
            // Even if it failed midway, whatever finished can be previewed
            setStep('preview');
        }
    };

    const handleSaveLecture = async () => {
        try {
            // @ts-ignore - lectures exists on db dynamically
            await db.lectures.add({
                id: crypto.randomUUID(),
                pageId: page.id,
                topic: page.title || 'Untitled',
                audience,
                durationMinutes: duration,
                includedItems: Object.entries(included).filter(([_, v]) => v).map(([k, _]) => k),
                status: 'completed',
                outline: JSON.stringify(outline),
                lessons,
                slides,
                diagrams,
                flashcards,
                quizzes: quiz,
                createdAt: Date.now(),
                updatedAt: Date.now()
            });
            toast.success("Full lecture mini-course saved!");
            onClose();
        } catch (e: any) {
            toast.error("Failed to save lecture setup: " + e.message);
        }
    };

    if (!isOpen) return null;

    return (
        <AnimatePresence>
            <div style={{
                position: 'fixed', inset: 0, zIndex: 99999,
                background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(8px)',
                display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20
            }}>
                <motion.div
                    initial={{ opacity: 0, scale: 0.95, y: 10 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.95, y: 10 }}
                    className="card"
                    style={{
                        width: '100%', maxWidth: step === 'preview' ? 1000 : 500,
                        height: step === 'preview' ? '90vh' : 'auto', maxHeight: '90vh',
                        display: 'flex', flexDirection: 'column',
                        overflow: 'hidden', padding: 0
                    }}
                >
                    {/* Header */}
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '20px 24px', borderBottom: '1px solid var(--border)' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                            <div style={{ width: 32, height: 32, borderRadius: 8, background: 'linear-gradient(135deg, #10b981, #059669)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                <GraduationCap size={18} />
                            </div>
                            <h2 style={{ fontSize: 18, fontWeight: 700, margin: 0 }}>Lecture Mode Generator</h2>
                        </div>
                        <button className="btn-icon" onClick={onClose}><X size={20} /></button>
                    </div>

                    {/* Content area */}
                    <div style={{ padding: 24, overflowY: 'auto', flex: 1, background: 'var(--bg-primary)' }}>

                        {step === 'config' && (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
                                <div>
                                    <h3 style={{ fontSize: 16, fontWeight: 600, marginBottom: 12 }}>Target Audience</h3>
                                    <select className="input" value={audience} onChange={e => setAudience(e.target.value)} style={{ width: '100%', padding: 12 }}>
                                        <option value="Middle School">Middle School</option>
                                        <option value="High School Level">High School Level</option>
                                        <option value="College / University">College / University</option>
                                        <option value="Professional / Expert">Professional / Expert</option>
                                        <option value="5-Year-Old (ELI5)">5-Year-Old (ELI5)</option>
                                    </select>
                                </div>

                                <div>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 12 }}>
                                        <h3 style={{ fontSize: 16, fontWeight: 600 }}>Target Duration</h3>
                                        <div style={{ color: 'var(--accent)', fontWeight: 600 }}>{duration} mins</div>
                                    </div>
                                    <input
                                        type="range" min="10" max="90" step="5"
                                        value={duration} onChange={e => setDuration(Number(e.target.value))}
                                        style={{ width: '100%', accentColor: 'var(--accent)' }}
                                    />
                                </div>

                                <div>
                                    <h3 style={{ fontSize: 16, fontWeight: 600, marginBottom: 12 }}>Generate Components</h3>
                                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                                        {Object.entries(included).map(([key, val]) => (
                                            <label key={key} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: 12, border: '1px solid var(--border)', borderRadius: 8, cursor: 'pointer', background: val ? 'var(--bg-hover)' : 'transparent' }}>
                                                <input
                                                    type="checkbox"
                                                    checked={val}
                                                    onChange={e => setIncluded(prev => ({ ...prev, [key]: e.target.checked }))}
                                                />
                                                <span style={{ textTransform: 'capitalize', fontSize: 14 }}>{key}</span>
                                            </label>
                                        ))}
                                    </div>
                                </div>

                                <div style={{ background: 'var(--bg-secondary)', padding: 16, borderRadius: 8, border: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                    <div>
                                        <div style={{ fontSize: 12, color: 'var(--text-secondary)', textTransform: 'uppercase', fontWeight: 600, letterSpacing: 0.5, marginBottom: 4 }}>Estimated Cost</div>
                                        <div style={{ fontSize: 18, fontWeight: 700, color: 'var(--text-primary)' }}>{est.tokens.toLocaleString()} tokens</div>
                                    </div>
                                    <div style={{ fontSize: 24, fontWeight: 800, color: 'var(--text-secondary)' }}>~{est.dollars}</div>
                                </div>

                                <button className="btn-primary" onClick={handleGenerateOutline} style={{ padding: 16, fontSize: 15, display: 'flex', justifyContent: 'center' }}>
                                    <PlayCircle size={18} style={{ marginRight: 8 }} /> Start Outline Phase
                                </button>
                            </div>
                        )}

                        {step === 'generating' && (
                            <div style={{ textAlign: 'center', padding: '40px 0', color: 'var(--text-secondary)' }}>
                                <Loader2 size={40} className="spinner" style={{ margin: '0 auto 16px', color: 'var(--accent)' }} />
                                <div style={{ fontSize: 18, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 8 }}>AI Pipeline Running</div>
                                <div style={{ fontSize: 14 }}>{progressTask}</div>
                            </div>
                        )}

                        {step === 'outline' && outline && (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
                                <div style={{ background: 'rgba(16, 185, 129, 0.1)', color: '#10b981', padding: '12px 16px', borderRadius: 8, display: 'flex', alignItems: 'center', gap: 10, fontSize: 14, fontWeight: 600 }}>
                                    <Check size={18} /> Course Outline Designed Successfully
                                </div>
                                <div>
                                    <h3 style={{ fontSize: 24, fontWeight: 800, marginBottom: 8 }}>{outline.title}</h3>
                                    <div style={{ fontSize: 14, color: 'var(--text-secondary)', marginBottom: 20 }}>Please review the generated module structure before the AI expands the full content.</div>

                                    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                                        {outline.modules.map((m, i) => (
                                            <div key={i} style={{ border: '1px solid var(--border)', padding: 16, borderRadius: 12, background: 'var(--bg-card)' }}>
                                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                                                    <h4 style={{ fontSize: 16, fontWeight: 700, margin: 0 }}>Module {i + 1}: {m.title}</h4>
                                                    <span style={{ fontSize: 12, color: 'var(--text-secondary)', background: 'var(--bg-secondary)', padding: '2px 8px', borderRadius: 4 }}>~{m.estimatedMinutes} mins</span>
                                                </div>
                                                <ul style={{ paddingLeft: 20, margin: 0, fontSize: 14, color: 'var(--text-secondary)' }}>
                                                    {m.subtopics.map((t, j) => <li key={j} style={{ marginBottom: 4 }}>{t}</li>)}
                                                </ul>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                                <div style={{ display: 'flex', gap: 12, marginTop: 10 }}>
                                    <button className="btn-ghost" onClick={() => setStep('config')} style={{ flex: 1, padding: 14 }}>Discard</button>
                                    <button className="btn-primary" onClick={handleRunPipeline} style={{ flex: 2, padding: 14, display: 'flex', justifyContent: 'center' }}>
                                        <PlayCircle size={18} style={{ marginRight: 8 }} /> Approve & Generate Full Course
                                    </button>
                                </div>
                            </div>
                        )}

                        {step === 'preview' && (
                            <div style={{ display: 'flex', height: '100%', gap: 24 }}>
                                {/* Sidebar Tabs */}
                                <div style={{ width: 200, display: 'flex', flexDirection: 'column', gap: 8, borderRight: '1px solid var(--border)', paddingRight: 24 }}>
                                    {[
                                        { id: 'outline', label: 'Outline', icon: <LayoutTemplate size={16} /> },
                                        { id: 'lesson', label: 'Lessons', icon: <FileText size={16} />, disabled: !included.lesson },
                                        { id: 'slides', label: 'Slides', icon: <PlayCircle size={16} />, disabled: !included.slides },
                                        { id: 'diagrams', label: 'Diagrams', icon: <Workflow size={16} />, disabled: !included.diagrams },
                                        { id: 'quiz', label: 'Quiz', icon: <Brain size={16} />, disabled: !included.quiz },
                                    ].map(t => (
                                        <button
                                            key={t.id}
                                            className={`sidebar-item ${activeTab === t.id ? 'active' : ''}`}
                                            style={{ opacity: t.disabled ? 0.3 : 1, cursor: t.disabled ? 'not-allowed' : 'pointer', padding: '10px 12px' }}
                                            onClick={() => !t.disabled && setActiveTab(t.id as any)}
                                        >
                                            {t.icon} <span style={{ fontSize: 14, fontWeight: 500 }}>{t.label}</span>
                                        </button>
                                    ))}
                                </div>

                                {/* Main Content View */}
                                <div style={{ flex: 1, overflowY: 'auto', paddingRight: 10 }}>
                                    {activeTab === 'outline' && outline && (
                                        <div>
                                            <h3 style={{ fontSize: 24, fontWeight: 800, marginBottom: 20 }}>{outline.title}</h3>
                                            {outline.modules.map((m, i) => (
                                                <div key={i} style={{ marginBottom: 24, padding: 16, background: 'var(--bg-card)', borderRadius: 12, border: '1px solid var(--border)' }}>
                                                    <h4 style={{ fontSize: 18, fontWeight: 600, borderBottom: '1px solid var(--border)', paddingBottom: 8, marginBottom: 12 }}>{m.title}</h4>
                                                    <div style={{ fontSize: 14, fontStyle: 'italic', color: 'var(--text-secondary)', marginBottom: 8 }}>Objectives: {m.objectives.join(', ')}</div>
                                                    <ul style={{ paddingLeft: 20, margin: 0, fontSize: 14 }}>
                                                        {m.subtopics.map((t, j) => <li key={j} style={{ marginBottom: 4 }}>{t}</li>)}
                                                    </ul>
                                                </div>
                                            ))}
                                        </div>
                                    )}

                                    {activeTab === 'lesson' && lessons.length > 0 && (
                                        <div style={{ display: 'flex', flexDirection: 'column', gap: 32 }}>
                                            {lessons.map((l, i) => (
                                                <div key={i} style={{ borderBottom: '2px dashed var(--border)', paddingBottom: 24 }}>
                                                    <h3 style={{ fontSize: 22, fontWeight: 800, marginBottom: 16 }}>{l.moduleTitle}</h3>
                                                    <div style={{ whiteSpace: 'pre-wrap', fontSize: 15, lineHeight: 1.6, marginBottom: 20, color: 'var(--text-primary)' }}>
                                                        {l.content}
                                                    </div>
                                                    <div style={{ background: 'rgba(245, 158, 11, 0.05)', borderLeft: '4px solid #f59e0b', padding: 16, borderRadius: '0 8px 8px 0' }}>
                                                        <div style={{ fontSize: 12, textTransform: 'uppercase', color: '#f59e0b', fontWeight: 800, marginBottom: 8 }}>Speaker Notes</div>
                                                        <div style={{ fontSize: 14, whiteSpace: 'pre-wrap' }}>{l.speakerNotes}</div>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    )}

                                    {activeTab === 'slides' && slides.length > 0 && (
                                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(350px, 1fr))', gap: 20 }}>
                                            {slides.map((s, i) => (
                                                <div key={i} style={{ aspectRatio: '16/9', background: 'var(--bg-secondary)', border: '1px solid var(--border)', borderRadius: 12, padding: 24, display: 'flex', flexDirection: 'column' }}>
                                                    <h4 style={{ fontSize: 20, fontWeight: 800, marginBottom: 16, borderBottom: '1px solid var(--border)', paddingBottom: 12 }}>{s.title}</h4>
                                                    <ul style={{ paddingLeft: 20, margin: 0, fontSize: 14, color: 'var(--text-secondary)', flex: 1 }}>
                                                        {s.bullets.map((b, j) => <li key={j} style={{ marginBottom: 8 }}>{b}</li>)}
                                                    </ul>
                                                    {s.imagePrompt && (
                                                        <div style={{ fontSize: 11, color: 'var(--accent)', marginTop: 12, background: 'rgba(124,106,247,0.1)', padding: '6px 10px', borderRadius: 6 }}>
                                                            🖼️ Visual: {s.imagePrompt}
                                                        </div>
                                                    )}
                                                </div>
                                            ))}
                                        </div>
                                    )}

                                    {activeTab === 'diagrams' && diagrams.length > 0 && (
                                        <div style={{ display: 'flex', flexDirection: 'column', gap: 32 }}>
                                            {diagrams.map((d, i) => (
                                                <div key={i} style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 12, padding: 20 }}>
                                                    <h4 style={{ fontSize: 16, fontWeight: 600, marginBottom: 12 }}>{d.moduleTitle}</h4>
                                                    <div style={{ padding: 20, background: 'var(--bg-primary)', overflowX: 'auto', fontFamily: 'monospace', fontSize: 13, color: 'var(--text-secondary)', borderRadius: 6 }}>
                                                        <pre style={{ margin: 0 }}>{d.mermaidCode}</pre>
                                                    </div>
                                                    <div style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 12, fontStyle: 'italic', textAlign: 'center' }}>{d.caption}</div>
                                                </div>
                                            ))}
                                        </div>
                                    )}

                                    {activeTab === 'quiz' && quiz.length > 0 && (
                                        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
                                            {quiz.map((q, i) => (
                                                <div key={i} style={{ border: '1px solid var(--border)', padding: 20, borderRadius: 12, background: 'var(--bg-card)' }}>
                                                    <h4 style={{ fontSize: 16, fontWeight: 600, marginBottom: 16 }}>{i + 1}. {q.question}</h4>
                                                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 16 }}>
                                                        {q.options.map((opt, j) => (
                                                            <div key={j} style={{ padding: '10px 14px', background: opt === q.correctAnswer ? 'rgba(16, 185, 129, 0.1)' : 'var(--bg-secondary)', border: `1px solid ${opt === q.correctAnswer ? '#10b981' : 'var(--border)'}`, borderRadius: 8, fontSize: 14 }}>
                                                                {opt}
                                                            </div>
                                                        ))}
                                                    </div>
                                                    <div style={{ fontSize: 13, color: 'var(--text-secondary)', padding: 12, background: 'var(--bg-primary)', borderRadius: 8 }}>
                                                        <strong>Explanation:</strong> {q.explanation}
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    )}

                                </div>
                            </div>
                        )}

                    </div>

                    {/* Footer Actions (Preview Only) */}
                    {step === 'preview' && (
                        <div style={{ padding: '16px 24px', borderTop: '1px solid var(--border)', background: 'var(--bg-secondary)', display: 'flex', justifyContent: 'space-between' }}>
                            <div style={{ fontSize: 13, color: 'var(--text-muted)', display: 'flex', alignItems: 'center' }}>
                                Lecture generation completed.
                            </div>
                            <div style={{ display: 'flex', gap: 12 }}>
                                <button className="btn-ghost" onClick={() => alert('PDF export coming soon!')}>
                                    <Download size={16} style={{ marginRight: 8 }} /> Export All
                                </button>
                                <button className="btn-primary" onClick={handleSaveLecture}>
                                    <Save size={16} style={{ marginRight: 8 }} /> Save to Library
                                </button>
                            </div>
                        </div>
                    )}
                </motion.div>
            </div>
        </AnimatePresence>
    );
};
