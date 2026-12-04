import React, { useState, useEffect } from 'react';
import {
  BookOpen,
  Wrench,
  Cpu,
  Calculator,
  Coins,
  GitBranch,
  FileSpreadsheet,
  PlayCircle,
  CheckSquare,
  Square,
  RotateCcw,
  ShieldAlert,
  Building2
} from 'lucide-react';

interface TemasakModelSpec {
  id: 'pro_stand' | 'pro_counter' | 'lite';
  name: string;
  size: string;
  monitor: string;
  basePrice: number;
  monthlyFee: number;
  badge: string;
}

const TEMASAK_MODELS: TemasakModelSpec[] = [
  {
    id: 'pro_stand',
    name: 'テマサックProスタンドタイプ',
    size: '40 - 60 - 157 cm',
    monitor: '23.8インチ',
    basePrice: 3980000,
    monthlyFee: 25000,
    badge: '自立大型'
  },
  {
    id: 'pro_counter',
    name: 'テマサックProカウンタータイプ',
    size: '53 - 62 - 54(21) cm',
    monitor: '仕様書参照（本体一体型）',
    basePrice: 3710000,
    monthlyFee: 23000,
    badge: '卓上設置'
  },
  {
    id: 'lite',
    name: 'テマサックLite',
    size: '22 - 29 - 157 cm',
    monitor: '23.8インチ',
    basePrice: 2820000,
    monthlyFee: 19000,
    badge: '省スペース'
  }
];

const INTEGRATION_OPTIONS = [
  { id: 'online', label: 'オンライン連携', diff: 0, badge: '＋0円（基準価格通り）' },
  { id: 'click', label: 'クリック連携', diff: -550000, badge: '－550,000円' },
  { id: 'barcode', label: 'バーコード連携', diff: -620000, badge: '－620,000円' }
] as const;

const HANDBOOK_CHECKLIST_ITEMS: { id: string; text: string; sub?: string }[] = [
  {
    id: 'chk-1',
    text: '6つの主要ツールの用途と取扱データを理解し、正しく操作できるか',
    sub: 'SFA / 楽々販売 / チャットワーク / Kintone / Slack / OneDrive'
  },
  {
    id: 'chk-2',
    text: '対象ターゲット5施設（クリニック・診療所、歯科、調剤薬局、動物病院、自由診療・美容）を把握しているか'
  },
  {
    id: 'chk-3',
    text: 'テマサック3機種（Proスタンド、Proカウンター、Lite）のサイズ、本体価格、月額保守料、連携方式による差分（オンライン±0円/クリック-55万円/バーコード-62万円）を説明できるか'
  },
  {
    id: 'chk-4',
    text: 'ローレルバンクマシン社製釣銭機の強み（全金種/新紙幣対応、横入れ30枚、循環型金庫、5,000円出金、1円5円対応、異物リジェクト）を提示できるか'
  },
  {
    id: 'chk-5',
    text: '商談から本番稼働までの全体の流れと、調整すべき4つの重要日程（荷着日、導入設置日、スタッフ様説明日、本番稼働日）を理解しているか'
  },
  {
    id: 'chk-6',
    text: 'KIZASHI送客手続きにおいて、同意書受領だけでなく顧客の事前準備（GbizID、セキュリティアクション、納税証明書等の必要書類）がボトルネックになることを理解しているか'
  },
  {
    id: 'chk-7',
    text: 'KIZASHI同意書の受領時、PDFは事務（澤野さん）へメール送付し、紙原本は岡山本社へ郵送手続きを行えるか'
  },
  {
    id: 'chk-8',
    text: 'デモ（オンライン・訪問・来社）の延期・キャンセルが発生した際、事務（澤野さん）と関連会社へ即座に報連相ができるか'
  },
  {
    id: 'chk-9',
    text: '新規ユーザー運用ルール（2024/4/1〜）に基づき、回収・KBM本部へ郵送提出すべき紙原本の数（現調前：申込書・同意書・口振の3点 ／ 現調済：同意書の1点）を正しく識別・処理できるか'
  },
  {
    id: 'chk-10',
    text: 'デモ動画を用いた5ステップ練習を行い、実機の必須操作（釣銭準備、売上回収、締め作業等）をマスターしているか'
  },
  {
    id: 'chk-11',
    text: '『BM-POS運用手順書』を理解し、帳票出力、機器状態確認、物販マスタ登録、精算用QR印刷の操作ができるか'
  }
];

const CHECKLIST_STORAGE_KEY = 'temasak_handbook_checklist_v1';

