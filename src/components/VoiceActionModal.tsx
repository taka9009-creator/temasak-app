import React, { useState, useEffect, useMemo, useRef } from 'react';
import { format } from 'date-fns';
import { v4 as uuidv4 } from 'uuid';
import {
  Mic,
  MicOff,
  X,
  Sparkles,
  Check,
  AlertCircle,
  ArrowRight,
  Calendar,
  Building2,
  ListTodo,
  RotateCcw,
  PlusCircle,
  Link2
} from 'lucide-react';
import { useSpeechRecognition } from '../hooks/useSpeechRecognition';
import { useIsSmartphone } from '../hooks/useIsSmartphone';
import {
  parseVoiceTextLocally,
  findMatchingClinicProjects,
  getRelativeDateString,
  ParsedVoiceResult
} from '../utils/voiceParser';
import { inferDepartment } from '../utils/roster42Data';
import { useProjects } from '../context/ProjectContext';
import { useAuth } from '../context/AuthContext';
import { useWorkflow } from '../context/WorkflowContext';
import { useNotifications } from '../context/NotificationContext';
import type { Project, NextAction, Activity, ActionPriority } from '../types';

interface VoiceActionModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
  onFillForm?: (result: ParsedVoiceResult) => void;
}

const TODO_QUICK_CHIPS: { label: string; title: string }[] = [
  { label: '📞 電話フォロー', title: '電話状況伺い・ヒアリング' },
  { label: '🏥 訪問デモ', title: '訪問デモ・実機実演' },
  { label: '💻 オンラインデモ', title: 'オンラインデモ・相談会' },
  { label: '📄 見積書送付', title: '資料・見積書の作成送付' },
  { label: '📐 現調', title: '現地調査（寸法・LAN・電源の確認）' },
  { label: '💰 kz送客', title: 'kz（補助金コンサル）送客・案内' }
];

const PRIORITY_OPTIONS: { value: ActionPriority; label: string; activeBg: string; activeColor: string; activeBorder: string }[] = [
  { value: '高', label: '🔥 高', activeBg: '#fee2e2', activeColor: '#b91c1c', activeBorder: '#f87171' },
  { value: '中', label: '📌 中', activeBg: '#fef3c7', activeColor: '#b45309', activeBorder: '#fbbf24' },
  { value: '低', label: '🧊 低', activeBg: '#e0f2fe', activeColor: '#0369a1', activeBorder: '#38bdf8' }
];

function getNextMondayDateString(): string {
  const now = new Date();
  const currentMonIdx = (now.getDay() + 6) % 7;
  const diff = 7 - currentMonIdx;
  return getRelativeDateString(diff);
}

