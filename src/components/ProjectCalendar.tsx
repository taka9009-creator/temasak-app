import React, { useState, useMemo } from 'react';
import { extractProjectDemoInfo } from '../types';
import type { Project } from '../types';
import { ChevronLeft, ChevronRight, Calendar as CalendarIcon, Clock } from 'lucide-react';

interface Props {
  projects: Project[];
  onProjectClick: (project: Project) => void;
}

type CalendarEventFilter = 'all' | 'demo' | 'install_survey';

export default function ProjectCalendar({ projects, onProjectClick }: Props) {
  const [currentMonth, setCurrentMonth] = useState(() => {
    const today = new Date();
    return new Date(today.getFullYear(), today.getMonth(), 1);
  });
  const [eventFilter, setEventFilter] = useState<CalendarEventFilter>('all');

  const nextMonth = () => {
    setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 1));
  };

  const prevMonth = () => {
    setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() - 1, 1));
  };

  const goToToday = () => {
    const today = new Date();
    setCurrentMonth(new Date(today.getFullYear(), today.getMonth(), 1));
  };

  const jumpMonths = (months: number) => {
    const today = new Date();
    setCurrentMonth(new Date(today.getFullYear(), today.getMonth() + months, 1));
  };

  // Calendar logic
  const year = currentMonth.getFullYear();
  const month = currentMonth.getMonth();
  const monthPrefix = `${year}-${String(month + 1).padStart(2, '0')}`;

  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstDayOfWeek = new Date(year, month, 1).getDay(); // 0 = Sunday

  // Pad the grid to have 42 cells (6 weeks) to maintain consistent height
  const calendarCells = [];

  // Previous month padding
  const daysInPrevMonth = new Date(year, month, 0).getDate();
  for (let i = firstDayOfWeek - 1; i >= 0; i--) {
    calendarCells.push({
      date: new Date(year, month - 1, daysInPrevMonth - i),
      isCurrentMonth: false
    });
  }

  // Current month days
  for (let i = 1; i <= daysInMonth; i++) {
    calendarCells.push({
      date: new Date(year, month, i),
      isCurrentMonth: true
    });
  }

  // Next month padding
  const remainingCells = 42 - calendarCells.length;
  for (let i = 1; i <= remainingCells; i++) {
    calendarCells.push({
      date: new Date(year, month + 1, i),
      isCurrentMonth: false
    });
  }

  const isToday = (date: Date) => {
    const today = new Date();
    return (
      date.getDate() === today.getDate() &&
      date.getMonth() === today.getMonth() &&
      date.getFullYear() === today.getFullYear()
    );
  };

  const formatDateString = (date: Date) => {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  };

  const activeProjects = useMemo(
    () => projects.filter(p => p.status !== '失注'),
    [projects]
  );

  // 表示月のイベント一覧（デモ日時・現調・荷着・設置・スタッフ説明・本番稼働を時系列整理）
  const monthScheduleItems = useMemo(() => {
    const items: {
      id: string;
      kind: 'demo' | 'survey' | 'delivery' | 'install' | 'training' | 'golive';
      date: string;
      time?: string;
      label: string;
      project: Project;
    }[] = [];

    activeProjects.forEach(p => {
      const demo = extractProjectDemoInfo(p);
      const pm = p.pipelineMap || {};
      if (
        (eventFilter === 'all' || eventFilter === 'demo') &&
        demo?.date?.startsWith(monthPrefix)
      ) {
        items.push({
          id: `demo-${p.id}`,
          kind: 'demo',
          date: demo.date,
          time: demo.time,
          label: demo.type,
          project: p
        });
      }
      if (
        (eventFilter === 'all' || eventFilter === 'install_survey') &&
        p.surveyDate?.startsWith(monthPrefix)
      ) {
        items.push({
          id: `survey-${p.id}`,
          kind: 'survey',
          date: p.surveyDate,
          label: '現地調査',
          project: p
        });
      }
      if (
        (eventFilter === 'all' || eventFilter === 'install_survey') &&
        pm.deliveryDate?.startsWith(monthPrefix)
      ) {
        items.push({
          id: `delivery-${p.id}`,
          kind: 'delivery',
          date: pm.deliveryDate,
          label: '① 荷着日',
          project: p
        });
      }
      if (
        (eventFilter === 'all' || eventFilter === 'install_survey') &&
        p.installationDate?.startsWith(monthPrefix)
      ) {
        items.push({
          id: `install-${p.id}`,
          kind: 'install',
          date: p.installationDate,
          label: '② 設置工事',
          project: p
        });
      }
      if (
        (eventFilter === 'all' || eventFilter === 'install_survey') &&
        pm.staffTrainingDate?.startsWith(monthPrefix)
      ) {
        items.push({
          id: `training-${p.id}`,
          kind: 'training',
          date: pm.staffTrainingDate,
          label: '③ スタッフ説明',
          project: p
        });
      }
      if (
        (eventFilter === 'all' || eventFilter === 'install_survey') &&
        pm.goLiveDate?.startsWith(monthPrefix)
      ) {
        items.push({
          id: `golive-${p.id}`,
          kind: 'golive',
          date: pm.goLiveDate,
          label: '④ 本番稼働',
          project: p
        });
      }
    });

    return items.sort((a, b) => {
      const cmp = a.date.localeCompare(b.date);
      if (cmp !== 0) return cmp;
      return (a.time || '99:99').localeCompare(b.time || '99:99');
    });
  }, [activeProjects, monthPrefix, eventFilter]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      <div className="card" style={{ padding: '1.5rem', backgroundColor: 'white' }}>
        {/* Calendar Header */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '0.85rem',
            marginBottom: '1.25rem'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', flexWrap: 'wrap' }}>
            <h2 style={{ margin: 0, fontSize: '1.25rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <CalendarIcon size={20} color="var(--primary)" />
              {year}年 {month + 1}月
            </h2>
            <div
              style={{
                display: 'flex',
                backgroundColor: 'var(--bg-color)',
                borderRadius: '0.25rem',
                overflow: 'hidden',
                border: '1px solid var(--border-color)'
              }}
            >
              <button
                className="btn"
                style={{
                  padding: '0.25rem 0.5rem',
                  border: 'none',
                  borderRadius: 0,
                  borderRight: '1px solid var(--border-color)',
                  backgroundColor: 'white'
                }}
                onClick={prevMonth}
              >
                <ChevronLeft size={16} />
              </button>
              <button
                className="btn"
                style={{
                  padding: '0.25rem 1rem',
                  border: 'none',
                  borderRadius: 0,
                  borderRight: '1px solid var(--border-color)',
                  backgroundColor: 'white'
                }}
                onClick={goToToday}
              >
                今日
              </button>
              <button
                className="btn"
                style={{ padding: '0.25rem 0.5rem', border: 'none', borderRadius: 0, backgroundColor: 'white' }}
                onClick={nextMonth}
              >
                <ChevronRight size={16} />
              </button>
            </div>

            <div style={{ display: 'flex', gap: '0.25rem' }}>
              <button
                className="btn"
                style={{ padding: '0.25rem 0.75rem', fontSize: '0.875rem', backgroundColor: 'white', border: '1px solid var(--border-color)' }}
                onClick={() => jumpMonths(1)}
              >
                +1ヶ月
              </button>
              <button
                className="btn"
                style={{ padding: '0.25rem 0.75rem', fontSize: '0.875rem', backgroundColor: 'white', border: '1px solid var(--border-color)' }}
                onClick={() => jumpMonths(3)}
              >
                +3ヶ月
              </button>
              <button
                className="btn"
                style={{ padding: '0.25rem 0.75rem', fontSize: '0.875rem', backgroundColor: 'white', border: '1px solid var(--border-color)' }}
                onClick={() => jumpMonths(6)}
              >
                +半年
              </button>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.9rem', flexWrap: 'wrap' }}>
            {/* イベント種別フィルタ */}
            <div
              style={{
                display: 'flex',
                backgroundColor: '#f1f5f9',
                padding: '0.18rem',
                borderRadius: '0.45rem',
                border: '1px solid #cbd5e1',
                gap: '0.18rem'
              }}
            >
              {[
                { id: 'all' as CalendarEventFilter, label: 'すべて' },
                { id: 'demo' as CalendarEventFilter, label: '💻 デモ・面談' },
                { id: 'install_survey' as CalendarEventFilter, label: '🔌 現調・設置工事' }
              ].map(opt => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setEventFilter(opt.id)}
                  style={{
                    padding: '0.24rem 0.6rem',
                    borderRadius: '0.35rem',
                    border: 'none',
                    backgroundColor: eventFilter === opt.id ? '#4f46e5' : 'transparent',
                    color: eventFilter === opt.id ? '#ffffff' : '#334155',
                    fontSize: '0.74rem',
                    fontWeight: 800,
                    cursor: 'pointer'
                  }}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {/* 凡例 */}
            <div style={{ display: 'flex', gap: '0.65rem', alignItems: 'center', flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                <div style={{ width: '11px', height: '11px', backgroundColor: '#7c3aed', borderRadius: '2px' }} />
                <span style={{ fontSize: '0.72rem', fontWeight: 700, color: '#5b21b6' }}>デモ・面談</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                <div style={{ width: '11px', height: '11px', backgroundColor: '#3b82f6', borderRadius: '2px' }} />
                <span style={{ fontSize: '0.72rem', fontWeight: 600 }}>現調</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                <div style={{ width: '11px', height: '11px', backgroundColor: '#d97706', borderRadius: '2px' }} />
                <span style={{ fontSize: '0.72rem', fontWeight: 600 }}>①荷着</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                <div style={{ width: '11px', height: '11px', backgroundColor: '#10b981', borderRadius: '2px' }} />
                <span style={{ fontSize: '0.72rem', fontWeight: 600 }}>②設置</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                <div style={{ width: '11px', height: '11px', backgroundColor: '#0891b2', borderRadius: '2px' }} />
                <span style={{ fontSize: '0.72rem', fontWeight: 600 }}>③説明</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                <div style={{ width: '11px', height: '11px', backgroundColor: '#e11d48', borderRadius: '2px' }} />
                <span style={{ fontSize: '0.72rem', fontWeight: 600 }}>④稼働</span>
              </div>
            </div>
          </div>
        </div>

        {/* Calendar Grid */}
        <div style={{ border: '1px solid var(--border-color)', borderRadius: '0.5rem', overflow: 'hidden' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', backgroundColor: '#f8fafc', borderBottom: '1px solid var(--border-color)' }}>
            {['日', '月', '火', '水', '木', '金', '土'].map((day, i) => (
              <div
                key={day}
                style={{
                  padding: '0.5rem',
                  textAlign: 'center',
                  fontWeight: 600,
                  fontSize: '0.875rem',
                  color: i === 0 ? '#ef4444' : i === 6 ? '#3b82f6' : 'inherit'
                }}
              >
                {day}
              </div>
            ))}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gridAutoRows: 'minmax(108px, auto)' }}>
            {calendarCells.map((cell, i) => {
              const dateStr = formatDateString(cell.date);
              const today = isToday(cell.date);
              const isSunday = cell.date.getDay() === 0;
              const isSaturday = cell.date.getDay() === 6;

              const demos =
                eventFilter === 'all' || eventFilter === 'demo'
                  ? activeProjects
                      .map(p => ({ project: p, demo: extractProjectDemoInfo(p) }))
                      .filter(
                        (item): item is { project: Project; demo: { type: string; date: string; time?: string } } =>
                          !!item.demo && item.demo.date === dateStr
                      )
                      .sort((a, b) => (a.demo.time || '99:99').localeCompare(b.demo.time || '99:99'))
                  : [];

              const surveys =
                eventFilter === 'all' || eventFilter === 'install_survey'
                  ? activeProjects.filter(p => p.surveyDate === dateStr)
                  : [];
              const deliveries =
                eventFilter === 'all' || eventFilter === 'install_survey'
                  ? activeProjects.filter(p => p.pipelineMap?.deliveryDate === dateStr)
                  : [];
              const installs =
                eventFilter === 'all' || eventFilter === 'install_survey'
                  ? activeProjects.filter(p => p.installationDate === dateStr)
                  : [];
              const trainings =
                eventFilter === 'all' || eventFilter === 'install_survey'
                  ? activeProjects.filter(p => p.pipelineMap?.staffTrainingDate === dateStr)
                  : [];
              const golives =
                eventFilter === 'all' || eventFilter === 'install_survey'
                  ? activeProjects.filter(p => p.pipelineMap?.goLiveDate === dateStr)
                  : [];

              const renderProject = (
                p: Project,
                type: 'survey' | 'delivery' | 'install' | 'training' | 'golive'
              ) => {
                const pm = p.pipelineMap || {};
                const hasCashless = !!(pm.creditStatus || pm.emoneyStatus || pm.qrStatus);
                const colorDone = !!pm.bodyColor;
                const styleMap: Record<
                  typeof type,
                  { bg: string; accent: string; label: string; title: string }
                > = {
                  survey: { bg: '#eff6ff', accent: '#3b82f6', label: '調査', title: '現地調査' },
                  delivery: { bg: '#fffbeb', accent: '#d97706', label: '📦荷着', title: '①荷着日' },
                  install: { bg: '#ecfdf5', accent: '#10b981', label: '②設置', title: '②導入設置日' },
                  training: { bg: '#ecfeff', accent: '#0891b2', label: '👩‍⚕️説明', title: '③スタッフ様説明日' },
                  golive: { bg: '#fff1f2', accent: '#e11d48', label: '🚀稼働', title: '④本番稼働日' }
                };
                const st = styleMap[type];

                return (
                  <div
                    key={`${type}-${p.id}`}
                    onClick={() => onProjectClick(p)}
                    style={{
                      backgroundColor: st.bg,
                      borderLeft: `3px solid ${st.accent}`,
                      padding: '0.25rem 0.45rem',
                      fontSize: '0.67rem',
                      borderRadius: '0 0.25rem 0.25rem 0',
                      cursor: 'pointer'
                    }}
                    title={`【${st.title}】${p.clinicName}`}
                  >
                    <div style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      <span style={{ fontWeight: 700, color: st.accent, marginRight: '0.25rem' }}>
                        {st.label}
                      </span>
                      {p.clinicName}
                    </div>
                    {p.isImplementationProject && (type === 'survey' || type === 'install') && (
                      <div style={{ display: 'flex', gap: '0.25rem', marginTop: '2px', fontSize: '9px' }}>
                        <span title="キャッシュレス">💳{hasCashless ? '✅' : '⏳'}</span>
                        <span title="カラー">🎨{colorDone ? '✅' : '⏳'}</span>
                      </div>
                    )}
                  </div>
                );
              };

              return (
                <div
                  key={i}
                  style={{
                    borderRight: (i + 1) % 7 !== 0 ? '1px solid var(--border-color)' : 'none',
                    borderBottom: i < 35 ? '1px solid var(--border-color)' : 'none',
                    padding: '0.25rem',
                    backgroundColor: today ? '#fef3c7' : cell.isCurrentMonth ? 'white' : '#f8fafc',
                    opacity: cell.isCurrentMonth ? 1 : 0.55
                  }}
                >
                  <div
                    style={{
                      textAlign: 'right',
                      fontSize: '0.75rem',
                      fontWeight: today ? 800 : 500,
                      marginBottom: '0.25rem',
                      color: today ? '#d97706' : isSunday ? '#ef4444' : isSaturday ? '#3b82f6' : 'inherit'
                    }}
                  >
                    {cell.date.getDate()}
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                    {demos.map(({ project: p, demo }) => (
                      <div
                        key={`demo-${p.id}`}
                        onClick={() => onProjectClick(p)}
                        style={{
                          backgroundColor: '#f5f3ff',
                          borderLeft: '3px solid #7c3aed',
                          padding: '0.24rem 0.45rem',
                          fontSize: '0.67rem',
                          borderRadius: '0 0.25rem 0.25rem 0',
                          cursor: 'pointer'
                        }}
                        title={`【${demo.type}${demo.time ? ` ${demo.time}` : ''}】${p.clinicName}`}
                      >
                        <div style={{ fontWeight: 800, color: '#6d28d9', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          💻 {demo.time ? `${demo.time} ` : ''}
                          {demo.type}
                        </div>
                        <div style={{ color: '#1e293b', fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {p.clinicName}
                        </div>
                      </div>
                    ))}
                    {surveys.map(p => renderProject(p, 'survey'))}
                    {deliveries.map(p => renderProject(p, 'delivery'))}
                    {installs.map(p => renderProject(p, 'install'))}
                    {trainings.map(p => renderProject(p, 'training'))}
                    {golives.map(p => renderProject(p, 'golive'))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* 表示月のデモ・現調・設置スケジュール一覧（日時順） */}
      <div className="card" style={{ padding: '1rem 1.25rem', backgroundColor: '#ffffff' }}>
        <h3
          style={{
            margin: '0 0 0.7rem 0',
            fontSize: '0.96rem',
            fontWeight: 900,
            color: '#0f172a',
            display: 'flex',
            alignItems: 'center',
            gap: '0.4rem'
          }}
        >
          <Clock size={17} color="#7c3aed" /> 🗓️ {year}年{month + 1}月のデモ・現調・設置スケジュール一覧（日時順 / {monthScheduleItems.length}件）
        </h3>

        {monthScheduleItems.length === 0 ? (
          <div style={{ padding: '1rem', textAlign: 'center', color: '#64748b', fontSize: '0.82rem' }}>
            {year}年{month + 1}月に登録されているデモ・現調・設置予定はありません。
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
            {monthScheduleItems.map(item => {
              const badgeStyle =
                item.kind === 'demo'
                  ? { bg: '#f5f3ff', bd: '#c4b5fd', color: '#6d28d9', icon: '💻' }
                  : item.kind === 'survey'
                  ? { bg: '#eff6ff', bd: '#bfdbfe', color: '#1d4ed8', icon: '🔌' }
                  : item.kind === 'delivery'
                  ? { bg: '#fffbeb', bd: '#fcd34d', color: '#b45309', icon: '📦' }
                  : item.kind === 'training'
                  ? { bg: '#ecfeff', bd: '#a5f3fc', color: '#0e7490', icon: '👩‍⚕️' }
                  : item.kind === 'golive'
                  ? { bg: '#fff1f2', bd: '#fda4af', color: '#be123c', icon: '🚀' }
                  : { bg: '#ecfdf5', bd: '#6ee7b7', color: '#047857', icon: '🚚' };
              return (
                <div
                  key={item.id}
                  onClick={() => onProjectClick(item.project)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: '0.5rem',
                    padding: '0.55rem 0.85rem',
                    borderRadius: '0.5rem',
                    border: `1px solid ${badgeStyle.bd}`,
                    backgroundColor: badgeStyle.bg,
                    cursor: 'pointer'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', flexWrap: 'wrap' }}>
                    <span
                      style={{
                        fontSize: '0.76rem',
                        fontWeight: 900,
                        color: badgeStyle.color,
                        backgroundColor: '#ffffff',
                        padding: '0.16rem 0.55rem',
                        borderRadius: '0.35rem',
                        border: `1px solid ${badgeStyle.bd}`
                      }}
                    >
                      {badgeStyle.icon} {item.date}
                      {item.time ? ` ${item.time}` : ''}｜{item.label}
                    </span>
                    <strong style={{ fontSize: '0.9rem', color: '#0f172a' }}>{item.project.clinicName}</strong>
                  </div>
                  <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#475569' }}>
                    担当: {item.project.salesRep}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
