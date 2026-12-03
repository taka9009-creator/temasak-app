import React, { useState, useMemo, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Calendar,
  AlertTriangle,
  Clock,
  Check,
  CheckCircle2,
  Plus,
  Bell,
  Phone,
  PhoneOff,
  MapPin,
  Pencil,
  Search,
  X,
  ArrowUpRight,
  Zap,
  ToggleLeft,
  ToggleRight,
  Target,
  Settings as SettingsIcon
} from 'lucide-react';
import { format, addDays, differenceInDays } from 'date-fns';
import { ja } from 'date-fns/locale';
import { useProjects } from '../context/ProjectContext';
import { useNotifications } from '../context/NotificationContext';
import ProjectDetailsPanel from '../components/ProjectDetailsPanel';
import { normalizeProgressStage, getProjectSpecAndGateSummary, extractProjectDemoInfo } from '../types';
import type { NextAction, Project } from '../types';

type DashboardTab = 'today' | 'all_next' | 'alerts' | 'schedule';

function parseDateSafe(dateStr?: string): Date | null {
  if (!dateStr) return null;
  const normalized = dateStr.length === 10 ? `${dateStr}T00:00:00` : dateStr;
  const d = new Date(normalized);
  return Number.isNaN(d.getTime()) ? null : d;
}