export default function VoiceActionModal({
  isOpen,
  onClose,
  onSuccess,
  onFillForm
}: VoiceActionModalProps) {
  const isSmartphone = useIsSmartphone();
  const { projects, addProject, upsertProjectNextAction, updateProject } = useProjects();
  const { user } = useAuth();
  const { kanbanColumns } = useWorkflow();
  const { addNotification } = useNotifications();

  const {
    isListening,
    transcript,
    interimTranscript,
    error,
    hasSupport,
    startListening,
    stopListening,
    setTranscript,
    resetTranscript
  } = useSpeechRecognition();

  const [parsedData, setParsedData] = useState<ParsedVoiceResult | null>(null);
  const [targetMode, setTargetMode] = useState<'existing' | 'new'>('new');
  const [selectedProjectId, setSelectedProjectId] = useState<string>('');
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const userSelectedModeRef = useRef(false);

  const activeProjects = useMemo(
    () => projects.filter(p => p.status !== '失注'),
    [projects]
  );

  const quickDateChips = useMemo(
    () => [
      { label: '今日', date: getRelativeDateString(0) },
      { label: '明日', date: getRelativeDateString(1) },
      { label: '明後日', date: getRelativeDateString(2) },
      { label: '3日後', date: getRelativeDateString(3) },
      { label: '来週月曜', date: getNextMondayDateString() }
    ],
    []
  );

  // 非表示・非スマホ環境になったら録音を安全停止
  useEffect(() => {
    if ((!isOpen || !isSmartphone) && isListening) {
      stopListening();
    }
  }, [isOpen, isSmartphone, isListening, stopListening]);

  // 音声テキスト・手修正のたびにリアルタイム解析を実行
  useEffect(() => {
    const trimmed = transcript.trim();
    if (!trimmed) {
      setParsedData(null);
      return;
    }
    const result = parseVoiceTextLocally(trimmed);
    setParsedData(result);
  }, [transcript]);

  const matchedProjects = useMemo(() => {
    if (!transcript.trim()) return [];
    return findMatchingClinicProjects(transcript, parsedData?.clinicName || '', projects);
  }, [transcript, parsedData?.clinicName, projects]);

  // 一致した既存クリニックがあれば自動提案（ユーザーが手動切替していない場合）
  useEffect(() => {
    if (onFillForm) {
      setTargetMode('new');
      return;
    }
    if (userSelectedModeRef.current) return;

    if (matchedProjects.length > 0) {
      setTargetMode('existing');
      setSelectedProjectId(matchedProjects[0].id);
    } else {
      setTargetMode('new');
      setSelectedProjectId(prev => prev || activeProjects[0]?.id || '');
    }
  }, [matchedProjects, activeProjects, onFillForm]);

  if (!isOpen || !isSmartphone) return null;

  const handleClose = () => {
    if (isListening) {
      stopListening();
    }
    onClose();
  };

  const handleReset = () => {
    if (isListening) {
      stopListening();
    }
    resetTranscript();
    setParsedData(null);
    setSuccessMessage(null);
    userSelectedModeRef.current = false;
    setTargetMode('new');
    setSelectedProjectId('');
  };

  const handleSelectTodoChip = (actionTitle: string) => {
    if (!parsedData) return;
    const timeMatch = parsedData.todoTitle.match(/^(\d{2}:\d{2})\s+/);
    const timePrefix = timeMatch ? `${timeMatch[1]} ` : parsedData.time ? `${parsedData.time} ` : '';
    setParsedData({
      ...parsedData,
      todoTitle: `${timePrefix}${actionTitle}`
    });
  };

  const handleSave = () => {
    if (!parsedData || successMessage) return;

    const todayStr = format(new Date(), 'yyyy-MM-dd');
    const defaultRep =
      !user?.name ||
      user.name === 'taka9009' ||
      user.name === '管理者' ||
      user.name.includes('@')
        ? '松浦 貴文'
        : user.name;

    if (targetMode === 'existing' && selectedProjectId) {
      const targetProj = activeProjects.find(p => p.id === selectedProjectId);
      if (!targetProj) return;

      const finalTitle = parsedData.todoTitle.trim() || '次回フォロー';
      upsertProjectNextAction(selectedProjectId, {
        title: finalTitle,
        deadline: parsedData.deadline || todayStr,
        priority: parsedData.priority,
        memo: parsedData.memo
      });

      const voiceActivity: Activity = {
        id: uuidv4(),
        projectId: selectedProjectId,
        date: todayStr,
        type: '🎙️ 音声メモ登録',
        content: `次回ToDo: ${finalTitle}（期日: ${parsedData.deadline || todayStr}）\n発話内容: ${parsedData.memo}`
      };

      updateProject(selectedProjectId, {
        activities: [voiceActivity, ...(targetProj.activities || [])],
        lastActivityAt: todayStr
      });

      const msg = `「${targetProj.clinicName}」の次回ToDoを更新しました！`;
      setSuccessMessage(msg);
      addNotification({
        title: '🎙️ 音声でToDo更新',
        message: msg,
        type: 'info',
        actionable: false
      });
    } else {
      const projectId = `prod-${uuidv4()}`;
      const clinicName = parsedData.clinicName.trim() || '新規お問い合わせ案件';
      const dept = inferDepartment(clinicName);
      const initialStatus = kanbanColumns.length > 0 ? kanbanColumns[0].id : '問合せ';
      const mappedBallHolder =
        parsedData.ballHolder === '自社営業' ? defaultRep : parsedData.ballHolder || defaultRep;

      const newProject: Project = {
        id: projectId,
        clinicName,
        clinicType: dept,
        address: '',
        phone: '',
        email: '',
        contactPerson: parsedData.contactPerson,
        contactTitle: '担当者',
        memo: `${parsedData.memo}${parsedData.tags.length > 0 ? `\n【タグ: ${parsedData.tags.join(', ')}】` : ''}`,
        source: '音声登録',
        receivedAt: todayStr,
        salesRep: defaultRep,
        product: 'テマサック自動精算機',
        quantity: 1,
        status: initialStatus,
        priority: parsedData.priority,
        lastActivityAt: todayStr,
        ballHolder: mappedBallHolder,
        isImplementationProject: false,
        pipelineMap: {
          department: dept,
          inquiryType: '音声登録'
        },
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };

      const initialAction: NextAction = {
        id: uuidv4(),
        projectId,
        title: parsedData.todoTitle.trim() || '初回電話ヒアリング',
        assignee: defaultRep,
        deadline: parsedData.deadline || todayStr,
        priority: parsedData.priority,
        status: '未完了',
        memo: parsedData.memo,
        createdAt: new Date().toISOString()
      };

      addProject(newProject, initialAction);
      const msg = `「${clinicName}」を新規登録しました！`;
      setSuccessMessage(msg);
      addNotification({
        title: '🎙️ 音声で新規登録',
        message: msg,
        type: 'info',
        actionable: false
      });
    }

    setTimeout(() => {
      handleReset();
      if (onSuccess) onSuccess();
      onClose();
    }, 1200);
  };

  const hasText = transcript.trim().length > 0;
  const canSave =
    Boolean(parsedData) &&
    !successMessage &&
    (targetMode === 'new' || Boolean(selectedProjectId));

  return (
    <div
      onClick={handleClose}
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(15, 23, 42, 0.65)',
        backdropFilter: 'blur(4px)',
        display: 'flex',
        alignItems: 'flex-end',
        justifyContent: 'center',
        zIndex: 1000,
        padding: 0
      }}
    >
      <div
        className="card voice-bottom-sheet"
        onClick={e => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: '540px',
          maxHeight: '92dvh',
          overflowY: 'auto',
          WebkitOverflowScrolling: 'touch',
          backgroundColor: '#ffffff',
          borderRadius: '1.5rem 1.5rem 0 0',
          padding: '0.75rem 1.15rem max(1.25rem, env(safe-area-inset-bottom))',
          boxShadow: '0 -10px 30px rgba(15, 23, 42, 0.25)',
          position: 'relative',
          boxSizing: 'border-box'
        }}
      >
        {/* シート上部ハンドル */}
        <div
          style={{
            width: '40px',
            height: '4px',
            borderRadius: '999px',
            backgroundColor: '#cbd5e1',
            margin: '0 auto 0.65rem'
          }}
        />

        {/* ヘッダー */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '0.5rem',
            marginBottom: '1rem'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', minWidth: 0 }}>
            <div
              style={{
                backgroundColor: '#eef2ff',
                padding: '0.45rem',
                borderRadius: '0.6rem',
                flexShrink: 0,
                display: 'flex'
              }}
            >
              <Sparkles size={19} color="var(--primary)" />
            </div>
            <div style={{ minWidth: 0 }}>
              <h3 style={{ margin: 0, fontSize: '1.08rem', fontWeight: 800, color: '#0f172a' }}>
                スマホで喋って作成
              </h3>
              <p style={{ margin: 0, fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                既存案件へのToDo追記・新規登録を声だけで完結
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="閉じる"
            style={{
              background: '#f1f5f9',
              border: 'none',
              borderRadius: '999px',
              cursor: 'pointer',
              color: '#475569',
              minWidth: '44px',
              minHeight: '44px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0
            }}
          >
            <X size={20} />
          </button>
        </div>

        {/* 録音セクション */}
        <div
          style={{
            backgroundColor: isListening ? '#fef2f2' : '#f8fafc',
            border: isListening ? '2px solid var(--danger)' : '1px solid #e2e8f0',
            borderRadius: '1rem',
            padding: '1.15rem 1rem',
            textAlign: 'center',
            marginBottom: '1rem',
            transition: 'all 0.2s ease'
          }}
        >
          {/* 84px 親指タップ用大型マイクボタン */}
          <button
            type="button"
            className={isListening ? 'voice-mic-listening' : ''}
            onClick={() => {
              if (isListening) {
                stopListening();
              } else {
                startListening({ append: false });
              }
            }}
            aria-label={isListening ? '録音を停止' : 'マイクをタップして話しかける'}
            style={{
              width: '84px',
              height: '84px',
              borderRadius: '50%',
              backgroundColor: isListening ? 'var(--danger)' : 'var(--primary)',
              color: '#ffffff',
              border: 'none',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: isListening
                ? '0 0 0 8px rgba(239, 68, 68, 0.22), 0 6px 16px rgba(239, 68, 68, 0.4)'
                : '0 6px 18px rgba(79, 70, 229, 0.35)',
              marginBottom: '0.65rem',
              transition: 'transform 0.15s ease, background-color 0.2s ease'
            }}
          >
            {isListening ? <MicOff size={34} /> : <Mic size={34} />}
          </button>

          <div
            style={{
              fontWeight: 800,
              fontSize: '0.96rem',
              color: isListening ? 'var(--danger)' : '#0f172a',
              marginBottom: '0.2rem'
            }}
          >
            {isListening
              ? '🎙️ 聞き取り中...（話し終わったらタップで停止）'
              : 'タップして話しかける'}
          </div>
          <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', margin: 0 }}>
            クリニック名・日時・用件をそのまま話すだけ
          </p>

          {/* 聞き取り中リアルタイム暫定テキスト */}
          {isListening && interimTranscript && (
            <div
              style={{
                marginTop: '0.6rem',
                display: 'inline-block',
                padding: '0.3rem 0.7rem',
                borderRadius: '999px',
                backgroundColor: '#fee2e2',
                color: '#991b1b',
                fontSize: '0.78rem',
                fontWeight: 700
              }}
            >
              認識中: {interimTranscript}
            </div>
          )}

          {/* 停止後かつテキストがある場合の「言い足す」「やり直す」操作 */}
          {!isListening && hasText && (
            <div
              style={{
                display: 'flex',
                gap: '0.5rem',
                justifyContent: 'center',
                marginTop: '0.85rem',
                flexWrap: 'wrap'
              }}
            >
              <button
                type="button"
                onClick={() => startListening({ append: true })}
                style={{
                  minHeight: '44px',
                  padding: '0.5rem 0.9rem',
                  borderRadius: '999px',
                  border: '1px solid #c7d2fe',
                  backgroundColor: '#eef2ff',
                  color: 'var(--primary)',
                  fontWeight: 700,
                  fontSize: '0.84rem',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.35rem'
                }}
              >
                <Mic size={16} /> 続けて言い足す
              </button>
              <button
                type="button"
                onClick={handleReset}
                style={{
                  minHeight: '44px',
                  padding: '0.5rem 0.9rem',
                  borderRadius: '999px',
                  border: '1px solid #cbd5e1',
                  backgroundColor: '#ffffff',
                  color: '#475569',
                  fontWeight: 700,
                  fontSize: '0.84rem',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.35rem'
                }}
              >
                <RotateCcw size={15} /> やり直す
              </button>
            </div>
          )}

          {/* 音声認識テキスト直接編集ボックス（認識修正 & 非対応ブラウザ用） */}
          {(hasText || !hasSupport) && (
            <div style={{ marginTop: '0.85rem', textAlign: 'left' }}>
              <label
                style={{
                  display: 'block',
                  fontSize: '0.74rem',
                  fontWeight: 700,
                  color: '#475569',
                  marginBottom: '0.3rem'
                }}
              >
                {hasSupport
                  ? '聞き取った音声（タップして直接修正できます）'
                  : 'このブラウザは自動音声認識に非対応のため、スマホキーボードの 🎙️ で入力してください'}
              </label>
              <textarea
                rows={2}
                value={transcript}
                onChange={e => setTranscript(e.target.value)}
                placeholder="例：すずきENTクリニック 明日14時に見積書送付"
                className="input-field"
                style={{
                  width: '100%',
                  fontSize: '16px',
                  lineHeight: 1.5,
                  padding: '0.6rem 0.75rem',
                  borderRadius: '0.6rem',
                  border: '1px solid #cbd5e1',
                  backgroundColor: '#ffffff',
                  color: '#0f172a',
                  boxSizing: 'border-box',
                  resize: 'vertical'
                }}
              />
            </div>
          )}

          {error && (
            <div
              style={{
                marginTop: '0.75rem',
                padding: '0.65rem 0.75rem',
                borderRadius: '0.6rem',
                backgroundColor: '#fef2f2',
                border: '1px solid #fecaca',
                color: '#b91c1c',
                fontSize: '0.8rem',
                fontWeight: 600,
                display: 'flex',
                alignItems: 'flex-start',
                textAlign: 'left',
                gap: '0.4rem',
                lineHeight: 1.45
              }}
            >
              <AlertCircle size={16} style={{ flexShrink: 0, marginTop: '2px' }} />
              <span>{error}</span>
            </div>
          )}
        </div>

        {/* 自動解析結果 & 既存/新規スマート紐づけ */}
        {parsedData && (
          <div
            style={{
              backgroundColor: '#f8fafc',
              border: '1px solid #e2e8f0',
              borderRadius: '0.9rem',
              padding: '0.95rem',
              marginBottom: '1rem'
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: '0.75rem'
              }}
            >
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                  color: 'var(--primary)',
                  fontWeight: 800,
                  fontSize: '0.84rem'
                }}
              >
                <Sparkles size={16} /> 自動解析結果（タップで即調整）
              </span>
              {parsedData.time && (
                <span
                  style={{
                    fontSize: '0.74rem',
                    fontWeight: 800,
                    backgroundColor: '#e0e7ff',
                    color: '#3730a3',
                    padding: '0.15rem 0.55rem',
                    borderRadius: '999px'
                  }}
                >
                  🕒 {parsedData.time}
                </span>
              )}
            </div>

            {/* 既存案件へ追記 vs 新規案件として作成 の2択 */}
            {!onFillForm && (
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr 1fr',
                  gap: '0.5rem',
                  marginBottom: '0.85rem'
                }}
              >
                <button
                  type="button"
                  onClick={() => {
                    userSelectedModeRef.current = true;
                    setTargetMode('existing');
                    if (!selectedProjectId) {
                      setSelectedProjectId(matchedProjects[0]?.id || activeProjects[0]?.id || '');
                    }
                  }}
                  style={{
                    minHeight: '44px',
                    padding: '0.45rem 0.5rem',
                    borderRadius: '0.6rem',
                    border:
                      targetMode === 'existing'
                        ? '2px solid #0284c7'
                        : '1px solid #cbd5e1',
                    backgroundColor: targetMode === 'existing' ? '#e0f2fe' : '#ffffff',
                    color: targetMode === 'existing' ? '#0369a1' : '#475569',
                    fontWeight: 800,
                    fontSize: '0.82rem',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.3rem'
                  }}
                >
                  <Link2 size={15} />
                  <span>既存案件にToDo追記</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    userSelectedModeRef.current = true;
                    setTargetMode('new');
                  }}
                  style={{
                    minHeight: '44px',
                    padding: '0.45rem 0.5rem',
                    borderRadius: '0.6rem',
                    border:
                      targetMode === 'new'
                        ? '2px solid var(--primary)'
                        : '1px solid #cbd5e1',
                    backgroundColor: targetMode === 'new' ? '#eef2ff' : '#ffffff',
                    color: targetMode === 'new' ? 'var(--primary)' : '#475569',
                    fontWeight: 800,
                    fontSize: '0.82rem',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.3rem'
                  }}
                >
                  <PlusCircle size={15} />
                  <span>新規案件として作成</span>
                </button>
              </div>
            )}

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
              {/* 対象クリニック */}
              {targetMode === 'existing' && !onFillForm ? (
                <div>
                  <label
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.3rem',
                      fontSize: '0.76rem',
                      fontWeight: 700,
                      color: '#475569',
                      marginBottom: '0.35rem'
                    }}
                  >
                    <Building2 size={14} /> 追記先の既存クリニック
                  </label>

                  {matchedProjects.length > 0 && (
                    <div
                      style={{
                        display: 'flex',
                        gap: '0.4rem',
                        overflowX: 'auto',
                        WebkitOverflowScrolling: 'touch',
                        paddingBottom: '0.4rem',
                        marginBottom: '0.35rem'
                      }}
                    >
                      {matchedProjects.map(proj => {
                        const isPicked = selectedProjectId === proj.id;
                        return (
                          <button
                            key={proj.id}
                            type="button"
                            onClick={() => setSelectedProjectId(proj.id)}
                            style={{
                              minHeight: '44px',
                              padding: '0.4rem 0.75rem',
                              borderRadius: '999px',
                              border: isPicked
                                ? '2px solid #0284c7'
                                : '1px solid #bae6fd',
                              backgroundColor: isPicked ? '#0284c7' : '#f0f9ff',
                              color: isPicked ? '#ffffff' : '#0369a1',
                              fontWeight: 800,
                              fontSize: '0.78rem',
                              whiteSpace: 'nowrap',
                              cursor: 'pointer',
                              flexShrink: 0
                            }}
                          >
                            ✓ {proj.clinicName}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  <select
                    value={selectedProjectId}
                    onChange={e => setSelectedProjectId(e.target.value)}
                    className="input-field"
                    style={{
                      width: '100%',
                      minHeight: '44px',
                      fontSize: '16px',
                      fontWeight: 700,
                      padding: '0.5rem 0.65rem',
                      borderRadius: '0.55rem',
                      border: '1px solid #cbd5e1',
                      backgroundColor: '#ffffff',
                      boxSizing: 'border-box'
                    }}
                  >
                    <option value="">-- クリニックを選択してください --</option>
                    {activeProjects.map(proj => (
                      <option key={proj.id} value={proj.id}>
                        {proj.clinicName}（{proj.status}）
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <div>
                  <label
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.3rem',
                      fontSize: '0.76rem',
                      fontWeight: 700,
                      color: '#475569',
                      marginBottom: '0.3rem'
                    }}
                  >
                    <Building2 size={14} /> クリニック名
                  </label>
                  <input
                    type="text"
                    value={parsedData.clinicName}
                    onChange={e => setParsedData({ ...parsedData, clinicName: e.target.value })}
                    className="input-field"
                    style={{
                      width: '100%',
                      minHeight: '44px',
                      padding: '0.5rem 0.7rem',
                      fontSize: '16px',
                      fontWeight: 700,
                      borderRadius: '0.55rem',
                      border: '1px solid #cbd5e1',
                      backgroundColor: '#ffffff',
                      boxSizing: 'border-box'
                    }}
                  />
                </div>
              )}

              {/* 次回ToDo + ワンタップ調整チップ */}
              <div>
                <label
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.3rem',
                    fontSize: '0.76rem',
                    fontWeight: 700,
                    color: '#475569',
                    marginBottom: '0.3rem'
                  }}
                >
                  <ListTodo size={14} /> 次回ToDo
                </label>
                <input
                  type="text"
                  value={parsedData.todoTitle}
                  onChange={e => setParsedData({ ...parsedData, todoTitle: e.target.value })}
                  className="input-field"
                  style={{
                    width: '100%',
                    minHeight: '44px',
                    padding: '0.5rem 0.7rem',
                    fontSize: '16px',
                    fontWeight: 700,
                    color: 'var(--primary)',
                    borderRadius: '0.55rem',
                    border: '1px solid #cbd5e1',
                    backgroundColor: '#ffffff',
                    boxSizing: 'border-box'
                  }}
                />
                <div
                  style={{
                    display: 'flex',
                    gap: '0.4rem',
                    overflowX: 'auto',
                    WebkitOverflowScrolling: 'touch',
                    marginTop: '0.45rem',
                    paddingBottom: '0.2rem'
                  }}
                >
                  {TODO_QUICK_CHIPS.map(chip => {
                    const isSelected = parsedData.todoTitle.includes(chip.title);
                    return (
                      <button
                        key={chip.label}
                        type="button"
                        onClick={() => handleSelectTodoChip(chip.title)}
                        style={{
                          minHeight: '44px',
                          padding: '0.35rem 0.75rem',
                          borderRadius: '999px',
                          border: isSelected ? '2px solid var(--primary)' : '1px solid #cbd5e1',
                          backgroundColor: isSelected ? '#eef2ff' : '#ffffff',
                          color: isSelected ? 'var(--primary)' : '#334155',
                          fontSize: '0.78rem',
                          fontWeight: 700,
                          whiteSpace: 'nowrap',
                          cursor: 'pointer',
                          flexShrink: 0
                        }}
                      >
                        {chip.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 対応期日 + ワンタップ日付チップ */}
              <div>
                <label
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.3rem',
                    fontSize: '0.76rem',
                    fontWeight: 700,
                    color: '#475569',
                    marginBottom: '0.3rem'
                  }}
                >
                  <Calendar size={14} /> 対応期日
                </label>
                <input
                  type="date"
                  value={parsedData.deadline}
                  onChange={e => setParsedData({ ...parsedData, deadline: e.target.value })}
                  className="input-field"
                  style={{
                    width: '100%',
                    minHeight: '44px',
                    padding: '0.5rem 0.7rem',
                    fontSize: '16px',
                    fontWeight: 700,
                    borderRadius: '0.55rem',
                    border: '1px solid #cbd5e1',
                    backgroundColor: '#ffffff',
                    boxSizing: 'border-box'
                  }}
                />
                <div
                  style={{
                    display: 'flex',
                    gap: '0.4rem',
                    overflowX: 'auto',
                    WebkitOverflowScrolling: 'touch',
                    marginTop: '0.45rem',
                    paddingBottom: '0.2rem'
                  }}
                >
                  {quickDateChips.map(dc => {
                    const isSelected = parsedData.deadline === dc.date;
                    return (
                      <button
                        key={dc.label}
                        type="button"
                        onClick={() => setParsedData({ ...parsedData, deadline: dc.date })}
                        style={{
                          minHeight: '44px',
                          padding: '0.35rem 0.85rem',
                          borderRadius: '999px',
                          border: isSelected ? '2px solid #0284c7' : '1px solid #cbd5e1',
                          backgroundColor: isSelected ? '#e0f2fe' : '#ffffff',
                          color: isSelected ? '#0369a1' : '#334155',
                          fontSize: '0.8rem',
                          fontWeight: 700,
                          whiteSpace: 'nowrap',
                          cursor: 'pointer',
                          flexShrink: 0
                        }}
                      >
                        {dc.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 優先度 3択トグル */}
              <div>
                <div
                  style={{
                    fontSize: '0.76rem',
                    fontWeight: 700,
                    color: '#475569',
                    marginBottom: '0.35rem'
                  }}
                >
                  優先度
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '0.45rem' }}>
                  {PRIORITY_OPTIONS.map(opt => {
                    const isActive = parsedData.priority === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setParsedData({ ...parsedData, priority: opt.value })}
                        style={{
                          minHeight: '44px',
                          borderRadius: '0.55rem',
                          border: isActive
                            ? `2px solid ${opt.activeBorder}`
                            : '1px solid #cbd5e1',
                          backgroundColor: isActive ? opt.activeBg : '#ffffff',
                          color: isActive ? opt.activeColor : '#475569',
                          fontWeight: 800,
                          fontSize: '0.84rem',
                          cursor: 'pointer'
                        }}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* ボール所持者 & 検出タグ */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.45rem',
                  flexWrap: 'wrap',
                  paddingTop: '0.45rem',
                  borderTop: '1px dashed #cbd5e1'
                }}
              >
                <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>ボール:</span>
                <span className="badge neutral" style={{ fontSize: '0.75rem' }}>
                  {parsedData.ballHolder}
                </span>

                {parsedData.tags && parsedData.tags.length > 0 && (
                  <>
                    <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginLeft: '0.25rem' }}>
                      タグ:
                    </span>
                    {parsedData.tags.map((t, idx) => (
                      <span
                        key={idx}
                        style={{
                          fontSize: '0.74rem',
                          backgroundColor: '#ede9fe',
                          color: 'var(--primary)',
                          padding: '0.15rem 0.55rem',
                          borderRadius: '999px',
                          fontWeight: 700
                        }}
                      >
                        #{t}
                      </span>
                    ))}
                  </>
                )}
              </div>
            </div>
          </div>
        )}

        {/* 完了メッセージ */}
        {successMessage && (
          <div
            style={{
              padding: '0.9rem 1rem',
              backgroundColor: '#ecfdf5',
              border: '1px solid #6ee7b7',
              color: '#065f46',
              borderRadius: '0.75rem',
              textAlign: 'center',
              fontWeight: 800,
              fontSize: '0.9rem',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.45rem',
              marginBottom: '0.9rem'
            }}
          >
            <Check size={20} /> {successMessage}
          </div>
        )}

        {/* 下部アクションボタン（親指押しやすい 48px 高） */}
        <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn btn-outline"
            onClick={handleClose}
            style={{
              flex: 1,
              minHeight: '48px',
              justifyContent: 'center',
              fontSize: '0.9rem',
              fontWeight: 700
            }}
          >
            キャンセル
          </button>

          {onFillForm && (
            <button
              type="button"
              className="btn btn-outline"
              onClick={() => {
                if (parsedData) {
                  onFillForm(parsedData);
                  handleClose();
                }
              }}
              disabled={!parsedData}
              style={{
                flex: 1.3,
                minHeight: '48px',
                justifyContent: 'center',
                fontWeight: 700,
                fontSize: '0.9rem',
                borderColor: 'var(--primary)',
                color: 'var(--primary)',
                backgroundColor: '#ffffff'
              }}
            >
              フォームに反映
            </button>
          )}

          <button
            type="button"
            className="btn btn-primary"
            onClick={handleSave}
            disabled={!canSave}
            style={{
              flex: 2,
              minHeight: '48px',
              justifyContent: 'center',
              fontWeight: 800,
              fontSize: '0.94rem',
              display: 'flex',
              alignItems: 'center',
              gap: '0.4rem',
              boxShadow: canSave ? '0 4px 12px rgba(79, 70, 229, 0.32)' : 'none'
            }}
          >
            <span>
              {targetMode === 'existing' && !onFillForm
                ? '既存案件のToDoを更新'
                : 'この内容で登録する'}
            </span>
            <ArrowRight size={17} />
          </button>
        </div>
      </div>
    </div>
  );
}
