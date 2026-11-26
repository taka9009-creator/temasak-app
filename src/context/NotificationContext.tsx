import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import { v4 as uuidv4 } from 'uuid';
import { useProjects } from './ProjectContext';
import { differenceInDays, format } from 'date-fns';
import { getProjectSpecAndGateSummary, normalizeProgressStage } from '../types';

export type NotificationType = 'task' | 'alert' | 'info';

export interface AppNotification {
  id: string;
  title: string;
  message: string;
  type: NotificationType;
  createdAt: string;
  isRead: boolean;
  actionable?: boolean;
  actionData?: {
    taskId?: string;
    projectId?: string;
  };
}

export interface NotificationSettings {
  showToasts: boolean;
  showBadge: boolean;
  focusMode: boolean;
  browserNotifications: boolean;
  alertOverdueTodo: boolean;
  alertTodayTodo: boolean;
  alertStalledProjects: boolean;
  stalledDaysThreshold: number;
  alertBeforeInstall: boolean;
  dangerAlertDaysBeforeInstall: number;
  // 後方互換フィールド（UIには表示しない）
  emailAlerts?: boolean;
  slackIntegration?: boolean;
  dangerAlertCheckColor?: boolean;
  dangerAlertCheckCashless?: boolean;
}

const DEFAULT_NOTIFICATION_SETTINGS: NotificationSettings = {
  showToasts: true,
  showBadge: true,
  focusMode: false,
  browserNotifications: false,
  alertOverdueTodo: true,
  alertTodayTodo: true,
  alertStalledProjects: true,
  stalledDaysThreshold: 7,
  alertBeforeInstall: true,
  dangerAlertDaysBeforeInstall: 3,
  emailAlerts: true,
  slackIntegration: false,
  dangerAlertCheckColor: false,
  dangerAlertCheckCashless: false
};

interface NotificationContextType {
  notifications: AppNotification[];
  unreadCount: number;
  addNotification: (notification: Omit<AppNotification, 'id' | 'createdAt' | 'isRead'>) => void;
  markAsRead: (id: string) => void;
  markAllAsRead: () => void;
  removeNotification: (id: string) => void;
  clearAllNotifications: () => void;
  sendTestNotification: () => void;
  toasts: AppNotification[];
  removeToast: (id: string) => void;
  settings: NotificationSettings;
  updateSettings: (newSettings: Partial<NotificationSettings>) => void;
}

const NotificationContext = createContext<NotificationContextType | undefined>(undefined);

export const useNotifications = () => {
  const context = useContext(NotificationContext);
  if (!context) throw new Error('useNotifications must be used within a NotificationProvider');
  return context;
};

const SETTINGS_STORAGE_KEY = 'temasak-notification-settings';

function parseDateSafe(dateStr: string | undefined): Date | null {
  if (!dateStr) return null;
  const normalized = dateStr.length === 10 ? `${dateStr}T00:00:00` : dateStr;
  const d = new Date(normalized);
  return Number.isNaN(d.getTime()) ? null : d;
}

