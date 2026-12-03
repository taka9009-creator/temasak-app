import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { db } from '../lib/firebase';
import {
  collection,
  doc,
  setDoc,
  deleteDoc,
  query,
  onSnapshot
} from 'firebase/firestore';
import { v4 as uuidv4 } from 'uuid';
import { addDays, addMonths, format } from 'date-fns';
import {
  generateActionsOnStatusChange,
  generateActionsOnTaskCompletion,
  createDynamicAction,
  evaluateRulesOnQuickAction,
  scanMatchingProjectsForRule,
  createActionFromGlobalRule
} from '../utils/actionRules';
import { buildRoster42Dataset } from '../utils/roster42Data';
import { ACTION_POINT_RULES, SALES_PROGRESS_FLOW, getClinicTotalPoints, normalizeProgressStage, autoSyncProjectUpdates } from '../types';
import type { Project, NextAction, ProjectStatus, ActionPriority, Activity, QuickCallOutcome, LostReasonType, SalesProgressStage } from '../types';
import { useWorkflow } from './WorkflowContext';
import { useRules } from './RuleContext';
import type { GlobalRule } from './RuleContext';
import { useAuth } from './AuthContext';

// 本番始動用ストレージキー（復元済みの活動履歴・失注5件・基本情報を反映）
const LOCAL_PROJECTS_KEY = 'temasak_os_projects_recovered_v2';
const LOCAL_ACTIONS_KEY = 'temasak_os_actions_recovered_v2';
const CLOUD_RECOVERED_FLAG = 'temasak_cloud_recovered_v2';
const DELETED_PROJECT_IDS_KEY = 'temasak_deleted_project_ids_v1';

function getDeletedProjectIds(): Set<string> {
  try {
    const saved = localStorage.getItem(DELETED_PROJECT_IDS_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed)) {
        return new Set(parsed.filter((x): x is string => typeof x === 'string'));
      }
    }
  } catch (e) {}
  return new Set();
}

function addDeletedProjectId(id: string): void {
  try {
    const set = getDeletedProjectIds();
    set.add(id);
    localStorage.setItem(DELETED_PROJECT_IDS_KEY, JSON.stringify(Array.from(set)));
  } catch (e) {}
}

function clearDeletedProjectIds(): void {
  try {
    localStorage.removeItem(DELETED_PROJECT_IDS_KEY);
  } catch (e) {}
}

// 本番有効な案件IDかどうかの判定（旧サンプル12件やテスト用UUIDを除外）
function isValidProductionProjectId(id: string | undefined): boolean {
  if (!id) return false;
  return id.startsWith('roster-') || id.startsWith('paste-proj-') || id.startsWith('prod-');
}

// 既存データ（ローカル・クラウド）をクリニック枠・最新区分に正規化するヘルパー
function normalizeLoadedProject(p: Project): Project {
  if (!p) return p;

  // デリック歯科【医療法人社団博和会】【スリーデンタル】: ルートA (通常導入・補助金なし ➔ 直接受注)
  if (
    p.id === 'roster-derrick-dental' ||
    p.clinicName?.includes('デリック') ||
    p.clinicName?.includes('博和会') ||
    (p.clinicName?.includes('スリーデンタル') && !p.clinicName?.includes('ディーラー'))
  ) {
    const orderDate = p.orderDate || '2026-10-15';
    const existingActs = Array.isArray(p.activities) ? p.activities : [];
    const hasOrderAct = existingActs.some(a => a.type?.includes('受注'));
    const activities = hasOrderAct
      ? existingActs
      : [
          {
            id: `act-derrick-won-${Date.now()}`,
            projectId: p.id,
            date: orderDate,
            type: '🎉 通常導入（補助金なし）ご契約 ➔【受注】',
            content: '【受注確定】ルートA（通常導入・補助金なし）にて直接ご契約締結。機器仕様：テマサックPro スタンドタイプ（白/釣銭機ダークグレー）。',
            points: 10
          },
          ...existingActs
        ];

    return {
      ...p,
      clinicName: p.clinicName || 'デリック歯科【医療法人社団博和会】【スリーデンタル】',
      status: '受注',
      probability: 'A',
      priority: '高',
      orderDate,
      product: p.product || 'テマサックPro スタンドタイプ',
      salesRep: p.salesRep || '松浦 貴文',
      contactPerson: p.contactPerson || '執行 勇気',
      contactTitle: p.contactTitle || '理事長 / 院長',
      pipelineMap: {
        ...(p.pipelineMap || {}),
        subsidyName: '補助金なし（通常導入）',
        introPhase: 'PHASE3',
        department: p.pipelineMap?.department || '歯科',
        deviceType: p.pipelineMap?.deviceType || 'テマサックPro スタンドタイプ',
        receiptComputer: p.pipelineMap?.receiptComputer || 'ノーザ（MIC）',
        director: p.pipelineMap?.director || '執行 勇気'
      },
      activities
    };
  }

  // 新規開業 南仙台よしだ耳鼻咽喉科クリニック: ルートA (通常導入・補助金なし ➔ 直接受注)
  if (p.id === 'roster-4812' || p.clinicName?.includes('南仙台よしだ')) {
    const orderDate = p.orderDate || '2026-10-08';
    return {
      ...p,
      status: '受注',
      probability: 'A',
      priority: '高',
      orderDate,
      pipelineMap: {
        ...(p.pipelineMap || {}),
        subsidyName: '補助金なし（通常導入）',
        introPhase: 'PHASE3',
        department: p.pipelineMap?.department || '耳鼻咽喉科',
        // 現調・本体設置スケジュールは「済」
        scheduleCompleted: p.pipelineMap?.scheduleCompleted ?? true
      }
    };
  }

  if (p.id === 'roster-4990' || p.clinicName?.includes('いまいメディカルサポート')) {
    return {
      ...p,
      clinicType: '調剤薬局',
      source: '直販（調剤薬局）',
      memo: (p.memo || '').replace(/BtoB・ディーラー/g, '調剤薬局'),
      pipelineMap: {
        ...(p.pipelineMap || {}),
        department: '調剤薬局',
        inquiryType: '直販（調剤薬局）'
      }
    };
  }
  if (p.id === 'roster-5057') {
    const amiFurigana = p.furigana || p.pipelineMap?.furigana || 'アミタニ マコト';
    return {
      ...p,
      contactTitle: p.contactTitle || '院長',
      contactPerson: !p.contactPerson || p.contactPerson === '院長先生 / 事務長様' ? '網谷誠' : p.contactPerson,
      furigana: amiFurigana,
      email: p.email || 'amitani-ah@wf6.so-net.ne.jp',
      phone: p.phone || '011-215-7881',
      address: p.address || '064-0954 北海道札幌市中央区宮の森四条5-3-25',
      receivedAt: p.receivedAt || '2026-08-30',
      reservationSystem: p.reservationSystem || 'アニコムレセプター',
      product:
        p.product && p.product !== 'テマサック自動精算機'
          ? p.product
          : 'テマサックPro スタンドタイプ / テマサックPro カウンタータイプ',
      inquiryType: p.inquiryType || '資料請求,その他ご相談/質問',
      inquiryReason: p.inquiryReason || '業務の効率化',
      inquiryContent: p.inquiryContent || p.pipelineMap?.inquiryContent || '人員不足の為セミセルフレジを検討しています。導入について、実際の使用感を知りたいです。',
      pipelineMap: {
        ...(p.pipelineMap || {}),
        director: '網谷誠',
        furigana: amiFurigana,
        receiptComputer: p.pipelineMap?.receiptComputer || 'アニコムレセプター',
        deviceType:
          !p.pipelineMap?.deviceType || p.pipelineMap.deviceType === 'テマサック (標準モデル)'
            ? 'テマサックPro スタンドタイプ / テマサックPro カウンタータイプ'
            : p.pipelineMap.deviceType,
        inquiryType:
          !p.pipelineMap?.inquiryType || p.pipelineMap.inquiryType === '新規反響'
            ? '資料請求,その他ご相談/質問'
            : p.pipelineMap.inquiryType,
        inquiryReason: p.pipelineMap?.inquiryReason || '業務の効率化',
        inquiryContent: p.pipelineMap?.inquiryContent || '人員不足の為セミセルフレジを検討しています。導入について、実際の使用感を知りたいです。',
        purpose:
          !p.pipelineMap?.purpose || p.pipelineMap.purpose === '受付会計の待ち時間短縮・締め作業効率化'
            ? '業務の効率化（人員不足の為セミセルフレジを検討・実際の使用感を知りたい）'
            : p.pipelineMap.purpose
      }
    };
  }

  // 既存案件の基本情報相互補完（contactPerson ⇔ director, reservationSystem ⇔ receiptComputer など）
  const syncedPerson = p.contactPerson || p.pipelineMap?.director || '';
  const syncedDirector = p.pipelineMap?.director || syncedPerson;
  const syncedRececon = p.reservationSystem || p.pipelineMap?.receiptComputer || '';
  const syncedInqType = p.inquiryType || p.pipelineMap?.inquiryType || '';
  const syncedInqReason = p.inquiryReason || p.pipelineMap?.inquiryReason || '';
  const syncedInqContent = p.inquiryContent || p.pipelineMap?.inquiryContent || ((p.id === 'roster-5057' || (p.clinicName || '').includes('あみたに')) ? '人員不足の為セミセルフレジを検討しています。導入について、実際の使用感を知りたいです。' : '');
  let syncedFurigana = p.furigana || p.pipelineMap?.furigana || '';
  if (!syncedFurigana && (syncedPerson.includes('網谷') || syncedDirector.includes('網谷') || (p.clinicName || '').includes('あみたに'))) {
    syncedFurigana = 'アミタニ マコト';
  }

  return {
    ...p,
    contactPerson: syncedPerson,
    reservationSystem: syncedRececon,
    inquiryType: syncedInqType || undefined,
    inquiryReason: syncedInqReason || undefined,
    inquiryContent: syncedInqContent || undefined,
    furigana: syncedFurigana || undefined,
    pipelineMap: {
      ...(p.pipelineMap || {}),
      director: syncedDirector,
      receiptComputer: syncedRececon,
      inquiryType: syncedInqType || undefined,
      inquiryReason: syncedInqReason || undefined,
      inquiryContent: syncedInqContent || undefined,
      furigana: syncedFurigana || undefined
    }
  };
}

