// src/screens/StartScreen.tsx — 룩북 2줄 자동 스크롤 띠 + 간결 동의 + ① 세션 생성

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Animated,
  Easing,
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { modaApi } from '../api/modaApi';
import { MockSettingsModal } from '../components/MockSettingsModal';
import { useStyleImages } from '../hooks/useStyleImages';
import type { RootStackParamList } from '../navigation/types';
import { useSessionStore } from '../store/useSessionStore';
import { colors, radius, spacing } from '../theme/theme';

type Props = NativeStackScreenProps<RootStackParamList, 'Start'>;

const MODA_LOGO = require('../../assets/moda-logo.png');

const CARD_W = 96;
const CARD_H = 128;
const CARD_GAP = spacing.sm;
const ROW_COUNT = 6;
const TRACK_WIDTH = ROW_COUNT * (CARD_W + CARD_GAP);

function LookbookTile({ uri }: { uri: string | null }) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [uri]);

  return (
    <View style={styles.tileCard}>
      {uri && !failed ? (
        <Image
          source={{ uri }}
          style={styles.tileImage}
          resizeMode="cover"
          onError={() => setFailed(true)}
        />
      ) : null}
    </View>
  );
}

interface MarqueeRowProps {
  urls: (string | null)[];
  reverse?: boolean;
  durationMs: number;
}

function MarqueeRow({ urls, reverse = false, durationMs }: MarqueeRowProps) {
  const translateX = useRef(new Animated.Value(reverse ? -TRACK_WIDTH : 0)).current;

  useEffect(() => {
    translateX.setValue(reverse ? -TRACK_WIDTH : 0);
    const loop = Animated.loop(
      Animated.timing(translateX, {
        toValue: reverse ? 0 : -TRACK_WIDTH,
        duration: durationMs,
        easing: Easing.linear,
        useNativeDriver: true,
      }),
    );
    loop.start();
    return () => {
      loop.stop();
    };
  }, [durationMs, reverse, translateX]);

  const doubled = useMemo(() => [...urls, ...urls], [urls]);

  return (
    <View style={styles.marqueeClip}>
      <Animated.View style={[styles.marqueeTrack, { transform: [{ translateX }] }]}>
        {doubled.map((uri, idx) => (
          <LookbookTile key={`${idx}-${uri ?? 'placeholder'}`} uri={uri} />
        ))}
      </Animated.View>
    </View>
  );
}

