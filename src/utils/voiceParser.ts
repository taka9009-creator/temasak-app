import type { Project } from '../types';

/**
 * 音声発話テキストから案件・ToDo情報を抽出するスマートパーサー（Ver.3.0 - スマホ現場・医療営業特化版）
 * 音声認識の揺れ補正・日時抽出・既存クリニック照合を搭載
 */

export interface ParsedVoiceResult {
  clinicName: string;
  contactPerson: string;
  todoTitle: string;
  deadline: string; // YYYY-MM-DD
  time?: string; // HH:MM
  priority: '高' | '中' | '低';
  ballHolder: '自社営業' | 'クリニック（先方）' | 'メーカー・パートナー';
  tags: string[];
  memo: string;
  normalizedText: string;
  rawText: string;
}

// 相対日付の計算 (ローカルタイム基準で今日 + offsetDays)
export function getRelativeDateString(offsetDays: number): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

/**
 * 営業現場特化の音声認識オートコレクト辞書
 * Web Speech API が誤変換しやすい音声・同音異義語を業界標準用語へ自動補正
 */
const SPEECH_CORRECTIONS: [RegExp, string][] = [
  // 製品・ブランド・仕組み
  [/テーマ作|テマ作|てまさっく|手間策|手前作/g, 'テマサック'],
  [/エイチピーエス|えいちぴーえす/gi, 'HPS'],
  [/ビーエムポス|びーえむぽす/gi, 'BMPOS'],
  [/ケーズ送客|けーず送客|KZ送客|kzそうきゃく|ケーズ|けーず/gi, 'kz送客'],
  [/きざし|キザシ|兆し/g, 'KIZASHI'],
  [/ほじょきん|補助菌/g, '補助金'],

  // 機器・機能
  [/清算機|せいさんき|セルフレジ/g, '自動精算機'],
  [/釣り銭機|つりせんき|ツリセンキ/g, '自動釣銭機'],
  [/せせこん|レセ魂|れせこん|せれこん/g, 'レセコン'],
  [/オンシ|音信|おんし|オン資/g, 'オンライン資格確認'],
  [/電マネ|電マ(?![ぁ-ん])/g, '電子マネー'],
  [/クレカ|クレジット(?!カード)/g, 'クレジットカード'],
  [/きゃっしゅれす/g, 'キャッシュレス'],

  // 業務・アクション
  [/現状(?=確認|行く|伺う|下見|調査)|限調|現長|けんちょう|げんちょう/g, '現調'],
  [/デモ(?![ぁ-ん])/g, 'デモ実演'],
  [/あぽ|アポ(?![ぁ-ん])/g, 'アポイント'],
  [/みつもり|三森|見つ森/g, '見積書'],
  [/ひありんぐ/g, 'ヒアリング'],
  [/ぽすてぃんぐ/g, 'ポスティング'],

  // 医療機関・診療科・役職
  [/くりにっく|クリ二ック/g, 'クリニック'],
  [/いいん/g, '医院'],
  [/じびいんこうか|じびか/g, '耳鼻咽喉科'],
  [/ひふか/g, '皮膚科'],
  [/せいけいげか/g, '整形外科'],
  [/いんちょう/g, '院長'],
  [/じむちょう/g, '事務長'],
  [/りじちょう/g, '理事長']
];

function toHalfWidthAscii(str: string): string {
  return str
    .replace(/[！-～]/g, ch => String.fromCharCode(ch.charCodeAt(0) - 0xfee0))
    .replace(/　/g, ' ');
}

function katakanaToHiragana(str: string): string {
  return str.replace(/[\u30a1-\u30f6]/g, ch => String.fromCharCode(ch.charCodeAt(0) - 0x60));
}

/**
 * 発話テキストを辞書ベースで正規化
 */
export function normalizeSpeechText(text: string): string {
  let normalized = toHalfWidthAscii(text).trim();
  for (const [pattern, replacement] of SPEECH_CORRECTIONS) {
    normalized = normalized.replace(pattern, replacement);
  }
  return normalized;
}

