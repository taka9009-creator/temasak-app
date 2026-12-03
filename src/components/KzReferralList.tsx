import React, { useState, useMemo } from 'react';
import {
  Search,
  Copy,
  Check,
  Plus,
  Phone,
  MapPin,
  FileText,
  Trophy,
  Clock,
  ExternalLink,
  X,
  Layers
} from 'lucide-react';
import { format } from 'date-fns';
import { useProjects } from '../context/ProjectContext';
import {
  getProjectSpecAndGateSummary,
  normalizeProgressStage,
  SUBSIDY_FRAME_OPTIONS,
  SUBSIDY_ROUNDS
} from '../types';
import type { Project, PipelineMap, SubsidyRound } from '../types';

export function isKzReferralProject(p: Project): boolean {
  if (!p || p.status === '失注') return false;
  const pm = p.pipelineMap || {};
  if (pm.subsidyName === '補助金なし（通常導入）') return false;
  const stage = normalizeProgressStage(p);
  return (
    stage === 'kz送客' ||
    !!p.kzReferralDate ||
    !!p.memo?.includes('kz送客済') ||
    !!pm.kzStep1ConsentSent ||
    !!pm.kzStep2Contacted ||
    !!pm.kzStep3Applied ||
    !!pm.kzGrantAdopted
  );
}

export function isKzAdoptedProject(p: Project): boolean {
  const stage = normalizeProgressStage(p);
  return stage === '受注' || !!p.pipelineMap?.kzGrantAdopted;
}

interface KzReferralListProps {
  projects?: Project[];
  onOpenProject: (
    project: Project,
    initialTab?: 'basicInfo' | 'prepStatus' | 'deviceInfo' | 'cashlessStatus' | 'installation' | 'activities'
  ) => void;
}

type KzFilterMode = 'all' | 'waiting' | 'adopted';
type RoundFilter = 'all' | SubsidyRound | 'unset';