interface ProjectContextType {
  projects: Project[];
  actions: NextAction[];
  handleStatusChange: (projectId: string, newStatus: ProjectStatus) => void;
  handleCompleteAction: (actionId: string) => void;
  addProject: (newProject: Project, initialAction?: NextAction) => void;
  addProjectsBulk: (newProjects: Project[], newActions: NextAction[]) => void;
  updateProject: (projectId: string, updates: Partial<Project>) => void;
  deleteProject: (projectId: string) => void;
  renameProjectStatus: (oldStatus: string, newStatus: string) => void;
  postponeAction: (actionId: string, days: number) => void;
  updateAction: (actionId: string, updates: Partial<NextAction>) => void;
  upsertProjectNextAction: (
    projectId: string,
    payload: { title: string; deadline: string; priority?: ActionPriority; memo?: string }
  ) => void;
  recordQuickCallResult: (
    projectId: string,
    callOutcome: QuickCallOutcome,
    note?: string,
    actionDate?: string,
    actionTime?: string,
    subsidyRound?: string
  ) => void;
  archiveProjectAsLost: (
    projectId: string,
    lostReason: LostReasonType,
    note?: string
  ) => void;
  restoreArchivedProject: (projectId: string) => void;
  applyRuleToMatchingProjects: (rule: GlobalRule) => number;
  resetToRoster42: () => void;
  syncLocalToCloud: () => Promise<{ success: boolean; count: number; error?: string }>;
  isCloudSyncing: boolean;
}

const ProjectContext = createContext<ProjectContextType | undefined>(undefined);

