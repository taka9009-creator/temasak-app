import { useState, useEffect, useRef, useCallback } from 'react';

// Web Speech API 型定義
interface SpeechRecognitionEvent extends Event {
  results: SpeechRecognitionResultList;
  resultIndex: number;
}

export interface StartListeningOptions {
  append?: boolean;
}

function appendSegmentWithDedupe(baseText: string, segment: string, lastFinal: string): string {
  const cleanSegment = segment.trim();
  if (!cleanSegment) return baseText;

  // Android Chromium で同じ確定フレーズが重複・前方累積する現象を除去
  if (lastFinal && cleanSegment.startsWith(lastFinal) && cleanSegment.length >= lastFinal.length) {
    const suffix = cleanSegment.slice(lastFinal.length).trim();
    if (!suffix) return baseText;
    return baseText ? `${baseText} ${suffix}` : suffix;
  }

  if (!baseText) return cleanSegment;
  if (baseText.endsWith(cleanSegment)) return baseText;

  return `${baseText} ${cleanSegment}`;
}

export function useSpeechRecognition() {
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscriptState] = useState('');
  const [interimTranscript, setInterimTranscript] = useState('');
  const [error, setError] = useState<string | null>(null);

  const recognitionRef = useRef<any>(null);
  const committedTextRef = useRef<string>('');
  const lastFinalSegmentRef = useRef<string>('');
  const transcriptRef = useRef<string>('');

  const hasSupport =
    typeof window !== 'undefined' &&
    ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window);

  const isAndroid =
    typeof navigator !== 'undefined' && /Android/i.test(navigator.userAgent || '');

  const setTranscript = useCallback((val: string) => {
    committedTextRef.current = val;
    lastFinalSegmentRef.current = '';
    transcriptRef.current = val;
    setTranscriptState(val);
    setInterimTranscript('');
  }, []);

  useEffect(() => {
    if (!hasSupport) return;

    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    const recognition = new SpeechRecognition();

    recognition.lang = 'ja-JP';
    // Android Chrome では continuous = true により確定結果の多重重複が起きやすいため false 推奨
    recognition.continuous = !isAndroid;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;

    recognition.onresult = (event: SpeechRecognitionEvent) => {
      let interimChunk = '';
      const startIndex = typeof event.resultIndex === 'number' ? event.resultIndex : 0;

      for (let i = startIndex; i < event.results.length; i++) {
        const result = event.results[i];
        const piece = result?.[0]?.transcript || '';
        if (result?.isFinal) {
          const nextCommitted = appendSegmentWithDedupe(
            committedTextRef.current,
            piece,
            lastFinalSegmentRef.current
          );
          committedTextRef.current = nextCommitted;
          lastFinalSegmentRef.current = piece.trim();
        } else {
          interimChunk += piece;
        }
      }

      const trimmedInterim = interimChunk.trim();
      setInterimTranscript(trimmedInterim);

      const combined = [committedTextRef.current, trimmedInterim].filter(Boolean).join(' ').trim();
      transcriptRef.current = combined;
      setTranscriptState(combined);
    };

    recognition.onerror = (event: any) => {
      const code = event?.error || '';
      if (code === 'aborted') {
        setIsListening(false);
        return;
      }

      if (code === 'not-allowed' || code === 'service-not-allowed') {
        setError('マイクの使用が許可されていません。スマホの設定またはブラウザ権限からマイクを許可してください。');
      } else if (code === 'no-speech') {
        setError('音声が聞き取れませんでした。もう一度マイクをタップして話しかけてください。');
      } else if (code === 'audio-capture') {
        setError('マイクを認識できませんでした。他のアプリがマイクを使用中でないか確認してください。');
      } else if (code === 'network') {
        setError('音声認識の通信に失敗しました。電波状況をご確認のうえ再度お試しください。');
      } else {
        setError(`音声認識エラーが発生しました（${code || '不明'}）。`);
      }

      setInterimTranscript('');
      setIsListening(false);
    };

    recognition.onend = () => {
      // 未確定テキストが残った状態で終了した場合は確定テキストへ反映
      if (committedTextRef.current !== transcriptRef.current && transcriptRef.current.trim()) {
        committedTextRef.current = transcriptRef.current.trim();
      }
      setInterimTranscript('');
      setIsListening(false);
    };

    recognitionRef.current = recognition;

    return () => {
      try {
        recognition.abort();
      } catch {
        // ignore cleanup error
      }
      if (recognitionRef.current === recognition) {
        recognitionRef.current = null;
      }
    };
  }, [hasSupport, isAndroid]);

  const startListening = useCallback((options?: StartListeningOptions) => {
    setError(null);

    if (!recognitionRef.current) {
      setError('このブラウザは音声認識に対応していません。キーボードのマイク入力をご利用ください。');
      return;
    }

    const shouldAppend = Boolean(options?.append);
    if (shouldAppend) {
      const existing = transcriptRef.current.trim();
      committedTextRef.current = existing;
      lastFinalSegmentRef.current = '';
      setInterimTranscript('');
    } else {
      committedTextRef.current = '';
      lastFinalSegmentRef.current = '';
      transcriptRef.current = '';
      setTranscriptState('');
      setInterimTranscript('');
    }

    try {
      recognitionRef.current.start();
      setIsListening(true);
    } catch (err: any) {
      // InvalidStateError（既に動作中）の場合は一度停止して再開
      const name = err?.name || '';
      if (name === 'InvalidStateError') {
        try {
          recognitionRef.current.abort();
        } catch {
          // ignore
        }
        setTimeout(() => {
          try {
            recognitionRef.current?.start();
            setIsListening(true);
          } catch {
            setError('マイクの再起動に失敗しました。もう一度タップしてください。');
            setIsListening(false);
          }
        }, 120);
      } else {
        setError('マイクの起動に失敗しました。もう一度タップしてください。');
        setIsListening(false);
      }
    }
  }, []);

  const stopListening = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore stop error
      }
    }
    setInterimTranscript('');
    setIsListening(false);
  }, []);

  const resetTranscript = useCallback(() => {
    committedTextRef.current = '';
    lastFinalSegmentRef.current = '';
    transcriptRef.current = '';
    setTranscriptState('');
    setInterimTranscript('');
    setError(null);
  }, []);

  return {
    isListening,
    transcript,
    interimTranscript,
    error,
    hasSupport,
    startListening,
    stopListening,
    resetTranscript,
    setTranscript
  };
}