export function parseVoiceTextLocally(rawText: string): ParsedVoiceResult {
  const cleanText = normalizeSpeechText(rawText);
  const todayStr = getRelativeDateString(0);
  let textWithoutDateTime = cleanText;

  // 1. 日付の抽出
  let deadline = todayStr;
  let timeStr = '';

  const relDaysMatch = cleanText.match(/(\d{1,2})\s*日後/);
  const relWeeksMatch = cleanText.match(/(\d{1,2})\s*週間後/);
  const monthDayMatch = cleanText.match(/(\d{1,2})月(\d{1,2})日/);
  const weekdayMatch = cleanText.match(/(来週|今週)?(?:の)?(月|火|水|木|金|土|日)曜(?:日)?/);

  if (cleanText.includes('明々後日') || cleanText.includes('しあさって')) {
    deadline = getRelativeDateString(3);
    textWithoutDateTime = textWithoutDateTime.replace(/明々後日|しあさって/g, ' ');
  } else if (cleanText.includes('明後日') || cleanText.includes('あさって')) {
    deadline = getRelativeDateString(2);
    textWithoutDateTime = textWithoutDateTime.replace(/明後日|あさって/g, ' ');
  } else if (cleanText.includes('明日') || cleanText.includes('あした') || cleanText.includes('あす')) {
    deadline = getRelativeDateString(1);
    textWithoutDateTime = textWithoutDateTime.replace(/明日|あした|あす/g, ' ');
  } else if (cleanText.includes('今日') || cleanText.includes('本日')) {
    deadline = todayStr;
    textWithoutDateTime = textWithoutDateTime.replace(/今日|本日/g, ' ');
  } else if (relDaysMatch) {
    const days = parseInt(relDaysMatch[1], 10);
    if (!Number.isNaN(days)) {
      deadline = getRelativeDateString(days);
    }
    textWithoutDateTime = textWithoutDateTime.replace(relDaysMatch[0], ' ');
  } else if (relWeeksMatch) {
    const weeks = parseInt(relWeeksMatch[1], 10);
    if (!Number.isNaN(weeks)) {
      deadline = getRelativeDateString(weeks * 7);
    }
    textWithoutDateTime = textWithoutDateTime.replace(relWeeksMatch[0], ' ');
  } else if (monthDayMatch) {
    const month = parseInt(monthDayMatch[1], 10);
    const day = parseInt(monthDayMatch[2], 10);
    const now = new Date();
    let yyyy = now.getFullYear();
    const candidate = new Date(yyyy, month - 1, day);
    // 30日以上過去の日付（例：11月に「1月15日」）なら翌年として扱う
    const diffDays = (candidate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24);
    if (diffDays < -30) {
      yyyy += 1;
    }
    const mm = String(month).padStart(2, '0');
    const dd = String(day).padStart(2, '0');
    deadline = `${yyyy}-${mm}-${dd}`;
    textWithoutDateTime = textWithoutDateTime.replace(monthDayMatch[0], ' ');
  } else if (weekdayMatch) {
    const dayMap: Record<string, number> = {
      '日': 0,
      '月': 1,
      '火': 2,
      '水': 3,
      '木': 4,
      '金': 5,
      '土': 6
    };
    const targetDay = dayMap[weekdayMatch[2]];
    const now = new Date();
    const currentDay = now.getDay();

    // 月曜始まりの週計算（来週日曜が今週扱いになるバグを防止）
    const currentMonIdx = (currentDay + 6) % 7;
    const targetMonIdx = (targetDay + 6) % 7;

    let diff = 0;
    if (weekdayMatch[1] === '来週') {
      diff = 7 - currentMonIdx + targetMonIdx;
    } else if (weekdayMatch[1] === '今週') {
      diff = targetMonIdx - currentMonIdx;
      if (diff < 0) diff += 7;
    } else {
      diff = targetDay - currentDay;
      if (diff <= 0) diff += 7;
    }

    deadline = getRelativeDateString(diff);
    textWithoutDateTime = textWithoutDateTime.replace(weekdayMatch[0], ' ');
  }

  // 2. 時刻の抽出（例: 14時、14:30、午前10時、午後3時半、夕方、正午）
  const colonTimeMatch = cleanText.match(/(午前|午後)?\s*(\d{1,2}):(\d{2})/);
  const jpTimeMatch = cleanText.match(/(午前|午後)?\s*(\d{1,2})時(?:(\d{1,2})分|半)?/);

  if (colonTimeMatch) {
    let hour = parseInt(colonTimeMatch[2], 10);
    const minute = colonTimeMatch[3];
    if (colonTimeMatch[1] === '午後' && hour < 12) hour += 12;
    if (hour >= 0 && hour <= 23) {
      timeStr = `${String(hour).padStart(2, '0')}:${minute}`;
    }
    textWithoutDateTime = textWithoutDateTime.replace(colonTimeMatch[0], ' ');
  } else if (jpTimeMatch) {
    let hour = parseInt(jpTimeMatch[2], 10);
    const isPM = jpTimeMatch[1] === '午後' || (hour >= 1 && hour < 8 && !jpTimeMatch[1]);
    if (isPM && hour < 12) hour += 12;

    let minute = '00';
    if (jpTimeMatch[0].includes('半')) {
      minute = '30';
    } else if (jpTimeMatch[3]) {
      minute = String(parseInt(jpTimeMatch[3], 10)).padStart(2, '0');
    }
    timeStr = `${String(hour).padStart(2, '0')}:${minute}`;
    textWithoutDateTime = textWithoutDateTime.replace(jpTimeMatch[0], ' ');
  } else if (cleanText.includes('夕方')) {
    timeStr = '17:00';
    textWithoutDateTime = textWithoutDateTime.replace(/夕方(?:頃|ごろ)?/g, ' ');
  } else if (cleanText.includes('正午') || cleanText.includes('お昼')) {
    timeStr = '12:00';
    textWithoutDateTime = textWithoutDateTime.replace(/正午|お昼/g, ' ');
  }

  // 時刻や日付の後ろにつきがちな助詞「に」「で」「頃」「まで」を除去
  textWithoutDateTime = textWithoutDateTime
    .replace(/^\s*(に|で|頃|ごろ|まで|から|は)+/, ' ')
    .replace(/\s+(に|で|頃|ごろ|まで|から)\s+/g, ' ');

  // 3. クリニック名・医療機関名の高精度抽出
  let clinicName = '';
  const clinicMatch = textWithoutDateTime.match(
    /([^\s、,。]+(?:クリニック|医院|病院|診療所|内科|外科|眼科|小児科|耳鼻咽喉科|耳鼻科|皮膚科|皮フ科|整形外科|産婦人科|レディース|メンタル|心療内科|歯科|デンタル|メディカル|薬局))/
  );
  if (clinicMatch) {
    clinicName = clinicMatch[1]
      .replace(/^(で|に|の|へ|と|は|から|まで|を)+/, '')
      .trim();
  } else {
    // 「〜様」「〜先生」「〜さん」
    const personMatch = textWithoutDateTime.match(/([^\s、,。]+)(?:先生|様|さん)/);
    if (personMatch) {
      const cleanedPerson = personMatch[1]
        .replace(/^(で|に|の|へ|と|は|から|まで|を)+/, '')
        .trim();
      if (cleanedPerson) {
        clinicName = `${cleanedPerson}様 案件`;
      }
    }
  }

  // 4. 担当者・院長名の抽出
  let contactPerson = '';
  const doctorMatch = textWithoutDateTime.match(
    /([^\s、,。]+(?:院長|先生|理事長|事務長|部長|担当))/
  );
  if (doctorMatch) {
    contactPerson = doctorMatch[1].replace(/^(で|に|の|へ|と|は)+/, '');
  }

  // 5. 特徴タグの抽出
  const tags: string[] = [];
  if (cleanText.includes('レセコン')) tags.push('レセコン連携');
  if (cleanText.includes('現調')) tags.push('現地調査');
  if (cleanText.includes('自動釣銭機') || cleanText.includes('釣銭機')) tags.push('釣銭機対応');
  if (
    cleanText.includes('電子マネー') ||
    cleanText.includes('クレジットカード') ||
    cleanText.includes('キャッシュレス')
  ) {
    tags.push('キャッシュレス');
  }
  if (cleanText.includes('HPS')) tags.push('HPS連携');
  if (cleanText.includes('デモ')) tags.push('デモ実施');
  if (cleanText.includes('オンライン資格確認')) tags.push('オン資連動');
  if (cleanText.includes('kz送客') || cleanText.includes('KIZASHI')) tags.push('kz送客');
  if (cleanText.includes('補助金')) tags.push('補助金');

  // 6. アクション内容（ToDoタイトル）の抽出と分類
  let todoTitle = '初回電話ヒアリング';
  if (cleanText.includes('kz送客') || cleanText.includes('KIZASHI')) {
    todoTitle = 'kz（補助金コンサル）送客・案内';
  } else if (cleanText.includes('現調') || cleanText.includes('下見') || cleanText.includes('設置環境')) {
    todoTitle = '現地調査（寸法・LAN・電源の確認）';
  } else if (cleanText.includes('訪問') || cleanText.includes('対面')) {
    todoTitle = cleanText.includes('デモ') ? '訪問デモ・実機実演' : '訪問商談・ヒアリング';
  } else if (cleanText.includes('オンライン') || cleanText.includes('Zoom') || cleanText.includes('ズーム')) {
    todoTitle = 'オンラインデモ・相談会';
  } else if (cleanText.includes('デモ')) {
    todoTitle = '実機デモ・ご提案';
  } else if (
    cleanText.includes('見積書') ||
    cleanText.includes('資料') ||
    cleanText.includes('パンフ') ||
    cleanText.includes('送付')
  ) {
    todoTitle = '資料・見積書の作成送付';
  } else if (cleanText.includes('ポスティング')) {
    todoTitle = 'ポスティング・案内チラシ投函';
  } else if (cleanText.includes('メール')) {
    todoTitle = 'フォローメール送付';
  } else if (cleanText.includes('電話') || cleanText.includes('コール') || cleanText.includes('状況確認')) {
    todoTitle = '電話状況伺い・ヒアリング';
  } else if (
    cleanText.includes('契約') ||
    cleanText.includes('受注') ||
    cleanText.includes('内諾') ||
    cleanText.includes('クロージング')
  ) {
    todoTitle = '契約締結・注文書受領';
  } else if (cleanText.includes('納品') || cleanText.includes('設置')) {
    todoTitle = '機器納品・設置立ち会い';
  }

  // 時刻があれば先頭に付与（例: 14:00 訪問デモ・実機実演）
  if (timeStr) {
    todoTitle = `${timeStr} ${todoTitle}`;
  }

  // 7. ボール判定（誰のアクションか）
  let ballHolder: '自社営業' | 'クリニック（先方）' | 'メーカー・パートナー' = '自社営業';
  if (
    cleanText.includes('返事待ち') ||
    cleanText.includes('連絡待ち') ||
    cleanText.includes('院長確認待ち') ||
    cleanText.includes('検討中')
  ) {
    ballHolder = 'クリニック（先方）';
  } else if (cleanText.includes('メーカー確認') || cleanText.includes('工事手配待ち')) {
    ballHolder = 'メーカー・パートナー';
  }

  // 8. 優先度判定
  let priority: '高' | '中' | '低' = '中';
  if (
    cleanText.includes('至急') ||
    cleanText.includes('急ぎ') ||
    cleanText.includes('最優先') ||
    cleanText.includes('緊急') ||
    deadline === todayStr
  ) {
    priority = '高';
  } else if (
    cleanText.includes('情報収集') ||
    cleanText.includes('時期未定') ||
    cleanText.includes('ゆっくり') ||
    cleanText.includes('半年後')
  ) {
    priority = '低';
  }

  return {
    clinicName: clinicName || '新規お問い合わせ案件',
    contactPerson,
    todoTitle,
    deadline,
    time: timeStr,
    priority,
    ballHolder,
    tags,
    memo: cleanText,
    normalizedText: cleanText,
    rawText
  };
}