export default function KzReferralList({ projects: propsProjects, onOpenProject }: KzReferralListProps) {
  const { projects: ctxProjects, updateProject, recordQuickCallResult } = useProjects();
  const sourceProjects = propsProjects || ctxProjects;

  const [filterMode, setFilterMode] = useState<KzFilterMode>('all');
  const [roundFilter, setRoundFilter] = useState<RoundFilter>('all');
  const [groupByRound, setGroupByRound] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [copiedFlag, setCopiedFlag] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // 「営業案件からkz送客に追加」クイック選択用
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [selectedAddProjId, setSelectedAddProjId] = useState('');
  const [addReferralDate, setAddReferralDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [addSubsidyRound, setAddSubsidyRound] = useState<string>('');

  const triggerToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3200);
  };

  // kz送客対象全件
  const kzProjects = useMemo(() => {
    return sourceProjects
      .filter(isKzReferralProject)
      .sort((a, b) => {
        const wonA = isKzAdoptedProject(a) ? 1 : 0;
        const wonB = isKzAdoptedProject(b) ? 1 : 0;
        if (wonA !== wonB) return wonA - wonB; // 採択待ちを上位に
        const dA = a.kzReferralDate || a.receivedAt || '';
        const dB = b.kzReferralDate || b.receivedAt || '';
        return dB.localeCompare(dA);
      });
  }, [sourceProjects]);

  const waitingProjects = useMemo(
    () => kzProjects.filter(p => !isKzAdoptedProject(p)),
    [kzProjects]
  );
  const adoptedProjects = useMemo(
    () => kzProjects.filter(p => isKzAdoptedProject(p)),
    [kzProjects]
  );
  const docsCompletedCount = useMemo(
    () => kzProjects.filter(p => getProjectSpecAndGateSummary(p).docsReadyCount === 4).length,
    [kzProjects]
  );

  // 1次〜8次 + 未設定 件数集計
  const roundCounts = useMemo(() => {
    const base =
      filterMode === 'waiting'
        ? waitingProjects
        : filterMode === 'adopted'
        ? adoptedProjects
        : kzProjects;

    const counts: Record<string, number> = { all: base.length, unset: 0 };
    SUBSIDY_ROUNDS.forEach(r => {
      counts[r] = 0;
    });
    base.forEach(p => {
      const r = p.pipelineMap?.subsidyRound || '';
      if (r && r in counts) {
        counts[r] += 1;
      } else {
        counts.unset += 1;
      }
    });
    return counts;
  }, [kzProjects, waitingProjects, adoptedProjects, filterMode]);

  // 追加候補となる営業案件
  const addCandidates = useMemo(() => {
    return ctxProjects.filter(
      p =>
        p.status !== '失注' &&
        normalizeProgressStage(p) !== '受注' &&
        !isKzReferralProject(p)
    );
  }, [ctxProjects]);

  const filteredList = useMemo(() => {
    const base =
      filterMode === 'waiting'
        ? waitingProjects
        : filterMode === 'adopted'
        ? adoptedProjects
        : kzProjects;

    const byRound =
      roundFilter === 'all'
        ? base
        : roundFilter === 'unset'
        ? base.filter(p => !p.pipelineMap?.subsidyRound)
        : base.filter(p => p.pipelineMap?.subsidyRound === roundFilter);

    const q = searchQuery.trim().toLowerCase();
    if (!q) return byRound;
    return byRound.filter(p => {
      return (
        p.clinicName.toLowerCase().includes(q) ||
        (p.address || '').toLowerCase().includes(q) ||
        (p.contactPerson || '').toLowerCase().includes(q) ||
        (p.phone || '').toLowerCase().includes(q) ||
        (p.pipelineMap?.subsidyName || '').toLowerCase().includes(q) ||
        (p.pipelineMap?.subsidyRound || '').toLowerCase().includes(q)
      );
    });
  }, [kzProjects, waitingProjects, adoptedProjects, filterMode, roundFilter, searchQuery]);

  // 1次〜8次＋未設定のバケット分割
  const roundBuckets = useMemo(() => {
    const keys: { key: SubsidyRound | 'unset'; label: string }[] = [
      ...SUBSIDY_ROUNDS.map(r => ({ key: r, label: `デジタル化・AI導入補助金【第${r}】` })),
      { key: 'unset', label: '申請回 未設定（1次〜8次を選択してください）' }
    ];
    return keys
      .map(bucket => {
        const items = filteredList.filter(p => {
          const r = p.pipelineMap?.subsidyRound || '';
          return bucket.key === 'unset' ? !r : r === bucket.key;
        });
        const waiting = items.filter(p => !isKzAdoptedProject(p)).length;
        const adopted = items.filter(p => isKzAdoptedProject(p)).length;
        return { ...bucket, items, waiting, adopted };
      })
      .filter(b => b.items.length > 0);
  }, [filteredList]);

  const handleTogglePm = (p: Project, updates: Partial<PipelineMap>, msg: string) => {
    updateProject(p.id, {
      pipelineMap: {
        ...(p.pipelineMap || {}),
        ...updates
      }
    });
    triggerToast(msg);
  };

  const handleCopyForKizashi = async () => {
    if (filteredList.length === 0) {
      triggerToast('コピー対象のkz送客案件がありません。');
      return;
    }
    const roundOrder = (p: Project) => {
      const r = p.pipelineMap?.subsidyRound;
      const idx = r ? SUBSIDY_ROUNDS.indexOf(r) : -1;
      return idx >= 0 ? idx : 99;
    };
    const sortedForExport = [...filteredList].sort((a, b) => roundOrder(a) - roundOrder(b));

    const header = `【テマサック 補助金コンサル（KIZASHI）送客リスト】（出力日: ${format(new Date(), 'yyyy-MM-dd')} / ${sortedForExport.length}件）\n`;
    const body = sortedForExport
      .map((p, idx) => {
        const pm = p.pipelineMap || {};
        const gate = getProjectSpecAndGateSummary(p);
        const statusStr = isKzAdoptedProject(p) ? '🎉 採択・受注済' : '⏳ 採択待ち（kz送客中）';
        const roundStr = pm.subsidyRound ? `第${pm.subsidyRound}` : '回未設定';
        const steps = [
          pm.kzStep1ConsentSent ? '同意書済' : '同意書未',
          pm.kzStep2Contacted ? 'kz連絡済' : 'kz連絡未',
          pm.kzStep3Applied ? '申請済' : '申請未',
          pm.kzGrantAdopted ? '交付決定' : '審査中'
        ].join(' / ');
        return [
          `${idx + 1}. [${roundStr}] ${p.clinicName} [${statusStr}]`,
          `   ・デジタル化・AI導入補助金: ${roundStr} / 枠: ${pm.subsidyName || 'インボイス枠（インボイス対応類型）★注目'}`,
          `   ・送客日: ${p.kzReferralDate || '未設定'}`,
          `   ・ご担当: ${p.contactPerson || '未設定'} / TEL: ${p.phone || '未設定'}`,
          `   ・住所: ${p.address || '未設定'}`,
          `   ・進捗: 公的書類 ${gate.docsReadyCount}/4 (GbizID: ${pm.gbizIdPrimeStatus || '未取得'}) | ${steps} | KIZASHI報酬: ${pm.payment1KzFeeStatus || '未請求'}`
        ].join('\n');
      })
      .join('\n\n');

    try {
      await navigator.clipboard.writeText(`${header}\n${body}`);
      setCopiedFlag(true);
      triggerToast(`📋 ${sortedForExport.length}件のKIZASHI共有用リスト（1次〜8次順）をコピーしました！`);
      setTimeout(() => setCopiedFlag(false), 2500);
    } catch (e) {
      triggerToast('⚠️ クリップボードへのコピーに失敗しました。');
    }
  };

  const handleQuickAddKz = () => {
    const targetId = selectedAddProjId || addCandidates[0]?.id;
    if (!targetId) {
      triggerToast('追加可能な営業案件がありません。');
      return;
    }
    const targetProj = ctxProjects.find(p => p.id === targetId);
    recordQuickCallResult(
      targetId,
      'kz送客',
      'kz送客リストから登録',
      addReferralDate,
      undefined,
      addSubsidyRound || undefined
    );
    setSelectedAddProjId('');
    setIsAddOpen(false);
    triggerToast(
      `💰 「${targetProj?.clinicName || '案件'}」${addSubsidyRound ? `（${addSubsidyRound}）` : ''}をkz送客リストに追加しました！（+5p）`
    );
  };

  const renderKzCard = (project: Project) => {
    const pm = project.pipelineMap || {};
    const gate = getProjectSpecAndGateSummary(project);
    const isAdopted = isKzAdoptedProject(project);
    const subsidyLabel = pm.subsidyName || SUBSIDY_FRAME_OPTIONS[0].id;
    const currentRound = pm.subsidyRound || '';

    return (
      <div
        key={project.id}
        style={{
          backgroundColor: '#ffffff',
          border: isAdopted ? '1.5px solid #6ee7b7' : '1.5px solid #67e8f9',
          borderLeft: isAdopted ? '6px solid #059669' : '6px solid #0891b2',
          borderRadius: '0.8rem',
          padding: '0.95rem 1.15rem',
          display: 'flex',
          flexDirection: 'column',
          gap: '0.7rem',
          boxShadow: '0 2px 6px rgba(15, 23, 42, 0.04)'
        }}
      >
        {/* 上段：基本情報 ＆ 補助金・日程情報 */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '0.75rem' }}>
          <div style={{ flex: '1 1 320px', minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap', marginBottom: '0.3rem' }}>
              <span
                style={{
                  padding: '0.16rem 0.6rem',
                  borderRadius: '999px',
                  fontSize: '0.72rem',
                  fontWeight: 900,
                  backgroundColor: isAdopted ? '#059669' : '#0891b2',
                  color: '#ffffff',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.25rem'
                }}
              >
                {isAdopted ? <Trophy size={12} /> : <Clock size={12} />}
                {isAdopted ? '🎉 採択・受注済' : '⏳ 採択待ち（kz送客中）'}
              </span>

              <span
                style={{
                  padding: '0.14rem 0.55rem',
                  borderRadius: '0.35rem',
                  fontSize: '0.72rem',
                  fontWeight: 900,
                  backgroundColor: currentRound ? '#0e7490' : '#f1f5f9',
                  color: currentRound ? '#ffffff' : '#64748b',
                  border: currentRound ? '1px solid #0e7490' : '1px solid #cbd5e1'
                }}
              >
                🏛️ {currentRound ? `第${currentRound}` : '回未設定'}
              </span>

              <span
                style={{
                  padding: '0.14rem 0.5rem',
                  borderRadius: '0.35rem',
                  fontSize: '0.72rem',
                  fontWeight: 800,
                  backgroundColor: '#fff7ed',
                  color: '#c2410c',
                  border: '1px solid #fdba74'
                }}
              >
                {gate.introPhase}
              </span>

              <button
                type="button"
                onClick={() => onOpenProject(project, 'prepStatus')}
                style={{
                  background: 'none',
                  border: 'none',
                  padding: 0,
                  fontSize: '1.05rem',
                  fontWeight: 900,
                  color: '#0f172a',
                  cursor: 'pointer',
                  textDecoration: 'underline',
                  textDecorationColor: '#cbd5e1',
                  textUnderlineOffset: '3px'
                }}
              >
                {project.clinicName}
              </button>

              {project.contactPerson && (
                <span style={{ fontSize: '0.78rem', color: '#475569', fontWeight: 600 }}>
                  ({project.contactPerson} 様)
                </span>
              )}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap', fontSize: '0.76rem', color: '#475569' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                <strong style={{ color: '#0e7490' }}>申請回:</strong>
                <select
                  value={currentRound}
                  onChange={e => {
                    const val = e.target.value as SubsidyRound | '';
                    handleTogglePm(
                      project,
                      { subsidyRound: val },
                      `🏛️ 「${project.clinicName}」のデジタル化・AI導入補助金を「${val || '回未設定'}」に変更しました`
                    );
                  }}
                  style={{
                    padding: '0.16rem 0.45rem',
                    borderRadius: '0.35rem',
                    border: '1px solid #06b6d4',
                    backgroundColor: '#f0fdfa',
                    color: '#0e7490',
                    fontSize: '0.75rem',
                    fontWeight: 800,
                    cursor: 'pointer'
                  }}
                >
                  <option value="">回未設定 (1〜8次)</option>
                  {SUBSIDY_ROUNDS.map(r => (
                    <option key={r} value={r}>
                      デジタル化・AI {r}
                    </option>
                  ))}
                </select>
              </span>
              <span>
                🏛️ 補助金枠: <strong style={{ color: '#0f766e' }}>{subsidyLabel}</strong>
              </span>
              <span>
                📅 送客日: <strong>{project.kzReferralDate || '未設定'}</strong>
              </span>
              {pm.applicationDeadline && (
                <span>
                  〆切目安: <strong>{pm.applicationDeadline}</strong>
                </span>
              )}
              {pm.grantDecisionDate && (
                <span>
                  交付決定日: <strong>{pm.grantDecisionDate}</strong>
                </span>
              )}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', flexWrap: 'wrap', fontSize: '0.75rem', marginTop: '0.28rem' }}>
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

          <button
            type="button"
            onClick={() => onOpenProject(project, 'prepStatus')}
            className="btn btn-outline"
            style={{ fontSize: '0.76rem', fontWeight: 800, padding: '0.35rem 0.7rem', display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}
          >
            詳細・書類設定を開く <ExternalLink size={13} />
          </button>
        </div>

        {/* 下段：KIZASHI申請ステップ ＆ 書類・支払 ワンクリック管理バー */}
        <div
          style={{
            backgroundColor: '#f8fafc',
            borderRadius: '0.55rem',
            border: '1px solid #e2e8f0',
            padding: '0.55rem 0.75rem',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '0.5rem'
          }}
        >
          {/* 左：公的書類 ＆ STEP 1〜3 ＆ 採択確定 */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.38rem', flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={() => onOpenProject(project, 'prepStatus')}
              title="クリックして公的書類3点・GbizIDを確認・編集"
              style={{
                padding: '0.26rem 0.6rem',
                borderRadius: '0.4rem',
                border: gate.docsReadyCount === 4 ? '1.5px solid #16a34a' : '1px solid #93c5fd',
                backgroundColor: gate.docsReadyCount === 4 ? '#dcfce7' : '#eff6ff',
                color: gate.docsReadyCount === 4 ? '#166534' : '#1e40af',
                fontSize: '0.73rem',
                fontWeight: 800,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.25rem'
              }}
            >
              <FileText size={12} /> 書類 {gate.docsReadyCount}/4（Gbiz: {pm.gbizIdPrimeStatus || '未取得'}）
            </button>

            {[
              { key: 'kzStep1ConsentSent' as const, label: 'STEP1 同意書' },
              { key: 'kzStep2Contacted' as const, label: 'STEP2 kz連絡' },
              { key: 'kzStep3Applied' as const, label: 'STEP3 申請済' }
            ].map(step => {
              const done = !!pm[step.key];
              return (
                <button
                  key={step.key}
                  type="button"
                  onClick={() =>
                    handleTogglePm(
                      project,
                      { [step.key]: !done },
                      `✅ 「${project.clinicName}」の ${step.label} を${!done ? '完了' : '未完了'}に更新しました`
                    )
                  }
                  style={{
                    padding: '0.26rem 0.58rem',
                    borderRadius: '0.4rem',
                    border: done ? '1.5px solid #0891b2' : '1px solid #cbd5e1',
                    backgroundColor: done ? '#cffafe' : '#ffffff',
                    color: done ? '#0e7490' : '#475569',
                    fontSize: '0.73rem',
                    fontWeight: 800,
                    cursor: 'pointer'
                  }}
                >
                  {done ? '☑ ' : '☐ '}
                  {step.label}
                </button>
              );
            })}

            <button
              type="button"
              onClick={() =>
                handleTogglePm(
                  project,
                  { kzGrantAdopted: !isAdopted },
                  !isAdopted
                    ? `🎉 「${project.clinicName}」を交付決定（採択）➔【受注】へ連動しました！`
                    : `🔄 「${project.clinicName}」を採択待ち（kz送客）へ戻しました`
                )
              }
              style={{
                padding: '0.26rem 0.68rem',
                borderRadius: '0.4rem',
                border: isAdopted ? '1.5px solid #047857' : '1.5px solid #10b981',
                backgroundColor: isAdopted ? '#059669' : '#ecfdf5',
                color: isAdopted ? '#ffffff' : '#065f46',
                fontSize: '0.73rem',
                fontWeight: 900,
                cursor: 'pointer'
              }}
            >
              {isAdopted ? '✓ 交付決定(採択)済' : '🎉 交付決定(採択)➔受注'}
            </button>
          </div>

          {/* 右：1回目支払（KIZASHI報酬）ステータス切替 */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', flexWrap: 'wrap' }}>
            <span style={{ fontSize: '0.72rem', fontWeight: 800, color: '#9a3412' }}>⑦kz報酬:</span>
            {(['未請求', '請求書発送済', '支払完了'] as const).map(st => {
              const isSel = (pm.payment1KzFeeStatus || '未請求') === st;
              return (
                <button
                  key={st}
                  type="button"
                  onClick={() =>
                    handleTogglePm(
                      project,
                      { payment1KzFeeStatus: st },
                      `✅ 「${project.clinicName}」のKIZASHI報酬を「${st}」に更新しました`
                    )
                  }
                  style={{
                    padding: '0.2rem 0.48rem',
                    borderRadius: '0.35rem',
                    border: isSel ? '1.5px solid #c2410c' : '1px solid #fdba74',
                    backgroundColor: isSel ? '#c2410c' : '#ffffff',
                    color: isSel ? '#ffffff' : '#9a3412',
                    fontSize: '0.7rem',
                    fontWeight: 800,
                    cursor: 'pointer'
                  }}
                >
                  {st}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      {toastMsg && (
        <div
          style={{
            position: 'fixed',
            bottom: '1.5rem',
            right: '1.5rem',
            backgroundColor: '#0f172a',
            color: '#ffffff',
            padding: '0.75rem 1.2rem',
            borderRadius: '0.65rem',
            boxShadow: '0 10px 25px rgba(0,0,0,0.25)',
            zIndex: 9998,
            fontSize: '0.84rem',
            fontWeight: 800,
            borderLeft: '4px solid #06b6d4'
          }}
        >
          {toastMsg}
        </div>
      )}

      {/* 上部サマリー4カード */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(195px, 1fr))', gap: '0.7rem' }}>
        {[
          {
            id: 'all' as KzFilterMode,
            label: '💰 送客総数（対象計）',
            count: kzProjects.length,
            sub: '補助金活用・KIZASHI連携案件',
            color: '#0e7490',
            bg: '#ecfeff',
            bd: '#22d3ee'
          },
          {
            id: 'waiting' as KzFilterMode,
            label: '⏳ 採択待ち（kz送客中）',
            count: waitingProjects.length,
            sub: '書類準備・申請・交付決定待ち',
            color: '#0369a1',
            bg: '#f0f9ff',
            bd: '#7dd3fc'
          },
          {
            id: 'adopted' as KzFilterMode,
            label: '🎉 採択・受注済',
            count: adoptedProjects.length,
            sub: '交付決定完了 ➔ PHASE 3/4 進行',
            color: '#047857',
            bg: '#ecfdf5',
            bd: '#6ee7b7'
          },
          {
            id: 'all' as KzFilterMode,
            label: '📄 公的書類4点完了',
            count: docsCompletedCount,
            sub: `GbizID＋納税・確定申告・登記 (${kzProjects.length}件中)`,
            color: '#1e40af',
            bg: '#eff6ff',
            bd: '#93c5fd',
            nonFilter: true
          }
        ].map((card, i) => {
          const isSelected = !card.nonFilter && filterMode === card.id;
          return (
            <button
              key={`${card.label}-${i}`}
              type="button"
              onClick={() => !card.nonFilter && setFilterMode(card.id)}
              style={{
                textAlign: 'left',
                padding: '0.85rem 1rem',
                borderRadius: '0.75rem',
                backgroundColor: isSelected ? card.bg : '#ffffff',
                border: isSelected ? `2px solid ${card.bd}` : '1px solid #cbd5e1',
                cursor: card.nonFilter ? 'default' : 'pointer',
                boxShadow: isSelected ? '0 3px 10px rgba(8, 145, 178, 0.12)' : '0 1px 2px rgba(0,0,0,0.03)'
              }}
            >
              <div style={{ fontSize: '0.77rem', fontWeight: 800, color: '#475569' }}>{card.label}</div>
              <div style={{ fontSize: '1.5rem', fontWeight: 900, color: card.color, marginTop: '0.2rem', lineHeight: 1.15 }}>
                {card.count} <span style={{ fontSize: '0.8rem', fontWeight: 700 }}>件</span>
              </div>
              <div style={{ fontSize: '0.7rem', color: '#64748b', marginTop: '0.2rem', fontWeight: 600 }}>{card.sub}</div>
            </button>
          );
        })}
      </div>

      {/* 🏛️ デジタル化・AI導入補助金 公募回（1次〜8次）別ナビゲーション */}
      <div
        className="card"
        style={{
          padding: '0.8rem 1rem',
          border: '1.5px solid #06b6d4',
          backgroundColor: '#ffffff',
          display: 'flex',
          flexDirection: 'column',
          gap: '0.55rem'
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
          <div style={{ fontSize: '0.84rem', fontWeight: 900, color: '#0e7490', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
            🏛️ デジタル化・AI導入補助金 公募回（1次〜8次）別に管理
          </div>
          {roundFilter === 'all' && (
            <button
              type="button"
              onClick={() => setGroupByRound(prev => !prev)}
              style={{
                padding: '0.28rem 0.7rem',
                borderRadius: '0.4rem',
                border: '1px solid #0891b2',
                backgroundColor: groupByRound ? '#ecfeff' : '#ffffff',
                color: '#0e7490',
                fontSize: '0.74rem',
                fontWeight: 800,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.3rem'
              }}
            >
              <Layers size={13} />
              📂 1次〜8次ごとに分けて表示: {groupByRound ? 'ON' : 'OFF'}
            </button>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.38rem', flexWrap: 'wrap' }}>
          {[
            { id: 'all' as RoundFilter, label: `すべて (${roundCounts.all || 0})` },
            ...SUBSIDY_ROUNDS.map(r => ({
              id: r as RoundFilter,
              label: `${r} (${roundCounts[r] || 0})`
            })),
            { id: 'unset' as RoundFilter, label: `回未設定 (${roundCounts.unset || 0})` }
          ].map(tab => {
            const active = roundFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setRoundFilter(tab.id)}
                style={{
                  padding: '0.32rem 0.72rem',
                  borderRadius: '999px',
                  border: active ? '2px solid #0e7490' : '1px solid #cbd5e1',
                  backgroundColor: active ? '#0e7490' : '#f8fafc',
                  color: active ? '#ffffff' : '#334155',
                  fontSize: '0.76rem',
                  fontWeight: 800,
                  cursor: 'pointer'
                }}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* 操作ツールバー（フィルタ・検索・コピー・追加） */}
      <div
        className="card"
        style={{
          padding: '0.85rem 1rem',
          border: '1px solid #a5f3fc',
          backgroundColor: '#f0fdfa',
          display: 'flex',
          flexDirection: 'column',
          gap: '0.7rem'
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.6rem' }}>
          {/* フィルタタブ */}
          <div style={{ display: 'flex', backgroundColor: '#ffffff', padding: '0.2rem', borderRadius: '0.5rem', border: '1px solid #cbd5e1', flexWrap: 'wrap', gap: '0.2rem' }}>
            {[
              { id: 'all' as KzFilterMode, label: `すべて (${kzProjects.length})` },
              { id: 'waiting' as KzFilterMode, label: `⏳ 採択待ち (${waitingProjects.length})` },
              { id: 'adopted' as KzFilterMode, label: `🎉 採択・受注済 (${adoptedProjects.length})` }
            ].map(tab => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilterMode(tab.id)}
                style={{
                  padding: '0.35rem 0.75rem',
                  borderRadius: '0.38rem',
                  border: 'none',
                  backgroundColor: filterMode === tab.id ? '#0e7490' : 'transparent',
                  color: filterMode === tab.id ? '#ffffff' : '#334155',
                  fontSize: '0.78rem',
                  fontWeight: 800,
                  cursor: 'pointer'
                }}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* 検索 */}
          <div style={{ position: 'relative', flex: '1 1 240px', maxWidth: '340px' }}>
            <Search size={15} color="#64748b" style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)' }} />
            <input
              type="text"
              className="input-field"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="クリニック名・住所・担当者・1次〜8次で検索..."
              style={{ width: '100%', paddingLeft: '32px', backgroundColor: '#ffffff', fontSize: '0.82rem' }}
            />
          </div>

          {/* コピー ＆ 追加ボタン */}
          <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={handleCopyForKizashi}
              style={{
                padding: '0.45rem 0.85rem',
                borderRadius: '0.45rem',
                border: '1px solid #0891b2',
                backgroundColor: copiedFlag ? '#059669' : '#ffffff',
                color: copiedFlag ? '#ffffff' : '#0e7490',
                fontSize: '0.78rem',
                fontWeight: 800,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.35rem'
              }}
            >
              {copiedFlag ? <Check size={14} /> : <Copy size={14} />}
              {copiedFlag ? 'コピー完了！' : '📋 KIZASHI共有用リストをコピー'}
            </button>
            <button
              type="button"
              onClick={() => setIsAddOpen(prev => !prev)}
              style={{
                padding: '0.45rem 0.85rem',
                borderRadius: '0.45rem',
                border: 'none',
                backgroundColor: '#0e7490',
                color: '#ffffff',
                fontSize: '0.78rem',
                fontWeight: 800,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.3rem'
              }}
            >
              <Plus size={15} /> 営業案件からkz送客に追加
            </button>
          </div>
        </div>

        {/* 営業案件からkz送客に追加バー */}
        {isAddOpen && (
          <div
            style={{
              padding: '0.75rem 0.9rem',
              borderRadius: '0.55rem',
              backgroundColor: '#ffffff',
              border: '1.5px solid #06b6d4',
              display: 'flex',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '0.6rem'
            }}
          >
            <strong style={{ fontSize: '0.82rem', color: '#0f766e' }}>💰 kz送客へ移行する案件:</strong>
            <select
              className="input-field"
              value={selectedAddProjId || addCandidates[0]?.id || ''}
              onChange={e => setSelectedAddProjId(e.target.value)}
              style={{ flex: '1 1 240px', maxWidth: '340px', fontSize: '0.82rem', fontWeight: 700 }}
            >
              {addCandidates.length === 0 ? (
                <option value="">追加可能な営業案件がありません</option>
              ) : (
                addCandidates.map(c => (
                  <option key={c.id} value={c.id}>
                    {c.clinicName}（現在: {normalizeProgressStage(c)}）
                  </option>
                ))
              )}
            </select>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
              <span style={{ fontSize: '0.78rem', fontWeight: 700, color: '#0e7490' }}>申請回:</span>
              <select
                className="input-field"
                value={addSubsidyRound}
                onChange={e => setAddSubsidyRound(e.target.value)}
                style={{ width: '140px', fontSize: '0.8rem', fontWeight: 800 }}
              >
                <option value="">回を選択 / 未設定</option>
                {SUBSIDY_ROUNDS.map(r => (
                  <option key={r} value={r}>
                    デジタル化AI {r}
                  </option>
                ))}
              </select>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
              <span style={{ fontSize: '0.78rem', fontWeight: 700, color: '#475569' }}>送客日:</span>
              <input
                type="date"
                className="input-field"
                value={addReferralDate}
                onChange={e => setAddReferralDate(e.target.value)}
                style={{ width: '145px', fontSize: '0.8rem' }}
              />
            </div>
            <button
              type="button"
              onClick={handleQuickAddKz}
              disabled={addCandidates.length === 0}
              style={{
                padding: '0.45rem 0.95rem',
                borderRadius: '0.45rem',
                border: 'none',
                backgroundColor: addCandidates.length > 0 ? '#059669' : '#cbd5e1',
                color: '#ffffff',
                fontSize: '0.8rem',
                fontWeight: 800,
                cursor: addCandidates.length > 0 ? 'pointer' : 'not-allowed'
              }}
            >
              追加する (+5p)
            </button>
            <button
              type="button"
              onClick={() => setIsAddOpen(false)}
              style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748b' }}
            >
              <X size={16} />
            </button>
          </div>
        )}
      </div>

      {/* 送客案件カード一覧（1次〜8次別グループ表示 or フラット表示） */}
      {filteredList.length === 0 ? (
        <div
          className="card"
          style={{
            textAlign: 'center',
            padding: '2.5rem 1.5rem',
            color: '#64748b',
            border: '1.5px dashed #67e8f9',
            backgroundColor: '#f8fafc'
          }}
        >
          <div style={{ fontSize: '1rem', fontWeight: 800, color: '#0f172a', marginBottom: '0.35rem' }}>
            {roundFilter === 'all'
              ? '該当する kz送客案件はありません'
              : `「${roundFilter === 'unset' ? '回未設定' : `デジタル化・AI導入補助金 ${roundFilter}`}」に該当する案件はありません`}
          </div>
          <div style={{ fontSize: '0.82rem' }}>
            {roundFilter === 'all'
              ? '上の「➕ 営業案件からkz送客に追加」または超かんたん司令室の「💰 kz送客 (+5p)」から登録できます。'
              : `各案件カードの「申請回」プルダウンから「${roundFilter === 'unset' ? '回未設定' : roundFilter}」へ振り分けるとここに表示されます。`}
          </div>
        </div>
      ) : roundFilter === 'all' && groupByRound ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.15rem' }}>
          {roundBuckets.map(bucket => (
            <div key={bucket.key} style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
              <div
                style={{
                  backgroundColor: bucket.key === 'unset' ? '#f1f5f9' : '#ecfeff',
                  border: bucket.key === 'unset' ? '1px solid #cbd5e1' : '1.5px solid #22d3ee',
                  borderLeft: bucket.key === 'unset' ? '6px solid #64748b' : '6px solid #0e7490',
                  borderRadius: '0.65rem',
                  padding: '0.55rem 0.95rem',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: '0.5rem'
                }}
              >
                <div style={{ fontSize: '0.92rem', fontWeight: 900, color: bucket.key === 'unset' ? '#334155' : '#0e7490' }}>
                  🏛️ {bucket.label}
                </div>
                <div style={{ fontSize: '0.78rem', fontWeight: 800, color: '#0f172a' }}>
                  {bucket.items.length}件（⏳ 採択待ち {bucket.waiting}件 / 🎉 採択済 {bucket.adopted}件）
                </div>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                {bucket.items.map(renderKzCard)}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          {roundFilter !== 'all' && (
            <div
              style={{
                backgroundColor: roundFilter === 'unset' ? '#f1f5f9' : '#ecfeff',
                border: roundFilter === 'unset' ? '1px solid #cbd5e1' : '1.5px solid #22d3ee',
                borderLeft: roundFilter === 'unset' ? '6px solid #64748b' : '6px solid #0e7490',
                borderRadius: '0.65rem',
                padding: '0.55rem 0.95rem',
                fontSize: '0.9rem',
                fontWeight: 900,
                color: roundFilter === 'unset' ? '#334155' : '#0e7490'
              }}
            >
              🏛️{' '}
              {roundFilter === 'unset'
                ? '申請回 未設定'
                : `デジタル化・AI導入補助金【第${roundFilter}】`}{' '}
              （{filteredList.length}件）
            </div>
          )}
          {filteredList.map(renderKzCard)}
        </div>
      )}
    </div>
  );
}