export default function HandbookGuideSection() {
  // インタラクティブ概算価格シミュレーター
  const [selectedModelId, setSelectedModelId] = useState<'pro_stand' | 'pro_counter' | 'lite'>('pro_stand');
  const [selectedIntegrationId, setSelectedIntegrationId] = useState<'online' | 'click' | 'barcode'>('online');
  const [includeBmPos, setIncludeBmPos] = useState(true);
  const [includeBmCenter, setIncludeBmCenter] = useState(true);
  const [includeCredit, setIncludeCredit] = useState(true);
  const [includeEmoney, setIncludeEmoney] = useState(true);
  const [includeQr, setIncludeQr] = useState(true);

  // 11項目チェックリスト（LocalStorage永続化）
  const [checkedIds, setCheckedIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(CHECKLIST_STORAGE_KEY);
      return saved ? (JSON.parse(saved) as string[]) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(CHECKLIST_STORAGE_KEY, JSON.stringify(checkedIds));
    } catch {
      // ignore storage errors
    }
  }, [checkedIds]);

  const toggleCheck = (id: string) => {
    setCheckedIds(prev => (prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]));
  };

  const selectedModel = TEMASAK_MODELS.find(m => m.id === selectedModelId) || TEMASAK_MODELS[0];
  const selectedIntegration =
    INTEGRATION_OPTIONS.find(i => i.id === selectedIntegrationId) || INTEGRATION_OPTIONS[0];

  const deviceSubtotal = selectedModel.basePrice + selectedIntegration.diff;
  const bmCenterInitial = includeBmCenter ? 100000 : 0;
  const totalInitial = deviceSubtotal + bmCenterInitial;

  const cashlessMonthly =
    (includeCredit ? 600 : 0) + (includeEmoney ? 300 : 0) + (includeQr ? 100 : 0);
  const totalMonthly =
    selectedModel.monthlyFee +
    (includeBmPos ? 3000 : 0) +
    (includeBmCenter ? 1500 : 0) +
    cashlessMonthly;

  const completedCount = checkedIds.length;
  const totalChecks = HANDBOOK_CHECKLIST_ITEMS.length;
  const progressPct = Math.round((completedCount / totalChecks) * 100);

  const scrollToChapter = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      {/* 入門ハンドブック ヘッダー＆章ジャンプナビ */}
      <div
        className="card"
        style={{
          padding: '1.1rem 1.3rem',
          border: '2px solid #0284c7',
          background: 'linear-gradient(135deg, #f0f9ff 0%, #eff6ff 60%, #f0fdfa 100%)'
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            flexWrap: 'wrap',
            gap: '0.8rem'
          }}
        >
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
              <BookOpen size={20} color="#0369a1" />
              <h2 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 900, color: '#0c4a6e' }}>
                📘 【入門ハンドブック】商談成立から本番稼働まで：業務フローと必要書類の完全ガイド
              </h2>
            </div>
            <p style={{ margin: '0.35rem 0 0 0', fontSize: '0.82rem', color: '#334155', lineHeight: 1.55 }}>
              商談成立〜現地調査（現調）〜各種手続き〜施工・設定〜本番稼働までの一連の業務フローと必要書類の役割を網羅。
              商談初期の工程（①商談・お礼メール〜③補助金準備・手続き等）が滞りなく進行した場合、
              <strong style={{ color: '#b45309', backgroundColor: '#fef3c7', padding: '0.1rem 0.4rem', borderRadius: '0.3rem', marginLeft: '0.25rem' }}>
                ⚡ 早ければ約3日
              </strong>
              という極めて高いスピード感で案件が進展します。
            </p>
          </div>

          <div
            style={{
              padding: '0.45rem 0.85rem',
              borderRadius: '0.6rem',
              backgroundColor: '#ffffff',
              border: '1.5px solid #bae6fd',
              fontSize: '0.78rem',
              fontWeight: 800,
              color: '#0369a1',
              whiteSpace: 'nowrap'
            }}
          >
            ✅ 最終チェック習得率: {completedCount} / {totalChecks}（{progressPct}%）
          </div>
        </div>

        {/* 章ジャンプボタン */}
        <div
          className="no-print-btn"
          style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap', marginTop: '0.85rem' }}
        >
          {[
            { id: 'hb-ch1', label: '1. 全体像 ＆ 6大ツール' },
            { id: 'hb-ch2', label: '2. 対象市場・3機種価格シミュレーター・釣銭機' },
            { id: 'hb-ch3', label: '3. 5フェーズ業務フロー ＆ 4重要日程' },
            { id: 'hb-ch4', label: '4. 6書類共有・デモ報連相・2024/4/1原本ルール' },
            { id: 'hb-ch5', label: '5. デモ練習・実機/BM-POS・11項目チェック' }
          ].map(nav => (
            <button
              key={nav.id}
              type="button"
              onClick={() => scrollToChapter(nav.id)}
              style={{
                padding: '0.32rem 0.72rem',
                borderRadius: '999px',
                border: '1px solid #7dd3fc',
                backgroundColor: '#ffffff',
                color: '#0369a1',
                fontSize: '0.76rem',
                fontWeight: 800,
                cursor: 'pointer'
              }}
            >
              {nav.label}
            </button>
          ))}
        </div>
      </div>

      {/* ==================================================================== */}
      {/* 1. イントロダクション：全体像と6つの主要ツール */}
      {/* ==================================================================== */}
      <div id="hb-ch1" className="card" style={{ padding: '1.2rem', border: '1.5px solid #cbd5e1' }}>
        <h3 style={{ margin: '0 0 0.7rem 0', fontSize: '1.05rem', fontWeight: 900, color: '#0f172a', display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
          <Wrench size={18} color="#2563eb" /> 1. イントロダクション：業務を支える6つの主要ツールの役割整理
        </h3>
        <p style={{ margin: '0 0 0.8rem 0', fontSize: '0.8rem', color: '#475569' }}>
          6つのシステムはシームレスに連携して情報を集約・伝達するインフラです。ツールごとの役割と取扱データを把握し、迅速かつ正確に入力・共有しましょう。
        </p>

        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.8rem' }}>
            <thead>
              <tr style={{ backgroundColor: '#f1f5f9', color: '#1e293b' }}>
                <th style={{ padding: '0.55rem 0.75rem', border: '1px solid #cbd5e1', textAlign: 'left', width: '16%' }}>ツール名</th>
                <th style={{ padding: '0.55rem 0.75rem', border: '1px solid #cbd5e1', textAlign: 'left', width: '44%' }}>主な業務内容・用途</th>
                <th style={{ padding: '0.55rem 0.75rem', border: '1px solid #cbd5e1', textAlign: 'left', width: '40%' }}>取扱データ／書類</th>
              </tr>
            </thead>
            <tbody>
              {[
                {
                  name: 'SFA',
                  badgeColor: '#1d4ed8',
                  bg: '#eff6ff',
                  role: '顧客情報の照会、新規作成・法人検索、日報作成、案件情報の登録・顧客編集',
                  data: '顧客基本情報、法人データ、日報・案件進捗データ'
                },
                {
                  name: '楽々販売',
                  badgeColor: '#047857',
                  bg: '#ecfdf5',
                  role: '顧客マスタ・見積管理DBの運用、見積作成・見積登録、受注登録、各種帳票出力',
                  data: '顧客マスタ、見積データ、受注データ、見積書（CRG）等の帳票'
                },
                {
                  name: 'チャットワーク',
                  badgeColor: '#b45309',
                  bg: '#fffbeb',
                  role: '多数のグループチャットを通じた社内関係部署および社外パートナーとの連絡',
                  data: '日常的な業務連絡、相談事項、案件ごとの進行打合せ'
                },
                {
                  name: 'Kintone',
                  badgeColor: '#0e7490',
                  bg: '#ecfeff',
                  role: 'KIZASHI送客用プラットフォームとしての情報入力および書類格納',
                  data: '楽々販売出力の見積PDF、シミュレーションシートPDF'
                },
                {
                  name: 'Slack',
                  badgeColor: '#7c3aed',
                  bg: '#f5f3ff',
                  role: 'KIZASHI連携に伴う各種連絡事項の共有およびリアルタイムな進捗共有',
                  data: 'KIZASHI送客・審査進捗データ、案件別連絡事項'
                },
                {
                  name: 'OneDrive',
                  badgeColor: '#334155',
                  bg: '#f8fafc',
                  role: '業務に必要な標準各種資料、マニュアル、運用のための共通ファイルの保管',
                  data: '社内共通マニュアル、製品説明資料、提案用各種ファイル'
                }
              ].map(t => (
                <tr key={t.name} style={{ backgroundColor: '#ffffff' }}>
                  <td style={{ padding: '0.55rem 0.75rem', border: '1px solid #cbd5e1', fontWeight: 900 }}>
                    <span
                      style={{
                        display: 'inline-block',
                        padding: '0.2rem 0.55rem',
                        borderRadius: '0.35rem',
                        backgroundColor: t.bg,
                        color: t.badgeColor,
                        border: `1px solid ${t.badgeColor}33`
                      }}
                    >
                      {t.name}
                    </span>
                  </td>
                  <td style={{ padding: '0.55rem 0.75rem', border: '1px solid #cbd5e1', color: '#1e293b' }}>{t.role}</td>
                  <td style={{ padding: '0.55rem 0.75rem', border: '1px solid #cbd5e1', color: '#475569', fontWeight: 600 }}>{t.data}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* ==================================================================== */}
      {/* 2. 取り扱い製品（テマサック）と対象市場の基礎知識 ＆ 価格シミュレーター */}
      {/* ==================================================================== */}
      <div id="hb-ch2" className="card" style={{ padding: '1.2rem', border: '1.5px solid #cbd5e1', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 900, color: '#0f172a', display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
          <Cpu size={18} color="#0f766e" /> 2. 取り扱い製品（自動精算機テマサック）と対象市場・価格・釣銭機の強み
        </h3>

        {/* 2.1 ターゲット市場 */}
        <div style={{ padding: '0.85rem 1rem', borderRadius: '0.7rem', backgroundColor: '#f8fafc', border: '1px solid #cbd5e1' }}>
          <div style={{ fontSize: '0.88rem', fontWeight: 900, color: '#1e293b', marginBottom: '0.45rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
            <Building2 size={16} color="#0f766e" /> 2.1 ターゲット市場（全8施設分類のうち主な対象5施設）
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem', marginBottom: '0.4rem' }}>
            {[
              '(B) クリニック・診療所',
              '(C) 歯科',
              '(D) 調剤薬局',
              '(E) 動物病院',
              '(F) 自由診療・美容'
            ].map(fac => (
              <span
                key={fac}
                style={{
                  padding: '0.28rem 0.7rem',
                  borderRadius: '999px',
                  backgroundColor: '#ecfdf5',
                  border: '1.5px solid #10b981',
                  color: '#065f46',
                  fontSize: '0.78rem',
                  fontWeight: 800
                }}
              >
                🎯 {fac}
              </span>
            ))}
          </div>
          <div style={{ fontSize: '0.76rem', color: '#64748b' }}>
            ※対象外：(A) 病院、(G) 医療機器、(H) 製薬会社（主要ターゲット対象外）。対象5施設は外来レジ待ち解消・感染症対策・現金管理負担軽減ニーズが高く、運用形態に合わせた最適提案を行います。
          </div>
        </div>

        {/* 2.2 製品・価格比較表 */}
        <div>
          <div style={{ fontSize: '0.88rem', fontWeight: 900, color: '#1e293b', marginBottom: '0.45rem' }}>
            2.2 自動精算機「テマサック」シリーズ 3機種比較・連携差分・周辺機器一覧
          </div>
          <div style={{ overflowX: 'auto', marginBottom: '0.75rem' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.8rem' }}>
              <thead>
                <tr style={{ backgroundColor: '#0f172a', color: '#ffffff' }}>
                  <th style={{ padding: '0.5rem 0.7rem', border: '1px solid #334155', textAlign: 'left' }}>項目</th>
                  {TEMASAK_MODELS.map(m => (
                    <th key={m.id} style={{ padding: '0.5rem 0.7rem', border: '1px solid #334155', textAlign: 'center' }}>
                      {m.name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td style={{ padding: '0.48rem 0.7rem', border: '1px solid #cbd5e1', fontWeight: 800, backgroundColor: '#f8fafc' }}>サイズ（幅-奥行-高さ cm）</td>
                  {TEMASAK_MODELS.map(m => (
                    <td key={m.id} style={{ padding: '0.48rem 0.7rem', border: '1px solid #cbd5e1', textAlign: 'center', fontWeight: 700 }}>{m.size}</td>
                  ))}
                </tr>
                <tr>
                  <td style={{ padding: '0.48rem 0.7rem', border: '1px solid #cbd5e1', fontWeight: 800, backgroundColor: '#f8fafc' }}>モニターサイズ</td>
                  {TEMASAK_MODELS.map(m => (
                    <td key={m.id} style={{ padding: '0.48rem 0.7rem', border: '1px solid #cbd5e1', textAlign: 'center' }}>{m.monitor}</td>
                  ))}
                </tr>
                <tr>
                  <td style={{ padding: '0.48rem 0.7rem', border: '1px solid #cbd5e1', fontWeight: 800, backgroundColor: '#f8fafc' }}>本体価格（イニシャル）</td>
                  {TEMASAK_MODELS.map(m => (
                    <td key={m.id} style={{ padding: '0.48rem 0.7rem', border: '1px solid #cbd5e1', textAlign: 'center', fontWeight: 900, color: '#1d4ed8', fontSize: '0.9rem' }}>
                      {m.basePrice.toLocaleString()}円
                    </td>
                  ))}
                </tr>
                <tr>
                  <td style={{ padding: '0.48rem 0.7rem', border: '1px solid #cbd5e1', fontWeight: 800, backgroundColor: '#f8fafc' }}>月額保守料（ランニング）</td>
                  {TEMASAK_MODELS.map(m => (
                    <td key={m.id} style={{ padding: '0.48rem 0.7rem', border: '1px solid #cbd5e1', textAlign: 'center', fontWeight: 800, color: '#0f766e' }}>
                      {m.monthlyFee.toLocaleString()}円/月
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: '0.75rem' }}>
            {/* 連携差分＆周辺機器 */}
            <div style={{ padding: '0.85rem', borderRadius: '0.65rem', backgroundColor: '#f8fafc', border: '1px solid #cbd5e1', fontSize: '0.78rem', lineHeight: 1.65 }}>
              <div style={{ fontWeight: 900, color: '#1e3a8a', marginBottom: '0.25rem' }}>🔗 連携方法による本体価格差分 ＆ 周辺機器・手数料</div>
              <ul style={{ margin: 0, paddingLeft: '1.15rem', color: '#334155' }}>
                <li><strong>連携差分：</strong>オンライン連携 <strong>＋0円（基準通り）</strong> ／ クリック連携 <strong>－550,000円</strong> ／ バーコード連携 <strong>－620,000円</strong></li>
                <li><strong>構成周辺機器（ソフト含む）：</strong>BM-POS、BM-Center、BMサマリー、キャッシュレス端末P400、プリンター、BM-POS用プリンター</li>
                <li><strong>BM-POS月額保守料：</strong>3,000円/月 ／ <strong>BM-Center費用：</strong>イニシャル 100,000円 ・ ランニング 1,500円/1施設月額</li>
                <li><strong>キャッシュレス月額利用料：</strong>クレジット 600円 ／ 電子マネー 300円 ／ QR決済 100円</li>
                <li><strong>キャッシュレス決済利用手数料：</strong>VISA/Master 1.4% ／ JCB 1.4% ／ 電子マネー 3.24% ／ QR決済 2.0%</li>
                <li><strong>クライアント様側での準備用意物：</strong>(a) BM-POS用PC ／ (b) テプラ（銘板表示・運用案内用）</li>
              </ul>
            </div>

            {/* インタラクティブ概算価格シミュレーター */}
            <div style={{ padding: '0.85rem 1rem', borderRadius: '0.65rem', backgroundColor: '#eff6ff', border: '1.5px solid #3b82f6', display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
              <div style={{ fontWeight: 900, color: '#1e40af', fontSize: '0.86rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <Calculator size={16} color="#2563eb" /> 🧮 インタラクティブ概算価格シミュレーター
              </div>

              <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
                {TEMASAK_MODELS.map(m => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setSelectedModelId(m.id)}
                    style={{
                      padding: '0.26rem 0.55rem',
                      borderRadius: '0.4rem',
                      border: selectedModelId === m.id ? '2px solid #1d4ed8' : '1px solid #93c5fd',
                      backgroundColor: selectedModelId === m.id ? '#1d4ed8' : '#ffffff',
                      color: selectedModelId === m.id ? '#ffffff' : '#1e3a8a',
                      fontSize: '0.72rem',
                      fontWeight: 800,
                      cursor: 'pointer'
                    }}
                  >
                    {m.name.replace('テマサック', '')}
                  </button>
                ))}
              </div>

              <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
                {INTEGRATION_OPTIONS.map(opt => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setSelectedIntegrationId(opt.id)}
                    style={{
                      padding: '0.24rem 0.55rem',
                      borderRadius: '0.4rem',
                      border: selectedIntegrationId === opt.id ? '2px solid #0f766e' : '1px solid #99f6e4',
                      backgroundColor: selectedIntegrationId === opt.id ? '#0f766e' : '#ffffff',
                      color: selectedIntegrationId === opt.id ? '#ffffff' : '#0f766e',
                      fontSize: '0.72rem',
                      fontWeight: 800,
                      cursor: 'pointer'
                    }}
                  >
                    {opt.label} ({opt.badge})
                  </button>
                ))}
              </div>

              <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', fontSize: '0.72rem', color: '#1e293b' }}>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem', cursor: 'pointer', fontWeight: 700 }}>
                  <input type="checkbox" checked={includeBmPos} onChange={e => setIncludeBmPos(e.target.checked)} /> BM-POS保守(3,000/月)
                </label>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem', cursor: 'pointer', fontWeight: 700 }}>
                  <input type="checkbox" checked={includeBmCenter} onChange={e => setIncludeBmCenter(e.target.checked)} /> BM-Center(初期10万+1,500/月)
                </label>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem', cursor: 'pointer', fontWeight: 700 }}>
                  <input type="checkbox" checked={includeCredit} onChange={e => setIncludeCredit(e.target.checked)} /> クレジット(600/月)
                </label>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem', cursor: 'pointer', fontWeight: 700 }}>
                  <input type="checkbox" checked={includeEmoney} onChange={e => setIncludeEmoney(e.target.checked)} /> 電マネ(300/月)
                </label>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem', cursor: 'pointer', fontWeight: 700 }}>
                  <input type="checkbox" checked={includeQr} onChange={e => setIncludeQr(e.target.checked)} /> QR(100/月)
                </label>
              </div>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr 1fr',
                  gap: '0.5rem',
                  padding: '0.6rem 0.75rem',
                  borderRadius: '0.5rem',
                  backgroundColor: '#ffffff',
                  border: '1px solid #bfdbfe'
                }}
              >
                <div>
                  <div style={{ fontSize: '0.7rem', color: '#64748b', fontWeight: 700 }}>イニシャル合計目安（税抜）</div>
                  <div style={{ fontSize: '1.18rem', fontWeight: 900, color: '#1d4ed8' }}>
                    {totalInitial.toLocaleString()}円
                  </div>
                  <div style={{ fontSize: '0.66rem', color: '#64748b' }}>
                    本体 {deviceSubtotal.toLocaleString()}円{includeBmCenter ? ' ＋ BM-Center 100,000円' : ''}
                  </div>
                </div>
                <div>
                  <div style={{ fontSize: '0.7rem', color: '#64748b', fontWeight: 700 }}>月額ランニング合計目安（税抜）</div>
                  <div style={{ fontSize: '1.18rem', fontWeight: 900, color: '#0f766e' }}>
                    {totalMonthly.toLocaleString()}円/月
                  </div>
                  <div style={{ fontSize: '0.66rem', color: '#64748b' }}>
                    保守＋POS＋Center＋キャッシュレス月額合算
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* 2.3 釣銭機（ローレルバンクマシン社製） */}
        <div style={{ padding: '0.85rem 1rem', borderRadius: '0.7rem', backgroundColor: '#fffbeb', border: '1px solid #fcd34d' }}>
          <div style={{ fontSize: '0.88rem', fontWeight: 900, color: '#92400e', marginBottom: '0.35rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
            <Coins size={16} color="#d97706" /> 2.3 釣銭機（ローレルバンクマシン社製）の機能と強み
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '0.6rem', fontSize: '0.77rem', color: '#78350f', lineHeight: 1.55 }}>
            <div>
              <strong>🪙 対応金種：</strong>
              <ul style={{ margin: '0.15rem 0 0 0', paddingLeft: '1.15rem' }}>
                <li>入金・出金ともに全金種対応</li>
                <li>2,000円札対応</li>
                <li>新紙幣・新硬貨（改定後の新500円硬貨等）対応済み</li>
              </ul>
            </div>
            <div>
              <strong>⚡ 運用上の優れた機能と利点：</strong>
              <ul style={{ margin: '0.15rem 0 0 0', paddingLeft: '1.15rem' }}>
                <li><strong>横入れ（同時投入30枚）：</strong>紙幣を横向きでまとめて30枚一括投入し混雑緩和</li>
                <li><strong>循環型金庫：</strong>入金された現金をそのまま出金用釣銭として効率運用</li>
                <li><strong>5,000円釣銭対応：</strong>5,000円札の自動出金対応で手動補給を削減</li>
                <li><strong>1円・5円硬貨対応：</strong>医療機関特有の細かな端数会計に対応</li>
                <li><strong>異物リジェクト機能：</strong>クリップや診察券等の誤投入時に詰まりを防ぎ自動排出</li>
              </ul>
            </div>
          </div>
        </div>
      </div>

      {/* ==================================================================== */}
      {/* 3. ステップ・バイ・ステップ：商談から本番稼働までの実践業務フロー */}
      {/* ==================================================================== */}
      <div id="hb-ch3" className="card" style={{ padding: '1.2rem', border: '1.5px solid #cbd5e1', display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
          <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 900, color: '#0f172a', display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
            <GitBranch size={18} color="#7c3aed" /> 3. ステップ・バイ・ステップ：商談から本番稼働までの実践業務フロー（5フェーズ）
          </h3>
          <span style={{ padding: '0.25rem 0.65rem', borderRadius: '999px', backgroundColor: '#fef3c7', border: '1px solid #f59e0b', color: '#92400e', fontSize: '0.75rem', fontWeight: 900 }}>
            ⏱️ Phase 1〜3の初期工程は早ければ約3日で進行
          </span>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: '0.65rem' }}>
          {[
            {
              phase: 'Phase 1',
              title: '商談・お礼メール・概算見積作成',
              color: '#1d4ed8',
              bg: '#eff6ff',
              items: [
                '1. 商談の実施：課題・導入希望時期・連携予定電子カルテ等のヒアリング、最適機種の提案',
                '2. お礼メールの送信：商談終了後、当日または翌営業日中に速やかに送信',
                '3. 概算見積書の送付：Excel作成の概算見積をPDF化し、お礼メールに添付送付'
              ]
            },
            {
              phase: 'Phase 2',
              title: '補助金準備とKIZASHI送客（※ボトルネック注意）',
              color: '#0e7490',
              bg: '#ecfeff',
              items: [
                '1. 最重要前提条件（顧客必須アクション）：「GbizIDプライム」取得 ＋ 「セキュリティアクション自己宣言」完了',
                '   ・【個人事業主】納税証明書その1、確定申告書 ／ 【法人】＋履歴事項全部証明書',
                '2. KIZASHI同意書分岐：PDFデータ ➔ 事務担当（澤野さん）へメール送付 ／ 紙の原本 ➔ 岡山本社へ郵送',
                '3. 楽々販売で正式見積（CRG）発行・登録 ➔ 送客用シミュレーションシート作成',
                '4. Kintoneへ案件情報＋「楽々販売見積PDF」「シミュレーションシートPDF」を登録 ➔ Slack専用チャンネルでKIZASHI担当者へ進捗共有'
              ]
            },
            {
              phase: 'Phase 3',
              title: 'キャッシュレス導入手続き',
              color: '#b45309',
              bg: '#fffbeb',
              items: [
                '1. 導入希望シートの作成：「ジャックスのキャッシュレス導入希望シート」を作成',
                '2. 事務へのメール共有：シートをPDF化し、事務担当（澤野さん）へメール送付',
                '※Phase 1〜3は顧客側書類が手際よく揃えば「早ければ約3日」で完了。迅速なリマインドが鍵'
              ]
            },
            {
              phase: 'Phase 4',
              title: '現場調査（現調）から4つの重要導入日程確定',
              color: '#6d28d9',
              bg: '#f5f3ff',
              items: [
                '1. 現地調査（現調）の実施：現調チェックシートで寸法・電源・LAN配線・搬入経路を確認',
                '2. 関係各所（顧客・施工・配送・社内）と調整し【4つの重要導入日程】を確定：',
                '   ① 荷着日（本体が現地に納品・搬入される日）',
                '   ② 導入設置日（設置工事および通電・接続確認を行う日）',
                '   ③ スタッフ様説明日（操作説明・デモを行う日）',
                '   ④ 本番稼働日（実際の患者会計運用を開始する日）'
              ]
            },
            {
              phase: 'Phase 5',
              title: '仕様確定・交付決定・正式契約4書類',
              color: '#047857',
              bg: '#ecfdf5',
              items: [
                '1. テマサック仕様確認：最終本体仕様・オプション・連携方法の最終確定',
                '2. 補助金交付決定：KIZASHIを通じて補助金の交付決定通知を受領',
                '3. 正式契約4書類の作成・確認：①申込書兼注文書 ②口座振替依頼書 ③利用規約 ④重要事項同意書'
              ]
            }
          ].map(card => (
            <div
              key={card.phase}
              style={{
                padding: '0.85rem',
                borderRadius: '0.65rem',
                backgroundColor: card.bg,
                border: `1.5px solid ${card.color}44`,
                borderTop: `4px solid ${card.color}`,
                display: 'flex',
                flexDirection: 'column',
                gap: '0.4rem'
              }}
            >
              <div style={{ fontSize: '0.72rem', fontWeight: 900, color: card.color }}>{card.phase}</div>
              <div style={{ fontSize: '0.86rem', fontWeight: 900, color: '#0f172a' }}>{card.title}</div>
              <div style={{ fontSize: '0.74rem', color: '#334155', lineHeight: 1.55, display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                {card.items.map((line, i) => (
                  <div key={i}>{line}</div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* ==================================================================== */}
      {/* 4. 事務処理と提出書類のハンドリング・運用ルール */}
      {/* ==================================================================== */}
      <div id="hb-ch4" className="card" style={{ padding: '1.2rem', border: '1.5px solid #cbd5e1', display: 'flex', flexDirection: 'column', gap: '0.95rem' }}>
        <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 900, color: '#0f172a', display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
          <FileSpreadsheet size={18} color="#dc2626" /> 4. 事務処理・6主要書類共有ルール・デモ報連相・2024/4/1新規ユーザー運用ルール
        </h3>

        {/* 4.1 6つの主要書類共有テーブル */}
        <div style={{ overflowX: 'auto' }}>
          <div style={{ fontSize: '0.86rem', fontWeight: 900, color: '#1e293b', marginBottom: '0.4rem' }}>
            4.1 事務担当（澤野さん）・関連会社への6つの主要書類／データ共有ルール
          </div>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.79rem' }}>
            <thead>
              <tr style={{ backgroundColor: '#f1f5f9', color: '#1e293b' }}>
                <th style={{ padding: '0.5rem 0.7rem', border: '1px solid #cbd5e1', textAlign: 'left', width: '28%' }}>書類／データ名</th>
                <th style={{ padding: '0.5rem 0.7rem', border: '1px solid #cbd5e1', textAlign: 'left', width: '26%' }}>主な共有・報告先</th>
                <th style={{ padding: '0.5rem 0.7rem', border: '1px solid #cbd5e1', textAlign: 'left', width: '46%' }}>送付媒体および目的</th>
              </tr>
            </thead>
            <tbody>
              {[
                {
                  doc: '① KIZASHI同意書',
                  dest: '事務（澤野さん）／ 岡山本社',
                  how: 'PDFデータは澤野さんへメール送付 ／ 紙の原本は岡山本社へ郵送'
                },
                {
                  doc: '② ジャックスのキャッシュレス導入希望シート',
                  dest: '事務（澤野さん）',
                  how: 'PDF形式にてメール送付（加盟店審査手続きのため）'
                },
                {
                  doc: '③ 申込書兼注文書',
                  dest: '事務（澤野さん）・関連会社',
                  how: '受注確定の報告、発注・出荷手配、契約管理のため'
                },
                {
                  doc: '④ 口座振替依頼書',
                  dest: '事務（澤野さん）・KBM本部',
                  how: '月額保守料等の引き落とし口座登録および本部管理のため'
                },
                {
                  doc: '⑤ HPS注文書',
                  dest: '事務（澤野さん）・関連会社',
                  how: '機器・システム発注手配および仕様共有のため'
                },
                {
                  doc: '⑥ 楽々販売3点セット',
                  dest: '事務（澤野さん）・関連会社',
                  how: '楽々販売上で作成された登録帳票データの共有'
                }
              ].map(row => (
                <tr key={row.doc} style={{ backgroundColor: '#ffffff' }}>
                  <td style={{ padding: '0.48rem 0.7rem', border: '1px solid #cbd5e1', fontWeight: 900, color: '#0f172a' }}>{row.doc}</td>
                  <td style={{ padding: '0.48rem 0.7rem', border: '1px solid #cbd5e1', fontWeight: 800, color: '#0e7490' }}>{row.dest}</td>
                  <td style={{ padding: '0.48rem 0.7rem', border: '1px solid #cbd5e1', color: '#334155' }}>{row.how}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* 【重要】デモ延期・キャンセル時の報連相ルール */}
        <div
          style={{
            padding: '0.8rem 1rem',
            borderRadius: '0.65rem',
            backgroundColor: '#fef2f2',
            border: '2px solid #f87171',
            display: 'flex',
            alignItems: 'flex-start',
            gap: '0.6rem'
          }}
        >
          <ShieldAlert size={20} color="#dc2626" style={{ flexShrink: 0, marginTop: '0.1rem' }} />
          <div style={{ fontSize: '0.8rem', color: '#7f1d1d', lineHeight: 1.55 }}>
            <strong>【重要】デモ延期・キャンセル時の報連相ルール：</strong>
            顧客都合等により「オンラインデモ」「訪問デモ」「来社デモ」の延期やキャンセルが発生した場合、
            <strong>絶対に放置せず、速やかに事務（澤野さん）および関係する関連会社へ情報共有・報告</strong>を行ってください（スケジュール再調整・リソース確保に不可欠です）。
          </div>
        </div>

        {/* 4.2 新規ユーザー運用ルール（2024/4/1〜） */}
        <div style={{ padding: '0.9rem 1rem', borderRadius: '0.7rem', backgroundColor: '#f8fafc', border: '1.5px solid #94a3b8' }}>
          <div style={{ fontSize: '0.88rem', fontWeight: 900, color: '#0f172a', marginBottom: '0.35rem' }}>
            4.2 📮 新規ユーザー運用ルール（2024/4/1以降の納品案件・KBM本部提出）
          </div>
          <p style={{ margin: '0 0 0.7rem 0', fontSize: '0.77rem', color: '#334155', lineHeight: 1.5 }}>
            旧運用の別紙「守秘義務に関する誓約書」は改定後の「利用規約」に統合されました。
            案件が<strong>「現調前」か「現調済」か</strong>によって、回収しKBM本部へ郵送提出すべき<strong>紙媒体の原本枚数</strong>が厳密に異なります。
          </p>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: '0.75rem' }}>
            <div style={{ padding: '0.85rem', borderRadius: '0.6rem', backgroundColor: '#fff7ed', border: '2px solid #fb923c' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem' }}>
                <span style={{ fontSize: '0.84rem', fontWeight: 900, color: '#c2410c' }}>新規ユーザー【現調前案件】（受注時）</span>
                <span style={{ padding: '0.18rem 0.55rem', borderRadius: '999px', backgroundColor: '#ea580c', color: '#ffffff', fontSize: '0.72rem', fontWeight: 900 }}>
                  紙原本 3点 郵送
                </span>
              </div>
              <div style={{ fontSize: '0.76rem', color: '#7c2d12', lineHeight: 1.55 }}>
                <strong>顧客へ提供・説明：</strong>
                <ul style={{ margin: '0.15rem 0 0.4rem 0', paddingLeft: '1.1rem' }}>
                  <li>「利用規約」の提供（守秘義務誓約を含む）</li>
                  <li>「申込書兼注文書」の内容最終確認</li>
                  <li>「重要事項確認同意書」の説明</li>
                  <li>「口座振替依頼書」の提供</li>
                </ul>
                <strong>回収しKBM本部へ郵送する紙原本（3点）：</strong>
                <div>① 申込書兼注文書（原本） ② 重要事項確認同意書（原本） ③ 口座振替依頼書（原本）</div>
              </div>
            </div>

            <div style={{ padding: '0.85rem', borderRadius: '0.6rem', backgroundColor: '#ecfdf5', border: '2px solid #34d399' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem' }}>
                <span style={{ fontSize: '0.84rem', fontWeight: 900, color: '#047857' }}>新規ユーザー【現調済案件】（納品時）</span>
                <span style={{ padding: '0.18rem 0.55rem', borderRadius: '999px', backgroundColor: '#059669', color: '#ffffff', fontSize: '0.72rem', fontWeight: 900 }}>
                  紙原本 1点 郵送
                </span>
              </div>
              <div style={{ fontSize: '0.76rem', color: '#065f46', lineHeight: 1.55 }}>
                <strong>顧客へ提供・説明：</strong>
                <ul style={{ margin: '0.15rem 0 0.4rem 0', paddingLeft: '1.1rem' }}>
                  <li>「重要事項確認同意書」の説明</li>
                  <li>「利用規約」の提供（守秘義務誓約を含む）</li>
                </ul>
                <strong>回収しKBM本部へ郵送する紙原本（1点のみ）：</strong>
                <div>① 重要事項確認同意書（原本）</div>
                <div style={{ fontSize: '0.72rem', color: '#047857', marginTop: '0.2rem' }}>
                  （※申込書兼注文書・口座振替依頼書は受注時に先行提出済のため）
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ==================================================================== */}
      {/* 5. 実践スキル：デモ練習・実機操作・BM-POS ＆ 11項目チェックリスト */}
      {/* ==================================================================== */}
      <div id="hb-ch5" className="card" style={{ padding: '1.2rem', border: '1.5px solid #cbd5e1', display: 'flex', flexDirection: 'column', gap: '0.95rem' }}>
        <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 900, color: '#0f172a', display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
          <PlayCircle size={18} color="#2563eb" /> 5. 実践スキル：デモ手法・実機6操作・BM-POS運用 ＆ 11項目チェックリスト
        </h3>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '0.75rem' }}>
          {/* 5.1 デモ5ステップ */}
          <div style={{ padding: '0.85rem', borderRadius: '0.65rem', backgroundColor: '#eff6ff', border: '1px solid #bfdbfe', fontSize: '0.77rem', lineHeight: 1.55 }}>
            <div style={{ fontWeight: 900, color: '#1e40af', marginBottom: '0.35rem' }}>🎥 5.1 デモンストレーション習得 5ステップ</div>
            <ol style={{ margin: 0, paddingLeft: '1.15rem', color: '#1e293b' }}>
              <li><strong>話し方・間・表情の確認：</strong>YouTube/録画で速度・抑揚・間・表情を分析模倣</li>
              <li><strong>目的の明確化：</strong>「どの機能で顧客のどんな課題が解決するか」を意識して視聴</li>
              <li><strong>自分の知識との照らし合わせ：</strong>製品仕様・釣銭機機能と突き合わせ曖昧箇所を抽出</li>
              <li><strong>疑問の即時解消：</strong>不明点は先輩社員やマニュアルで即確認</li>
              <li><strong>反復練習による定着：</strong>声を出して画面操作しスムーズに説明できるまで反復</li>
            </ol>
          </div>

          {/* 5.2 実機6操作 */}
          <div style={{ padding: '0.85rem', borderRadius: '0.65rem', backgroundColor: '#f5f3ff', border: '1px solid #ddd6fe', fontSize: '0.77rem', lineHeight: 1.55 }}>
            <div style={{ fontWeight: 900, color: '#5b21b6', marginBottom: '0.35rem' }}>🖥️ 5.2 実機・デモ機 6大必須操作（患者目線・スタッフ目線）</div>
            <ul style={{ margin: 0, paddingLeft: '1.15rem', color: '#1e293b' }}>
              <li><strong>① 隠しボタン・操作ログ確認：</strong>管理者メニュー呼出、エラー時操作ログ確認</li>
              <li><strong>② 釣銭準備：</strong>朝運用開始時の釣銭セット・開始金登録</li>
              <li><strong>③ 売上回収：</strong>稼働終了後の売上金取り出し・回収操作</li>
              <li><strong>④ 釣銭補給（両替機能）：</strong>釣銭不足時の補給手順・両替機能操作</li>
              <li><strong>⑤ 締め作業：</strong>一日の終わりの精算・レジ締め処理・日報出力</li>
              <li><strong>⑥ その他運用操作：</strong>詰まり発生時の復旧手順・例外会計対応</li>
            </ul>
          </div>

          {/* 5.3 BM-POS 4操作 */}
          <div style={{ padding: '0.85rem', borderRadius: '0.65rem', backgroundColor: '#ecfdf5', border: '1px solid #a7f3d0', fontSize: '0.77rem', lineHeight: 1.55 }}>
            <div style={{ fontWeight: 900, color: '#065f46', marginBottom: '0.35rem' }}>🧾 5.3 BM-POS運用 4大実務操作（『BM-POS運用手順書』準拠）</div>
            <ol style={{ margin: 0, paddingLeft: '1.15rem', color: '#1e293b' }}>
              <li><strong>各種帳票の出力と目的の理解：</strong>日計表・売上集計表等を出力し用途（経理照合・分析等）を理解</li>
              <li><strong>テマサックの状態確認：</strong>BM-POS画面上で釣銭残高（金種別枚数）とレシートロール紙残量を監視</li>
              <li><strong>物販マスタ登録：</strong>自費診療品・サプリメント・物販商品のマスタ登録・価格設定</li>
              <li><strong>精算用QR印刷：</strong>診察券忘れ等の患者様向けにBM-POSからバーコード/QR精算券を発行印刷</li>
            </ol>
          </div>
        </div>

        {/* 5.4 11項目チェックリスト（保存付き） */}
        <div style={{ padding: '1rem', borderRadius: '0.75rem', backgroundColor: '#f8fafc', border: '1.5px solid #0284c7' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.6rem', marginBottom: '0.65rem' }}>
            <div>
              <div style={{ fontSize: '0.94rem', fontWeight: 900, color: '#0c4a6e' }}>
                ✅ 5.4 初心者が実務で活躍するための11項目最終チェックリスト（自動保存）
              </div>
              <div style={{ fontSize: '0.74rem', color: '#475569' }}>
                各項目をクリックして達成状況を記録できます（ブラウザに保存されます）。
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <span
                style={{
                  padding: '0.26rem 0.7rem',
                  borderRadius: '999px',
                  backgroundColor: completedCount === totalChecks ? '#059669' : '#0284c7',
                  color: '#ffffff',
                  fontSize: '0.76rem',
                  fontWeight: 900
                }}
              >
                {completedCount} / {totalChecks} 完了（{progressPct}%）
              </span>
              {completedCount > 0 && (
                <button
                  type="button"
                  className="no-print-btn"
                  onClick={() => setCheckedIds([])}
                  style={{
                    padding: '0.24rem 0.6rem',
                    borderRadius: '0.4rem',
                    border: '1px solid #cbd5e1',
                    backgroundColor: '#ffffff',
                    color: '#64748b',
                    fontSize: '0.72rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.25rem'
                  }}
                >
                  <RotateCcw size={12} /> リセット
                </button>
              )}
            </div>
          </div>

          {/* 進捗バー */}
          <div style={{ width: '100%', height: '8px', backgroundColor: '#e2e8f0', borderRadius: '999px', overflow: 'hidden', marginBottom: '0.75rem' }}>
            <div
              style={{
                width: `${progressPct}%`,
                height: '100%',
                backgroundColor: completedCount === totalChecks ? '#059669' : '#0284c7',
                transition: 'width 0.2s ease'
              }}
            />
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
            {HANDBOOK_CHECKLIST_ITEMS.map((item, idx) => {
              const checked = checkedIds.includes(item.id);
              return (
                <div
                  key={item.id}
                  onClick={() => toggleCheck(item.id)}
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: '0.55rem',
                    padding: '0.55rem 0.75rem',
                    borderRadius: '0.5rem',
                    border: checked ? '1.5px solid #10b981' : '1px solid #cbd5e1',
                    backgroundColor: checked ? '#ecfdf5' : '#ffffff',
                    cursor: 'pointer',
                    transition: 'all 0.12s ease'
                  }}
                >
                  <div style={{ marginTop: '0.1rem', flexShrink: 0 }}>
                    {checked ? <CheckSquare size={17} color="#059669" /> : <Square size={17} color="#64748b" />}
                  </div>
                  <div style={{ fontSize: '0.79rem', lineHeight: 1.5, color: checked ? '#065f46' : '#0f172a', fontWeight: checked ? 800 : 600 }}>
                    <span style={{ color: '#0369a1', fontWeight: 900, marginRight: '0.35rem' }}>
                      {String(idx + 1).padStart(2, '0')}.
                    </span>
                    {item.text}
                    {item.sub && (
                      <div style={{ fontSize: '0.72rem', color: '#475569', marginTop: '0.15rem', fontWeight: 700 }}>
                        └ {item.sub}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
