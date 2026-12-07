import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Play, CheckCircle, XCircle, RotateCcw, Clock, Upload, RefreshCw } from 'lucide-react';
import { useNotebookStore } from '../stores/notebookStore';
import { useAppStore } from '../stores/appStore';
import { callAI, DEFAULT_MODEL } from '../lib/ai';
import { extractTextFromFile } from '../lib/parser';
import { db } from '../lib/db';
import toast from 'react-hot-toast';

interface QuizQuestion {
    question: string;
    options: string[];
    correctIndex: number;
    explanation: string;
    type: 'mcq';
}

type Difficulty = 'easy' | 'medium' | 'hard';
type QuizSource = 'topic' | 'notes' | 'upload';

const DIFFICULTIES: Difficulty[] = ['easy', 'medium', 'hard'];

const uid = () => Math.random().toString(36).slice(2) + Date.now().toString(36);

export const QuizPage: React.FC = () => {
    const { pages } = useNotebookStore();
    const { hasAnyApiKey, setShowApiConfig, incrementUsage } = useAppStore();

    const [quizSource, setQuizSource] = useState<QuizSource>('topic');
    const [topic, setTopic] = useState('');
    const [difficulty, setDifficulty] = useState<Difficulty>('medium');
    const [selectedPageIds, setSelectedPageIds] = useState<string[]>([]);
    const [uploadedText, setUploadedText] = useState('');
    const [questionCount, setQuestionCount] = useState(5);
    const [timedMode, setTimedMode] = useState(false);
    const [timePerQ, setTimePerQ] = useState(60); // seconds

    const [questions, setQuestions] = useState<QuizQuestion[]>([]);
    const [currentQIdx, setCurrentQIdx] = useState(0);
    const [selectedAnswer, setSelectedAnswer] = useState<number | null>(null);
    const [answers, setAnswers] = useState<(number | null)[]>([]);
    const [quizState, setQuizState] = useState<'setup' | 'playing' | 'results'>('setup');
    const [loading, setLoading] = useState(false);
    const [timeLeft, setTimeLeft] = useState(0);

    // Timer
    useEffect(() => {
        if (!timedMode || quizState !== 'playing') return;
        setTimeLeft(timePerQ);
        const interval = setInterval(() => {
            setTimeLeft((t) => {
                if (t <= 1) {
                    handleNext(true);
                    return timePerQ;
                }
                return t - 1;
            });
        }, 1000);
        return () => clearInterval(interval);
    }, [currentQIdx, quizState, timedMode]);

    const buildContent = () => {
        if (quizSource === 'topic') return topic;
        if (quizSource === 'upload') return uploadedText.slice(0, 3000);
        const selected = pages.filter((p) => selectedPageIds.includes(p.id));
        return selected.map((p) => `${p.title}:\n${p.content.replace(/<[^>]*>/g, '')}`).join('\n\n').slice(0, 3000);
    };

    const generateQuiz = async () => {
        if (!hasAnyApiKey()) { setShowApiConfig(true); return; }
        if (!incrementUsage()) { toast.error('Daily limit reached!'); return; }
        const content = buildContent();
        if (!content.trim()) { toast.error('Provide a topic or select content'); return; }

        const prompt = `Create a ${difficulty} difficulty quiz with exactly ${questionCount} MCQ questions about: "${content.slice(0, 500)}"
 
For EACH question, respond in this EXACT JSON format (array of objects):
[
  {
    "question": "Question text here?",
    "options": ["Option A", "Option B", "Option C", "Option D"],
    "correctIndex": 0,
    "explanation": "Brief explanation of the correct answer"
  }
]
 
Rules:
- ${difficulty === 'easy' ? 'Use basic recall questions' : difficulty === 'medium' ? 'Mix understanding and application questions' : 'Use analysis, evaluation, and synthesis questions'}
- Options should be plausible but only one correct
- Keep explanations concise (1-2 sentences)
- Return ONLY the JSON array, no other text`;

        setLoading(true);
        const result = await callAI({ model: DEFAULT_MODEL, prompt, mode: 'detailed' });
        setLoading(false);

        if (result.error) { toast.error(result.error); return; }

        try {
            // More robust JSON extraction
            const rawContent = result.content.trim();
            const firstBracket = rawContent.indexOf('[');
            const lastBracket = rawContent.lastIndexOf(']');

            if (firstBracket === -1 || lastBracket === -1) {
                throw new Error('No JSON array found in response');
            }

            const jsonStr = rawContent.slice(firstBracket, lastBracket + 1);
            const parsed = JSON.parse(jsonStr) as QuizQuestion[];

            if (!Array.isArray(parsed) || parsed.length === 0) throw new Error('Invalid quiz format');
            setQuestions(parsed.slice(0, questionCount));
            setAnswers(new Array(parsed.slice(0, questionCount).length).fill(null));
            setCurrentQIdx(0);
            setSelectedAnswer(null);
            setQuizState('playing');
            if (timedMode) setTimeLeft(timePerQ);
        } catch (e) {
            console.error('Quiz parse error:', e);
            toast.error('Could not generate quiz. Please try again.');
        }
    };

    const handleAnswer = (idx: number) => {
        if (selectedAnswer !== null) return;
        setSelectedAnswer(idx);
        const newAnswers = [...answers];
        newAnswers[currentQIdx] = idx;
        setAnswers(newAnswers);
    };

    const handleNext = (autoSkip = false) => {
        if (autoSkip && selectedAnswer === null) {
            const newAnswers = [...answers];
            newAnswers[currentQIdx] = -1; // skipped
            setAnswers(newAnswers);
        }
        setSelectedAnswer(null);
        if (currentQIdx < questions.length - 1) {
            setCurrentQIdx((i) => i + 1);
            if (timedMode) setTimeLeft(timePerQ);
        } else {
            finishQuiz();
        }
    };

    const finishQuiz = async () => {
        const score = answers.filter((a, i) => a === questions[i]?.correctIndex).length;
        setQuizState('results');

        // Save to DB
        try {
            await db.quizResults.add({
                id: uid(),
                topic: buildContent().slice(0, 50),
                score,
                total: questions.length,
                weakTopics: [],
                createdAt: Date.now(),
            });
        } catch { /* ignore */ }
    };

    const resetQuiz = () => {
        setQuizState('setup');
        setQuestions([]);
        setAnswers([]);
        setCurrentQIdx(0);
        setSelectedAnswer(null);
    };

    const score = answers.filter((a, i) => a === questions[i]?.correctIndex).length;
    const percentage = Math.round((score / questions.length) * 100);

    const replayQuiz = () => {
        setAnswers(new Array(questions.length).fill(null));
        setCurrentQIdx(0);
        setSelectedAnswer(null);
        setQuizState('playing');
        if (timedMode) setTimeLeft(timePerQ);
    };

    if (quizState === 'setup') {
        return (
            <div style={{ height: '100%', overflowY: 'auto', padding: 24 }}>
                <div style={{ maxWidth: 700, margin: '0 auto' }}>
                    <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} style={{ marginBottom: 28 }}>
                        <div style={{ fontSize: 13, color: 'var(--accent)', fontWeight: 600, letterSpacing: '0.06em', marginBottom: 6 }}>QUIZ GENERATOR</div>
                        <h1 style={{ fontSize: 28, fontWeight: 800, marginBottom: 6 }}>
                            <span className="gradient-text">Test Your Knowledge</span>
                        </h1>
                        <p style={{ fontSize: 14, color: 'var(--text-secondary)' }}>AI generates personalized quizzes from any topic — with instant feedback and explanations.</p>
                    </motion.div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>
                        {/* Source */}
                        <div className="card" style={{ padding: 20 }}>
                            <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 12, color: 'var(--text-secondary)' }}>📥 Quiz Source</div>
                            <div style={{ display: 'flex', gap: 6, marginBottom: 14 }}>
                                {(['topic', 'notes', 'upload'] as const).map((s) => (
                                    <button key={s} onClick={() => setQuizSource(s)} style={{
                                        flex: 1, padding: '5px 4px', borderRadius: 6, fontSize: 11, fontWeight: 600, cursor: 'pointer',
                                        border: `1px solid ${quizSource === s ? 'var(--accent)' : 'var(--border)'}`,
                                        background: quizSource === s ? 'var(--accent-glow)' : 'transparent',
                                        color: quizSource === s ? 'var(--accent)' : 'var(--text-muted)',
                                    }}>
                                        {s === 'topic' ? '✏️ Topic' : s === 'notes' ? '📓 Notes' : '📄 Upload'}
                                    </button>
                                ))}
                            </div>
                            {quizSource === 'topic' && (
                                <input className="input" placeholder="e.g. World War II, Quadratic Equations..." value={topic}
                                    onChange={(e) => setTopic(e.target.value)} />
                            )}
                            {quizSource === 'notes' && pages.slice(0, 8).map((p) => (
                                <label key={p.id} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '4px 0', cursor: 'pointer', fontSize: 12 }}>
                                    <input type="checkbox" checked={selectedPageIds.includes(p.id)}
                                        onChange={() => setSelectedPageIds((prev) => prev.includes(p.id) ? prev.filter((id) => id !== p.id) : [...prev, p.id])} />
                                    {p.title}
                                </label>
                            ))}
                            {quizSource === 'upload' && (
                                <label style={{ cursor: 'pointer', display: 'block' }}>
                                    <input type="file" accept=".pdf,.txt,.doc,.docx,.jpg,.jpeg,.png,.webp" style={{ display: 'none' }} onChange={async (e) => {
                                        const file = e.target.files?.[0]; if (!file) return;
                                        try {
                                            toast.loading('Reading file...');
                                            const text = await extractTextFromFile(file);
                                            setUploadedText(text);
                                            toast.dismiss();
                                            toast.success(`Loaded: ${file.name}`);
                                        } catch (err) {
                                            console.error('Extraction error:', err);
                                            toast.dismiss();
                                            toast.error(err instanceof Error ? err.message : 'Could not read file');
                                        }
                                    }} />
                                    <div style={{ border: '2px dashed var(--border)', borderRadius: 10, padding: 20, textAlign: 'center', color: 'var(--text-muted)', fontSize: 13 }}>
                                        <Upload size={20} style={{ marginBottom: 8 }} />
                                        <div>{uploadedText ? `✓ ${uploadedText.length} chars` : 'Click to upload'}</div>
                                    </div>
                                </label>
                            )}
                        </div>

                        {/* Settings */}
                        <div className="card" style={{ padding: 20 }}>
                            <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 16, color: 'var(--text-secondary)' }}>⚙️ Quiz Settings</div>

                            <div style={{ marginBottom: 14 }}>
                                <label style={{ fontSize: 12, color: 'var(--text-muted)', display: 'block', marginBottom: 6 }}>Difficulty</label>
                                <div style={{ display: 'flex', gap: 6 }}>
                                    {DIFFICULTIES.map((d) => (
                                        <button key={d} onClick={() => setDifficulty(d)} style={{
                                            flex: 1, padding: '6px 4px', borderRadius: 6, fontSize: 12, fontWeight: 600, cursor: 'pointer',
                                            border: `1px solid ${difficulty === d ? 'var(--accent)' : 'var(--border)'}`,
                                            background: difficulty === d ? 'var(--accent-glow)' : 'transparent',
                                            color: difficulty === d ? 'var(--accent)' : 'var(--text-muted)',
                                        }}>
                                            {d === 'easy' ? '🟢 Easy' : d === 'medium' ? '🟡 Medium' : '🔴 Hard'}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div style={{ marginBottom: 14 }}>
                                <label style={{ fontSize: 12, color: 'var(--text-muted)', display: 'block', marginBottom: 6 }}>
                                    Number of Questions: {questionCount}
                                </label>
                                <input type="range" min={3} max={15} value={questionCount}
                                    onChange={(e) => setQuestionCount(Number(e.target.value))}
                                    style={{ width: '100%', accentColor: 'var(--accent)' }} />
                            </div>

                            <div style={{ marginBottom: 14 }}>
                                <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontSize: 13 }}>
                                    <input type="checkbox" checked={timedMode} onChange={(e) => setTimedMode(e.target.checked)} />
                                    <Clock size={14} /> Timed Mode
                                </label>
                                {timedMode && (
                                    <div style={{ marginTop: 8 }}>
                                        <label style={{ fontSize: 12, color: 'var(--text-muted)', display: 'block', marginBottom: 4 }}>
                                            {timePerQ}s per question
                                        </label>
                                        <input type="range" min={15} max={120} step={15} value={timePerQ}
                                            onChange={(e) => setTimePerQ(Number(e.target.value))}
                                            style={{ width: '100%', accentColor: 'var(--accent)' }} />
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>

                    <button className="btn-primary" style={{ width: '100%', marginTop: 20, padding: '14px', fontSize: 15, gap: 8, display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                        onClick={generateQuiz} disabled={loading}>
                        {loading ? <><RefreshCw size={16} /> Generating Quiz...</> : <><Play size={16} /> Start Quiz</>}
                    </button>
                </div>
            </div>
        );
    }

    if (quizState === 'results') {
        return (
            <div style={{ height: '100%', overflowY: 'auto', padding: 24, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }}
                    style={{ maxWidth: 600, width: '100%', textAlign: 'center' }}>
                    <div style={{ fontSize: 64, marginBottom: 16 }}>
                        {percentage >= 80 ? '🏆' : percentage >= 60 ? '🎯' : '📚'}
                    </div>
                    <div style={{ fontSize: 24, fontWeight: 800, marginBottom: 4 }}>
                        {percentage >= 80 ? 'Excellent!' : percentage >= 60 ? 'Good Job!' : 'Keep Practicing!'}
                    </div>
                    <div className="gradient-text" style={{ fontSize: 48, fontWeight: 900, marginBottom: 4 }}>
                        {percentage}%
                    </div>
                    <div style={{ fontSize: 16, color: 'var(--text-secondary)', marginBottom: 28 }}>
                        {score} out of {questions.length} correct
                    </div>

                    {/* Question review */}
                    <div style={{ textAlign: 'left', marginBottom: 28 }}>
                        {questions.map((q, i) => {
                            const isCorrect = answers[i] === q.correctIndex;
                            return (
                                <div key={i} className="card" style={{ padding: 16, marginBottom: 10 }}>
                                    <div style={{ display: 'flex', gap: 8, alignItems: 'flex-start', marginBottom: 6 }}>
                                        {isCorrect ? <CheckCircle size={16} color="var(--success)" style={{ flexShrink: 0, marginTop: 2 }} /> : <XCircle size={16} color="var(--danger)" style={{ flexShrink: 0, marginTop: 2 }} />}
                                        <div style={{ fontSize: 13, fontWeight: 600 }}>Q{i + 1}: {q.question}</div>
                                    </div>
                                    {!isCorrect && (
                                        <div style={{ paddingLeft: 24, fontSize: 12, color: 'var(--text-muted)' }}>
                                            Correct: <span style={{ color: 'var(--success)', fontWeight: 600 }}>{q.options[q.correctIndex]}</span>
                                        </div>
                                    )}
                                    <div style={{ paddingLeft: 24, fontSize: 12, color: 'var(--text-secondary)', marginTop: 4 }}>
                                        💡 {q.explanation}
                                    </div>
                                </div>
                            );
                        })}
                    </div>

                    <div style={{ display: 'flex', gap: 12, justifyContent: 'center' }}>
                        <button className="btn-ghost" style={{ gap: 8, display: 'inline-flex', alignItems: 'center', padding: '12px 24px', border: '1px solid var(--border)' }} onClick={replayQuiz}>
                            <RotateCcw size={14} /> Replay Quiz
                        </button>
                        <button className="btn-primary" style={{ gap: 8, display: 'inline-flex', alignItems: 'center', padding: '12px 24px' }} onClick={resetQuiz}>
                            <RefreshCw size={14} /> New Quiz
                        </button>
                    </div>
                </motion.div>
            </div>
        );
    }

    // Playing state
    const current = questions[currentQIdx];
    const progress = ((currentQIdx) / questions.length) * 100;

    return (
        <div style={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
            <div style={{ maxWidth: 640, width: '100%' }}>
                {/* Progress bar */}
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 24 }}>
                    <div className="progress-bar" style={{ flex: 1 }}>
                        <div className="progress-fill" style={{ width: `${progress}%` }} />
                    </div>
                    <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>{currentQIdx + 1}/{questions.length}</span>
                    {timedMode && (
                        <span style={{ fontSize: 13, fontWeight: 600, color: timeLeft < 10 ? 'var(--danger)' : 'var(--text-primary)' }}>
                            <Clock size={13} style={{ display: 'inline', marginRight: 4 }} />{timeLeft}s
                        </span>
                    )}
                </div>

                <AnimatePresence mode="wait">
                    <motion.div
                        key={currentQIdx}
                        initial={{ opacity: 0, x: 20 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: -20 }}
                    >
                        <div className="card" style={{ padding: 28, marginBottom: 20 }}>
                            <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 10, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                                Question {currentQIdx + 1} · {difficulty}
                            </div>
                            <div style={{ fontSize: 17, fontWeight: 600, lineHeight: 1.6, marginBottom: 20 }}>{current.question}</div>

                            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                                {current.options.map((opt, i) => {
                                    let cls = 'quiz-option';
                                    if (selectedAnswer !== null) {
                                        if (i === current.correctIndex) cls += ' correct';
                                        else if (i === selectedAnswer && i !== current.correctIndex) cls += ' wrong';
                                    } else if (selectedAnswer === i) {
                                        cls += ' selected';
                                    }
                                    return (
                                        <button key={i} className={cls} onClick={() => handleAnswer(i)}>
                                            <span style={{ marginRight: 8, fontWeight: 700, opacity: 0.5 }}>{String.fromCharCode(65 + i)}.</span>
                                            {opt}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>

                        {selectedAnswer !== null && (
                            <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
                                style={{
                                    background: selectedAnswer === current.correctIndex ? 'rgba(52,211,153,0.08)' : 'rgba(248,113,113,0.08)',
                                    border: `1px solid ${selectedAnswer === current.correctIndex ? 'rgba(52,211,153,0.3)' : 'rgba(248,113,113,0.3)'}`,
                                    borderRadius: 12, padding: 16, marginBottom: 16
                                }}>
                                <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 4, color: selectedAnswer === current.correctIndex ? 'var(--success)' : 'var(--danger)' }}>
                                    {selectedAnswer === current.correctIndex ? '✓ Correct!' : '✗ Incorrect'}
                                </div>
                                <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>💡 {current.explanation}</div>
                            </motion.div>
                        )}

                        <button
                            className="btn-primary"
                            style={{ width: '100%', padding: '12px' }}
                            onClick={() => handleNext()}
                            disabled={selectedAnswer === null && !timedMode}
                        >
                            {currentQIdx < questions.length - 1 ? 'Next Question →' : 'Finish Quiz'}
                        </button>
                    </motion.div>
                </AnimatePresence>
            </div>
        </div>
    );
};
