import React, { useEffect, useState } from 'react';
import { Users, BookOpen, Layers, ClipboardCheck, Gauge } from 'lucide-react';
import { adminService } from '@/services/admin.service';
import { PageHeader } from '@/components/common/PageHeader';
import { StatCard } from '@/components/common/StatCard';

export function AdminDashboardPage() {
  const [stats, setStats] = useState({
    totalStudents: 0,
    activeStudents: 0,
    totalCourses: 0,
    totalTopics: 0,
    totalQuizAttempts: 0,
    averageMastery: 0,
  });
  const [newSubjectTitle, setNewSubjectTitle] = useState('');
  const [newSubjectDesc, setNewSubjectDesc] = useState('');

  const loadStats = () => {
    adminService.getOverview().then(setStats).catch(() => {});
  };

  useEffect(() => {
    loadStats();
  }, []);

  const handleAddSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSubjectTitle.trim()) return;
    await adminService.createSubject({
      title: newSubjectTitle.trim(),
      description: newSubjectDesc.trim() || 'Adaptive learning subject',
    });
    setNewSubjectTitle('');
    setNewSubjectDesc('');
    loadStats();
  };

  return (
    <div>
      <PageHeader
        title="Admin Panel"
        subtitle="Manage curriculum subjects, topics, questions, and platform-wide learning metrics."
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-6">
        <StatCard title="Total Students" value={stats.totalStudents} icon={Users} accent="teal" />
        <StatCard title="Active Students" value={stats.activeStudents} icon={Users} accent="emerald" />
        <StatCard title="Courses" value={stats.totalCourses} icon={BookOpen} accent="navy" />
        <StatCard title="Topics" value={stats.totalTopics} icon={Layers} accent="teal" />
        <StatCard
          title="Quiz Attempts"
          value={stats.totalQuizAttempts}
          icon={ClipboardCheck}
          accent="amber"
        />
        <StatCard
          title="Average Mastery"
          value={`${stats.averageMastery}%`}
          icon={Gauge}
          accent="emerald"
        />
      </div>

      <form onSubmit={handleAddSubject} className="saas-card p-5 max-w-lg space-y-3">
        <h2 className="text-sm font-semibold">Quick Add Subject</h2>
        <input
          type="text"
          value={newSubjectTitle}
          onChange={(e) => setNewSubjectTitle(e.target.value)}
          placeholder="Subject title (e.g., Operating Systems)"
          className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
        />
        <input
          type="text"
          value={newSubjectDesc}
          onChange={(e) => setNewSubjectDesc(e.target.value)}
          placeholder="Short description"
          className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
        />
        <button
          type="submit"
          className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold"
        >
          Create Subject
        </button>
      </form>
    </div>
  );
}