export function StartScreen({ navigation }: Props) {
  const { baseUrl, setSession } = useSessionStore();
  const [consent, setConsent] = useState(false);
  const [consentInfoOpen, setConsentInfoOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [mockModalVisible, setMockModalVisible] = useState(false);

  // useStyleImages 내부 캐시로 GET /api/v1/style-images 1회만 호출 후 패션 full_shot 혼합
  const casual = useStyleImages('fashion_casual', 2);
  const dandy = useStyleImages('fashion_dandy', 2);
  const minimal = useStyleImages('fashion_minimal', 2);
  const cityBoy = useStyleImages('fashion_city_boy', 2);
  const amekaji = useStyleImages('fashion_amekaji', 2);
  const street = useStyleImages('fashion_street', 2);
  const sporty = useStyleImages('fashion_sporty', 2);
  const gorpcore = useStyleImages('fashion_gorpcore', 2);
  const vintage = useStyleImages('fashion_vintage', 2);

  const { row1Urls, row2Urls } = useMemo(() => {
    const groups = [
      casual,
      dandy,
      minimal,
      cityBoy,
      amekaji,
      street,
      sporty,
      gorpcore,
      vintage,
    ];
    const pool: string[] = [];
    const seen = new Set<string>();

    // 각 패션 스타일에서 1장씩 번갈아 섞어 다양한 코디가 고르게 노출되도록 구성
    for (let round = 0; round < 2; round += 1) {
      for (const g of groups) {
        const item = g.images[round];
        if (!item?.url) continue;
        const fullUrl = `${g.baseUrl}${item.url}`;
        if (!seen.has(fullUrl)) {
          seen.add(fullUrl);
          pool.push(fullUrl);
        }
      }
    }

    const fillRow = (slice: string[]): (string | null)[] => {
      if (slice.length === 0) return Array.from({ length: ROW_COUNT }, () => null);
      return Array.from({ length: ROW_COUNT }, (_, i) => slice[i % slice.length]);
    };

    const firstHalf = pool.filter((_, idx) => idx % 2 === 0);
    const secondHalf = pool.filter((_, idx) => idx % 2 === 1);

    return {
      row1Urls: fillRow(firstHalf),
      row2Urls: fillRow(secondHalf.length > 0 ? secondHalf : firstHalf),
    };
  }, [
    casual,
    dandy,
    minimal,
    cityBoy,
    amekaji,
    street,
    sporty,
    gorpcore,
    vintage,
  ]);

  const handleStart = async () => {
    if (!consent) {
      Alert.alert('동의가 필요해요', '사진 분석 동의에 체크해 주세요.');
      return;
    }

    setLoading(true);
    try {
      const data = await modaApi.createGuestSession(
        { photoConsent: true, deviceLabel: 'moda-mobile' },
        baseUrl,
      );
      setSession({
        sessionId: data.sessionId,
        expiresAt: data.expiresAt,
        progress: data.progress,
        nextStep: data.nextStep,
      });
      navigation.navigate('ProfileInput');
    } catch (err) {
      Alert.alert(
        '연결 실패',
        err instanceof Error ? err.message : '서버에 연결할 수 없어요. 잠시 후 다시 시도해 주세요.',
      );
    } finally {
      setLoading(false);
    }
  };

  const canStart = consent && !loading;
  const isButtonActive = consent;

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <View style={styles.container}>
        {/* 1. 상단 왼쪽 로고 단독 배치 (3초 길게 누르기 → 숨김 테스트 설정) */}
        <View style={styles.topRow}>
          <Pressable
            onLongPress={() => setMockModalVisible(true)}
            delayLongPress={3000}
            hitSlop={spacing.sm}
            accessibilityLabel="Moda 로고"
          >
            <Image source={MODA_LOGO} style={styles.topLogo} resizeMode="contain" />
          </Pressable>
        </View>

        {/* 2. 코디 룩북 2줄 반대 방향 무한 자동 스크롤 띠 + 하단 배경 페이드 */}
        <View style={styles.ribbonSection}>
          <View style={styles.ribbonRows}>
            <MarqueeRow urls={row1Urls} durationMs={28000} />
            <MarqueeRow urls={row2Urls} reverse durationMs={32000} />
          </View>

          <View pointerEvents="none" style={styles.ribbonFade}>
            <Svg width="100%" height="100%" preserveAspectRatio="none">
              <Defs>
                <LinearGradient id="startRibbonFade" x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0" stopColor={colors.bg} stopOpacity="0" />
                  <Stop offset="0.55" stopColor={colors.bg} stopOpacity="0.65" />
                  <Stop offset="1" stopColor={colors.bg} stopOpacity="1" />
                </LinearGradient>
              </Defs>
              <Rect x="0" y="0" width="100%" height="100%" fill="url(#startRibbonFade)" />
            </Svg>
          </View>
        </View>

        {/* 3. 헤드라인 · 서브텍스트 */}
        <View style={styles.hero}>
          <Text style={styles.title}>
            당신의 얼굴과 체형에{'\n'}가장 잘 어울리는 스타일
          </Text>
          <Text style={styles.subtitle}>
            간단한 측정과 정보 입력만으로{'\n'}맞춤 헤어와 패션을 추천해 드려요.
          </Text>
        </View>

        {/* 5 & 6. 간결한 한 줄 동의(ⓘ 펼침 설명) + 시작하기 버튼 */}
        <View style={styles.bottomArea}>
          <View style={[styles.consentCard, consent && styles.consentCardChecked]}>
            <View style={styles.consentMainRow}>
              <Pressable
                style={styles.consentToggle}
                onPress={() => setConsent((prev) => !prev)}
              >
                <View style={[styles.checkbox, consent && styles.checkboxChecked]}>
                  {consent ? (
                    <Ionicons name="checkmark" size={14} color={colors.textOnDark} />
                  ) : null}
                </View>
                <Text style={styles.consentTitle}>[필수] 사진 분석 동의</Text>
              </Pressable>

              <Pressable
                style={styles.infoBtn}
                onPress={() => setConsentInfoOpen((prev) => !prev)}
                hitSlop={spacing.sm}
                accessibilityLabel="사진 분석 동의 상세 안내"
              >
                <Ionicons
                  name={consentInfoOpen ? 'information-circle' : 'information-circle-outline'}
                  size={20}
                  color={consentInfoOpen ? colors.text : colors.textMuted}
                />
              </Pressable>
            </View>

            {consentInfoOpen ? (
              <View style={styles.consentDetailBox}>
                <Text style={styles.consentSub}>
                  촬영 사진은 분석 직후 삭제되며 저장되지 않습니다
                </Text>
              </View>
            ) : null}
          </View>

          <Pressable
            style={[
              styles.startBtn,
              isButtonActive ? styles.startBtnActive : styles.startBtnInactive,
            ]}
            onPress={handleStart}
            disabled={!canStart}
          >
            {loading ? (
              <ActivityIndicator color={colors.textOnDark} />
            ) : (
              <Text
                style={[
                  styles.startBtnText,
                  isButtonActive ? styles.startBtnTextActive : styles.startBtnTextInactive,
                ]}
              >
                시작하기
              </Text>
            )}
          </Pressable>
        </View>
      </View>

      <MockSettingsModal
        visible={mockModalVisible}
        onClose={() => setMockModalVisible(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  container: {
    flex: 1,
    justifyContent: 'space-between',
    paddingTop: spacing.sm,
    paddingBottom: spacing.xl,
  },
  topRow: {
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.sm,
    alignItems: 'flex-start',
  },
  topLogo: {
    width: 42,
    height: 40,
  },
  ribbonSection: {
    position: 'relative',
    overflow: 'hidden',
  },
  ribbonRows: {
    gap: CARD_GAP,
  },
  marqueeClip: {
    overflow: 'hidden',
    width: '100%',
  },
  marqueeTrack: {
    flexDirection: 'row',
    width: TRACK_WIDTH * 2,
    gap: CARD_GAP,
  },
  tileCard: {
    width: CARD_W,
    height: CARD_H,
    flexShrink: 0,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceMuted,
    overflow: 'hidden',
  },
  tileImage: {
    width: '100%',
    height: '100%',
  },
  ribbonFade: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 80,
  },
  hero: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md,
    alignItems: 'center',
  },
  title: {
    fontSize: 25,
    fontWeight: '700',
    color: colors.text,
    lineHeight: 34,
    letterSpacing: -0.6,
    textAlign: 'center',
  },
  subtitle: {
    marginTop: spacing.sm,
    fontSize: 14,
    lineHeight: 21,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  bottomArea: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md,
    gap: spacing.md,
  },
  consentCard: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  consentCardChecked: {
    borderColor: colors.primary,
  },
  consentMainRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  consentToggle: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: radius.full,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxChecked: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  consentTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.text,
  },
  infoBtn: {
    padding: spacing.xs,
  },
  consentDetailBox: {
    marginTop: spacing.sm,
    paddingTop: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  consentSub: {
    fontSize: 12.5,
    lineHeight: 18,
    color: colors.textSecondary,
  },
  startBtn: {
    paddingVertical: spacing.lg,
    borderRadius: radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  startBtnActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  startBtnInactive: {
    backgroundColor: colors.surface,
    borderColor: colors.borderStrong,
  },
  startBtnText: {
    fontSize: 16,
    fontWeight: '600',
  },
  startBtnTextActive: {
    color: colors.textOnDark,
  },
  startBtnTextInactive: {
    color: colors.textMuted,
  },
});
