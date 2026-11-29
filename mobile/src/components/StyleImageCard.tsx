// src/components/StyleImageCard.tsx — 에디토리얼 룩북 스타일 이미지 카드 (imageKey 매핑)

import React, { useState } from 'react';
import { Image, Modal, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { StyleImages } from '../api/types';
import { getStyleImage, getStylePlaceholder } from '../constants/styleImages';
import { useStyleImages } from '../hooks/useStyleImages';
import { colors, radius } from '../theme/theme';

interface StyleImageCardProps {
  imageKey: string;
  label: string;
  rank: number;
  total?: number;
  width?: number;
  height?: number;
}

export function StyleImageCard({
  imageKey,
  label,
  rank,
  total,
  width,
  height = 320,
}: StyleImageCardProps) {
  const { images: picked, baseUrl } = useStyleImages(imageKey);
  const images = picked[0];
  // 서버 DB 이미지 > 로컬 에셋 > placeholder
  const asset = images ? { uri: baseUrl + images.url } : getStyleImage(imageKey);
  const placeholder = getStylePlaceholder(imageKey);
  const rankStr = String(rank).padStart(2, '0');
  const frameStyle = width ? { width, height } : { width: '100%' as const, height };

  return (
    <View style={width ? { width } : undefined}>
      <View style={[styles.wrapper, frameStyle, asset ? styles.wrapperPhoto : null]}>
        {asset ? (
          <Image
            source={asset}
            style={{ width: width ?? '100%', height }}
            resizeMode="contain"
          />
        ) : (
          <View style={styles.editorialPlaceholder}>
            <View style={styles.hairline} />
            <Ionicons name={placeholder.icon} size={28} color="#8E8E93" />
            <Text style={styles.placeholderEyebrow}>{placeholder.badge}</Text>
            <Text style={styles.placeholderLabel} numberOfLines={1}>
              {label}
            </Text>
            <Text style={styles.placeholderSub}>STYLE LOOKBOOK</Text>
          </View>
        )}

        <View style={styles.rankBadge}>
          <Text style={styles.rankText}>
            {rankStr}
            {total ? ` / 0${total}` : ''}
          </Text>
        </View>
      </View>
      {images && images.items.length > 0 ? (
        <View style={styles.items}>
          {images.items.map((item) => (
            <View key={item.url} style={styles.item}>
              <Image
                source={{ uri: baseUrl + item.url }}
                style={styles.itemImage}
                resizeMode="contain"
              />
              <Text style={styles.itemLabel} numberOfLines={1}>
                {item.label}
              </Text>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

/** 챗봇 답변에 붙는 썸네일: 스타일당 서로 다른 코디(full_shot) 랜덤 3장 — 탭하면 확대 보기 */
export function StyleThumb({ imageKey, label }: { imageKey: string; label: string }) {
  const { width: screenWidth, height: screenHeight } = useWindowDimensions();
  const { images, baseUrl } = useStyleImages(imageKey, 3);
  const [selected, setSelected] = useState<StyleImages | null>(null);
  if (images.length === 0) return null;

  // 말풍선 내부 폭(화면 90% - 바깥 패딩/프로필/내부 여백) 안에 3장이 여유 있게 들어가도록 계산
  const thumbSize = Math.max(60, Math.min(76, Math.floor((screenWidth - 156) / 3)));
  const previewSize = Math.min(screenWidth - 32, screenHeight * 0.58, 420);

  return (
    <View style={styles.thumbGroup}>
      <View style={styles.thumbRow}>
        {images.map((img) => (
          <Pressable
            key={img.url}
            onPress={() => setSelected(img)}
            accessibilityRole="button"
            accessibilityLabel={`${label} 이미지 확대 보기`}
          >
            <Image
              source={{ uri: baseUrl + img.url }}
              style={[styles.thumb, { width: thumbSize, height: thumbSize }]}
              resizeMode="contain"
              accessibilityLabel={label}
            />
          </Pressable>
        ))}
      </View>
      <Text style={styles.thumbLabel} numberOfLines={1}>
        {label}
      </Text>

      <Modal
        visible={selected !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setSelected(null)}
      >
        <Pressable style={styles.lightboxBackdrop} onPress={() => setSelected(null)}>
          <Pressable style={styles.lightboxCard} onPress={() => {}}>
            <View style={styles.lightboxHeader}>
              <Text style={styles.lightboxTitle}>{label}</Text>
              <Pressable
                style={styles.lightboxCloseBtn}
                onPress={() => setSelected(null)}
                hitSlop={10}
                accessibilityLabel="확대 이미지 닫기"
              >
                <Ionicons name="close" size={22} color="#FFFFFF" />
              </Pressable>
            </View>

            {selected ? (
              <Image
                source={{ uri: baseUrl + selected.url }}
                style={[styles.lightboxImage, { width: previewSize, height: previewSize }]}
                resizeMode="contain"
              />
            ) : null}

            {selected && selected.items.length > 0 ? (
              <View style={[styles.lightboxItems, { width: previewSize }]}>
                {selected.items.map((item) => (
                  <View key={item.url} style={styles.lightboxItem}>
                    <Image
                      source={{ uri: baseUrl + item.url }}
                      style={styles.lightboxItemImg}
                      resizeMode="contain"
                    />
                    <Text style={styles.lightboxItemLabel} numberOfLines={1}>
                      {item.label}
                    </Text>
                  </View>
                ))}
              </View>
            ) : null}
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  items: { flexDirection: 'row', gap: 8, paddingHorizontal: 12, paddingVertical: 10, backgroundColor: '#F2F2F7' },
  item: { flex: 1, maxWidth: 76 },
  itemImage: { width: '100%', aspectRatio: 1, borderRadius: radius.xs, backgroundColor: '#E5E5EA' },
  itemLabel: { fontSize: 11, color: '#6E6E73', textAlign: 'center', marginTop: 4, fontWeight: '500' },
  thumbGroup: { alignSelf: 'flex-start', maxWidth: '100%' },
  thumbRow: { flexDirection: 'row', gap: 6, flexWrap: 'nowrap' },
  thumb: { borderRadius: radius.sm, backgroundColor: '#E5E7EB' },
  thumbLabel: { fontSize: 11, color: '#6E6E73', textAlign: 'center', marginTop: 4, fontWeight: '500' },
  lightboxBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.86)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
  },
  lightboxCard: {
    alignItems: 'center',
  },
  lightboxHeader: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  lightboxTitle: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  lightboxCloseBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  lightboxImage: {
    borderRadius: radius.md,
    backgroundColor: '#1C1C1E',
  },
  lightboxItems: {
    marginTop: 12,
    flexDirection: 'row',
    gap: 8,
    padding: 10,
    borderRadius: radius.sm,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
  },
  lightboxItem: {
    flex: 1,
    alignItems: 'center',
  },
  lightboxItemImg: {
    width: '100%',
    aspectRatio: 1,
    borderRadius: radius.xs,
    backgroundColor: '#FFFFFF',
  },
  lightboxItemLabel: {
    marginTop: 4,
    fontSize: 10.5,
    fontWeight: '600',
    color: '#E5E7EB',
    textAlign: 'center',
  },
  wrapper: {
    width: '100%',
    backgroundColor: '#1C1C1E',
    overflow: 'hidden',
    position: 'relative',
    justifyContent: 'center',
    alignItems: 'center',
  },
  wrapperPhoto: {
    backgroundColor: '#F2F2F7',
  },
  image: {
    width: '100%',
    height: '100%',
  },
  editorialPlaceholder: {
    flex: 1,
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
    backgroundColor: '#1C1C1E',
  },
  hairline: {
    width: 24,
    height: 1,
    backgroundColor: '#48484A',
    marginBottom: 14,
  },
  placeholderEyebrow: {
    marginTop: 10,
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 1.6,
    color: '#AEAEB2',
  },
  placeholderLabel: {
    marginTop: 4,
    fontSize: 18,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: -0.3,
  },
  placeholderSub: {
    marginTop: 6,
    fontSize: 11,
    fontWeight: '500',
    color: '#8E8E93',
  },
  rankBadge: {
    position: 'absolute',
    top: 12,
    left: 12,
    backgroundColor: 'rgba(28, 28, 30, 0.78)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.full,
  },
  rankText: {
    color: '#FFFFFF',
    fontSize: 11.5,
    fontWeight: '700',
  },
});
