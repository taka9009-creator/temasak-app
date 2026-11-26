import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  BookOpen,
  Printer,
  Zap,
  Mail,
  ArrowRight,
  ArrowDown,
  Trophy,
  ShieldCheck,
  LayoutGrid,
  CalendarDays,
  BarChart3,
  Settings,
  MapPin,
  CreditCard,
  Wrench,
  Sparkles,
  UserPlus,
  CheckCircle2,
  GitBranch,
  ExternalLink,
  Target,
  Bell,
  RefreshCw
} from 'lucide-react';

export default function OperationGuide() {
  const navigate = useNavigate();

  const handlePrint = () => {
    window.print();
  };

  return (
    <div
      className="operation-guide-page"
      style={{
        maxWidth: '1320px',
        margin: '0 auto',
        display: 'flex',
        flexDirection: 'column',
        gap: '1.35rem',
        paddingBottom: '4rem'
      }}
    >
      <style>{`
        @media print {
          .no-print-btn, .sidebar, .top-header {
            display: none !important;
          }
          .main-content {
            overflow: visible !important;
            height: auto !important;
          }
          .operation-guide-page {
            max-width: 100% !important;
            padding: 0 !important;
          }
        }
      `}</style>

      {/* ヘッダーバナー */}
      <div
        style={{
          background: 'linear-gradient(135deg, #0f172a 0%, #1e3a8a 60%, #0f766e 100%)',
          borderRadius: '1rem',
          padding: '1.35rem 1.75rem',
          color: '#ffffff',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '1rem',
          boxShadow: '0 10px 25px -5px rgba(15, 23, 42, 0.25)'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.95rem' }}>
          <div
            style={{
              width: '50px',
              height: '50px',
              borderRadius: '0.85rem',
              backgroundColor: 'rgba(255,255,255,0.14)',
              border: '1px solid rgba(255,255,255,0.25)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0
            }}
          >
            <BookOpen size={26} color="#fde68a" />
          </div>
          <div>
            <h1 style={{ margin: 0, fontSize: '1.42rem', fontWeight: 900, letterSpacing: '-0.02em' }}>
              📖 操作ガイド ＆ 全体の流れ（1枚統合図）
            </h1>
            <p style={{ margin: '0.25rem 0 0 0', fontSize: '0.84rem', color: '#cbd5e1', fontWeight: 600 }}>
              毎朝の「今日のToDo」＆通知 ⇔ 司令室（8段階・20pt） ➔ 2ルート受注 ➔ 導入4フェーズ ➔ 設置稼働まで1枚で把握
            </p>
          </div>
        </div>

        <div className="no-print-btn" style={{ display: 'flex', gap: '0.55rem', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={handlePrint}
            style={{
              padding: '0.52rem 0.95rem',
              borderRadius: '0.55rem',
              border: '1px solid rgba(255,255,255,0.35)',
              backgroundColor: 'rgba(255,255,255,0.14)',
              color: '#ffffff',
              fontSize: '0.8rem',
              fontWeight: 800,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.35rem'
            }}
          >
            <Printer size={15} /> この全体図を印刷 / PDF保存
          </button>
          <button
            type="button"
            onClick={() => navigate('/classic-dashboard')}
            style={{
              padding: '0.52rem 0.95rem',
              borderRadius: '0.55rem',
              border: '1px solid rgba(110, 231, 183, 0.55)',
              backgroundColor: 'rgba(16, 185, 129, 0.25)',
              color: '#ffffff',
              fontSize: '0.8rem',
              fontWeight: 800,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.35rem'
            }}
          >
            <Target size={15} /> 今日のToDoを開く
          </button>
          <button
            type="button"
            onClick={() => navigate('/')}
            style={{
              padding: '0.52rem 1rem',
              borderRadius: '0.55rem',
              border: 'none',
              backgroundColor: '#f59e0b',
              color: '#0f172a',
              fontSize: '0.8rem',
              fontWeight: 900,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.35rem'
            }}
          >
            <Zap size={15} /> 超かんたん司令室
          </button>
        </div>
      </div>

      {/* ========================================================================
          セクション1：1枚の図でわかる「全体の流れ」統合ビジュアル図解
         ======================================================================== */}
      <div
        className="card"
        style={{
          padding: '1.35rem',
          border: '2px solid #93c5fd',
          borderRadius: '1rem',
          backgroundColor: '#f8fafc',
          display: 'flex',
          flexDirection: 'column',
          gap: '0.8rem'
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
          <div>
            <h2 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 900, color: '#0f172a', display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
              🗺️ 【1枚図】テマサック営業OS 毎日の動き ＆ 全体の流れ
            </h2>
            <div style={{ fontSize: '0.78rem', color: '#475569', marginTop: '0.15rem', fontWeight: 600 }}>
              各ボックスをクリックすると該当画面へ直接ジャンプできます（印刷・PDF保存にも対応）
            </div>
          </div>
          <span
            style={{
              padding: '0.25rem 0.7rem',
              borderRadius: '999px',
              backgroundColor: '#dcfce7',
              border: '1px solid #86efac',
              color: '#166534',
              fontSize: '0.75rem',
              fontWeight: 900
            }}
          >
            🛡️ 完全無料AI（¥0課金防止ロック）標準搭載
          </span>
        </div>

        {/* DAILY LOOP：毎日の基本サイクル（今日のToDo ⇔ 超かんたん司令室 ⇔ 自動通知） */}
        <div
          style={{
            background: 'linear-gradient(135deg, #fffbeb 0%, #fef3c7 50%, #ecfdf5 100%)',
            border: '2px solid #f59e0b',
            borderRadius: '0.85rem',
            padding: '0.95rem 1.1rem'
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '0.65rem' }}>
            <span
              style={{
                backgroundColor: '#b45309',
                color: '#ffffff',
                fontSize: '0.74rem',
                fontWeight: 900,
                padding: '0.18rem 0.7rem',
                borderRadius: '999px',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.3rem'
              }}
            >
              <RefreshCw size={12} /> DAILY LOOP｜毎日の基本サイクル（双方向リアルタイム同期）
            </span>
            <span style={{ fontSize: '0.76rem', color: '#92400e', fontWeight: 800 }}>
              朝は「今日のToDo」で優先確認 ➔ 日中は「司令室」で架電・メール記録 ➔ 次回ToDoが自動更新！
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'stretch', gap: '0.5rem', flexWrap: 'wrap' }}>
            <div
              onClick={() => navigate('/classic-dashboard')}
              style={{
                flex: '1 1 240px',
                backgroundColor: '#ffffff',
                border: '1.5px solid #fbbf24',
                borderRadius: '0.6rem',
                padding: '0.65rem 0.85rem',
                cursor: 'pointer'
              }}
            >
              <div style={{ fontWeight: 900, fontSize: '0.84rem', color: '#b45309', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                <Target size={15} color="#d97706" /> ① 毎朝：🎯 今日のToDo・フォーカス
              </div>
              <div style={{ fontSize: '0.73rem', color: '#475569', marginTop: '0.22rem', lineHeight: 1.45 }}>
                <strong>期限超過・本日締切・要注意アラート</strong>を優先表示。そのまま `会話(+3p)`・`不在(+1p)`・`延期`・`完了`・`インライン編集` が可能。
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', color: '#d97706', fontWeight: 900, fontSize: '0.75rem' }}>
              ⇔
            </div>

            <div
              onClick={() => navigate('/')}
              style={{
                flex: '1 1 240px',
                backgroundColor: '#ffffff',
                border: '1.5px solid #6366f1',
                borderRadius: '0.6rem',
                padding: '0.65rem 0.85rem',
                cursor: 'pointer'
              }}
            >
              <div style={{ fontWeight: 900, fontSize: '0.84rem', color: '#3730a3', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                <Zap size={15} color="#4f46e5" /> ② 日中：⚡ 超かんたん司令室
              </div>
              <div style={{ fontSize: '0.73rem', color: '#475569', marginTop: '0.22rem', lineHeight: 1.45 }}>
                カード右上の <strong>🎯 次にやること</strong> と完全同期。「🔥 今日やるへ追加」ボタン1回で今日のToDoに即追加されます。
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', color: '#059669', fontWeight: 900, fontSize: '0.75rem' }}>
              ⇔
            </div>

            <div
              onClick={() => navigate('/settings#notifications')}
              style={{
                flex: '1 1 240px',
                backgroundColor: '#ffffff',
                border: '1.5px solid #10b981',
                borderRadius: '0.6rem',
                padding: '0.65rem 0.85rem',
                cursor: 'pointer'
              }}
            >
              <div style={{ fontWeight: 900, fontSize: '0.84rem', color: '#065f46', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                <Bell size={15} color="#059669" /> ③ 自動検知：🔔 通知・アラート
              </div>
              <div style={{ fontSize: '0.73rem', color: '#475569', marginTop: '0.22rem', lineHeight: 1.45 }}>
                期限超過・放置案件（既定7日〜）・設置直前ゲート未完（3日前〜）を自動検知し、右上ベル・トースト・左メニュー赤バッジへお知らせ！
              </div>
            </div>
          </div>
        </div>

        {/* STAGE 1：入口（反響・新規案件登録） */}
        <div
          style={{
            backgroundColor: '#eff6ff',
            border: '2px solid #3b82f6',
            borderRadius: '0.85rem',
            padding: '0.95rem 1.1rem'
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '0.6rem' }}>
            <span
              style={{
                backgroundColor: '#1d4ed8',
                color: '#ffffff',
                fontSize: '0.74rem',
                fontWeight: 900,
                padding: '0.18rem 0.65rem',
                borderRadius: '999px'
              }}
            >
              STAGE 1｜入口（反響・案件登録）
            </span>
            <span style={{ fontSize: '0.76rem', color: '#1e40af', fontWeight: 800 }}>
              顧客基本情報（役職・氏名・フリガナ・住所・レセコン・お問い合わせ内容）を自動格納
            </span>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '0.65rem' }}>
            <div
              onClick={() => navigate('/projects/new')}
              style={{
                backgroundColor: '#ffffff',
                border: '1px solid #93c5fd',
                borderRadius: '0.6rem',
                padding: '0.65rem 0.85rem',
                cursor: 'pointer'
              }}
            >
              <div style={{ fontWeight: 900, fontSize: '0.84rem', color: '#1e3a8a', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                <Mail size={15} color="#2563eb" /> ① EMLメール自動読込
              </div>
              <div style={{ fontSize: '0.73rem', color: '#475569', marginTop: '0.2rem', lineHeight: 1.45 }}>
                新規追加／既存案件更新で `.eml` を読み込むと基本情報・フリガナ・電子カルテ・お問い合わせ内容まで自動入力
              </div>
            </div>

            <div
              onClick={() => navigate('/')}
              style={{
                backgroundColor: '#ffffff',
                border: '1px solid #93c5fd',
                borderRadius: '0.6rem',
                padding: '0.65rem 0.85rem',
                cursor: 'pointer'
              }}
            >
              <div style={{ fontWeight: 900, fontSize: '0.84rem', color: '#1e3a8a', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                <UserPlus size={15} color="#2563eb" /> ② 名簿コピペ・一括追加
              </div>
              <div style={{ fontSize: '0.73rem', color: '#475569', marginTop: '0.2rem', lineHeight: 1.45 }}>
                司令室右上の「＋コピペ一括追加」やEML貼り付けで即座にカード化（担当: 松浦 / 反響日を自動設定）
              </div>
            </div>

            <div
              style={{
                backgroundColor: '#ffffff',
                border: '1px solid #93c5fd',
                borderRadius: '0.6rem',
                padding: '0.65rem 0.85rem'
              }}
            >
              <div style={{ fontWeight: 900, fontSize: '0.84rem', color: '#1e3a8a', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                <Sparkles size={15} color="#2563eb" /> ③ スマホ専用「喋って作成」
              </div>
              <div style={{ fontSize: '0.73rem', color: '#475569', marginTop: '0.2rem', lineHeight: 1.45 }}>
                スマホ画面でのみ稼働（上部・右下ボタン）。話すだけで既存クリニックへToDo追記または新規登録をワンタップ完了
              </div>
            </div>
          </div>
        </div>

        {/* 矢印1 */}
        <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '0.5rem', color: '#2563eb', fontWeight: 800, fontSize: '0.78rem' }}>
          <ArrowDown size={20} strokeWidth={2.75} />
          <span>⚡ 超かんたん司令室カードに自動追加 ➔ ワンクリック記録＆ポイント加算へ</span>
        </div>

        {/* STAGE 2：営業フェーズ（8段階進捗フロー & 日次20pt） */}
        <div
          style={{
            backgroundColor: '#eef2ff',
            border: '2px solid #4f46e5',
            borderRadius: '0.85rem',
            padding: '0.95rem 1.1rem'
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '0.7rem' }}>
            <span
              style={{
                backgroundColor: '#4338ca',
                color: '#ffffff',
                fontSize: '0.74rem',
                fontWeight: 900,
                padding: '0.18rem 0.65rem',
                borderRadius: '999px'
              }}
            >
              STAGE 2｜日々の営業活動（超かんたん司令室・8段階フロー × 1日20ptミッション）
            </span>
            <span style={{ fontSize: '0.76rem', color: '#3730a3', fontWeight: 800 }}>
              ボタン1回で「進捗移動 ＋ 活動履歴 ＋ 次回ToDo ＋ カンバン同期」を同時自動実行
            </span>
          </div>

          {/* 1〜6段階 横並びフロー */}
          <div style={{ display: 'flex', alignItems: 'stretch', gap: '0.4rem', flexWrap: 'wrap' }}>
            {[
              { no: '1. 問合せ', act: '反響受付・内容確認', pts: '入口', bg: '#ffffff', bd: '#cbd5e1', col: '#334155' },
              { no: '2. 初動', act: '初動メール(+5p) / 会話(+3p)\n訪問(+3p) / ポスティング(+2p) / 不在(+1p)', pts: '接触開始', bg: '#dbeafe', bd: '#60a5fa', col: '#1e40af' },
              { no: '3. デモ', act: 'オンラインデモ(+5p)\n訪問デモ(+5p) / 来社デモ(+5p)', pts: '実機提案', bg: '#dcfce7', bd: '#4ade80', col: '#166534' },
              { no: '4. 見積', act: '見積書送付(+5p)\n構成・補助金額ご提示', pts: '価格提示', bg: '#fef3c7', bd: '#fbbf24', col: '#92400e' },
              { no: '5. 検討', act: '相談メール(+3p)\n院長・事務長と条件詰', pts: '社内稟議', bg: '#ede9fe', bd: '#a78bfa', col: '#5b21b6' },
              { no: '6. 後追い', act: '後追いメール(+2p)\n導入時期・懸念解消フォロー', pts: '最終詰', bg: '#ffe4e6', bd: '#fb7185', col: '#9f1239' }
            ].map((st, i, arr) => (
              <React.Fragment key={st.no}>
                <div
                  style={{
                    flex: '1 1 145px',
                    backgroundColor: st.bg,
                    border: `1.5px solid ${st.bd}`,
                    borderRadius: '0.6rem',
                    padding: '0.55rem 0.65rem',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    gap: '0.25rem'
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.25rem' }}>
                    <strong style={{ fontSize: '0.82rem', color: st.col }}>{st.no}</strong>
                    <span style={{ fontSize: '0.66rem', fontWeight: 800, color: st.col, opacity: 0.85 }}>{st.pts}</span>
                  </div>
                  <div style={{ fontSize: '0.7rem', color: '#334155', lineHeight: 1.38, whiteSpace: 'pre-line' }}>
                    {st.act}
                  </div>
                </div>
                {i < arr.length - 1 && (
                  <div style={{ display: 'flex', alignItems: 'center', color: '#6366f1' }}>
                    <ArrowRight size={16} strokeWidth={2.5} />
                  </div>
                )}
              </React.Fragment>
            ))}
          </div>

          <div
            style={{
              marginTop: '0.65rem',
              padding: '0.45rem 0.75rem',
              borderRadius: '0.5rem',
              backgroundColor: 'rgba(255,255,255,0.85)',
              border: '1px dashed #818cf8',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '0.5rem',
              fontSize: '0.74rem',
              color: '#312e81',
              fontWeight: 700
            }}
          >
            <span>💡 右上の 📍住所クリック ➔ Googleマップ即表示 ／ ✨ AIナレッジ文面 ➔ 診療科別メールを1秒作成（¥0）</span>
            <span>🗄️ 見送り時は「アーカイブ(失注)」へ移動（半年後自動フォロー）</span>
          </div>
        </div>

        {/* 分岐SVG */}
        <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '0.5rem', color: '#0f766e', fontWeight: 900, fontSize: '0.8rem' }}>
          <GitBranch size={20} strokeWidth={2.5} />
          <span>STAGE 3｜クリニックの導入方針に合わせて【2つの受注ルート】に分岐します</span>
        </div>

        {/* STAGE 3：受注への2大ルート分岐（通常導入 vs 補助金活用） */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '0.9rem' }}>
          {/* ルートA：通常導入（補助金なし） */}
          <div
            style={{
              backgroundColor: '#ecfdf5',
              border: '2px solid #10b981',
              borderRadius: '0.85rem',
              padding: '0.95rem 1.1rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.55rem'
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.4rem' }}>
              <span
                style={{
                  backgroundColor: '#059669',
                  color: '#ffffff',
                  fontSize: '0.75rem',
                  fontWeight: 900,
                  padding: '0.2rem 0.7rem',
                  borderRadius: '999px'
                }}
              >
                ルートA｜🏥 通常導入（補助金なし）➔ 直接受注
              </span>
              <span style={{ fontSize: '0.72rem', fontWeight: 800, color: '#065f46' }}>自己資金・リース契約等</span>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap', marginTop: '0.15rem' }}>
              <div style={{ padding: '0.4rem 0.65rem', backgroundColor: '#ffffff', borderRadius: '0.45rem', border: '1px solid #a7f3d0', fontSize: '0.76rem', fontWeight: 800, color: '#334155' }}>
                見積・検討・後追い
              </div>
              <ArrowRight size={16} color="#059669" />
              <div style={{ padding: '0.4rem 0.65rem', backgroundColor: '#f1f5f9', borderRadius: '0.45rem', border: '1px dashed #94a3b8', fontSize: '0.72rem', fontWeight: 700, color: '#64748b', textDecoration: 'line-through' }}>
                7. kz送客（スキップ）
              </div>
              <ArrowRight size={16} color="#059669" />
              <div style={{ padding: '0.42rem 0.75rem', backgroundColor: '#059669', borderRadius: '0.45rem', fontSize: '0.8rem', fontWeight: 900, color: '#ffffff', display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
                <Trophy size={14} /> 🎉 8. 受注確定 (+10p)
              </div>
            </div>

            <div style={{ fontSize: '0.74rem', color: '#065f46', lineHeight: 1.5, backgroundColor: 'rgba(255,255,255,0.75)', padding: '0.5rem 0.7rem', borderRadius: '0.5rem' }}>
              ✅ <strong>公的書類3点・GbizID・KIZASHI報酬支払は不要</strong>です。<br />
              ✅ カードの「🎉 受注 (+10p)」または詳細「💰 契約・kz書類・支払」タブの「🏥 補助金なし・通常導入ルート」から即 PHASE 3 へ進みます。
            </div>
          </div>

          {/* ルートB：補助金活用（KIZASHI経由） */}
          <div
            style={{
              backgroundColor: '#ecfeff',
              border: '2px solid #06b6d4',
              borderRadius: '0.85rem',
              padding: '0.95rem 1.1rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.55rem'
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.4rem' }}>
              <span
                style={{
                  backgroundColor: '#0e7490',
                  color: '#ffffff',
                  fontSize: '0.75rem',
                  fontWeight: 900,
                  padding: '0.2rem 0.7rem',
                  borderRadius: '999px'
                }}
              >
                ルートB｜🤝 補助金活用（KIZASHI経由）➔ 採択後受注
              </span>
              <span style={{ fontSize: '0.72rem', fontWeight: 800, color: '#0e7490' }}>デジタル化AI導入補助金等</span>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap', marginTop: '0.15rem' }}>
              <div style={{ padding: '0.4rem 0.65rem', backgroundColor: '#ffffff', borderRadius: '0.45rem', border: '1.5px solid #22d3ee', fontSize: '0.76rem', fontWeight: 900, color: '#0f766e' }}>
                💰 7. kz送客 (+5p)
              </div>
              <ArrowRight size={15} color="#0891b2" />
              <div style={{ padding: '0.4rem 0.65rem', backgroundColor: '#ffffff', borderRadius: '0.45rem', border: '1px solid #67e8f9', fontSize: '0.74rem', fontWeight: 800, color: '#155e75' }}>
                ⑤申請 ➔ 交付決定(採択)
              </div>
              <ArrowRight size={15} color="#0891b2" />
              <div style={{ padding: '0.42rem 0.75rem', backgroundColor: '#059669', borderRadius: '0.45rem', fontSize: '0.8rem', fontWeight: 900, color: '#ffffff', display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
                <Trophy size={14} /> 🎉 8. 受注確定 (+10p)
              </div>
            </div>

            <div style={{ fontSize: '0.74rem', color: '#155e75', lineHeight: 1.5, backgroundColor: 'rgba(255,255,255,0.75)', padding: '0.5rem 0.7rem', borderRadius: '0.5rem' }}>
              📄 ①GbizID・②同意書・公的書類3点（納税証明・確定申告・登記簿※法人のみ）を準備。<br />
              ⚠️ 採択・受注後は本体設置前に <strong>1回目支払：⑦ KIZASHI報酬のお支払い</strong> が必要です。
            </div>
          </div>
        </div>

        {/* 矢印3 */}
        <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '0.5rem', color: '#c2410c', fontWeight: 800, fontSize: '0.78rem' }}>
          <ArrowDown size={20} strokeWidth={2.75} />
          <span>受注・導入準備が連動 ➔ 導入4フェーズ ＆ 🚨 設置直前ストッパー自動監視（🔔 通知連動）</span>
        </div>

        {/* STAGE 4：導入4フェーズ管理（PHASE 1〜PHASE 4） */}
        <div
          style={{
            backgroundColor: '#fff7ed',
            border: '2px solid #f97316',
            borderRadius: '0.85rem',
            padding: '0.95rem 1.1rem'
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '0.7rem' }}>
            <span
              style={{
                backgroundColor: '#c2410c',
                color: '#ffffff',
                fontSize: '0.74rem',
                fontWeight: 900,
                padding: '0.18rem 0.65rem',
                borderRadius: '999px'
              }}
            >
              STAGE 4｜導入手続き 4フェーズ ＆ 設置直前ストッパー監視（カンバン「導入4フェーズ」モード連動）
            </span>
            <span style={{ fontSize: '0.75rem', color: '#9a3412', fontWeight: 800 }}>
              🚨 設置3日前以内に「クレカ審査・補助金kz報酬・現調5項目」の未完があると 🔔 アラート自動警告！
            </span>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '0.6rem' }}>
            {[
              {
                ph: 'PHASE 1｜導入・申請前準備',
                color: '#1e3a8a',
                bg: '#eff6ff',
                bd: '#93c5fd',
                desc: '・③ キャッシュレス導入希望シート\n・④ 現地調査日程・事前確認\n※補助金時：①GbizID取得 / ②同意書・公的書類3点'
              },
              {
                ph: 'PHASE 2｜仕様確定・見積（申請）',
                color: '#0369a1',
                bg: '#f0f9ff',
                bd: '#7dd3fc',
                desc: '・🎨 テマサック 7 STEP 仕様選択（色・釣銭機・画面・サイネージ・トリガー9種・決済・PC）\n・⑥ クレカ申込（ジャックス）/ お見積書\n※補助金時：⑤KIZASHIリード申請'
              },
              {
                ph: 'PHASE 3｜受注・ご契約後（設置準備）',
                color: '#c2410c',
                bg: '#ffffff',
                bd: '#fb923c',
                desc: '・● テマサックご注文書作成\n・🔌 現地調査 5項目確認（設置場所・BM-POS・レセコンIP・回線書類）\n・搬入設置日程調整\n※補助金時：⑦kz報酬支払（設置前必須）'
              },
              {
                ph: 'PHASE 4｜本番稼働・ご精算',
                color: '#047857',
                bg: '#ecfdf5',
                bd: '#34d399',
                desc: '・💳 クレジット審査通過（設置必須条件）\n・本体搬入設置 ＆ スタッフ操作説明\n・💴 2回目支払：テマサック本体＋2年分保守料ご精算'
              }
            ].map(item => (
              <div
                key={item.ph}
                style={{
                  backgroundColor: item.bg,
                  border: `1.5px solid ${item.bd}`,
                  borderRadius: '0.6rem',
                  padding: '0.65rem 0.75rem'
                }}
              >
                <div style={{ fontWeight: 900, fontSize: '0.78rem', color: item.color, marginBottom: '0.3rem' }}>
                  {item.ph}
                </div>
                <div style={{ fontSize: '0.7rem', color: '#334155', lineHeight: 1.48, whiteSpace: 'pre-line' }}>
                  {item.desc}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* STAGE 5：全画面リアルタイム同期 ＆ 管理・分析基盤 */}
        <div
          style={{
            backgroundColor: '#0f172a',
            borderRadius: '0.8rem',
            padding: '0.85rem 1.05rem',
            color: '#ffffff',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '0.65rem'
          }}
        >
          <div style={{ fontSize: '0.78rem', fontWeight: 800, color: '#fde68a' }}>
            🔄 全画面リアルタイム自動同期（Firebase Firestore ＋ ローカル即時保存）:
          </div>
          <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
            {[
              { label: '⚡ 超かんたん司令室', path: '/' },
              { label: '🎯 今日のToDo', path: '/classic-dashboard' },
              { label: '📊 カンバン・カレンダー', path: '/projects' },
              { label: '📈 KPI・ファネル分析', path: '/reports' },
              { label: '⚙️ 設定・通知・無料AI', path: '/settings' }
            ].map(link => (
              <button
                key={link.path}
                type="button"
                onClick={() => navigate(link.path)}
                style={{
                  padding: '0.32rem 0.68rem',
                  borderRadius: '0.45rem',
                  border: '1px solid rgba(148, 163, 184, 0.45)',
                  backgroundColor: 'rgba(255,255,255,0.1)',
                  color: '#f8fafc',
                  fontSize: '0.74rem',
                  fontWeight: 800,
                  cursor: 'pointer'
                }}
              >
                {link.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* ========================================================================
          セクション2：迷わない！業務順 かんたん実践操作ガイド（STEP 1〜6）
         ======================================================================== */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem', marginTop: '0.25rem' }}>
        <h2 style={{ margin: 0, fontSize: '1.18rem', fontWeight: 900, color: '#0f172a' }}>
          📋 業務順 かんたん実践操作ガイド（STEP 1〜6）
        </h2>
        <span style={{ fontSize: '0.8rem', color: '#475569', fontWeight: 600 }}>
          左メニューの整理構成とあわせた最新の使い方です
        </span>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: '1rem' }}>
        {/* STEP 1 */}
        <div className="card" style={{ padding: '1.1rem', borderLeft: '5px solid #d97706', display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
            <span style={{ fontSize: '0.95rem', fontWeight: 900, color: '#92400e', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <Target size={18} color="#d97706" /> STEP 1｜毎朝：今日のToDo ＆ 通知・アラート確認
            </span>
          </div>
          <ol style={{ margin: 0, paddingLeft: '1.2rem', fontSize: '0.8rem', color: '#334155', lineHeight: 1.65 }}>
            <li>左メニュー「<strong>🎯 今日のToDo</strong>」（赤丸が要対応件数）または右上ベルアイコンを開きます。</li>
            <li><strong>🔴 期限超過</strong> と <strong>🟠 本日締切</strong> が最優先で並びます。その場で `会話(+3p)`・`不在(+1p)`・`延期`・`完了` をワンタップ実行できます。</li>
            <li>「✏️ 編集」や「➕ 新規ToDo」で変更した内容は、司令室の「🎯 次にやること」へ即座に反映されます。</li>
            <li>「🚨 要注意アラート」タブでは、放置案件や設置直前の未確認ゲート（クレカ審査等）からワンクリックで今日のToDoへ追加できます。</li>
          </ol>
          <div className="no-print-btn" style={{ marginTop: 'auto', paddingTop: '0.4rem' }}>
            <button
              type="button"
              className="btn btn-outline"
              onClick={() => navigate('/classic-dashboard')}
              style={{ fontSize: '0.78rem', fontWeight: 800, display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
            >
              🎯 今日のToDoを開く <ExternalLink size={13} />
            </button>
          </div>
        </div>

        {/* STEP 2 */}
        <div className="card" style={{ padding: '1.1rem', borderLeft: '5px solid #2563eb', display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
            <span style={{ fontSize: '0.95rem', fontWeight: 900, color: '#1e3a8a', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <Mail size={18} color="#2563eb" /> STEP 2｜入口：EMLから新規・既存の基本情報を自動入力
            </span>
          </div>
          <ol style={{ margin: 0, paddingLeft: '1.2rem', fontSize: '0.8rem', color: '#334155', lineHeight: 1.65 }}>
            <li>左メニュー「<strong>新規案件の追加</strong>」または司令室の「＋コピペ一括追加」を開きます。</li>
            <li>反響メール（`.eml`）をドラッグ＆ドロップするか本文を貼り付けます。</li>
            <li><strong>ご担当役職・ご担当者名・フリガナ・反響日・メール・電子カルテ/レセコン・住所・お問い合わせ商材/種別/理由/内容</strong>が自動解析されます。</li>
            <li>既存クリニックと一致する場合は「既存案件へ上書き反映」、新規の場合はそのまま一括登録できます。</li>
          </ol>
          <div className="no-print-btn" style={{ marginTop: 'auto', paddingTop: '0.4rem' }}>
            <button
              type="button"
              className="btn btn-outline"
              onClick={() => navigate('/projects/new')}
              style={{ fontSize: '0.78rem', fontWeight: 800, display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
            >
              新規案件の追加を開く <ExternalLink size={13} />
            </button>
          </div>
        </div>

        {/* STEP 3 */}
        <div className="card" style={{ padding: '1.1rem', borderLeft: '5px solid #4f46e5', display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
            <span style={{ fontSize: '0.95rem', fontWeight: 900, color: '#3730a3', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <Zap size={18} color="#4f46e5" /> STEP 3｜日中：司令室で1クリック記録 ＆ 20pt達成
            </span>
          </div>
          <ol style={{ margin: 0, paddingLeft: '1.2rem', fontSize: '0.8rem', color: '#334155', lineHeight: 1.65 }}>
            <li>カード下部の「<strong>∨ 操作ボタンを表示</strong>」から `📞 会話(+3p)`・`✉️ 初動メール(+5p)`・`💻 デモ(+5p)` などを押して実施日を選択します。</li>
            <li><strong>8段階進捗・活動履歴・次にやること・今日の20ptミッション</strong>が同時に自動更新されます。</li>
            <li>カード右側の「<strong>🔥 今日やるへ追加</strong>」を押すと、明日以降の予定もすぐに「🎯 今日のToDo」へ連動できます。</li>
            <li>右上の <MapPin size={12} style={{ display: 'inline' }} /> <strong>住所バッジ</strong> でGoogleマップ即表示、「✨ AIナレッジ文面」で無料メール起案が可能です。</li>
          </ol>
          <div className="no-print-btn" style={{ marginTop: 'auto', paddingTop: '0.4rem' }}>
            <button
              type="button"
              className="btn btn-outline"
              onClick={() => navigate('/')}
              style={{ fontSize: '0.78rem', fontWeight: 800, display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
            >
              ⚡ 超かんたん司令室を開く <ExternalLink size={13} />
            </button>
          </div>
        </div>

        {/* STEP 4 */}
        <div className="card" style={{ padding: '1.1rem', borderLeft: '5px solid #059669', display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
            <span style={{ fontSize: '0.95rem', fontWeight: 900, color: '#065f46', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <Trophy size={18} color="#059669" /> STEP 4｜受注分岐：通常導入 ＆ 補助金採択の2ルート
            </span>
          </div>
          <ul style={{ margin: 0, paddingLeft: '1.2rem', fontSize: '0.8rem', color: '#334155', lineHeight: 1.65 }}>
            <li><strong>補助金を使わない通常導入（自己資金・リース等）：</strong><br />`kz送客` を飛ばしてそのまま <strong>`🎉 受注 (+10p)`</strong>（または詳細「💰 契約・kz書類・支払」タブで「🏥 補助金なし・通常導入ルート」➔「🎉 受注確定」）を押します。公的書類3点・GbizID・KIZASHI報酬は対象外になります。</li>
            <li><strong>補助金を活用する場合：</strong><br />先に <strong>`💰 kz送客 (+5p)`</strong> を記録し、GbizID・同意書・申請完了 ➔ 交付決定（採択）後に <strong>`🎉 受注 (+10p)`</strong> を押します。</li>
          </ul>
          <div className="no-print-btn" style={{ marginTop: 'auto', paddingTop: '0.4rem' }}>
            <button
              type="button"
              className="btn btn-outline"
              onClick={() => navigate('/reports')}
              style={{ fontSize: '0.78rem', fontWeight: 800, display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
            >
              <BarChart3 size={13} /> KPI・ファネル分析を見る <ExternalLink size={13} />
            </button>
          </div>
        </div>

        {/* STEP 5 */}
        <div className="card" style={{ padding: '1.1rem', borderLeft: '5px solid #0891b2', display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
            <span style={{ fontSize: '0.95rem', fontWeight: 900, color: '#155e75', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <LayoutGrid size={18} color="#0891b2" /> STEP 5｜導入管理：7 STEP仕様・現調・カンバン切替
            </span>
          </div>
          <ul style={{ margin: 0, paddingLeft: '1.2rem', fontSize: '0.8rem', color: '#334155', lineHeight: 1.65 }}>
            <li><strong>詳細タブ：</strong>「🎨 7STEP仕様（本体・釣銭機・画面色・サイネージ・トリガー9種・PC）」「💳 キャッシュレス審査（<CreditCard size={12} style={{ display: 'inline' }} /> クレカ審査通過が設置必須）」「<Wrench size={12} style={{ display: 'inline' }} /> 現調5項目」を管理します。</li>
            <li><strong>カンバン・カレンダー：</strong>上部ボタンで「📊 営業8段階」と「📦 導入4フェーズ（PHASE 1〜4）」を切替でき、<CalendarDays size={12} style={{ display: 'inline' }} /> 月間カレンダーでも全予定を確認できます。</li>
          </ul>
          <div className="no-print-btn" style={{ marginTop: 'auto', paddingTop: '0.4rem' }}>
            <button
              type="button"
              className="btn btn-outline"
              onClick={() => navigate('/projects')}
              style={{ fontSize: '0.78rem', fontWeight: 800, display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
            >
              カンバン・カレンダーを開く <ExternalLink size={13} />
            </button>
          </div>
        </div>

        {/* STEP 6 */}
        <div className="card" style={{ padding: '1.1rem', borderLeft: '5px solid #16a34a', display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
            <span style={{ fontSize: '0.95rem', fontWeight: 900, color: '#166534', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <ShieldCheck size={18} color="#16a34a" /> STEP 6｜安心運用：完全無料AI ＆ 通知・クラウド同期
            </span>
          </div>
          <ul style={{ margin: 0, paddingLeft: '1.2rem', fontSize: '0.8rem', color: '#334155', lineHeight: 1.65 }}>
            <li><strong>AI設定（課金ゼロ保護）：</strong>標準で「🛡️ 課金防止ロック（完全無料モード ¥0）」がONのため、外部API課金は発生しません。API利用時も最新軽量モデル（`gemini-3.5-flash-lite` 等）のみに限定されます。</li>
            <li><strong>通知・アラート設定：</strong>テスト通知送信や、放置日数・設置前アラートの基準日数を自由に変更できます。</li>
            <li><strong>クラウド同期：</strong>「マスタデータ管理 ＞ ☁️ クラウドに一括同期」で別PC・スマホへ同じ最新データを即共有できます。</li>
          </ul>
          <div className="no-print-btn" style={{ marginTop: 'auto', paddingTop: '0.4rem', display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-outline"
              onClick={() => navigate('/settings#notifications')}
              style={{ fontSize: '0.78rem', fontWeight: 800, display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
            >
              <Bell size={13} /> 通知・アラート設定
            </button>
            <button
              type="button"
              className="btn btn-outline"
              onClick={() => navigate('/settings')}
              style={{ fontSize: '0.78rem', fontWeight: 800, display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
            >
              <Settings size={13} /> システム設定
            </button>
          </div>
        </div>
      </div>

      {/* フッター確認ボックス */}
      <div
        style={{
          padding: '0.9rem 1.15rem',
          borderRadius: '0.75rem',
          backgroundColor: '#f1f5f9',
          border: '1px solid #cbd5e1',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '0.75rem',
          fontSize: '0.8rem',
          color: '#334155'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 700 }}>
          <CheckCircle2 size={18} color="#16a34a" />
          <span>どの画面からでも、画面右上の「📖 操作ガイド・全体図」または左メニューからいつでもこの1枚図を開けます。</span>
        </div>
        <div className="no-print-btn" style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn btn-outline"
            onClick={() => navigate('/classic-dashboard')}
            style={{ fontSize: '0.8rem', fontWeight: 800, padding: '0.45rem 0.95rem', backgroundColor: '#ffffff' }}
          >
            🎯 今日のToDoへ
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => navigate('/')}
            style={{ fontSize: '0.8rem', fontWeight: 800, padding: '0.45rem 1rem' }}
          >
            ⚡ 司令室へ移動する
          </button>
        </div>
      </div>
    </div>
  );
}