function normalizeForClinicMatch(input: string): string {
  const half = toHalfWidthAscii(input).toLowerCase();
  const hira = katakanaToHiragana(half);
  return hira.replace(/[\s\u3000・\-_.()（）「」]/g, '');
}

function extractCoreClinicName(clinicName: string): string {
  const stripped = clinicName
    .replace(/【[^】]*】/g, ' ')
    .replace(/新規開業/g, ' ')
    .replace(/^(?:医療法人(?:社団|財団)?[^\s\u3000]*|株式会社[^\s\u3000]*|有限会社[^\s\u3000]*)\s*/g, '')
    .trim();
  const base = stripped || clinicName.replace(/【[^】]*】/g, ' ').trim();
  return normalizeForClinicMatch(base);
}

/**
 * 音声テキスト・抽出クリニック名から既存の登録クリニックをファジー検索する。
 * 漢字/ひらがな/カタカナ表記ゆれ・法人格・【タグ】を吸収し、一致スコア順に最大5件返す。
 */
export function findMatchingClinicProjects(
  rawText: string,
  extractedClinicName: string,
  projects: Project[]
): Project[] {
  const normRaw = normalizeForClinicMatch(normalizeSpeechText(rawText));
  const normExtracted =
    extractedClinicName && extractedClinicName !== '新規お問い合わせ案件'
      ? normalizeForClinicMatch(extractedClinicName.replace(/様\s*案件$/, ''))
      : '';

  if (!normRaw && !normExtracted) return [];

  const scored: { project: Project; score: number }[] = [];

  for (const project of projects) {
    if (!project.clinicName || project.status === '失注') continue;

    const fullNorm = normalizeForClinicMatch(project.clinicName.replace(/【[^】]*】/g, ''));
    const coreNorm = extractCoreClinicName(project.clinicName);
    const stemNorm = coreNorm.replace(
      /(くりにっく|いいん|びょういん|しんりょうじょ|しか|でんたる|めでぃかる|やっきょく)$/,
      ''
    );

    let score = 0;

    if (coreNorm.length >= 2 && normRaw.includes(coreNorm)) {
      score = Math.max(score, 100 + coreNorm.length);
    }
    if (fullNorm.length >= 2 && normRaw.includes(fullNorm)) {
      score = Math.max(score, 110 + fullNorm.length);
    }
    if (stemNorm.length >= 3 && normRaw.includes(stemNorm)) {
      score = Math.max(score, 80 + stemNorm.length);
    }

    if (normExtracted.length >= 2) {
      const extractedStem = normExtracted.replace(
        /(くりにっく|いいん|びょういん|しんりょうじょ|しか|でんたる|めでぃかる|やっきょく)$/,
        ''
      );
      if (coreNorm === normExtracted || fullNorm === normExtracted) {
        score = Math.max(score, 150);
      } else if (coreNorm.includes(normExtracted) || fullNorm.includes(normExtracted)) {
        score = Math.max(score, 95 + normExtracted.length);
      } else if (extractedStem.length >= 2 && (coreNorm.includes(extractedStem) || stemNorm.includes(extractedStem))) {
        score = Math.max(score, 75 + extractedStem.length);
      }
    }

    if (score > 0) {
      scored.push({ project, score });
    }
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, 5).map(item => item.project);
}
