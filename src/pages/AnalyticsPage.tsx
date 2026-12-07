import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { TrendingUp, BookOpen, Clock, Award, Globe, Eye, ExternalLink } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, LineChart, Line } from 'recharts';
import { db } from '../lib/db';
import { useNotebookStore } from '../stores/notebookStore';

interface Stats {
    totalPages: number;
    totalSubjects: number;
    totalStudyTime: number; // total seconds
    quizResults: Array<{ topic: string; score: number; total: number; createdAt: number }>;
    weeklyActivity: Array<{ day: string; pages: number; quizzes: number; studyTime: number }>;
}

const COLORS = ['#7c6af7', '#60a5fa', '#34d399', '#f59e0b', '#f87171', '#d946ef'];

const StatCard: React.FC<{ icon: React.ReactNode; label: string; value: string | number; sublabel?: string; color?: string }> = ({ icon, label, value, sublabel, color }) => (
    <motion.div className="card" style={{ padding: 20 }} whileHover={{ scale: 1.02 }} transition={{ type: 'spring', stiffness: 400 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{
                width: 44, height: 44, borderRadius: 12,
                background: `${color || 'var(--accent)'}22`,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                color: color || 'var(--accent)',
            }}>
                {icon}
            </div>
            <div>
                <div style={{ fontSize: 22, fontWeight: 800, color: 'var(--text-primary)' }}>{value}</div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{label}</div>
                {sublabel && <div style={{ fontSize: 11, color: 'var(--accent)' }}>{sublabel}</div>}
            </div>
        </div>
    </motion.div>
);

export const AnalyticsPage: React.FC = () => {
    const { subjects, pages } = useNotebookStore();
    const [quizResults, setQuizResults] = useState<Stats['quizResults']>([]);
    const [weeklyData, setWeeklyData] = useState<Stats['weeklyActivity']>([]);
    const [subjectData, setSubjectData] = useState<Array<{ name: string; pages: number }>>([]);
    const [totalStudyTime, setTotalStudyTime] = useState(0);
    const [publicPages, setPublicPages] = useState<Array<{ title: string, slug: string, views: number, lastViewedAt: number }>>([]);

    useEffect(() => {
        const loadStats = async () => {
            const results = await db.quizResults.orderBy('createdAt').reverse().limit(20).toArray();
            setQuizResults(results);

            // Study sessions
            const sessions = await db.studySessions.toArray();
            const totalSecs = sessions.reduce((acc, s) => acc + ((s.stats?.timeSpentMs || 0) / 1000), 0);
            setTotalStudyTime(totalSecs);

            // Weekly activity (last 7 days)
            const days = [];
            for (let i = 6; i >= 0; i--) {
                const d = new Date();
                d.setDate(d.getDate() - i);
                const dateStr = d.toLocaleDateString('en-US', { weekday: 'short' });
                const startOfDay = new Date(d).setHours(0, 0, 0, 0);
                const endOfDay = new Date(d).setHours(23, 59, 59, 999);

                const pagesCreated = pages.filter((p) => p.createdAt >= startOfDay && p.createdAt <= endOfDay).length;
                const quizzesCount = results.filter((r) => r.createdAt >= startOfDay && r.createdAt <= endOfDay).length;
                const studySecs = sessions
                    .filter(s => s.createdAt >= startOfDay && s.createdAt <= endOfDay)
                    .reduce((acc, s) => acc + ((s.stats?.timeSpentMs || 0) / 1000), 0);

                days.push({
                    day: dateStr,
                    pages: pagesCreated,
                    quizzes: quizzesCount,
                    studyTime: Math.round(studySecs / 60) // minutes
                });
            }
            setWeeklyData(days);

            // Subject breakdown
            const subjectStats = subjects.map((s) => ({
                name: `${s.emoji} ${s.name}`,
                pages: pages.filter((p) => p.subjectId === s.id).length,
            })).filter((s) => s.pages > 0);
            setSubjectData(subjectStats);

            // Public Pages Analytics
            const analyticsRecords = await db.pageAnalytics.toArray();
            const publishedRecords = await db.publishedPages.toArray();

            const publicStats = publishedRecords.map(p => {
                const stat = analyticsRecords.find(a => a.slug === p.slug);
                return {
                    title: p.title,
                    slug: p.slug,
                    views: stat ? stat.views : 0,
                    lastViewedAt: stat ? stat.lastViewedAt : 0
                };
            }).sort((a, b) => b.views - a.views);
            setPublicPages(publicStats);
        };
        loadStats();
    }, [pages, subjects]);

    const avgScore = quizResults.length
        ? Math.round(quizResults.reduce((acc, r) => acc + (r.score / r.total) * 100, 0) / quizResults.length)
        : 0;

    const starredPages = pages.filter((p) => p.starred).length;

    const quizChartData = quizResults.slice(0, 10).reverse().map((r, i) => ({
        name: `Q${i + 1}`,
        score: Math.round((r.score / r.total) * 100),
        topic: r.topic,
    }));

    return (
        <div style={{ height: '100%', overflowY: 'auto', padding: 24 }}>
            <div style={{ maxWidth: 1000, margin: '0 auto' }}>
                <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} style={{ marginBottom: 28 }}>
                    <div style={{ fontSize: 13, color: 'var(--accent)', fontWeight: 600, letterSpacing: '0.06em', marginBottom: 6 }}>STUDY ANALYTICS</div>
                    <h1 style={{ fontSize: 28, fontWeight: 800 }}>
                        <span className="gradient-text">Your Progress Dashboard</span>
                    </h1>
                </motion.div>

                {/* Stat cards */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 14, marginBottom: 28 }}>
                    <StatCard icon={<BookOpen size={20} />} label="Total Pages" value={pages.length} color="#7c6af7" />
                    <StatCard icon={<Clock size={20} />} label="Study Time" value={`${Math.round(totalStudyTime / 60)} min`} color="#f87171" sublabel="Session tracking active" />
                    <StatCard icon={<Award size={20} />} label="Quizzes Taken" value={quizResults.length} color="#34d399" />
                    <StatCard icon={<TrendingUp size={20} />} label="Avg Quiz Score" value={`${avgScore}%`} color="#f59e0b" sublabel={avgScore >= 70 ? '🏆 Great job!' : 'Keep studying!'} />
                    <StatCard icon={<Globe size={20} />} label="Published Pages" value={publicPages.length} color="#d946ef" />
                    <StatCard icon={<Eye size={20} />} label="Total Views" value={publicPages.reduce((acc, p) => acc + p.views, 0)} color="#60a5fa" />
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20, marginBottom: 20 }}>
                    {/* Weekly activity chart */}
                    <div className="card" style={{ padding: 20 }}>
                        <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 16 }}>📈 Weekly Activity</div>
                        <ResponsiveContainer width="100%" height={200}>
                            <BarChart data={weeklyData}>
                                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                                <XAxis dataKey="day" tick={{ fontSize: 11, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} />
                                <YAxis tick={{ fontSize: 11, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} />
                                <Tooltip
                                    contentStyle={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 8, fontSize: 12 }}
                                    itemStyle={{ color: 'var(--text-primary)' }}
                                />
                                <Bar dataKey="pages" fill="#7c6af7" radius={[4, 4, 0, 0]} name="Pages Created" />
                                <Bar dataKey="quizzes" fill="#60a5fa" radius={[4, 4, 0, 0]} name="Quizzes" />
                                <Bar dataKey="studyTime" fill="#f87171" radius={[4, 4, 0, 0]} name="Study Min" />
                            </BarChart>
                        </ResponsiveContainer>
                    </div>

                    {/* Subject breakdown */}
                    <div className="card" style={{ padding: 20 }}>
                        <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 16 }}>📚 Subject Breakdown</div>
                        {subjectData.length > 0 ? (
                            <ResponsiveContainer width="100%" height={200}>
                                <PieChart>
                                    <Pie data={subjectData} dataKey="pages" nameKey="name" cx="50%" cy="50%" outerRadius={80} label={({ name, percent }) => `${(name || '').split(' ').slice(-1)} ${((percent || 0) * 100).toFixed(0)}%`}>
                                        {subjectData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                                    </Pie>
                                    <Tooltip contentStyle={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 8, fontSize: 12 }} />
                                </PieChart>
                            </ResponsiveContainer>
                        ) : (
                            <div style={{ height: 200, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)', fontSize: 13 }}>
                                No data yet. Create some notes!
                            </div>
                        )}
                    </div>
                </div>

                {/* Quiz history */}
                {quizChartData.length > 0 && (
                    <div className="card" style={{ padding: 20, marginBottom: 20 }}>
                        <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 16 }}>🧠 Quiz Score History</div>
                        <ResponsiveContainer width="100%" height={180}>
                            <LineChart data={quizChartData}>
                                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                                <XAxis dataKey="name" tick={{ fontSize: 11, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} />
                                <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} unit="%" />
                                <Tooltip
                                    contentStyle={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 8, fontSize: 12 }}
                                    formatter={(value) => [`${value}%`, 'Score']}
                                />
                                <Line type="monotone" dataKey="score" stroke="#7c6af7" strokeWidth={2} dot={{ fill: '#7c6af7', r: 4 }} activeDot={{ r: 6 }} />
                            </LineChart>
                        </ResponsiveContainer>
                    </div>
                )}

                {/* Starred notes */}
                {starredPages > 0 && (
                    <div className="card" style={{ padding: 20 }}>
                        <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 12 }}>⭐ Starred Notes</div>
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 8 }}>
                            {pages.filter((p) => p.starred).map((p) => (
                                <div key={p.id} style={{
                                    background: 'var(--bg-hover)', border: '1px solid var(--border)',
                                    borderRadius: 8, padding: '10px 14px', fontSize: 13,
                                }}>
                                    <div style={{ fontWeight: 600, marginBottom: 2 }}>{p.title}</div>
                                    <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                                        {new Date(p.updatedAt).toLocaleDateString()}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {/* Published Pages views dashboard */}
                {publicPages.length > 0 && (
                    <div className="card" style={{ padding: 20, marginTop: 20 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16 }}>
                            <Globe size={18} color="var(--accent)" />
                            <div style={{ fontSize: 14, fontWeight: 600 }}>Published Pages</div>
                        </div>

                        <div style={{ overflowX: 'auto' }}>
                            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13, textAlign: 'left' }}>
                                <thead>
                                    <tr style={{ borderBottom: '1px solid var(--border)', color: 'var(--text-muted)' }}>
                                        <th style={{ padding: '12px 16px', fontWeight: 600 }}>Page Title</th>
                                        <th style={{ padding: '12px 16px', fontWeight: 600 }}>Public URL</th>
                                        <th style={{ padding: '12px 16px', fontWeight: 600 }}>Total Views</th>
                                        <th style={{ padding: '12px 16px', fontWeight: 600 }}>Last Viewed</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {publicPages.map(page => (
                                        <tr key={page.slug} style={{ borderBottom: '1px solid var(--border)' }}>
                                            <td style={{ padding: '12px 16px', fontWeight: 500, color: 'var(--text-primary)' }}>{page.title}</td>
                                            <td style={{ padding: '12px 16px' }}>
                                                <a
                                                    href={`/#/p/${page.slug}`}
                                                    target="_blank"
                                                    rel="noreferrer"
                                                    style={{ display: 'flex', alignItems: 'center', gap: 4, color: 'var(--accent)', textDecoration: 'none' }}
                                                >
                                                    /p/{page.slug} <ExternalLink size={12} />
                                                </a>
                                            </td>
                                            <td style={{ padding: '12px 16px', color: 'var(--text-primary)' }}>
                                                {page.views} <Eye size={12} style={{ opacity: 0.5, marginLeft: 4 }} />
                                            </td>
                                            <td style={{ padding: '12px 16px', color: 'var(--text-muted)' }}>
                                                {page.lastViewedAt ? new Date(page.lastViewedAt).toLocaleDateString() : 'Never'}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                )}

                {quizResults.length === 0 && pages.length === 0 && (
                    <div style={{ textAlign: 'center', padding: '48px 20px', color: 'var(--text-muted)' }}>
                        <div style={{ fontSize: 48, marginBottom: 12 }}>📊</div>
                        <div style={{ fontSize: 16, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 8 }}>No data yet</div>
                        <div style={{ fontSize: 13 }}>Start creating notes and taking quizzes to see your analytics here!</div>
                    </div>
                )}
            </div>
        </div>
    );
};