export function ProjectProvider({ children }: { children: ReactNode }) {
  const [projects, setProjects] = useState<Project[]>(() => {
    const deletedIds = getDeletedProjectIds();
    try {
      const saved = localStorage.getItem(LOCAL_PROJECTS_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          let validOnly = parsed
            .filter((p: Project) => isValidProductionProjectId(p?.id) && !deletedIds.has(p.id))
            .map(normalizeLoadedProject);
          if (validOnly.length > 0) {
            // デリック歯科が未反映の場合はシードから補完
            const hasDerrick = validOnly.some(p => p.clinicName?.includes('デリック') || p.clinicName?.includes('博和会'));
            if (!hasDerrick) {
              const derrickSeed = buildRoster42Dataset().projects.find(p => p.clinicName?.includes('デリック') || p.clinicName?.includes('博和会'));
              if (derrickSeed) {
                validOnly = [normalizeLoadedProject(derrickSeed), ...validOnly];
              }
            }
            return validOnly;
          }
        }
      }
    } catch (e) {
      console.error('Failed to load local projects:', e);
    }
    return buildRoster42Dataset()
      .projects.filter(p => !deletedIds.has(p.id))
      .map(normalizeLoadedProject);
  });

  const [actions, setActions] = useState<NextAction[]>(() => {
    const deletedIds = getDeletedProjectIds();
    try {
      const saved = localStorage.getItem(LOCAL_ACTIONS_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          const validOnly = parsed.filter(
            (a: NextAction) => isValidProductionProjectId(a?.projectId) && !deletedIds.has(a.projectId)
          );
          if (validOnly.length > 0) return validOnly;
        }
      }
    } catch (e) {
      console.error('Failed to load local actions:', e);
    }
    return buildRoster42Dataset().actions.filter(a => !deletedIds.has(a.projectId));
  });

  const { getRulesForStatus, kanbanColumns } = useWorkflow();
  const { rules } = useRules();
  const { user } = useAuth();
  const [isCloudSyncing, setIsCloudSyncing] = useState(false);

  // Save to LocalStorage whenever projects or actions change
  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_PROJECTS_KEY, JSON.stringify(projects));
    } catch (e) {
      console.error('Failed to save projects to localStorage:', e);
    }
  }, [projects]);

  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_ACTIONS_KEY, JSON.stringify(actions));
    } catch (e) {
      console.error('Failed to save actions to localStorage:', e);
    }
  }, [actions]);

  // Firestore用に再帰的に undefined を除去/null化するヘルパー（ネストされた pipelineMap 内の undefined エラー防止 ＆ クリアされた日付の復活防止）
  const sanitizeForFirestore = (val: any): any => {
    if (val === undefined) return null;
    if (val === null || typeof val !== 'object') return val;
    if (Array.isArray(val)) {
      return val.map(item => sanitizeForFirestore(item));
    }
    const out: Record<string, any> = {};
    Object.keys(val).forEach(k => {
      const v = val[k];
      out[k] = v === undefined ? null : sanitizeForFirestore(v);
    });
    return out;
  };

  const saveProjectToFirestore = async (proj: Project) => {
    if (!user || user.id === 'demo-user-1') return;
    if (!isValidProductionProjectId(proj.id)) return;
    try {
      const projectRef = doc(db, 'projects', proj.id);
      const rawProject: Record<string, any> = {
        ...proj,
        user_id: user.id,
        initialEmailDate: proj.initialEmailDate ?? null,
        estimateSentDate: proj.estimateSentDate ?? null,
        demoDate: proj.demoDate ?? null,
        demoTime: proj.demoTime ?? null,
        visitDate: proj.visitDate ?? null,
        postingDate: proj.postingDate ?? null,
        consultEmailDate: proj.consultEmailDate ?? null,
        followupEmailDate: proj.followupEmailDate ?? null,
        kzReferralDate: proj.kzReferralDate ?? null,
        orderDate: proj.orderDate ?? null,
        surveyDate: proj.surveyDate ?? null,
        installationDate: proj.installationDate ?? null,
      };
      const cleanProject = sanitizeForFirestore(rawProject);
      await setDoc(projectRef, cleanProject, { merge: true });
    } catch (e) {
      console.error('Failed to sync project to Firestore:', e);
    }
  };

  const saveActionToFirestore = async (act: NextAction) => {
    if (!user || user.id === 'demo-user-1') return;
    if (!isValidProductionProjectId(act.projectId)) return;
    try {
      const actRef = doc(db, 'actions', act.id);
      const cleanAct: Record<string, any> = { ...act, user_id: user.id };
      Object.keys(cleanAct).forEach(k => {
        if (cleanAct[k] === undefined) delete cleanAct[k];
      });
      await setDoc(actRef, cleanAct, { merge: true });
    } catch (e) {
      console.error('Failed to sync action to Firestore:', e);
    }
  };

  // Firestore listener: 旧サンプルデータを自動削除し、名簿初期42件＋本番追加案件のみをリアルタイム同期
  useEffect(() => {
    if (!user || user.id === 'demo-user-1') {
      return;
    }

    const projectsQuery = query(collection(db, 'projects'));
    const unsubscribeProjects = onSnapshot(projectsQuery, (snapshot) => {
      const deletedIds = getDeletedProjectIds();
      // 1. 旧サンプル案件（IDが roster- / paste-proj- / prod- 以外）および削除済み案件をFirestoreから除外
      const validDocs = snapshot.docs.filter(docSnap => {
        if (!isValidProductionProjectId(docSnap.id) || deletedIds.has(docSnap.id)) {
          deleteDoc(doc(db, 'projects', docSnap.id)).catch(err =>
            console.error('Failed to purge sample or deleted project:', err)
          );
          return false;
        }
        return true;
      });

      const loadedMap = new Map<string, Project>();
      validDocs.forEach(docSnap => {
        const p = docSnap.data();
        loadedMap.set(docSnap.id, {
          id: docSnap.id,
          clinicName: p.clinicName || p.clinic_name || '',
          clinicType: p.clinicType || p.clinic_type || '',
          address: p.address || '',
          phone: p.phone || '',
          email: p.email || '',
          contactPerson: p.contactPerson || p.contact_person || '',
          contactTitle: p.contactTitle || p.contact_title || '',
          furigana: p.furigana || p.pipelineMap?.furigana || (docSnap.id === 'roster-5057' ? 'アミタニ マコト' : ''),
          inquiryType: p.inquiryType || p.inquiry_type || p.pipelineMap?.inquiryType || '',
          inquiryReason: p.inquiryReason || p.inquiry_reason || p.pipelineMap?.inquiryReason || '',
          inquiryContent: p.inquiryContent || p.inquiry_content || p.pipelineMap?.inquiryContent || (docSnap.id === 'roster-5057' ? '人員不足の為セミセルフレジを検討しています。導入について、実際の使用感を知りたいです。' : ''),
          source: p.source || '',
          sourceDetail: p.sourceDetail,
          receivedAt: p.receivedAt || p.received_at || p.created_at || new Date().toISOString(),
          product: p.product || 'テマサック自動精算機',
          quantity: p.quantity || 1,
          priority: (p.priority as ActionPriority) || '中',
          status: p.status || '初動',
          salesRep: p.salesRep || p.sales_rep || '松浦 貴文',
          ballHolder: p.ballHolder || p.ball_holder || '松浦 貴文',
          lastActivityAt: p.lastActivityAt || p.last_activity_at || p.created_at || new Date().toISOString(),
          probability: p.probability as any,
          memo: p.memo || '',
          lostReason: p.lostReason || p.lost_reason,
          isImplementationProject: !!(p.isImplementationProject ?? p.is_implementation_project),
          pipelineMap: p.pipelineMap || {
            deviceType: p.device_type,
            bodyColor: p.body_color,
            subsidyName: p.subsidy_name,
            cashlessOptions: p.cashless_options,
            creditStatus: p.credit_status,
            jcbCreditStatus: p.jcb_credit_status,
            emoneyStatus: p.emoney_status,
            qrStatus: p.qr_status,
          },
          clinicPoints: typeof p.clinicPoints === 'number' ? p.clinicPoints : p.clinic_points,
          initialEmailDate: p.initialEmailDate || undefined,
          estimateSentDate: p.estimateSentDate || undefined,
          demoType: p.demoType || undefined,
          demoDate: p.demoDate || undefined,
          demoTime: p.demoTime || undefined,
          visitDate: p.visitDate || undefined,
          postingDate: p.postingDate || undefined,
          consultEmailDate: p.consultEmailDate || undefined,
          followupEmailDate: p.followupEmailDate || undefined,
          kzReferralDate: p.kzReferralDate || undefined,
          orderDate: p.orderDate || undefined,
          surveyDate: p.surveyDate || undefined,
          clinicHours: p.clinicHours || undefined,
          closedDays: p.closedDays || undefined,
          websiteUrl: p.websiteUrl || undefined,
          reservationSystem: p.reservationSystem || undefined,
          aiSummary: p.aiSummary || undefined,
          aiRecommendation: p.aiRecommendation || undefined,
          activities: Array.isArray(p.activities) ? p.activities : [],
          installationDate: p.installationDate || p.installation_date || undefined,
          createdAt: p.createdAt || p.created_at || new Date().toISOString(),
          updatedAt: p.updatedAt || p.updated_at || new Date().toISOString(),
        });
      });

      // 2. 過去に入力された活動履歴・失注リスト(5件)・基本情報(電話番号/診療時間/休診日/URL/予約システム/院長名)を自動復元・補完してクラウドへ保存
      const freshRoster = buildRoster42Dataset().projects;
      const isFirstRecoverySync = localStorage.getItem(CLOUD_RECOVERED_FLAG) !== 'done';

      freshRoster.forEach(rosterProj => {
        if (deletedIds.has(rosterProj.id)) return;
        const existing = loadedMap.get(rosterProj.id);
        if (!existing) {
          loadedMap.set(rosterProj.id, rosterProj);
          saveProjectToFirestore(rosterProj);
        } else {
          const needsRecovery =
            isFirstRecoverySync ||
            (!existing.phone && !!rosterProj.phone) ||
            (!existing.clinicHours && !!rosterProj.clinicHours) ||
            (!existing.websiteUrl && !!rosterProj.websiteUrl) ||
            ((existing.activities?.length || 0) < (rosterProj.activities?.length || 0));

          if (needsRecovery) {
            const mergedProj: Project = {
              ...rosterProj,
              ...existing,
              clinicType: rosterProj.clinicType || existing.clinicType,
              address: (rosterProj.address && rosterProj.address.length > (existing.address?.length || 0))
                ? rosterProj.address
                : (existing.address || rosterProj.address),
              phone: existing.phone || rosterProj.phone || '',
              clinicHours: existing.clinicHours || rosterProj.clinicHours,
              closedDays: existing.closedDays || rosterProj.closedDays,
              websiteUrl: existing.websiteUrl || rosterProj.websiteUrl,
              reservationSystem: existing.reservationSystem || rosterProj.reservationSystem,
              furigana: existing.furigana || rosterProj.furigana || (rosterProj.id === 'roster-5057' ? 'アミタニ マコト' : ''),
              inquiryType: existing.inquiryType || rosterProj.inquiryType || '',
              inquiryReason: existing.inquiryReason || rosterProj.inquiryReason || '',
              inquiryContent: existing.inquiryContent || rosterProj.inquiryContent || (rosterProj.id === 'roster-5057' ? '人員不足の為セミセルフレジを検討しています。導入について、実際の使用感を知りたいです。' : ''),
              status: isFirstRecoverySync ? rosterProj.status : existing.status,
              lostReason: isFirstRecoverySync ? rosterProj.lostReason : (existing.lostReason || rosterProj.lostReason),
              probability: isFirstRecoverySync ? rosterProj.probability : existing.probability,
              memo: isFirstRecoverySync ? rosterProj.memo : existing.memo,
              demoType: existing.demoType || rosterProj.demoType,
              demoDate: existing.demoDate || rosterProj.demoDate,
              demoTime: existing.demoTime || rosterProj.demoTime,
              initialEmailDate: existing.initialEmailDate || rosterProj.initialEmailDate,
              estimateSentDate: existing.estimateSentDate || rosterProj.estimateSentDate,
              clinicPoints: Math.max(existing.clinicPoints || 0, rosterProj.clinicPoints || 0),
              pipelineMap: {
                ...(rosterProj.pipelineMap || {}),
                ...(existing.pipelineMap || {}),
                director: existing.pipelineMap?.director || rosterProj.pipelineMap?.director
              },
              activities:
                (existing.activities?.length || 0) >= (rosterProj.activities?.length || 0)
                  ? existing.activities
                  : rosterProj.activities
            };
            loadedMap.set(rosterProj.id, mergedProj);
            saveProjectToFirestore(mergedProj);
          }
        }
      });

      if (isFirstRecoverySync) {
        localStorage.setItem(CLOUD_RECOVERED_FLAG, 'done');
      }

      const mergedList = Array.from(loadedMap.values())
        .map(normalizeLoadedProject)
        .sort((a, b) =>
          (b.receivedAt || '').localeCompare(a.receivedAt || '')
        );
      setProjects(mergedList);
    }, (error) => {
      console.error('Firestore projects error:', error);
    });

    const actionsQuery = query(collection(db, 'actions'));
    const unsubscribeActions = onSnapshot(actionsQuery, (snapshot) => {
      const deletedIds = getDeletedProjectIds();
      // 旧サンプルタスク（△△医院など）および削除済み案件のタスクを除外
      const validActionDocs = snapshot.docs.filter(docSnap => {
        const a = docSnap.data();
        const pid = a.projectId || a.project_id || '';
        if (!isValidProductionProjectId(pid) || deletedIds.has(pid)) {
          deleteDoc(doc(db, 'actions', docSnap.id)).catch(err =>
            console.error('Failed to purge sample or deleted action:', err)
          );
          return false;
        }
        return true;
      });

      const loadedActionMap = new Map<string, NextAction>();
      validActionDocs.forEach(docSnap => {
        const a = docSnap.data();
        loadedActionMap.set(docSnap.id, {
          id: docSnap.id,
          projectId: a.projectId || a.project_id || '',
          title: a.title || '',
          status: a.status || '未完了',
          deadline: a.deadline || '',
          assignee: a.assignee || '',
          priority: a.priority || '中',
          memo: a.memo || '',
          completedAt: a.completedAt || a.completed_at,
          createdAt: a.createdAt || a.created_at || new Date().toISOString()
        });
      });

      const freshActions = buildRoster42Dataset().actions;
      freshActions.forEach(rosterAct => {
        if (deletedIds.has(rosterAct.projectId)) return;
        if (!loadedActionMap.has(rosterAct.id)) {
          loadedActionMap.set(rosterAct.id, rosterAct);
          saveActionToFirestore(rosterAct);
        }
      });

      setActions(Array.from(loadedActionMap.values()));
    }, (error) => {
      console.error('Firestore actions error:', error);
    });

    return () => {
      unsubscribeProjects();
      unsubscribeActions();
    };
  }, [user]);

  /**
   * 現在のブラウザ内の全案件・活動履歴・アクションを一括でFirestoreクラウドへアップロード
   */
  const syncLocalToCloud = async (): Promise<{ success: boolean; count: number; error?: string }> => {
    if (!user || user.id === 'demo-user-1') {
      return { success: false, count: 0, error: 'Firebaseにログインしてください。' };
    }
    setIsCloudSyncing(true);
    try {
      let count = 0;
      for (const p of projects) {
        if (isValidProductionProjectId(p.id)) {
          await saveProjectToFirestore(p);
          count++;
        }
      }
      for (const a of actions) {
        if (isValidProductionProjectId(a.projectId)) {
          await saveActionToFirestore(a);
        }
      }
      return { success: true, count };
    } catch (err: any) {
      console.error('Error in syncLocalToCloud:', err);
      return { success: false, count: 0, error: err?.message || 'クラウド同期に失敗しました' };
    } finally {
      setIsCloudSyncing(false);
    }
  };

  /**
   * 名簿初期42件のデータ状態に完全初期化（ローカル＋Firestoreクラウド両方）
   */
  const resetToRoster42 = () => {
    clearDeletedProjectIds();
    const fresh = buildRoster42Dataset();
    setProjects(fresh.projects);
    setActions(fresh.actions);
    localStorage.setItem(LOCAL_PROJECTS_KEY, JSON.stringify(fresh.projects));
    localStorage.setItem(LOCAL_ACTIONS_KEY, JSON.stringify(fresh.actions));

    if (user && user.id !== 'demo-user-1') {
      fresh.projects.forEach(p => saveProjectToFirestore(p));
      fresh.actions.forEach(a => saveActionToFirestore(a));
    }
  };

  /**
   * 選択形式（他社導入・金銭面・その他）でアーカイブ（失注）へ移動（Firestore即時保存対応）
   */
  const archiveProjectAsLost = (
    projectId: string,
    lostReason: LostReasonType,
    note?: string
  ) => {
    const todayStr = format(new Date(), 'yyyy-MM-dd');
    const nowIso = new Date().toISOString();
    const followupDate = format(addMonths(new Date(), 6), 'yyyy-MM-dd');

    setProjects(prev =>
      prev.map(p => {
        if (p.id !== projectId) return p;

        const newActivity: Activity = {
          id: uuidv4(),
          projectId: p.id,
          date: todayStr,
          type: 'アーカイブ（失注）',
          content: `失注理由: 【${lostReason}】${note ? ` - ${note}` : ''}`
        };

        const reasonTag = `失注理由: ${lostReason}${note ? `(${note})` : ''}`;
        const updatedMemo = p.memo?.includes('失注理由:')
          ? p.memo.replace(/失注理由:\s*[^|]+/, `${reasonTag} `)
          : `${p.memo || ''} | ${reasonTag}`;

        const updatedTarget: Project = {
          ...p,
          status: '失注',
          lostReason: note ? `${lostReason}（${note}）` : lostReason,
          memo: updatedMemo,
          lastActivityAt: todayStr,
          updatedAt: nowIso,
          activities: [newActivity, ...(p.activities || [])]
        };

        saveProjectToFirestore(updatedTarget);
        return updatedTarget;
      })
    );

    setActions(prev => {
      const markedDone = prev.map(a => {
        if (a.projectId === projectId && a.status === '未完了') {
          const doneAct = { ...a, status: '完了' as const, completedAt: nowIso };
          saveActionToFirestore(doneAct);
          return doneAct;
        }
        return a;
      });

      const followupAction: NextAction = {
        id: uuidv4(),
        projectId,
        title: `状況伺い（失注後フォローアップ / 理由: ${lostReason}）`,
        assignee: '松浦 貴文',
        deadline: followupDate,
        priority: '低',
        status: '未完了',
        memo: `失注理由【${lostReason}】${note ? `（${note}）` : ''}から半年後の状況確認。`,
        createdAt: todayStr
      };

      saveActionToFirestore(followupAction);
      return [followupAction, ...markedDone];
    });
  };

  /**
   * アーカイブ（失注）から営業リストへ復元（Firestore即時保存対応）
   */
  const restoreArchivedProject = (projectId: string) => {
    const todayStr = format(new Date(), 'yyyy-MM-dd');
    const nowIso = new Date().toISOString();

    setProjects(prev =>
      prev.map(p => {
        if (p.id !== projectId) return p;

        const newActivity: Activity = {
          id: uuidv4(),
          projectId: p.id,
          date: todayStr,
          type: '案件復活',
          content: 'アーカイブ（失注）から営業案件リストへ復元しました'
        };

        const cleanedMemo = (p.memo || '').replace(/\s*\|\s*失注理由:[^|]*/g, '');

        const restoredTarget: Project = {
          ...p,
          status: '初動',
          lostReason: undefined,
          memo: cleanedMemo,
          lastActivityAt: todayStr,
          updatedAt: nowIso,
          activities: [newActivity, ...(p.activities || [])]
        };

        saveProjectToFirestore({
          ...restoredTarget,
          lostReason: '' as any
        });
        return restoredTarget;
      })
    );
  };

  /**
   * ワンクリック架電・アクション記録（クリニック別ポイント制 ＆ 7段階進捗フロー連動対応）
   */
  const recordQuickCallResult = (
    projectId: string,
    callOutcome: QuickCallOutcome,
    note?: string,
    actionDate?: string,
    actionTime?: string,
    subsidyRound?: string
  ) => {
    const todayStr = format(new Date(), 'yyyy-MM-dd');
    const targetDate = actionDate || todayStr;
    const nowIso = new Date().toISOString();
    const earnedPoints = ACTION_POINT_RULES[callOutcome] ?? 1;

    setProjects(prevProjects =>
      prevProjects.map(p => {
        if (p.id !== projectId) return p;

        let newStatus = p.status;
        let newProb = p.probability || 'B';
        let newPriority = p.priority;
        let actType = `架電: ${callOutcome} (+${earnedPoints}p)`;
        let actContent = `架電結果: 【${callOutcome}】(+${earnedPoints}p)${note ? ` - ${note}` : ''}`;
        let updatedMemo = p.memo || '';
        let nextPipelineMap = p.pipelineMap ? { ...p.pipelineMap } : undefined;

        let initialEmailDate = p.initialEmailDate;
        let estimateSentDate = p.estimateSentDate;
        let demoType = p.demoType;
        let demoDate = p.demoDate;
        let demoTime = p.demoTime;
        let visitDate = p.visitDate;
        let postingDate = p.postingDate;
        let consultEmailDate = p.consultEmailDate;
        let followupEmailDate = p.followupEmailDate;
        let kzReferralDate = p.kzReferralDate;
        let orderDate = p.orderDate;

        if (callOutcome === '会話') {
          if (p.status === '新規' || p.status === '問合せ') {
            newStatus = '初動';
          } else if (p.status === '見積') {
            newStatus = '検討';
          }
          newProb = 'B';
          actType = '架電: 会話 (+3p)';
          actContent = `架電結果: 【会話】（実施日: ${targetDate} / +3p）${note ? ` - ${note}` : ''}`;
          updatedMemo = updatedMemo.includes('架電状況:')
            ? updatedMemo.replace(/架電状況:\s*[^|]+/, `架電状況: 会話(${targetDate}) `)
            : `${updatedMemo} | 架電状況: 会話(${targetDate})`;
        } else if (callOutcome === '折返待ち') {
          if (p.status === '新規' || p.status === '問合せ') newStatus = '初動';
          newProb = 'A';
          newPriority = '高';
          actType = '架電: 折返待ち (+1p)';
          actContent = `架電結果: 【折返待ち】（実施日: ${targetDate} / +1p）${note ? ` - ${note}` : ''}`;
          updatedMemo = updatedMemo.includes('架電状況:')
            ? updatedMemo.replace(/架電状況:\s*[^|]+/, `架電状況: 折返待ち(${targetDate}) `)
            : `${updatedMemo} | 架電状況: 折返待ち(${targetDate})`;
        } else if (callOutcome === '不在') {
          if (p.status === '新規' || p.status === '問合せ') newStatus = '初動';
          actType = '架電: 不在 (+1p)';
          actContent = `架電結果: 【不在】（実施日: ${targetDate} / +1p）${note ? ` - ${note}` : ''}`;
          updatedMemo = updatedMemo.includes('架電状況:')
            ? updatedMemo.replace(/架電状況:\s*[^|]+/, `架電状況: 不在(${targetDate}) `)
            : `${updatedMemo} | 架電状況: 不在(${targetDate})`;
        } else if (callOutcome === '初動メール') {
          if (p.status === '新規' || p.status === '問合せ') newStatus = '初動';
          actType = '初動メール (+5p)';
          actContent = `初動メールを送付完了（実施日: ${targetDate} / +5p）${note ? ` - ${note}` : ''}`;
          initialEmailDate = targetDate;
          if (updatedMemo.includes('・メール未')) {
            updatedMemo = updatedMemo.replace('・メール未', '〇メール済');
          } else if (!updatedMemo.includes('〇メール済')) {
            updatedMemo = `${updatedMemo} | 〇メール済`;
          }
          if (updatedMemo.includes('初動メール済')) {
            updatedMemo = updatedMemo.replace(/初動メール済\([^)]*\)/, `初動メール済(${targetDate})`);
          } else {
            updatedMemo = `${updatedMemo} | 初動メール済(${targetDate})`;
          }
        } else if (callOutcome === '見積書送付') {
          if (p.status !== '受注') newStatus = '見積';
          newProb = 'A';
          newPriority = '高';
          actType = '見積書送付 (+5p)';
          actContent = `見積書を送付完了（実施日: ${targetDate} / +5p）${note ? ` - ${note}` : ''}`;
          estimateSentDate = targetDate;
          if (updatedMemo.includes('見積書送付済')) {
            updatedMemo = updatedMemo.replace(/見積書送付済\([^)]*\)/, `見積書送付済(${targetDate})`);
          } else {
            updatedMemo = `${updatedMemo} | 見積書送付済(${targetDate})`;
          }
        } else if (
          callOutcome === 'オンラインデモ' ||
          callOutcome === '訪問デモ' ||
          callOutcome === '来社デモ'
        ) {
          if (p.status !== '受注') {
            newStatus = 'デモ';
          }
          newProb = 'A';
          newPriority = '高';
          demoType = callOutcome;
          demoDate = targetDate;
          demoTime = actionTime !== undefined ? (actionTime.trim() || undefined) : p.demoTime;
          const demoDateTimeStr = demoTime ? `${targetDate} ${demoTime}` : targetDate;
          actType = `${callOutcome} (+5p)`;
          actContent = `【${callOutcome}】実施予定日時: ${demoDateTimeStr} に決定 (+5p)${note ? ` - ${note}` : ''}`;
          if (updatedMemo.includes('架電状況:')) {
            updatedMemo = updatedMemo.replace(/架電状況:\s*[^|]+/, '架電状況: 会話 ');
          }
          const demoTag = `面談日: ${demoDateTimeStr}(${callOutcome})`;
          if (updatedMemo.includes('面談日:')) {
            updatedMemo = updatedMemo.replace(/面談日:\s*[^|]+/, `${demoTag} `);
          } else {
            updatedMemo = `${updatedMemo} | ${demoTag}`;
          }
        } else if (callOutcome === '訪問') {
          if (p.status === '新規' || p.status === '問合せ') {
            newStatus = '初動';
          } else if (p.status === '見積') {
            newStatus = '検討';
          }
          newPriority = '高';
          visitDate = targetDate;
          actType = '訪問 (+3p)';
          actContent = `クリニックへの現地訪問を実施（実施日: ${targetDate} / +3p）${note ? ` - ${note}` : ''}`;
          if (updatedMemo.includes('訪問済')) {
            updatedMemo = updatedMemo.replace(/訪問済\([^)]*\)/, `訪問済(${targetDate})`);
          } else {
            updatedMemo = `${updatedMemo} | 訪問済(${targetDate})`;
          }
        } else if (callOutcome === 'ポスティング') {
          if (p.status === '新規' || p.status === '問合せ') newStatus = '初動';
          postingDate = targetDate;
          actType = 'ポスティング (+2p)';
          actContent = `資料・チラシのポスティングを実施（実施日: ${targetDate} / +2p）${note ? ` - ${note}` : ''}`;
          if (updatedMemo.includes('ポスティング済')) {
            updatedMemo = updatedMemo.replace(/ポスティング済\([^)]*\)/, `ポスティング済(${targetDate})`);
          } else {
            updatedMemo = `${updatedMemo} | ポスティング済(${targetDate})`;
          }
        } else if (callOutcome === '相談メール') {
          if (p.status !== '受注') newStatus = '検討';
          consultEmailDate = targetDate;
          actType = '相談メール (+3p)';
          actContent = `相談・ヒアリングメールを送付完了（実施日: ${targetDate} / +3p）${note ? ` - ${note}` : ''}`;
          if (updatedMemo.includes('相談メール済')) {
            updatedMemo = updatedMemo.replace(/相談メール済\([^)]*\)/, `相談メール済(${targetDate})`);
          } else {
            updatedMemo = `${updatedMemo} | 相談メール済(${targetDate})`;
          }
        } else if (callOutcome === '後追いメール') {
          if (p.status !== '受注' && p.status !== 'kz送客') newStatus = '後追い';
          followupEmailDate = targetDate;
          actType = '後追いメール (+2p)';
          actContent = `後追いメールを送付完了（実施日: ${targetDate} / +2p）${note ? ` - ${note}` : ''}`;
          if (updatedMemo.includes('後追いメール済')) {
            updatedMemo = updatedMemo.replace(/後追いメール済\([^)]*\)/, `後追いメール済(${targetDate})`);
          } else {
            updatedMemo = `${updatedMemo} | 後追いメール済(${targetDate})`;
          }
        } else if (callOutcome === 'kz送客') {
          if (p.status !== '受注') newStatus = 'kz送客';
          newProb = 'A';
          newPriority = '高';
          kzReferralDate = targetDate;
          if (subsidyRound !== undefined) {
            nextPipelineMap = {
              ...(p.pipelineMap || {}),
              subsidyRound: subsidyRound as any,
              subsidyName:
                !p.pipelineMap?.subsidyName || p.pipelineMap.subsidyName === '補助金なし（通常導入）'
                  ? 'インボイス枠（インボイス対応類型）★注目'
                  : p.pipelineMap.subsidyName
            };
          }
          const roundTag = subsidyRound ? `【デジタル化・AI導入補助金 ${subsidyRound}】` : '';
          actType = '💰 kz送客 (+5p)';
          actContent = `【kz送客（補助金利用）】${roundTag}コンサルタント（kz）へ送客完了・採択後に受注（送客日: ${targetDate} / +5p）${note ? ` - ${note}` : ''}`;
          if (updatedMemo.includes('kz送客済')) {
            updatedMemo = updatedMemo.replace(/kz送客済\([^)]*\)/, `kz送客済(${targetDate})`);
          } else {
            updatedMemo = `${updatedMemo} | kz送客済(${targetDate})`;
          }
        } else if (callOutcome === '受注') {
          newStatus = '受注';
          newProb = 'A';
          newPriority = '高';
          orderDate = targetDate;
          actType = '🎉 受注確定 (+10p)';
          const isNoSubsidy = p.pipelineMap?.subsidyName === '補助金なし（通常導入）';
          actContent = isNoSubsidy
            ? `【🎉 受注確定】通常導入（補助金なし）でのご契約・発注確定（受注日: ${targetDate} / +10p）${note ? ` - ${note}` : ''}`
            : `【🎉 受注確定】ご契約・発注確定（通常導入または補助金採択 / 受注日: ${targetDate} / +10p）${note ? ` - ${note}` : ''}`;
          if (updatedMemo.includes('受注済')) {
            updatedMemo = updatedMemo.replace(/受注済\([^)]*\)/, `受注済(${targetDate})`);
          } else {
            updatedMemo = `${updatedMemo} | 受注済(${targetDate})`;
          }
        } else if (callOutcome === '面談設定') {
          newStatus = 'デモ';
          newProb = 'A';
          newPriority = '高';
          demoDate = targetDate;
          demoTime = actionTime !== undefined ? (actionTime.trim() || undefined) : p.demoTime;
          const demoDateTimeStr = demoTime ? `${targetDate} ${demoTime}` : targetDate;
          actType = '面談・商談設定 (+5p)';
          actContent = `面談・デモ実施予定（${demoDateTimeStr}）を記録 (+5p)${note ? `: ${note}` : ''}`;
          const demoTag = `面談日: ${demoDateTimeStr}`;
          if (updatedMemo.includes('面談日:')) {
            updatedMemo = updatedMemo.replace(/面談日:\s*[^|]+/, `${demoTag} `);
          } else {
            updatedMemo = `${updatedMemo} | ${demoTag}`;
          }
        } else if (callOutcome === '資料送付') {
          actType = '資料・メール送付 (+2p)';
          actContent = `●資料送付・〇案内メール送付を完了 (+2p)${note ? `: ${note}` : ''}`;
        }

        const currentClinicPts = getClinicTotalPoints(p);
        const nextClinicPts = currentClinicPts + earnedPoints;

        const ruleMatched = evaluateRulesOnQuickAction(
          p,
          callOutcome,
          nextClinicPts,
          rules,
          targetDate
        );

        if (ruleMatched?.nextStage && p.status !== '受注') {
          newStatus = ruleMatched.nextStage;
        }
        if (ruleMatched?.autoProbability) {
          newProb = ruleMatched.autoProbability;
        }

        const newActivity: Activity = {
          id: uuidv4(),
          projectId: p.id,
          date: targetDate,
          type: actType,
          content: actContent,
          points: earnedPoints
        };

        const updatedTarget = {
          ...p,
          status: newStatus,
          probability: newProb,
          priority: newPriority,
          memo: updatedMemo,
          clinicPoints: nextClinicPts,
          initialEmailDate,
          estimateSentDate,
          demoType,
          demoDate,
          demoTime,
          visitDate,
          postingDate,
          consultEmailDate,
          followupEmailDate,
          kzReferralDate,
          orderDate,
          ...(nextPipelineMap ? { pipelineMap: nextPipelineMap } : {}),
          lastActivityAt: targetDate,
          updatedAt: nowIso,
          activities: [newActivity, ...(p.activities || [])]
        };
        saveProjectToFirestore(updatedTarget);
        return updatedTarget;
      })
    );

    // 既存の未完了アクションを完了にし、次の最適アクションを自動セット＋Firestore保存
    setActions(prevActions => {
      const markedDone = prevActions.map(a => {
        if (a.projectId === projectId && a.status === '未完了') {
          const doneAct = { ...a, status: '完了' as const, completedAt: nowIso };
          saveActionToFirestore(doneAct);
          return doneAct;
        }
        return a;
      });

      const isDemoOutcome =
        callOutcome === 'オンラインデモ' ||
        callOutcome === '訪問デモ' ||
        callOutcome === '来社デモ' ||
        callOutcome === '面談設定';

      const targetProject = projects.find(p => p.id === projectId);
      if (targetProject && !isDemoOutcome) {
        const nextPts = getClinicTotalPoints(targetProject) + earnedPoints;
        const ruleHit = evaluateRulesOnQuickAction(
          targetProject,
          callOutcome,
          nextPts,
          rules,
          targetDate
        );
        if (ruleHit) {
          saveActionToFirestore(ruleHit.nextAction);
          return [ruleHit.nextAction, ...markedDone];
        }
      }

      let nextTitle = '';
      let nextMemo = '';
      let nextDeadline = format(addDays(new Date(), 1), 'yyyy-MM-dd');
      let nextPriority: ActionPriority = '中';

      if (callOutcome === '会話') {
        nextTitle = '会話後フォロー：実機デモ日程調整 ＆ 概算見積・補助金案内';
        nextMemo = '先方と会話済（+3p）。熱量が高いうちにAIナレッジからフォローメールを送信する。';
        nextDeadline = format(addDays(new Date(), 2), 'yyyy-MM-dd');
        nextPriority = '高';
      } else if (callOutcome === '不在') {
        nextTitle = '不在のため時間帯を変えて再架電 ＋ 不在時フォローメール送信';
        nextMemo = '前回不在（+1p）。昼の休診前または夕方に再コール。';
        nextDeadline = format(addDays(new Date(), 1), 'yyyy-MM-dd');
        nextPriority = '高';
      } else if (callOutcome === '折返待ち') {
        nextTitle = '【最優先】折り返し確認 ＆ AI要点メール送付';
        nextMemo = '先方折返待ち（+1p）。24時間以内に動きがなければメールで要点を送付。';
        nextDeadline = todayStr;
        nextPriority = '高';
      } else if (callOutcome === '初動メール') {
        nextTitle = '初動メール開封・資料到着確認のフォローコール';
        nextMemo = '初動メール送付済（+5p）。到着確認とあわせてレセコンメーカー・デモ希望日をヒアリング。';
        nextDeadline = format(addDays(new Date(), 2), 'yyyy-MM-dd');
        nextPriority = '高';
      } else if (callOutcome === '見積書送付') {
        nextTitle = '見積書の内容確認フォロー ＆ 導入時期・補助金スケジュールの確定';
        nextMemo = '見積書送付済（+5p）。金額感や機器構成の疑問を解消し、検討・受注へ進める。';
        nextDeadline = format(addDays(new Date(), 2), 'yyyy-MM-dd');
        nextPriority = '高';
      } else if (
        callOutcome === 'オンラインデモ' ||
        callOutcome === '訪問デモ' ||
        callOutcome === '来社デモ'
      ) {
        const effectiveTime = actionTime !== undefined ? actionTime.trim() : (targetProject?.demoTime || '');
        const demoWhen = effectiveTime ? `${targetDate} ${effectiveTime}` : targetDate;
        nextTitle = `【${callOutcome}】${demoWhen} 実施・見積提案`;
        nextMemo = `🗓️ デモ予定日時: ${demoWhen}（${callOutcome} / +5p）。レセコン連携構成図と概算見積書を準備して臨む。`;
        nextDeadline = targetDate;
        nextPriority = '高';
      } else if (callOutcome === '訪問') {
        nextTitle = '訪問後フォロー：お礼連絡 ＆ デモ・概算見積のご案内';
        nextMemo = '現地訪問実施済（+3p）。反応に合わせてデモ設定または相談メールを送付。';
        nextDeadline = format(addDays(new Date(), 2), 'yyyy-MM-dd');
        nextPriority = '高';
      } else if (callOutcome === 'ポスティング') {
        nextTitle = 'ポスティング後の到着確認コール';
        nextMemo = 'ポスティング実施済（+2p）。「先日資料を投函いたしました松浦です」とフォロー架電を行う。';
        nextDeadline = format(addDays(new Date(), 2), 'yyyy-MM-dd');
        nextPriority = '中';
      } else if (callOutcome === '相談メール') {
        nextTitle = '相談メールの返信確認 ＆ 検討状況ヒアリングコール';
        nextMemo = '相談メール送付済（+3p / 進捗: 検討）。検討課題やデモ希望日の返信確認を行う。';
        nextDeadline = format(addDays(new Date(), 2), 'yyyy-MM-dd');
        nextPriority = '高';
      } else if (callOutcome === '後追いメール') {
        nextTitle = '後追いメール後の状況確認コール ＆ 最終意思決定フォロー';
        nextMemo = '後追いメール送付済（+2p / 進捗: 後追い）。導入判断の時期やご不明点を確認し、通常ご契約（直接受注）または補助金活用（kz送客）へ繋げる。';
        nextDeadline = format(addDays(new Date(), 3), 'yyyy-MM-dd');
        nextPriority = '高';
      } else if (callOutcome === 'kz送客') {
        nextTitle = '【kz送客・PHASE1〜2】ACT1:GbizID・公的書類3点 ／ ACT2:同意書・CL希望シート ／ ACT4:7STEP仕様決定';
        nextMemo = `補助金コンサル（KIZASHI）へ送客完了（送客日: ${targetDate} / +5p）。①GbizID・納税証明・確定申告・登記簿(法人のみ)、②同意書・CL希望シート署名受領、③現地調査日程調整、④7STEP仕様決定を進め、採択後に「🎉受注 (+10p)」へ確定させる。`;
        nextDeadline = format(addDays(new Date(), 5), 'yyyy-MM-dd');
        nextPriority = '高';
      } else if (callOutcome === '受注') {
        const curProj = projects.find(p => p.id === projectId);
        const isSubsidyKzRoute =
          curProj?.pipelineMap?.subsidyName !== '補助金なし（通常導入）' &&
          (!!curProj?.kzReferralDate ||
            !!curProj?.pipelineMap?.kzStep1ConsentSent ||
            !!curProj?.pipelineMap?.kzStep3Applied ||
            !!curProj?.pipelineMap?.kzGrantAdopted ||
            !!curProj?.memo?.includes('kz送客済'));
        nextTitle = isSubsidyKzRoute
          ? '【受注・PHASE3〜4】⑦KIZASHI報酬支払確認(設置前必須) ＆ 注文書作成・クレカ審査通過・現地調査5項目確認'
          : '【受注・PHASE3〜4】注文書作成・7STEP仕様確定・クレカ審査通過・現地調査5項目＆搬入設置日程調整（通常導入）';
        nextMemo = isSubsidyKzRoute
          ? `ご契約・補助金交付決定確定（受注日: ${targetDate} / +10p）。本体設置前の⑦KIZASHI報酬支払確認、クレジット審査通過確認（設置前提条件）、現地調査5項目（レセコンIP・プロバイダ書類）および搬入設置日程の確定を進める。`
          : `通常導入（補助金なし）ご契約・受注完了（受注日: ${targetDate} / +10p）！①注文書の作成・回収、②7STEP仕様＆クレジット審査通過確認（設置前提条件）、③現地調査5項目（レセコンIP・プロバイダ書類）および搬入設置日程の確定を進める。`;
        nextDeadline = format(addDays(new Date(), 2), 'yyyy-MM-dd');
        nextPriority = '高';
      } else if (callOutcome === '面談設定') {
        const effectiveTime = actionTime !== undefined ? actionTime.trim() : (targetProject?.demoTime || '');
        const demoWhen = effectiveTime ? `${targetDate} ${effectiveTime}` : targetDate;
        nextTitle = `【面談・商談】${demoWhen} 見積・レセコン提案`;
        nextMemo = `🗓️ 面談予定日時: ${demoWhen}。決裁者（院長）向けの最終提案資料を準備。`;
        nextDeadline = targetDate;
        nextPriority = '高';
      } else {
        nextTitle = '資料到着確認のフォローコール';
        nextMemo = '送付した資料・メールの開封および到着確認。';
        nextDeadline = format(addDays(new Date(), 2), 'yyyy-MM-dd');
        nextPriority = '中';
      }

      const newNextAction: NextAction = {
        id: uuidv4(),
        projectId,
        title: nextTitle,
        assignee: '松浦 貴文',
        deadline: nextDeadline,
        priority: nextPriority,
        status: '未完了',
        memo: nextMemo,
        createdAt: todayStr
      };

      saveActionToFirestore(newNextAction);
      return [newNextAction, ...markedDone];
    });
  };

  const handleStatusChange = async (projectId: string, newStatus: ProjectStatus) => {
    const project = projects.find(p => p.id === projectId);
    if (!project) return;
    const currentNormalized = project.status === '失注' ? '失注' : normalizeProgressStage(project);
    if (project.status === newStatus && currentNormalized === newStatus) return;

    let nextBallHolder = project.ballHolder;
    let newActionsToInsert: NextAction[] = [];

    const dynamicRules = getRulesForStatus(newStatus);
    const enterRules = dynamicRules.filter(r => r.trigger === '進入時');

    if (enterRules.length > 0) {
      const dynamicActions = enterRules.map(r => createDynamicAction(project, r));
      newActionsToInsert = [...newActionsToInsert, ...dynamicActions];
      nextBallHolder = project.salesRep;
    }

    const result = generateActionsOnStatusChange(project, newStatus, rules);
    if (result) {
      newActionsToInsert = [...newActionsToInsert, ...result.newActions];
      nextBallHolder = result.nextBallHolder;
    }

    if (newStatus === '失注') {
      const followupDate = format(addMonths(new Date(), 6), 'yyyy-MM-dd');
      const followupAction: NextAction = {
        id: uuidv4(),
        projectId: project.id,
        title: '状況伺い（失注後フォローアップ）',
        assignee: project.salesRep,
        deadline: followupDate,
        priority: '低',
        status: '未完了',
        memo: '失注から半年経過。現在の状況や別件のニーズがないか確認する。',
        createdAt: new Date().toISOString()
      };
      newActionsToInsert = [...newActionsToInsert, followupAction];
    }

    const newColumn = kanbanColumns.find(c => c.id === newStatus);
    const newIsImplementation = newColumn?.phase === 'implementation' ? true : project.isImplementationProject;
    const todayStr = format(new Date(), 'yyyy-MM-dd');
    const nowIso = new Date().toISOString();

    if (newStatus === 'kz送客' && newActionsToInsert.length === 0) {
      const kzAction: NextAction = {
        id: uuidv4(),
        projectId: project.id,
        title: '【kz送客・PHASE1〜2】ACT1:GbizID・公的書類3点 ／ ACT2:同意書・CL希望シート ／ ACT4:7STEP仕様決定',
        assignee: project.salesRep || '松浦 貴文',
        deadline: format(addDays(new Date(), 5), 'yyyy-MM-dd'),
        priority: '高',
        status: '未完了',
        memo: '進捗フロー「kz送客（KIZASHI送客済・採択後に受注）」へ移行。ACT1(GbizID・納税証明・確定申告・登記簿)・ACT2(同意書・CL希望シート)・ACT3(現調5項目)・ACT4(7STEP仕様)を進め、採択後に受注へ進める。',
        createdAt: todayStr
      };
      newActionsToInsert = [kzAction, ...newActionsToInsert];
    }

    newActionsToInsert.forEach(a => saveActionToFirestore(a));

    setActions(prev => [...newActionsToInsert, ...prev]);
    setProjects(prev =>
      prev.map(p => {
        if (p.id !== project.id) return p;
        const prevStage = p.status === '失注' ? '失注' : normalizeProgressStage(p);
        let nextMemo = p.memo || '';
        let nextInitialEmailDate = p.initialEmailDate;
        let nextDemoDate = p.demoDate;
        let nextDemoTime = p.demoTime;
        let nextEstimateDate = p.estimateSentDate;
        let nextConsultDate = p.consultEmailDate;
        let nextFollowupDate = p.followupEmailDate;
        let nextKzDate = p.kzReferralDate;
        let nextOrderDate = p.orderDate;
        let nextProb = p.probability;

        const targetStageIdx =
          newStatus === '失注' ? -1 : SALES_PROGRESS_FLOW.indexOf(newStatus as SalesProgressStage);

        // 前のステージへ戻した場合、それより後ろのステージの日付・メモタグをクリアして完全連動させる
        if (targetStageIdx >= 0) {
          if (targetStageIdx < 7) {
            nextOrderDate = undefined;
            nextMemo = nextMemo.replace(/\s*\|\s*受注済\([^)]*\)/g, '');
          }
          if (targetStageIdx < 6) {
            nextKzDate = undefined;
            nextMemo = nextMemo.replace(/\s*\|\s*kz送客済\([^)]*\)/g, '');
          }
          if (targetStageIdx < 5) {
            nextFollowupDate = undefined;
            nextMemo = nextMemo.replace(/\s*\|\s*後追いメール済\([^)]*\)/g, '');
          }
          if (targetStageIdx < 4) {
            nextConsultDate = undefined;
            nextMemo = nextMemo.replace(/\s*\|\s*相談メール済\([^)]*\)/g, '');
          }
          if (targetStageIdx < 3) {
            nextEstimateDate = undefined;
            nextMemo = nextMemo.replace(/\s*\|\s*見積書送付済\([^)]*\)/g, '');
          }
          if (targetStageIdx < 2) {
            nextDemoDate = undefined;
            nextDemoTime = undefined;
            nextMemo = nextMemo.replace(/\s*\|\s*面談日:\s*[^|]+/g, '');
          }
          if (targetStageIdx < 1) {
            nextInitialEmailDate = undefined;
            nextMemo = nextMemo.replace(/\s*\|\s*初動メール済\([^)]*\)/g, '');
          }
        }

        // 移動先ステージに応じた日付・確度・メモの自動セット
        if (newStatus === '初動' && !nextInitialEmailDate) {
          nextInitialEmailDate = todayStr;
        } else if (newStatus === 'デモ') {
          nextDemoDate = nextDemoDate || todayStr;
          nextProb = 'A';
        } else if (newStatus === '見積') {
          nextEstimateDate = nextEstimateDate || todayStr;
          nextProb = 'A';
        } else if (newStatus === '検討') {
          nextConsultDate = nextConsultDate || todayStr;
          nextProb = nextProb || 'B';
        } else if (newStatus === '後追い') {
          nextFollowupDate = nextFollowupDate || todayStr;
        } else if (newStatus === 'kz送客') {
          nextKzDate = nextKzDate || todayStr;
          nextProb = 'A';
          if (!nextMemo.includes('kz送客済')) {
            nextMemo = `${nextMemo} | kz送客済(${nextKzDate})`;
          }
        } else if (newStatus === '受注') {
          nextOrderDate = nextOrderDate || todayStr;
          nextProb = 'A';
          if (!nextMemo.includes('受注済')) {
            nextMemo = `${nextMemo} | 受注済(${nextOrderDate})`;
          }
        }

        // 進捗フロー・案件カンバンの移動を「活動履歴」および「導入4フェーズ」にも自動記録して全方位連動
        const stageMoveActivity: Activity = {
          id: uuidv4(),
          projectId: p.id,
          date: todayStr,
          type: `🔄 進捗移動: 【${prevStage}】➔【${newStatus}】`,
          content: `進捗フロー・案件カンバンを「${prevStage}」から「${newStatus}」へ移動しました。`,
          points: 0
        };

        const currentPm = p.pipelineMap || {};
        const isNoSubsidy = currentPm.subsidyName === '補助金なし（通常導入）';
        const hasKzUsed =
          !isNoSubsidy &&
          (p.status === 'kz送客' ||
            !!p.kzReferralDate ||
            !!currentPm.kzStep1ConsentSent ||
            !!currentPm.kzStep2Contacted ||
            !!currentPm.kzStep3Applied ||
            !!currentPm.kzGrantAdopted ||
            !!p.memo?.includes('kz送客済'));
        let nextIntroPhase = currentPm.introPhase;
        let nextKzGrantAdopted = currentPm.kzGrantAdopted;
        if (newStatus === '受注') {
          nextIntroPhase = currentPm.introPhase === 'PHASE4' ? 'PHASE4' : 'PHASE3';
          nextKzGrantAdopted = hasKzUsed;
        } else if (newStatus === 'kz送客') {
          nextIntroPhase = currentPm.introPhase === 'PHASE2' ? 'PHASE2' : 'PHASE1';
          nextKzGrantAdopted = false;
        } else if (targetStageIdx >= 0 && targetStageIdx < 6) {
          nextIntroPhase = 'PHASE1';
          nextKzGrantAdopted = false;
        }

        const updated: Project = {
          ...p,
          status: newStatus,
          probability: nextProb,
          initialEmailDate: nextInitialEmailDate,
          demoDate: nextDemoDate,
          demoTime: nextDemoTime,
          estimateSentDate: nextEstimateDate,
          consultEmailDate: nextConsultDate,
          followupEmailDate: nextFollowupDate,
          kzReferralDate: nextKzDate,
          orderDate: nextOrderDate,
          memo: nextMemo.trim(),
          ballHolder: nextBallHolder,
          isImplementationProject: newIsImplementation,
          pipelineMap: {
            ...currentPm,
            introPhase: nextIntroPhase,
            kzGrantAdopted: nextKzGrantAdopted
          },
          activities: [stageMoveActivity, ...(p.activities || [])],
          lastActivityAt: todayStr,
          updatedAt: nowIso
        };
        saveProjectToFirestore(updated);
        return updated;
      })
    );
  };

  const handleCompleteAction = async (actionId: string) => {
    const action = actions.find(a => a.id === actionId);
    if (!action) return;
    const project = projects.find(p => p.id === action.projectId);
    if (!project) return;

    const completedAtIso = new Date().toISOString();
    const todayStr = format(new Date(), 'yyyy-MM-dd');
    let updatedActions = actions.map(a => {
      if (a.id === actionId) {
        const done = { ...a, status: '完了' as const, completedAt: completedAtIso };
        saveActionToFirestore(done);
        return done;
      }
      return a;
    });
    let nextBallHolder = project.ballHolder;

    const result = generateActionsOnTaskCompletion(project, action.title, rules);
    if (result) {
      result.newActions.forEach(na => saveActionToFirestore(na));
      updatedActions = [...result.newActions, ...updatedActions];
      nextBallHolder = result.nextBallHolder;
    }

    setActions(updatedActions);
    setProjects(prev =>
      prev.map(p => {
        if (p.id !== project.id) return p;
        const updated = { ...p, ballHolder: nextBallHolder, lastActivityAt: todayStr, updatedAt: completedAtIso };
        saveProjectToFirestore(updated);
        return updated;
      })
    );
  };

  const addProject = async (newProject: Project, initialAction?: NextAction) => {
    const prodId = isValidProductionProjectId(newProject.id) ? newProject.id : `prod-${newProject.id}`;
    const normalizedNewProject: Project = { ...newProject, id: prodId };

    let newActions: NextAction[] = [];
    let nextBallHolder = normalizedNewProject.ballHolder;

    const dynamicRules = getRulesForStatus(normalizedNewProject.status);
    const enterRules = dynamicRules.filter(r => r.trigger === '進入時');

    if (enterRules.length > 0) {
      newActions = enterRules.map(r => createDynamicAction(normalizedNewProject, r));
      nextBallHolder = normalizedNewProject.salesRep;
    } else {
      const result = generateActionsOnStatusChange(normalizedNewProject, normalizedNewProject.status, rules);
      if (result) {
        newActions = result.newActions;
        nextBallHolder = result.nextBallHolder;
      }
    }

    if (initialAction) {
      const normalizedInitialAction: NextAction = { ...initialAction, projectId: prodId };
      newActions = [normalizedInitialAction, ...newActions.filter(a => a.title !== normalizedInitialAction.title)];
      nextBallHolder = normalizedInitialAction.assignee || normalizedNewProject.salesRep;
    }

    const finalProject = { ...normalizedNewProject, ballHolder: nextBallHolder };
    await saveProjectToFirestore(finalProject);
    for (const act of newActions) {
      await saveActionToFirestore(act);
    }

    setProjects(prev => [finalProject, ...prev]);
    setActions(prev => [...newActions, ...prev]);
  };

  const addProjectsBulk = (newProjects: Project[], newActions: NextAction[]) => {
    newProjects.forEach(p => saveProjectToFirestore(p));
    newActions.forEach(a => saveActionToFirestore(a));
    setProjects(prev => [...newProjects, ...prev]);
    setActions(prev => [...newActions, ...prev]);
  };

  const renameProjectStatus = async (oldStatus: string, newStatus: string) => {
    setProjects(prev =>
      prev.map(p => {
        if (p.status !== oldStatus) return p;
        const updated = { ...p, status: newStatus };
        saveProjectToFirestore(updated);
        return updated;
      })
    );
  };

  const updateProject = async (projectId: string, updates: Partial<Project>) => {
    // ステータス単独変更の場合は handleStatusChange を経由させて進捗フロー・カンバン・活動履歴を完全連動させる
    if (Object.keys(updates).length === 1 && updates.status) {
      await handleStatusChange(projectId, updates.status);
      return;
    }
    setProjects(prev => {
      const next = prev.map(p => {
        if (p.id !== projectId) return p;
        const syncedUpdates = autoSyncProjectUpdates(p, updates);
        return {
          ...p,
          ...syncedUpdates,
          updatedAt: new Date().toISOString()
        };
      });
      const target = next.find(p => p.id === projectId);
      if (target) {
        saveProjectToFirestore(target);
      }
      return next;
    });
  };

  /**
   * リストから案件（および関連アクション）を恒久削除（ローカル＋Firestore同期対応）
   */
  const deleteProject = (projectId: string) => {
    addDeletedProjectId(projectId);
    const targetActionIds = actions.filter(a => a.projectId === projectId).map(a => a.id);

    setProjects(prev => prev.filter(p => p.id !== projectId));
    setActions(prev => prev.filter(a => a.projectId !== projectId));

    if (user && user.id !== 'demo-user-1') {
      deleteDoc(doc(db, 'projects', projectId)).catch(err =>
        console.error('Failed to delete project from Firestore:', err)
      );
      targetActionIds.forEach(actId => {
        deleteDoc(doc(db, 'actions', actId)).catch(err =>
          console.error('Failed to delete action from Firestore:', err)
        );
      });
    }
  };

  const postponeAction = async (actionId: string, days: number) => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    setActions(prev =>
      prev.map(a => {
        if (a.id === actionId) {
          const parsed = a.deadline ? new Date(`${a.deadline}T00:00:00`) : new Date(today);
          const baseDate = Number.isNaN(parsed.getTime()) || parsed < today ? new Date(today) : parsed;
          baseDate.setDate(baseDate.getDate() + days);
          const yyyy = baseDate.getFullYear();
          const mm = String(baseDate.getMonth() + 1).padStart(2, '0');
          const dd = String(baseDate.getDate()).padStart(2, '0');
          const updated = { ...a, deadline: `${yyyy}-${mm}-${dd}` };
          saveActionToFirestore(updated);
          return updated;
        }
        return a;
      })
    );
  };

  /**
   * 既存のアクション（「次にやること」／「今日やること」）をインライン更新する
   */
  const updateAction = (actionId: string, updates: Partial<NextAction>) => {
    setActions(prev =>
      prev.map(a => {
        if (a.id !== actionId) return a;
        const nextStatus = updates.status ?? a.status;
        const updated: NextAction = {
          ...a,
          ...updates,
          completedAt:
            nextStatus === '完了' && !a.completedAt
              ? updates.completedAt || new Date().toISOString()
              : updates.completedAt ?? a.completedAt
        };
        saveActionToFirestore(updated);
        return updated;
      })
    );
  };

  /**
   * 指定案件の「次にやること」を作成または最新の未完了アクションへ上書き更新（双方向同期用）
   */
  const upsertProjectNextAction = (
    projectId: string,
    payload: { title: string; deadline: string; priority?: ActionPriority; memo?: string }
  ) => {
    const targetProject = projects.find(p => p.id === projectId);
    const nowIso = new Date().toISOString();
    setActions(prev => {
      const existingIdx = prev.findIndex(a => a.projectId === projectId && a.status === '未完了');
      if (existingIdx >= 0) {
        const existing = prev[existingIdx];
        const updated: NextAction = {
          ...existing,
          title: payload.title,
          deadline: payload.deadline,
          priority: payload.priority ?? existing.priority ?? '高',
          memo: payload.memo !== undefined ? payload.memo : existing.memo
        };
        saveActionToFirestore(updated);
        return prev.map((item, idx) => (idx === existingIdx ? updated : item));
      }
      const created: NextAction = {
        id: uuidv4(),
        projectId,
        title: payload.title,
        assignee: targetProject?.salesRep || '松浦 貴文',
        deadline: payload.deadline,
        priority: payload.priority || '高',
        status: '未完了',
        memo: payload.memo || '',
        createdAt: nowIso
      };
      saveActionToFirestore(created);
      return [created, ...prev];
    });
  };

  /**
   * 指定した自動化ルールに現在合致する全案件（クリニック/BtoB）に対して、
   * 次回アクションおよび進捗フロー・確度更新を一括適用する
   */
  const applyRuleToMatchingProjects = (rule: GlobalRule): number => {
    const matched = scanMatchingProjectsForRule(projects, rule);
    if (matched.length === 0) return 0;

    const matchedIds = new Set(matched.map(p => p.id));
    const nowIso = new Date().toISOString();

    if (rule.nextStage || rule.autoProbability) {
      setProjects(prev =>
        prev.map(p => {
          if (!matchedIds.has(p.id)) return p;
          const updated: Project = {
            ...p,
            status: rule.nextStage && p.status !== '受注' && p.status !== '失注' ? rule.nextStage : p.status,
            probability: rule.autoProbability || p.probability,
            updatedAt: nowIso
          };
          saveProjectToFirestore(updated);
          return updated;
        })
      );
    }

    setActions(prev => {
      const markedDone = prev.map(a => {
        if (matchedIds.has(a.projectId) && a.status === '未完了') {
          const done = { ...a, status: '完了' as const, completedAt: nowIso };
          saveActionToFirestore(done);
          return done;
        }
        return a;
      });
      const generated = matched.map(p => {
        const act = createActionFromGlobalRule(p, rule);
        saveActionToFirestore(act);
        return act;
      });
      return [...generated, ...markedDone];
    });

    return matched.length;
  };

  return (
    <ProjectContext.Provider value={{
      projects,
      actions,
      handleStatusChange,
      handleCompleteAction,
      addProject,
      addProjectsBulk,
      updateProject,
      deleteProject,
      renameProjectStatus,
      postponeAction,
      updateAction,
      upsertProjectNextAction,
      recordQuickCallResult,
      archiveProjectAsLost,
      restoreArchivedProject,
      applyRuleToMatchingProjects,
      resetToRoster42,
      syncLocalToCloud,
      isCloudSyncing
    }}>
      {children}
    </ProjectContext.Provider>
  );
}

export function useProjects() {
  const context = useContext(ProjectContext);
  if (context === undefined) {
    throw new Error('useProjects must be used within a ProjectProvider');
  }
  return context;
}
