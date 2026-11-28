// src/components/LiveAnalysisView.tsx — AI 서버 실시간 측정 페이지(/live/live.html) WebView/iframe 래퍼

import React, { useEffect, useRef } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';

import type { LiveMeasurement } from '../api/types';

const DEFAULT_AI_LIVE_URL = 'https://moda-ai-production.up.railway.app/live/live.html';

/**
 * EXPO_PUBLIC_AI_LIVE_URL 이 도메인만 들어오든(/live/live.html 생략)
 * 전체 경로로 들어오든 항상 .../live/live.html 주소로 정규화
 */
export function normalizeLivePageUrl(raw?: string): string {
  const trimmed = (raw ?? '').trim().replace(/\/+$/, '');
  if (!trimmed) return DEFAULT_AI_LIVE_URL;
  if (trimmed.endsWith('/live/live.html') || trimmed.endsWith('.html')) {
    return trimmed;
  }
  if (trimmed.endsWith('/live')) {
    return `${trimmed}/live.html`;
  }
  return `${trimmed}/live/live.html`;
}

export const AI_LIVE_PAGE_URL = normalizeLivePageUrl(process.env.EXPO_PUBLIC_AI_LIVE_URL);

export type LiveMode = 'face' | 'body';
export type LiveStatus = 'loading' | 'ready' | 'measuring' | 'between' | 'done' | 'error';

type Props = {
  mode: LiveMode;
  /** 측정 완료 — payload 를 그대로 modaApi.analyzeFaceLive / analyzeBodyLive 에 전달 */
  onResult: (payload: LiveMeasurement) => void;
  /** 카메라 권한 거부·모델 로딩 실패 등 → 기존 사진 촬영으로 대체할 때 사용 */
  onError?: (code: string, message?: string) => void;
  onStatus?: (status: LiveStatus) => void;
  /** 값을 바꾸면 페이지를 새로 열어 처음부터 다시 측정 */
  reloadKey?: number;
  /** 'user'(전면) 또는 'environment'(후면) */
  camera?: 'user' | 'environment';
};

type LiveMessage =
  | { type: 'moda-live-result'; mode: LiveMode; payload: LiveMeasurement }
  | {
      type: 'moda-live-status';
      mode: LiveMode;
      status: LiveStatus;
      code?: string;
      message?: string;
    };

function parseLiveMessage(raw: unknown): LiveMessage | null {
  let msg: unknown = raw;
  if (typeof raw === 'string') {
    try {
      msg = JSON.parse(raw);
    } catch {
      return null;
    }
  }
  if (!msg || typeof msg !== 'object') return null;
  const t = (msg as { type?: unknown }).type;
  return t === 'moda-live-result' || t === 'moda-live-status' ? (msg as LiveMessage) : null;
}

export function LiveAnalysisView({
  mode,
  onResult,
  onError,
  onStatus,
  reloadKey = 0,
  camera = 'user',
}: Props) {
  const callbacksRef = useRef({ onResult, onError, onStatus });
  callbacksRef.current = { onResult, onError, onStatus };

  const uri = `${AI_LIVE_PAGE_URL}?mode=${mode}${camera === 'environment' ? '&camera=environment' : ''}`;
  const instanceKey = `${reloadKey}-${camera}`;

  const handleMessage = (raw: unknown) => {
    const msg = parseLiveMessage(raw);
    if (!msg || msg.mode !== mode) return;
    if (msg.type === 'moda-live-result') {
      callbacksRef.current.onResult(msg.payload);
    } else {
      callbacksRef.current.onStatus?.(msg.status);
      if (msg.status === 'error') {
        callbacksRef.current.onError?.(msg.code ?? 'LOAD_FAILED', msg.message);
      }
    }
  };

  // 웹(Expo web): iframe 이 보내는 window 메시지 수신
  useEffect(() => {
    if (Platform.OS !== 'web') return undefined;
    const listener = (e: MessageEvent) => handleMessage(e.data);
    window.addEventListener('message', listener);
    return () => window.removeEventListener('message', listener);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  if (Platform.OS === 'web') {
    return (
      <View style={styles.fill}>
        <iframe
          key={instanceKey}
          src={uri}
          allow="camera"
          style={{ border: 0, width: '100%', height: '100%' }}
        />
      </View>
    );
  }

  return (
    <WebView
      key={instanceKey}
      style={styles.fill}
      source={{ uri }}
      originWhitelist={['*']}
      onMessage={(e: WebViewMessageEvent) => handleMessage(e.nativeEvent.data)}
      // iOS·Android: 카메라 영상을 인라인 재생 + 앱이 받은 카메라 권한을 페이지에 그대로 허용
      allowsInlineMediaPlayback
      mediaPlaybackRequiresUserAction={false}
      mediaCapturePermissionGrantType="grant"
      javaScriptEnabled
      domStorageEnabled
      bounces={false}
      scrollEnabled={false}
      onError={(e) => callbacksRef.current.onError?.('LOAD_FAILED', e.nativeEvent.description)}
      onHttpError={(e) =>
        callbacksRef.current.onError?.('LOAD_FAILED', `HTTP ${e.nativeEvent.statusCode}`)
      }
    />
  );
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
    backgroundColor: '#09090B',
  },
});