export const NotificationProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [toasts, setToasts] = useState<AppNotification[]>([]);
  const { actions, projects } = useProjects();

  const readIdsRef = useRef<Set<string>>(new Set());
  const dismissedIdsRef = useRef<Set<string>>(new Set());
  const hasShownBootSummaryRef = useRef<boolean>(false);

  const [settings, setSettings] = useState<NotificationSettings>(() => {
    try {
      const saved = localStorage.getItem(SETTINGS_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        return {
          ...DEFAULT_NOTIFICATION_SETTINGS,
          ...parsed,
          dangerAlertCheckColor: false,
          dangerAlertCheckCashless: false
        };
      }
    } catch (e) {}
    return DEFAULT_NOTIFICATION_SETTINGS;
  });

  useEffect(() => {
    try {
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
    } catch (e) {}
  }, [settings]);

  const updateSettings = (newSettings: Partial<NotificationSettings>) => {
    setSettings(prev => ({ ...prev, ...newSettings }));
  };

  const removeToast = (id: string) => {
    setToasts(prev => prev.filter(n => n.id !== id));
  };

  const showToastItem = (notif: AppNotification, autoDismissMs = 5500) => {
    setToasts(prev => {
      if (prev.some(t => t.id === notif.id)) return prev;
      return [...prev, notif];
    });
    if (!notif.actionable && autoDismissMs > 0) {
      setTimeout(() => {
        removeToast(notif.id);
      }, autoDismissMs);
    }
  };

  // 実データ（期限超過ToDo・本日締切ToDo・放置案件・設置直前ゲート未完）からアラートを自動検知・同期
  useEffect(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const todayStr = format(today, 'yyyy-MM-dd');
    const nowIso = new Date().toISOString();

    const projectMap = new Map(projects.map(p => [p.id, p]));
    const generatedAuto: AppNotification[] = [];

    let overdueCount = 0;
    let todayCount = 0;
    let dangerCount = 0;

    // 1. ToDo（未完了アクション）の期限超過・本日締切チェック
    actions.forEach(action => {
      if (action.status !== '未完了' || !action.deadline) return;
      const proj = projectMap.get(action.projectId);
      if (!proj || proj.status === '失注') return;

      const deadlineStr = action.deadline.slice(0, 10);
      const deadlineDate = parseDateSafe(deadlineStr);
      if (!deadlineDate) return;

      if (settings.alertOverdueTodo && deadlineStr < todayStr) {
        const diffDays = Math.max(1, differenceInDays(today, deadlineDate));
        const id = `auto-overdue-${action.id}`;
        overdueCount++;
        if (!dismissedIdsRef.current.has(id)) {
          generatedAuto.push({
            id,
            title: `🔴 期限超過（${diffDays}日遅れ）: ${proj.clinicName}`,
            message: `${action.title}（期限: ${deadlineStr}）`,
            type: 'alert',
            createdAt: nowIso,
            isRead: readIdsRef.current.has(id),
            actionable: true,
            actionData: { taskId: action.id, projectId: proj.id }
          });
        }
      } else if (settings.alertTodayTodo && deadlineStr === todayStr) {
        const id = `auto-today-${action.id}`;
        todayCount++;
        if (!dismissedIdsRef.current.has(id)) {
          generatedAuto.push({
            id,
            title: `🟠 本日締切のToDo: ${proj.clinicName}`,
            message: `${action.title}（本日 ${todayStr}）`,
            type: 'task',
            createdAt: nowIso,
            isRead: readIdsRef.current.has(id),
            actionable: true,
            actionData: { taskId: action.id, projectId: proj.id }
          });
        }
      }
    });

    // 2. 放置・停滞案件チェック & 設置直前ストッパー警告
    const stalledThreshold = Math.max(1, Number(settings.stalledDaysThreshold) || 7);
    const installDaysLimit = Math.max(0, Number(settings.dangerAlertDaysBeforeInstall) || 3);

    projects.forEach(p => {
      if (p.status === '失注') return;
      const stage = normalizeProgressStage(p);

      // 放置・停滞案件（受注以外で最終活動から閾値日数経過）
      if (settings.alertStalledProjects && stage !== '受注') {
        const lastDate = parseDateSafe(p.lastActivityAt);
        if (lastDate) {
          const stalledDays = differenceInDays(today, lastDate);
          if (stalledDays >= stalledThreshold) {
            const id = `auto-stalled-${p.id}`;
            dangerCount++;
            if (!dismissedIdsRef.current.has(id)) {
              generatedAuto.push({
                id,
                title: `⏰ ${stalledDays}日間未対応の案件: ${p.clinicName}`,
                message: `進捗「${stage}」で最終活動日（${p.lastActivityAt}）から動きがありません。フォローをご検討ください。`,
                type: 'alert',
                createdAt: nowIso,
                isRead: readIdsRef.current.has(id),
                actionable: false,
                actionData: { projectId: p.id }
              });
            }
          }
        }
      }

      // 設置直前ストッパー警告（設置日までの残日数以内で、必須ゲート未通過）
      if (settings.alertBeforeInstall && p.installationDate) {
        const installDate = parseDateSafe(p.installationDate);
        if (installDate) {
          const daysLeft = differenceInDays(installDate, today);
          if (daysLeft >= 0 && daysLeft <= installDaysLimit) {
            const gate = getProjectSpecAndGateSummary(p);
            const isNoSubsidy = p.pipelineMap?.subsidyName === '補助金なし（通常導入）';
            const isKzUsed =
              !isNoSubsidy &&
              (!!p.kzReferralDate ||
                !!p.pipelineMap?.kzStep1ConsentSent ||
                !!p.pipelineMap?.kzGrantAdopted ||
                !!p.memo?.includes('kz送客済'));

            const missingItems: string[] = [];
            if (!gate.creditApproved) missingItems.push('クレカ審査未通過');
            if (isKzUsed && !gate.kzFeePaid) missingItems.push('KIZASHI報酬未払(設置前必須)');
            if (gate.surveyReadyCount < 5) missingItems.push(`現調5項目(${gate.surveyReadyCount}/5)`);

            if (missingItems.length > 0) {
              const id = `auto-install-${p.id}`;
              dangerCount++;
              if (!dismissedIdsRef.current.has(id)) {
                generatedAuto.push({
                  id,
                  title: `🚨 設置${daysLeft === 0 ? '当日' : `まであと${daysLeft}日`} 要確認: ${p.clinicName}`,
                  message: `設置日(${p.installationDate})直前ですが未確認事項があります: ${missingItems.join('・')}`,
                  type: 'alert',
                  createdAt: nowIso,
                  isRead: readIdsRef.current.has(id),
                  actionable: false,
                  actionData: { projectId: p.id }
                });
              }
            }
          }
        }
      }
    });

    setNotifications(prev => {
      // 既存の読了状態を記憶
      prev.forEach(n => {
        if (n.isRead && n.id.startsWith('auto-')) {
          readIdsRef.current.add(n.id);
        }
      });
      const manualOnly = prev.filter(n => !n.id.startsWith('auto-'));
      const syncedAuto = generatedAuto.map(n => ({
        ...n,
        isRead: readIdsRef.current.has(n.id)
      }));
      return [...manualOnly, ...syncedAuto];
    });

    // 初回ロード時：設定に応じて件数サマリートーストを1回だけ通知（画面の過密防止）
    if (!hasShownBootSummaryRef.current && projects.length > 0) {
      hasShownBootSummaryRef.current = true;
      const hasDanger = overdueCount > 0 || dangerCount > 0;
      const shouldShow =
        settings.showToasts &&
        (hasDanger || (!settings.focusMode && todayCount > 0));

      if (shouldShow) {
        const parts: string[] = [];
        if (overdueCount > 0) parts.push(`期限超過 ${overdueCount}件`);
        if (todayCount > 0) parts.push(`本日締切 ${todayCount}件`);
        if (dangerCount > 0) parts.push(`要注意アラート ${dangerCount}件`);

        const summaryNotif: AppNotification = {
          id: `boot-summary-${todayStr}`,
          title: hasDanger ? '🚨 本日の要対応・アラートお知らせ' : '📅 本日のToDoリマインド',
          message: `${parts.join(' / ')} があります。「🎯 今日のToDo」または右上のベルから確認できます。`,
          type: hasDanger ? 'alert' : 'task',
          createdAt: nowIso,
          isRead: false,
          actionable: false
        };
        showToastItem(summaryNotif, 6000);
      }
    }
  }, [projects, actions, settings]);

  // タスク完了時は連動するトーストを消去し通知を既読化
  useEffect(() => {
    const completedTaskIds = new Set(actions.filter(a => a.status === '完了').map(a => a.id));
    if (completedTaskIds.size === 0) return;

    setNotifications(prev => {
      let changed = false;
      const next = prev.map(n => {
        if (!n.isRead && n.actionData?.taskId && completedTaskIds.has(n.actionData.taskId)) {
          changed = true;
          readIdsRef.current.add(n.id);
          return { ...n, isRead: true };
        }
        return n;
      });
      return changed ? next : prev;
    });

    setToasts(prev => {
      const next = prev.filter(t => !(t.actionData?.taskId && completedTaskIds.has(t.actionData.taskId)));
      return next.length !== prev.length ? next : prev;
    });
  }, [actions]);

  const unreadCount = notifications.filter(n => !n.isRead).length;

  const triggerBrowserNotification = (title: string, body: string) => {
    if (!settings.browserNotifications) return;
    if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
      try {
        new Notification(title, { body });
      } catch (e) {}
    }
  };

  const addNotification = (n: Omit<AppNotification, 'id' | 'createdAt' | 'isRead'>) => {
    const newNotification: AppNotification = {
      ...n,
      id: uuidv4(),
      createdAt: new Date().toISOString(),
      isRead: false
    };
    setNotifications(prev => [newNotification, ...prev]);

    if (settings.showToasts && (!settings.focusMode || newNotification.type === 'alert')) {
      showToastItem(newNotification, 5500);
    }
    triggerBrowserNotification(newNotification.title, newNotification.message);
  };

  const sendTestNotification = () => {
    const testNotif: AppNotification = {
      id: `test-${uuidv4()}`,
      title: '🔔 通知・アラート動作確認（テスト通知）',
      message: '設定は正常に連動しています！期限超過ToDo・放置案件・設置直前チェックをリアルタイムでお知らせします。',
      type: 'info',
      createdAt: new Date().toISOString(),
      isRead: false,
      actionable: false
    };
    setNotifications(prev => [testNotif, ...prev]);
    showToastItem(testNotif, 5500);
    triggerBrowserNotification(testNotif.title, testNotif.message);
  };

  const markAsRead = (id: string) => {
    if (id.startsWith('auto-')) {
      readIdsRef.current.add(id);
    }
    setNotifications(prev => prev.map(n => (n.id === id ? { ...n, isRead: true } : n)));
  };

  const markAllAsRead = () => {
    setNotifications(prev =>
      prev.map(n => {
        if (n.id.startsWith('auto-')) {
          readIdsRef.current.add(n.id);
        }
        return { ...n, isRead: true };
      })
    );
  };

  const removeNotification = (id: string) => {
    if (id.startsWith('auto-')) {
      dismissedIdsRef.current.add(id);
    }
    setNotifications(prev => prev.filter(n => n.id !== id));
  };

  const clearAllNotifications = () => {
    notifications.forEach(n => {
      if (n.id.startsWith('auto-')) {
        dismissedIdsRef.current.add(n.id);
      }
    });
    setNotifications([]);
  };

  return (
    <NotificationContext.Provider
      value={{
        notifications,
        unreadCount,
        addNotification,
        markAsRead,
        markAllAsRead,
        removeNotification,
        clearAllNotifications,
        sendTestNotification,
        toasts,
        removeToast,
        settings,
        updateSettings
      }}
    >
      {children}
    </NotificationContext.Provider>
  );
};