export default function Dashboard() {
  const navigate = useNavigate();
  const {
    projects,
    actions,
    handleCompleteAction,
    postponeAction,
    updateAction,
    upsertProjectNextAction,
    recordQuickCallResult,
    updateProject
  } = useProjects();
  const {
    settings: notifSettings,
    updateSettings: updateNotifSettings,
    sendTestNotification
  } = useNotifications();

  const [activeTab, setActiveTab] = useState<DashboardTab>('today');
  const [searchQuery, setSearchQuery] = useState('');
  const [showAddForm, setShowAddForm] = useState(false);
  const [showQuickNotifPanel, setShowQuickNotifPanel] = useState(false);
  const [postponeMenuId, setPostponeMenuId] = useState<string | null>(null);
  const [detailProjectId, setDetailProjectId] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // インライン編集状態
  const [editingActionId, setEditingActionId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDeadline, setEditDeadline] = useState('');
  const [editMemo, setEditMemo] = useState('');

  const today = useMemo(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  }, []);
  const todayStr = format(today, 'yyyy-MM-dd');
  const tomorrowStr = format(addDays(today, 1), 'yyyy-MM-dd');
  const threeDaysStr = format(addDays(today, 3), 'yyyy-MM-dd');
  const todayDisplayLabel = format(today, 'yyyy年M月d日 (E)', { locale: ja });

  // 新規ToDoフォーム状態
  const activeProjects = useMemo(
    () => projects.filter(p => p.status !== '失注'),
    [projects]
  );
  const [newTodoProjectId, setNewTodoProjectId] = useState<string>('');
  const [newTodoTitle, setNewTodoTitle] = useState('');
  const [newTodoDeadline, setNewTodoDeadline] = useState(todayStr);
  const [newTodoMemo, setNewTodoMemo] = useState('');

  useEffect(() => {
    if (!newTodoProjectId && activeProjects.length > 0) {
      setNewTodoProjectId(activeProjects[0].id);
    }
  }, [activeProjects, newTodoProjectId]);

  // 延期メニューの外側クリッククローズ
  useEffect(() => {
    if (!postponeMenuId) return;
    const close = (e: MouseEvent) => {
      if (!(e.target as HTMLElement).closest('.postpone-container')) {
        setPostponeMenuId(null);
      }
    };
    document.addEventListener('click', close);
    return () => document.removeEventListener('click', close);
  }, [postponeMenuId]);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3200);
  };

  const projectMap = useMemo(() => new Map(projects.map(p => [p.id, p])), [projects]);

  // 未完了アクション（各アクティブ案件につき最新の未完了1件を抽出し、司令室・サイドバーと件数を100%一致させる）
  const activeActions = useMemo(() => {
    const result: NextAction[] = [];
    activeProjects.forEach(proj => {
      const latestNext = actions.find(a => a.projectId === proj.id && a.status === '未完了');
      if (latestNext) {
        result.push(latestNext);
      }
    });
    return result;
  }, [activeProjects, actions]);

  // 期限超過（今日より前） & 本日締切 & 明日以降
  const overdueActions = useMemo(() => {
    return activeActions
      .filter(a => !!a.deadline && a.deadline.slice(0, 10) < todayStr)
      .sort((a, b) => (a.deadline || '').localeCompare(b.deadline || ''));
  }, [activeActions, todayStr]);

  const todayActions = useMemo(() => {
    return activeActions
      .filter(a => !!a.deadline && a.deadline.slice(0, 10) === todayStr)
      .sort((a, b) => (a.priority === '高' ? -1 : 1) - (b.priority === '高' ? -1 : 1));
  }, [activeActions, todayStr]);

  const upcomingActions = useMemo(() => {
    return activeActions
      .filter(a => !a.deadline || a.deadline.slice(0, 10) > todayStr)
      .sort((a, b) => (a.deadline || '9999-12-31').localeCompare(b.deadline || '9999-12-31'));
  }, [activeActions, todayStr]);

  // 本日完了済み件数
  const completedTodayCount = useMemo(() => {
    return actions.filter(a => a.status === '完了' && a.completedAt?.slice(0, 10) === todayStr).length;
  }, [actions, todayStr]);

  const totalTodayFocus = overdueActions.length + todayActions.length;
  const totalDayDenominator = totalTodayFocus + completedTodayCount;
  const completionPct =
    totalDayDenominator > 0 ? Math.round((completedTodayCount / totalDayDenominator) * 100) : 100;

  // 要注意アラート（NotificationContext 設定値と完全連動）
  interface DangerAlertItem {
    id: string;
    project: Project;
    category: 'install_gate' | 'stalled';
    badgeText: string;
    reasonText: string;
    sortWeight: number;
  }

  const dangerAlerts = useMemo<DangerAlertItem[]>(() => {
    const list: DangerAlertItem[] = [];
    const stalledLimit = Math.max(1, Number(notifSettings.stalledDaysThreshold) || 7);
    const installDaysLimit = Math.max(0, Number(notifSettings.dangerAlertDaysBeforeInstall) || 3);

    activeProjects.forEach(p => {
      const stage = normalizeProgressStage(p);

      // 1. 設置直前ストッパー警告
      if (notifSettings.alertBeforeInstall && p.installationDate) {
        const instDate = parseDateSafe(p.installationDate);
        if (instDate) {
          const daysLeft = differenceInDays(instDate, today);
          if (daysLeft >= 0 && daysLeft <= installDaysLimit) {
            const gate = getProjectSpecAndGateSummary(p);
            const isNoSubsidy = p.pipelineMap?.subsidyName === '補助金なし（通常導入）';
            const isKzUsed =
              !isNoSubsidy &&
              (!!p.kzReferralDate ||
                !!p.pipelineMap?.kzStep1ConsentSent ||
                !!p.pipelineMap?.kzGrantAdopted ||
                !!p.memo?.includes('kz送客済'));

            const missing: string[] = [];
            if (!gate.creditApproved) missing.push('クレカ審査未通過');
            if (isKzUsed && !gate.kzFeePaid) missing.push('KIZASHI報酬未払(設置前必須)');
            if (gate.surveyReadyCount < 5) missing.push(`現調5項目(${gate.surveyReadyCount}/5)`);

            if (missing.length > 0) {
              list.push({
                id: `install-${p.id}`,
                project: p,
                category: 'install_gate',
                badgeText: daysLeft === 0 ? '🚨 本日設置' : `🚨 設置まであと${daysLeft}日`,
                reasonText: `設置日(${p.installationDate})直前の未確認項目: ${missing.join(' ・ ')}`,
                sortWeight: 100 - daysLeft
              });
            }
          }
        }
      }

      // 2. 放置・停滞案件
      if (notifSettings.alertStalledProjects && stage !== '受注') {
        const lastDate = parseDateSafe(p.lastActivityAt);
        if (lastDate) {
          const stalledDays = differenceInDays(today, lastDate);
          if (stalledDays >= stalledLimit) {
            list.push({
              id: `stalled-${p.id}`,
              project: p,
              category: 'stalled',
              badgeText: `⏰ ${stalledDays}日間未対応`,
              reasonText: `進捗「${stage}」で最終活動日（${p.lastActivityAt}）から動きがありません`,
              sortWeight: Math.min(90, stalledDays)
            });
          }
        }
      }
    });

    return list.sort((a, b) => b.sortWeight - a.sortWeight);
  }, [activeProjects, notifSettings, today]);

  // デモ・現調・設置スケジュール
  const scheduledProjects = useMemo(() => {
    const todayIso = format(new Date(), 'yyyy-MM-dd');
    return activeProjects
      .filter(p => {
        if (p.surveyDate || p.installationDate) return true;
        const demo = extractProjectDemoInfo(p);
        if (!demo) return false;
        return normalizeProgressStage(p) === 'デモ' || demo.date >= todayIso;
      })
      .sort((a, b) => {
        // 「済」は下にまとめ、未完了を直近順で上に表示
        const doneA = a.pipelineMap?.scheduleCompleted ? 1 : 0;
        const doneB = b.pipelineMap?.scheduleCompleted ? 1 : 0;
        if (doneA !== doneB) return doneA - doneB;
        const demoA = extractProjectDemoInfo(a);
        const demoB = extractProjectDemoInfo(b);
        const dA = a.installationDate || a.surveyDate || demoA?.date || '9999-12-31';
        const dB = b.installationDate || b.surveyDate || demoB?.date || '9999-12-31';
        const cmp = dA.localeCompare(dB);
        if (cmp !== 0) return cmp;
        return (demoA?.time || '99:99').localeCompare(demoB?.time || '99:99');
      });
  }, [activeProjects]);

  const pendingScheduleCount = scheduledProjects.filter(p => !p.pipelineMap?.scheduleCompleted).length;

  const toggleScheduleCompleted = (p: Project) => {
    const nextDone = !p.pipelineMap?.scheduleCompleted;
    updateProject(p.id, {
      pipelineMap: { ...(p.pipelineMap || {}), scheduleCompleted: nextDone }
    });
    showToast(nextDone ? `✅ 「${p.clinicName}」の現調・設置を「済」にしました` : `↩️ 「${p.clinicName}」を予定に戻しました`);
  };

  // 全案件の「🎯 次にやること」（AllInOneSalesOSと1対1連動）
  const allNextItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return activeProjects
      .map(project => {
        const nextAct = actions.find(a => a.projectId === project.id && a.status === '未完了');
        return { project, nextAct };
      })
      .filter(({ project, nextAct }) => {
        if (!q) return true;
        return (
          project.clinicName.toLowerCase().includes(q) ||
          (project.address || '').toLowerCase().includes(q) ||
          (nextAct?.title || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        const dA = a.nextAct?.deadline || '9999-12-31';
        const dB = b.nextAct?.deadline || '9999-12-31';
        return dA.localeCompare(dB);
      });
  }, [activeProjects, actions, searchQuery]);

  // インライン編集ハンドラ
  const startEdit = (action: NextAction) => {
    setEditingActionId(action.id);
    setEditTitle(action.title);
    setEditDeadline(action.deadline?.slice(0, 10) || todayStr);
    setEditMemo(action.memo || '');
  };

  const saveEdit = (actionId: string) => {
    if (!editTitle.trim()) return;
    updateAction(actionId, {
      title: editTitle.trim(),
      deadline: editDeadline || todayStr,
      memo: editMemo.trim()
    });
    setEditingActionId(null);
    showToast('✅ 「次にやること」を更新し、司令室へ即時同期しました');
  };

  // 新規ToDo登録ハンドラ
  const handleCreateTodo = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTodoProjectId || !newTodoTitle.trim()) {
      alert('クリニック名と「やること」を入力してください。');
      return;
    }
    const targetProj = projectMap.get(newTodoProjectId);
    upsertProjectNextAction(newTodoProjectId, {
      title: newTodoTitle.trim(),
      deadline: newTodoDeadline || todayStr,
      priority: '高',
      memo: newTodoMemo.trim()
    });
    setNewTodoTitle('');
    setNewTodoMemo('');
    setNewTodoDeadline(todayStr);
    setShowAddForm(false);
    showToast(`🎯 「${targetProj?.clinicName || '案件'}」のToDoを設定し、司令室と連動しました！`);
  };

  // 明日以降・アラート案件を「今日やる」へワンクリック移動
  const handleBringToToday = (action: NextAction, clinicName?: string) => {
    updateAction(action.id, { deadline: todayStr });
    showToast(`🔥 「${clinicName || '案件'}」を今日やること(ToDo)に追加しました！`);
  };

  const detailProject = projects.find(p => p.id === detailProjectId) || null;

  const renderTodoCard = (action: NextAction, kind: 'overdue' | 'today' | 'upcoming') => {
    const project = projectMap.get(action.projectId);
    if (!project) return null;

    const isOverdue = kind === 'overdue';
    const isToday = kind === 'today';
    const deadlineDate = parseDateSafe(action.deadline);
    const overdueDays =
      isOverdue && deadlineDate ? Math.max(1, differenceInDays(today, deadlineDate)) : 0;
    const stage = normalizeProgressStage(project);
    const isEditing = editingActionId === action.id;

    return (
      <div
        key={action.id}
        style={{
          backgroundColor: isOverdue ? '#fff5f5' : '#ffffff',
          border: isOverdue ? '1.5px solid #fca5a5' : isToday ? '1.5px solid #fcd34d' : '1px solid #e2e8f0',
          borderLeft: isOverdue ? '6px solid #dc2626' : isToday ? '6px solid #f59e0b' : '6px solid #3b82f6',
          borderRadius: '0.75rem',
          padding: '0.95rem 1.15rem',
          display: 'flex',
          flexDirection: 'column',
          gap: '0.65rem',
          boxShadow: '0 2px 6px rgba(15, 23, 42, 0.04)'
        }}
      >
        {/* 上段：期限・クリニック情報・連絡先・右操作 */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '0.75rem' }}>
          <div style={{ flex: '1 1 320px', minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap', marginBottom: '0.35rem' }}>
              <span
                style={{
                  fontSize: '0.72rem',
                  fontWeight: 900,
                  padding: '0.16rem 0.55rem',
                  borderRadius: '999px',
                  backgroundColor: isOverdue ? '#dc2626' : isToday ? '#f59e0b' : '#2563eb',
                  color: '#ffffff'
                }}
              >
                {isOverdue ? `⚠️ ${overdueDays}日超過` : isToday ? '🔥 本日締切' : `📅 ${action.deadline}`}
              </span>
              <span
                style={{
                  fontSize: '0.72rem',
                  fontWeight: 800,
                  padding: '0.14rem 0.5rem',
                  borderRadius: '0.35rem',
                  backgroundColor: stage === '受注' ? '#dcfce7' : '#eff6ff',
                  color: stage === '受注' ? '#166534' : '#1e40af',
                  border: '1px solid #bfdbfe'
                }}
              >
                {stage}
              </span>
              <button
                type="button"
                onClick={() => setDetailProjectId(project.id)}
                style={{
                  background: 'none',
                  border: 'none',
                  padding: 0,
                  fontSize: '1.02rem',
                  fontWeight: 900,
                  color: '#0f172a',
                  cursor: 'pointer',
                  textAlign: 'left',
                  textDecoration: 'underline',
                  textDecorationColor: '#cbd5e1',
                  textUnderlineOffset: '3px'
                }}
                title="クリックして案件詳細を開く"
              >
                {project.clinicName}
              </button>
              {project.contactPerson && (
                <span style={{ fontSize: '0.78rem', color: '#475569', fontWeight: 600 }}>
                  ({project.contactPerson} 様)
                </span>
              )}
            </div>

            {isEditing ? (
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.45rem',
                  backgroundColor: '#f8fafc',
                  padding: '0.65rem',
                  borderRadius: '0.5rem',
                  border: '1px solid #93c5fd',
                  marginTop: '0.25rem'
                }}
              >
                <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
                  <input
                    type="text"
                    className="input-field"
                    value={editTitle}
                    onChange={e => setEditTitle(e.target.value)}
                    placeholder="やることを入力..."
                    style={{ flex: '1 1 220px', fontSize: '0.85rem', fontWeight: 700 }}
                  />
                  <input
                    type="date"
                    className="input-field"
                    value={editDeadline}
                    onChange={e => setEditDeadline(e.target.value)}
                    style={{ width: '145px', fontSize: '0.82rem' }}
                  />
                </div>
                <input
                  type="text"
                  className="input-field"
                  value={editMemo}
                  onChange={e => setEditMemo(e.target.value)}
                  placeholder="補足メモ（任意）"
                  style={{ fontSize: '0.8rem' }}
                />
                <div style={{ display: 'flex', gap: '0.4rem', justifyContent: 'flex-end' }}>
                  <button
                    type="button"
                    className="btn btn-outline"
                    onClick={() => setEditingActionId(null)}
                    style={{ padding: '0.25rem 0.65rem', fontSize: '0.76rem' }}
                  >
                    キャンセル
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => saveEdit(action.id)}
                    style={{ padding: '0.25rem 0.75rem', fontSize: '0.76rem', fontWeight: 800 }}
                  >
                    保存して同期
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                  <span style={{ fontSize: '0.94rem', fontWeight: 800, color: isOverdue ? '#b91c1c' : '#1e3a8a' }}>
                    🎯 {action.title}
                  </span>
                  <button
                    type="button"
                    onClick={() => startEdit(action)}
                    style={{
                      background: 'none',
                      border: '1px solid #cbd5e1',
                      borderRadius: '0.35rem',
                      padding: '0.1rem 0.4rem',
                      fontSize: '0.7rem',
                      color: '#475569',
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.2rem'
                    }}
                    title="内容や期限を編集（司令室にも即時反映）"
                  >
                    <Pencil size={11} /> 編集
                  </button>
                </div>
                {action.memo && (
                  <div style={{ fontSize: '0.8rem', color: '#475569', marginTop: '0.2rem', lineHeight: 1.45 }}>
                    {action.memo}
                  </div>
                )}
              </>
            )}

            {/* クイック連絡情報 */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap', marginTop: '0.35rem', fontSize: '0.75rem', color: '#64748b' }}>
              <span>📅 期限: <strong>{action.deadline}</strong></span>
              {(() => {
                const demoInfo = extractProjectDemoInfo(project);
                if (!demoInfo || (normalizeProgressStage(project) !== 'デモ' && action.deadline !== demoInfo.date)) {
                  return null;
                }
                return (
                  <span style={{ backgroundColor: '#ede9fe', color: '#5b21b6', border: '1px solid #c4b5fd', borderRadius: '0.35rem', padding: '0.1rem 0.45rem', fontWeight: 800 }}>
                    🗓️ デモ日時: {demoInfo.date}{demoInfo.time ? ` ${demoInfo.time}` : ''} ({demoInfo.type})
                  </span>
                );
              })()}
              {project.phone && (
                <a
                  href={`tel:${project.phone}`}
                  style={{ color: '#1d4ed8', fontWeight: 800, textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '0.2rem' }}
                >
                  <Phone size={12} /> {project.phone}
                </a>
              )}
              {project.address && (
                <a
                  href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(project.address)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{ color: '#0369a1', fontWeight: 700, textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '0.18rem' }}
                >
                  <MapPin size={12} /> {project.address}
                </a>
              )}
            </div>
          </div>

          {/* 右：ワンタップアクション群 */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={() => {
                recordQuickCallResult(project.id, '会話', '今日のToDoから架電会話記録');
                showToast(`📞 「${project.clinicName}」に【会話 (+3p)】を記録し次アクションを更新しました！`);
              }}
              style={{
                minHeight: '38px',
                padding: '0.35rem 0.65rem',
                borderRadius: '0.45rem',
                border: '1px solid #93c5fd',
                backgroundColor: '#eff6ff',
                color: '#1d4ed8',
                fontSize: '0.76rem',
                fontWeight: 800,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.25rem'
              }}
              title="電話会話(+3p)を記録して次のToDoへ自動更新"
            >
              <Phone size={13} /> 会話(+3p)
            </button>

            <button
              type="button"
              onClick={() => {
                recordQuickCallResult(project.id, '不在', '今日のToDoから架電不在記録');
                showToast(`📞 「${project.clinicName}」に【不在 (+1p)】を記録し再架電ToDoを設定しました`);
              }}
              style={{
                minHeight: '38px',
                padding: '0.35rem 0.65rem',
                borderRadius: '0.45rem',
                border: '1px solid #cbd5e1',
                backgroundColor: '#f8fafc',
                color: '#475569',
                fontSize: '0.76rem',
                fontWeight: 700,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.25rem'
              }}
              title="不在(+1p)を記録して明日の再架電ToDoへ更新"
            >
              <PhoneOff size={13} /> 不在(+1p)
            </button>

            <div className="postpone-container" style={{ position: 'relative' }}>
              <button
                type="button"
                onClick={() => setPostponeMenuId(postponeMenuId === action.id ? null : action.id)}
                style={{
                  minHeight: '38px',
                  padding: '0.35rem 0.65rem',
                  borderRadius: '0.45rem',
                  border: '1px solid #cbd5e1',
                  backgroundColor: '#ffffff',
                  color: '#334155',
                  fontSize: '0.76rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.25rem'
                }}
              >
                <Clock size={13} /> 延期
              </button>

              {postponeMenuId === action.id && (
                <div
                  style={{
                    position: 'absolute',
                    right: 0,
                    top: '100%',
                    marginTop: '4px',
                    backgroundColor: '#ffffff',
                    border: '1px solid #cbd5e1',
                    borderRadius: '0.5rem',
                    boxShadow: '0 8px 20px rgba(0,0,0,0.14)',
                    zIndex: 60,
                    minWidth: '145px',
                    overflow: 'hidden',
                    display: 'flex',
                    flexDirection: 'column'
                  }}
                >
                  {[
                    { label: '📅 明日へ (+1日)', days: 1 },
                    { label: '⏩ +3日後へ', days: 3 },
                    { label: '🗓️ 来週へ (+7日)', days: 7 }
                  ].map(opt => (
                    <button
                      key={opt.days}
                      type="button"
                      onClick={() => {
                        postponeAction(action.id, opt.days);
                        setPostponeMenuId(null);
                        showToast(`📅 期限を +${opt.days}日 延期しました`);
                      }}
                      style={{
                        padding: '0.55rem 0.8rem',
                        textAlign: 'left',
                        border: 'none',
                        borderBottom: '1px solid #f1f5f9',
                        background: '#ffffff',
                        cursor: 'pointer',
                        fontSize: '0.8rem',
                        fontWeight: 700
                      }}
                      className="hover-bg-gray"
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {kind === 'upcoming' && (
              <button
                type="button"
                onClick={() => handleBringToToday(action, project.clinicName)}
                style={{
                  minHeight: '38px',
                  padding: '0.35rem 0.7rem',
                  borderRadius: '0.45rem',
                  border: '1px solid #f59e0b',
                  backgroundColor: '#fffbeb',
                  color: '#b45309',
                  fontSize: '0.76rem',
                  fontWeight: 800,
                  cursor: 'pointer'
                }}
              >
                🔥 今日やる！へ移動
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                handleCompleteAction(action.id);
                showToast(`🎉 「${project.clinicName}」のToDoを完了しました！`);
              }}
              style={{
                minHeight: '38px',
                padding: '0.35rem 0.9rem',
                borderRadius: '0.45rem',
                border: 'none',
                backgroundColor: isOverdue ? '#dc2626' : '#059669',
                color: '#ffffff',
                fontSize: '0.8rem',
                fontWeight: 900,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.3rem'
              }}
            >
              <Check size={15} /> 完了
            </button>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div style={{ maxWidth: '1280px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '1.1rem', paddingBottom: '4rem' }}>
      {/* トーストフィードバック */}
      {toastMsg && (
        <div
          style={{
            position: 'fixed',
            bottom: '1.5rem',
            left: '50%',
            transform: 'translateX(-50%)',
            backgroundColor: '#0f172a',
            color: '#ffffff',
            padding: '0.75rem 1.25rem',
            borderRadius: '0.65rem',
            boxShadow: '0 10px 25px rgba(0,0,0,0.25)',
            zIndex: 9998,
            fontSize: '0.86rem',
            fontWeight: 800,
            borderLeft: '4px solid #10b981'
          }}
        >
          {toastMsg}
        </div>
      )}

      {/* 1. 上部フォーカスヘッダー */}
      <div
        style={{
          background: 'linear-gradient(135deg, #0f172a 0%, #1e3a8a 65%, #047857 100%)',
          borderRadius: '1rem',
          padding: '1.25rem 1.5rem',
          color: '#ffffff',
          display: 'flex',
          flexDirection: 'column',
          gap: '0.9rem',
          boxShadow: '0 10px 24px -5px rgba(15, 23, 42, 0.28)'
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.85rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
            <div
              style={{
                width: '48px',
                height: '48px',
                borderRadius: '0.8rem',
                backgroundColor: 'rgba(255,255,255,0.14)',
                border: '1px solid rgba(255,255,255,0.25)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
            >
              <Target size={26} color="#fde68a" />
            </div>
            <div>
              <h1 style={{ margin: 0, fontSize: '1.38rem', fontWeight: 900, letterSpacing: '-0.02em' }}>
                🎯 今日のToDo・フォーカス{' '}
                <span style={{ fontSize: '0.88rem', color: '#93c5fd', fontWeight: 700 }}>
                  （{todayDisplayLabel}）
                </span>
              </h1>
              <div style={{ fontSize: '0.8rem', color: '#cbd5e1', marginTop: '0.2rem', fontWeight: 600 }}>
                「超かんたん司令室」の 🎯 次にやること と双方向でリアルタイム完全連動しています
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={() => setShowAddForm(prev => !prev)}
              style={{
                padding: '0.5rem 0.95rem',
                borderRadius: '0.55rem',
                border: 'none',
                backgroundColor: '#f59e0b',
                color: '#0f172a',
                fontSize: '0.82rem',
                fontWeight: 900,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.35rem'
              }}
            >
              <Plus size={16} /> 新規ToDoを追加
            </button>
            <button
              type="button"
              onClick={() => setShowQuickNotifPanel(prev => !prev)}
              style={{
                padding: '0.5rem 0.95rem',
                borderRadius: '0.55rem',
                border: '1px solid rgba(255,255,255,0.35)',
                backgroundColor: showQuickNotifPanel ? '#ffffff' : 'rgba(255,255,255,0.14)',
                color: showQuickNotifPanel ? '#0f172a' : '#ffffff',
                fontSize: '0.82rem',
                fontWeight: 800,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.35rem'
              }}
            >
              <Bell size={15} /> 🔔 通知・アラート設定
            </button>
            <button
              type="button"
              onClick={() => navigate('/')}
              style={{
                padding: '0.5rem 0.9rem',
                borderRadius: '0.55rem',
                border: '1px solid rgba(255,255,255,0.28)',
                backgroundColor: 'rgba(255,255,255,0.08)',
                color: '#e2e8f0',
                fontSize: '0.8rem',
                fontWeight: 700,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.3rem'
              }}
            >
              <Zap size={14} color="#fde68a" /> 司令室
            </button>
          </div>
        </div>

        {/* 今日の進捗ゲージ */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', flexWrap: 'wrap' }}>
          <div style={{ flex: 1, minWidth: '220px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.76rem', fontWeight: 700, marginBottom: '0.28rem', color: '#e2e8f0' }}>
              <span>本日の達成進捗（本日完了 {completedTodayCount}件 / 残 {totalTodayFocus}件）</span>
              <strong style={{ color: '#6ee7b7' }}>{completionPct}% 完了</strong>
            </div>
            <div style={{ width: '100%', height: '8px', backgroundColor: 'rgba(0,0,0,0.35)', borderRadius: '999px', overflow: 'hidden' }}>
              <div
                style={{
                  width: `${completionPct}%`,
                  height: '100%',
                  background: 'linear-gradient(90deg, #f59e0b, #10b981)',
                  transition: 'width 0.3s ease'
                }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* クイック：新規ToDo追加フォーム */}
      {showAddForm && (
        <form
          onSubmit={handleCreateTodo}
          className="card"
          style={{
            padding: '1rem 1.25rem',
            border: '2px solid #f59e0b',
            backgroundColor: '#fffbeb',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.75rem'
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <strong style={{ fontSize: '0.94rem', color: '#92400e', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <Plus size={17} /> ➕ 新規ToDo（🎯 次にやること）を追加・即時同期
            </strong>
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748b' }}
            >
              <X size={18} />
            </button>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '0.65rem' }}>
            <div>
              <label style={{ display: 'block', fontSize: '0.76rem', fontWeight: 800, color: '#334155', marginBottom: '0.25rem' }}>
                対象クリニック・企業
              </label>
              <select
                className="input-field"
                value={newTodoProjectId}
                onChange={e => setNewTodoProjectId(e.target.value)}
                style={{ width: '100%', backgroundColor: '#ffffff', fontWeight: 700 }}
              >
                {activeProjects.map(p => (
                  <option key={p.id} value={p.id}>
                    {p.clinicName}（{normalizeProgressStage(p)}）
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.76rem', fontWeight: 800, color: '#334155', marginBottom: '0.25rem' }}>
                やること（司令室の「🎯 次にやること」に連動）
              </label>
              <input
                type="text"
                className="input-field"
                value={newTodoTitle}
                onChange={e => setNewTodoTitle(e.target.value)}
                placeholder="例: 院長先生へ見積フォロー架電"
                style={{ width: '100%', backgroundColor: '#ffffff' }}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.76rem', fontWeight: 800, color: '#334155', marginBottom: '0.25rem' }}>
                期限（ワンクリック選択も可）
              </label>
              <div style={{ display: 'flex', gap: '0.35rem', alignItems: 'center', flexWrap: 'wrap' }}>
                <input
                  type="date"
                  className="input-field"
                  value={newTodoDeadline}
                  onChange={e => setNewTodoDeadline(e.target.value)}
                  style={{ flex: 1, minWidth: '130px', backgroundColor: '#ffffff' }}
                />
                {[
                  { label: '今日', val: todayStr },
                  { label: '明日', val: tomorrowStr },
                  { label: '+3日', val: threeDaysStr }
                ].map(b => (
                  <button
                    key={b.label}
                    type="button"
                    onClick={() => setNewTodoDeadline(b.val)}
                    style={{
                      padding: '0.35rem 0.55rem',
                      borderRadius: '0.38rem',
                      border: newTodoDeadline === b.val ? '2px solid #d97706' : '1px solid #cbd5e1',
                      backgroundColor: newTodoDeadline === b.val ? '#fef3c7' : '#ffffff',
                      fontSize: '0.74rem',
                      fontWeight: 800,
                      cursor: 'pointer'
                    }}
                  >
                    {b.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', gap: '0.65rem', alignItems: 'center', flexWrap: 'wrap' }}>
            <input
              type="text"
              className="input-field"
              value={newTodoMemo}
              onChange={e => setNewTodoMemo(e.target.value)}
              placeholder="メモ・確認ポイント（任意）"
              style={{ flex: 1, minWidth: '220px', backgroundColor: '#ffffff' }}
            />
            <button type="submit" className="btn btn-primary" style={{ fontWeight: 800, padding: '0.5rem 1.1rem' }}>
              <Check size={16} /> この内容で登録・同期する
            </button>
          </div>
        </form>
      )}

      {/* クイック：インライン通知・アラート設定パネル */}
      {showQuickNotifPanel && (
        <div
          className="card"
          style={{
            padding: '1rem 1.25rem',
            border: '2px solid #3b82f6',
            backgroundColor: '#eff6ff',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.75rem'
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
            <strong style={{ fontSize: '0.94rem', color: '#1e3a8a', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <Bell size={17} color="#2563eb" /> 🔔 クイック通知・アラート設定（即時反映）
            </strong>
            <div style={{ display: 'flex', gap: '0.45rem', alignItems: 'center' }}>
              <button
                type="button"
                className="btn btn-outline"
                onClick={() => {
                  sendTestNotification();
                  showToast('🔔 テスト通知を送信しました');
                }}
                style={{ fontSize: '0.76rem', padding: '0.3rem 0.65rem', backgroundColor: '#ffffff', fontWeight: 800 }}
              >
                テスト通知を試す
              </button>
              <button
                type="button"
                className="btn btn-outline"
                onClick={() => navigate('/settings#notifications')}
                style={{ fontSize: '0.76rem', padding: '0.3rem 0.65rem', backgroundColor: '#ffffff', fontWeight: 800, display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}
              >
                <SettingsIcon size={13} /> 詳細設定画面へ
              </button>
              <button
                type="button"
                onClick={() => setShowQuickNotifPanel(false)}
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#475569' }}
              >
                <X size={18} />
              </button>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: '0.6rem' }}>
            {[
              {
                key: 'showToasts' as const,
                label: 'トースト通知表示',
                val: notifSettings.showToasts
              },
              {
                key: 'focusMode' as const,
                label: '集中モード（危険のみ）',
                val: notifSettings.focusMode
              },
              {
                key: 'alertOverdueTodo' as const,
                label: '🔴 期限超過アラート',
                val: notifSettings.alertOverdueTodo
              },
              {
                key: 'alertTodayTodo' as const,
                label: '🟠 本日締切ToDo通知',
                val: notifSettings.alertTodayTodo
              }
            ].map(item => (
              <div
                key={item.key}
                onClick={() => updateNotifSettings({ [item.key]: !item.val })}
                style={{
                  backgroundColor: '#ffffff',
                  border: '1px solid #bfdbfe',
                  borderRadius: '0.55rem',
                  padding: '0.55rem 0.8rem',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  cursor: 'pointer'
                }}
              >
                <span style={{ fontSize: '0.8rem', fontWeight: 800, color: '#1e293b' }}>{item.label}</span>
                {item.val ? <ToggleRight size={28} color="#059669" /> : <ToggleLeft size={28} color="#94a3b8" />}
              </div>
            ))}

            <div
              style={{
                backgroundColor: '#ffffff',
                border: '1px solid #bfdbfe',
                borderRadius: '0.55rem',
                padding: '0.45rem 0.8rem',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '0.4rem'
              }}
            >
              <span style={{ fontSize: '0.78rem', fontWeight: 800, color: '#1e293b' }}>⏰ 放置検知日数</span>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                <input
                  type="number"
                  min={1}
                  max={90}
                  value={notifSettings.stalledDaysThreshold ?? 7}
                  onChange={e => updateNotifSettings({ stalledDaysThreshold: Math.max(1, Number(e.target.value) || 7) })}
                  style={{ width: '52px', textAlign: 'right', padding: '0.2rem 0.35rem', borderRadius: '0.3rem', border: '1px solid #cbd5e1', fontWeight: 800 }}
                />
                <span style={{ fontSize: '0.75rem' }}>日〜</span>
              </div>
            </div>

            <div
              style={{
                backgroundColor: '#ffffff',
                border: '1px solid #bfdbfe',
                borderRadius: '0.55rem',
                padding: '0.45rem 0.8rem',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '0.4rem'
              }}
            >
              <span style={{ fontSize: '0.78rem', fontWeight: 800, color: '#1e293b' }}>🚨 設置前警告</span>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                <input
                  type="number"
                  min={0}
                  max={30}
                  value={notifSettings.dangerAlertDaysBeforeInstall ?? 3}
                  onChange={e => updateNotifSettings({ dangerAlertDaysBeforeInstall: Math.max(0, Number(e.target.value) || 0) })}
                  style={{ width: '52px', textAlign: 'right', padding: '0.2rem 0.35rem', borderRadius: '0.3rem', border: '1px solid #cbd5e1', fontWeight: 800 }}
                />
                <span style={{ fontSize: '0.75rem' }}>日前〜</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 2. 4つのシンプル集計＆切替カード */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '0.75rem' }}>
        {[
          {
            id: 'today' as DashboardTab,
            title: '🔥 今日やること (ToDo)',
            count: totalTodayFocus,
            sub: `期限超過 ${overdueActions.length}件 / 本日 ${todayActions.length}件`,
            color: overdueActions.length > 0 ? '#dc2626' : '#d97706',
            activeBg: '#fffbeb',
            activeBd: overdueActions.length > 0 ? '#dc2626' : '#f59e0b'
          },
          {
            id: 'all_next' as DashboardTab,
            title: '🎯 次にやること全体',
            count: activeActions.length,
            sub: `明日以降 ${upcomingActions.length}件 ・全${activeProjects.length}案件連携`,
            color: '#1d4ed8',
            activeBg: '#eff6ff',
            activeBd: '#2563eb'
          },
          {
            id: 'alerts' as DashboardTab,
            title: '🚨 要注意アラート',
            count: dangerAlerts.length,
            sub: `設置前${notifSettings.dangerAlertDaysBeforeInstall ?? 3}日・放置${notifSettings.stalledDaysThreshold ?? 7}日以上`,
            color: dangerAlerts.length > 0 ? '#b91c1c' : '#475569',
            activeBg: '#fef2f2',
            activeBd: '#dc2626'
          },
          {
            id: 'schedule' as DashboardTab,
            title: '📅 デモ・現調・設置予定',
            count: pendingScheduleCount,
            sub: 'デモ日時・現調・設置予定を日付順表示',
            color: '#0f766e',
            activeBg: '#ecfeff',
            activeBd: '#0891b2'
          }
        ].map(card => {
          const isSelected = activeTab === card.id;
          return (
            <button
              key={card.id}
              type="button"
              onClick={() => setActiveTab(card.id)}
              style={{
                textAlign: 'left',
                padding: '0.9rem 1.05rem',
                borderRadius: '0.75rem',
                backgroundColor: isSelected ? card.activeBg : '#ffffff',
                border: isSelected ? `2px solid ${card.activeBd}` : '1px solid #e2e8f0',
                cursor: 'pointer',
                boxShadow: isSelected ? '0 4px 12px rgba(15, 23, 42, 0.08)' : '0 1px 3px rgba(15, 23, 42, 0.03)',
                transition: 'all 0.15s ease'
              }}
            >
              <div style={{ fontSize: '0.8rem', fontWeight: 800, color: '#475569', marginBottom: '0.25rem' }}>
                {card.title}
              </div>
              <div style={{ fontSize: '1.55rem', fontWeight: 900, color: card.color, lineHeight: 1.15 }}>
                {card.count} <span style={{ fontSize: '0.82rem', fontWeight: 700 }}>件</span>
              </div>
              <div style={{ fontSize: '0.73rem', color: '#64748b', marginTop: '0.25rem', fontWeight: 600 }}>
                {card.sub}
              </div>
            </button>
          );
        })}
      </div>

      {/* 3. タブ別メインビュー */}
      {activeTab === 'today' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.95rem' }}>
          {overdueActions.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', color: '#dc2626', fontWeight: 900, fontSize: '0.95rem' }}>
                <AlertTriangle size={18} />
                <span>🔴 期限超過（最優先・{overdueActions.length}件）</span>
              </div>
              {overdueActions.map(a => renderTodoCard(a, 'overdue'))}
            </div>
          )}

          {todayActions.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', color: '#b45309', fontWeight: 900, fontSize: '0.95rem' }}>
                <Calendar size={18} />
                <span>🟠 本日締切（{todayActions.length}件）</span>
              </div>
              {todayActions.map(a => renderTodoCard(a, 'today'))}
            </div>
          )}

          {totalTodayFocus === 0 && (
            <div className="card" style={{ textAlign: 'center', padding: '2rem 1.25rem', border: '1.5px solid #a7f3d0', backgroundColor: '#ecfdf5' }}>
              <div style={{ fontSize: '1.1rem', fontWeight: 900, color: '#065f46', marginBottom: '0.35rem' }}>
                🎉 今日の期限タスクはすべて片付いています！
              </div>
              <p style={{ fontSize: '0.84rem', color: '#047857', margin: '0 0 1rem 0' }}>
                明日以降の「🎯 次にやること」から前倒しで対応するか、上の「➕ 新規ToDoを追加」から登録できます。
              </p>

              {upcomingActions.length > 0 && (
                <div style={{ textAlign: 'left', maxWidth: '820px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                  <div style={{ fontSize: '0.8rem', fontWeight: 800, color: '#1e3a8a', marginBottom: '0.2rem' }}>
                    ⏩ 明日以降の「🎯 次にやること」（先取り候補）:
                  </div>
                  {upcomingActions.slice(0, 3).map(a => renderTodoCard(a, 'upcoming'))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {activeTab === 'all_next' && (
        <div className="card" style={{ padding: '1rem 1.25rem', display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
            <div>
              <h3 style={{ margin: 0, fontSize: '1.02rem', fontWeight: 900, color: '#0f172a' }}>
                🎯 全案件の「次にやること」一覧（➔ ワンクリックで今日へ連携）
              </h3>
              <div style={{ fontSize: '0.78rem', color: '#64748b', marginTop: '0.15rem' }}>
                超かんたん司令室の各カードと1対1で同期されています。「⬆️ 今日やるへ追加」で本日締切へ即変更できます。
              </div>
            </div>
            <div style={{ position: 'relative', minWidth: '250px', flex: '0 1 320px' }}>
              <Search size={15} color="#94a3b8" style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)' }} />
              <input
                type="text"
                className="input-field"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder="クリニック名・やること・住所で絞込..."
                style={{ width: '100%', paddingLeft: '32px', fontSize: '0.84rem' }}
              />
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
            {allNextItems.map(({ project, nextAct }) => {
              const stage = normalizeProgressStage(project);
              const isOverOrToday = nextAct?.deadline && nextAct.deadline.slice(0, 10) <= todayStr;
              return (
                <div
                  key={project.id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: '0.65rem',
                    padding: '0.75rem 0.95rem',
                    borderRadius: '0.6rem',
                    border: '1px solid #e2e8f0',
                    backgroundColor: isOverOrToday ? '#fffbeb' : '#ffffff'
                  }}
                >
                  <div style={{ flex: '1 1 280px', minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                      <span
                        style={{
                          fontSize: '0.7rem',
                          fontWeight: 800,
                          padding: '0.1rem 0.45rem',
                          borderRadius: '0.3rem',
                          backgroundColor: stage === '受注' ? '#dcfce7' : '#eff6ff',
                          color: stage === '受注' ? '#166534' : '#1e40af'
                        }}
                      >
                        {stage}
                      </span>
                      <button
                        type="button"
                        onClick={() => setDetailProjectId(project.id)}
                        style={{
                          background: 'none',
                          border: 'none',
                          padding: 0,
                          fontSize: '0.95rem',
                          fontWeight: 800,
                          color: '#0f172a',
                          cursor: 'pointer',
                          textDecoration: 'underline',
                          textDecorationColor: '#cbd5e1'
                        }}
                      >
                        {project.clinicName}
                      </button>
                      {nextAct?.deadline && (
                        <span
                          style={{
                            fontSize: '0.73rem',
                            fontWeight: 800,
                            color: nextAct.deadline.slice(0, 10) < todayStr ? '#dc2626' : nextAct.deadline.slice(0, 10) === todayStr ? '#b45309' : '#0f766e'
                          }}
                        >
                          📅 {nextAct.deadline}
                        </span>
                      )}
                    </div>
                    <div style={{ fontSize: '0.84rem', fontWeight: 700, color: nextAct ? '#1e3a8a' : '#94a3b8', marginTop: '0.2rem' }}>
                      {nextAct ? `🎯 ${nextAct.title}` : '未設定（下のボタンから設定できます）'}
                    </div>
                    {(() => {
                      const demoInfo = extractProjectDemoInfo(project);
                      if (!demoInfo || (normalizeProgressStage(project) !== 'デモ' && nextAct?.deadline !== demoInfo.date)) {
                        return null;
                      }
                      return (
                        <div style={{ marginTop: '0.25rem' }}>
                          <span style={{ fontSize: '0.73rem', fontWeight: 800, backgroundColor: '#ede9fe', color: '#5b21b6', border: '1px solid #c4b5fd', padding: '0.12rem 0.5rem', borderRadius: '0.35rem' }}>
                            🗓️ デモ日時: {demoInfo.date}{demoInfo.time ? ` ${demoInfo.time}` : ''}（{demoInfo.type}）
                          </span>
                        </div>
                      );
                    })()}
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                    {nextAct ? (
                      <>
                        {isOverOrToday ? (
                          <span style={{ fontSize: '0.74rem', fontWeight: 800, color: '#b45309', backgroundColor: '#fef3c7', padding: '0.25rem 0.6rem', borderRadius: '999px' }}>
                            🔥 今日のToDo連動中
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleBringToToday(nextAct, project.clinicName)}
                            style={{
                              padding: '0.35rem 0.7rem',
                              borderRadius: '0.45rem',
                              border: '1px solid #f59e0b',
                              backgroundColor: '#fffbeb',
                              color: '#b45309',
                              fontSize: '0.76rem',
                              fontWeight: 800,
                              cursor: 'pointer'
                            }}
                          >
                            ⬆️ 今日やるへ追加
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            handleCompleteAction(nextAct.id);
                            showToast(`✅ 「${project.clinicName}」の次アクションを完了にしました`);
                          }}
                          style={{
                            padding: '0.35rem 0.7rem',
                            borderRadius: '0.45rem',
                            border: 'none',
                            backgroundColor: '#059669',
                            color: '#ffffff',
                            fontSize: '0.76rem',
                            fontWeight: 800,
                            cursor: 'pointer'
                          }}
                        >
                          完了
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setNewTodoProjectId(project.id);
                          setNewTodoDeadline(todayStr);
                          setShowAddForm(true);
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                        style={{
                          padding: '0.35rem 0.7rem',
                          borderRadius: '0.45rem',
                          border: '1px solid #2563eb',
                          backgroundColor: '#eff6ff',
                          color: '#1d4ed8',
                          fontSize: '0.76rem',
                          fontWeight: 800,
                          cursor: 'pointer'
                        }}
                      >
                        ➕ 次にやることを設定
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {activeTab === 'alerts' && (
        <div className="card" style={{ padding: '1rem 1.25rem', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
            <div>
              <h3 style={{ margin: 0, fontSize: '1.02rem', fontWeight: 900, color: '#991b1b', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <AlertTriangle size={18} color="#dc2626" /> 🚨 要注意アラート一覧（通知設定と完全連動）
              </h3>
              <div style={{ fontSize: '0.78rem', color: '#64748b', marginTop: '0.15rem' }}>
                現在基準：設置前 {notifSettings.dangerAlertDaysBeforeInstall ?? 3}日以内のゲート未完 ＆ 最終活動から {notifSettings.stalledDaysThreshold ?? 7}日以上放置
              </div>
            </div>
            <button
              type="button"
              className="btn btn-outline"
              onClick={() => setShowQuickNotifPanel(true)}
              style={{ fontSize: '0.78rem', fontWeight: 800 }}
            >
              ⚙️ 基準日数を変更する
            </button>
          </div>

          {dangerAlerts.length === 0 ? (
            <div style={{ padding: '2rem', textAlign: 'center', color: '#166534', backgroundColor: '#ecfdf5', borderRadius: '0.6rem', fontWeight: 700 }}>
              <CheckCircle2 size={22} style={{ verticalAlign: 'middle', marginRight: '0.4rem' }} />
              現在、条件に該当する要注意・停滞アラートはありません！
            </div>
          ) : (
            dangerAlerts.map(item => (
              <div
                key={item.id}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: '0.75rem',
                  padding: '0.85rem 1rem',
                  borderRadius: '0.6rem',
                  backgroundColor: item.category === 'install_gate' ? '#fef2f2' : '#fffbeb',
                  border: item.category === 'install_gate' ? '1.5px solid #fca5a5' : '1px solid #fcd34d'
                }}
              >
                <div style={{ flex: '1 1 280px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap', marginBottom: '0.25rem' }}>
                    <span
                      style={{
                        fontSize: '0.72rem',
                        fontWeight: 900,
                        padding: '0.14rem 0.55rem',
                        borderRadius: '999px',
                        backgroundColor: item.category === 'install_gate' ? '#dc2626' : '#d97706',
                        color: '#ffffff'
                      }}
                    >
                      {item.badgeText}
                    </span>
                    <strong style={{ fontSize: '0.96rem', color: '#0f172a' }}>{item.project.clinicName}</strong>
                  </div>
                  <div style={{ fontSize: '0.8rem', color: '#475569' }}>{item.reasonText}</div>
                </div>

                <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    onClick={() => {
                      upsertProjectNextAction(item.project.id, {
                        title:
                          item.category === 'install_gate'
                            ? `🚨 設置直前確認: ${item.reasonText}`
                            : `⏰ 放置フォロー連絡（状況確認）`,
                        deadline: todayStr,
                        priority: '高'
                      });
                      showToast(`🔥 「${item.project.clinicName}」を今日のToDoに追加しました！`);
                      setActiveTab('today');
                    }}
                    style={{
                      padding: '0.38rem 0.75rem',
                      borderRadius: '0.45rem',
                      border: 'none',
                      backgroundColor: '#dc2626',
                      color: '#ffffff',
                      fontSize: '0.76rem',
                      fontWeight: 800,
                      cursor: 'pointer'
                    }}
                  >
                    🔥 今日のToDoへ追加
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline"
                    onClick={() => setDetailProjectId(item.project.id)}
                    style={{ padding: '0.38rem 0.75rem', fontSize: '0.76rem', fontWeight: 800, backgroundColor: '#ffffff' }}
                  >
                    詳細確認 <ArrowUpRight size={13} />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {activeTab === 'schedule' && (
        <div className="card" style={{ padding: '1rem 1.25rem', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          <h3 style={{ margin: 0, fontSize: '1.02rem', fontWeight: 900, color: '#0f766e', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
            <Clock size={18} color="#0891b2" /> 📅 デモ・現調・本体設置スケジュール（直近順）
          </h3>

          {scheduledProjects.length === 0 ? (
            <div style={{ padding: '2rem', textAlign: 'center', color: '#64748b', fontSize: '0.86rem' }}>
              現在、デモ・現地調査日・設置日が設定されている案件はありません。
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
              {scheduledProjects.map(p => {
                const gate = getProjectSpecAndGateSummary(p);
                const stage = normalizeProgressStage(p);
                const demoInfo = extractProjectDemoInfo(p);
                const isDone = !!p.pipelineMap?.scheduleCompleted;
                return (
                  <div
                    key={p.id}
                    onClick={() => setDetailProjectId(p.id)}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      flexWrap: 'wrap',
                      gap: '0.65rem',
                      padding: '0.75rem 0.95rem',
                      borderRadius: '0.6rem',
                      border: isDone ? '1px solid #bbf7d0' : '1px solid #cbd5e1',
                      backgroundColor: isDone ? '#f0fdf4' : '#ffffff',
                      opacity: isDone ? 0.8 : 1,
                      cursor: 'pointer'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
                      {isDone && (
                        <span style={{ fontSize: '0.75rem', fontWeight: 900, backgroundColor: '#16a34a', color: '#ffffff', padding: '0.2rem 0.6rem', borderRadius: '999px' }}>
                          ✅ 済
                        </span>
                      )}
                      {demoInfo && (
                        <span style={{ fontSize: '0.75rem', fontWeight: 800, backgroundColor: '#f5f3ff', color: '#6d28d9', padding: '0.2rem 0.55rem', borderRadius: '0.35rem', border: '1px solid #c4b5fd' }}>
                          💻 {demoInfo.type}: {demoInfo.date}{demoInfo.time ? ` ${demoInfo.time}` : ''}
                        </span>
                      )}
                      {p.surveyDate && (
                        <span style={{ fontSize: '0.75rem', fontWeight: 800, backgroundColor: '#eff6ff', color: '#1d4ed8', padding: '0.2rem 0.55rem', borderRadius: '0.35rem', border: '1px solid #bfdbfe' }}>
                          🔌 現調: {p.surveyDate}
                        </span>
                      )}
                      {p.installationDate && (
                        <span style={{ fontSize: '0.75rem', fontWeight: 900, backgroundColor: '#ecfdf5', color: '#047857', padding: '0.2rem 0.55rem', borderRadius: '0.35rem', border: '1px solid #6ee7b7' }}>
                          🚚 設置: {p.installationDate}
                        </span>
                      )}
                      <strong style={{ fontSize: '0.96rem', color: '#0f172a' }}>{p.clinicName}</strong>
                      <span style={{ fontSize: '0.74rem', color: '#475569' }}>({stage} / {gate.introPhase})</span>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                      {!isDone && (
                        <>
                          <span style={{ fontSize: '0.72rem', fontWeight: 800, padding: '0.16rem 0.5rem', borderRadius: '0.3rem', backgroundColor: gate.creditApproved ? '#dcfce7' : '#fef3c7', color: gate.creditApproved ? '#166534' : '#b45309' }}>
                            {gate.creditApproved ? '💳 クレカ審査OK' : '⚠️ クレカ審査前'}
                          </span>
                          <span style={{ fontSize: '0.72rem', fontWeight: 800, padding: '0.16rem 0.5rem', borderRadius: '0.3rem', backgroundColor: gate.surveyReadyCount === 5 ? '#dcfce7' : '#f1f5f9', color: gate.surveyReadyCount === 5 ? '#166534' : '#334155' }}>
                            🔌 現調 {gate.surveyReadyCount}/5
                          </span>
                        </>
                      )}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleScheduleCompleted(p);
                        }}
                        style={{
                          minHeight: '34px',
                          padding: '0.25rem 0.7rem',
                          borderRadius: '0.4rem',
                          border: isDone ? '1px solid #cbd5e1' : '1px solid #16a34a',
                          backgroundColor: isDone ? '#ffffff' : '#16a34a',
                          color: isDone ? '#475569' : '#ffffff',
                          fontSize: '0.74rem',
                          fontWeight: 800,
                          cursor: 'pointer'
                        }}
                      >
                        {isDone ? '↩️ 予定に戻す' : '✅ 済にする'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* 案件詳細パネル（画面遷移なしで全編集完結） */}
      <ProjectDetailsPanel
        project={detailProject}
        actions={actions}
        onClose={() => setDetailProjectId(null)}
        onCompleteAction={handleCompleteAction}
        onPostponeAction={postponeAction}
        onUpdateProject={updateProject}
      />
    </div>
  );
}
