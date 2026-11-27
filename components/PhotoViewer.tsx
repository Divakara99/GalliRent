import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import React, { useState } from 'react';
import {
  FlatList,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type LayoutChangeEvent,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { listingPhotoUrl } from '@/lib/media';

/**
 * Full-screen photo viewer. Images are shown with `contentFit="contain"` so the
 * complete, uncropped photo is visible — the card thumbnail uses `cover`.
 */
export function PhotoViewer({
  paths,
  initialIndex = 0,
  visible,
  onClose,
}: {
  paths: string[];
  initialIndex?: number;
  visible: boolean;
  onClose: () => void;
}) {
  const { width } = useWindowDimensions();
  const [index, setIndex] = useState(initialIndex);
  const [measuredWidth, setMeasuredWidth] = useState(width);

  const onLayout = (event: LayoutChangeEvent) => {
    const next = event.nativeEvent.layout.width;
    if (next > 0) setMeasuredWidth(next);
  };

  return (
    <Modal visible={visible} animationType="fade" transparent={false} onRequestClose={onClose} statusBarTranslucent>
      <View style={styles.root}>
        <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
          <View style={styles.header}>
            <Text style={styles.counter}>
              {paths.length === 0 ? '' : `${Math.min(index + 1, paths.length)} / ${paths.length}`}
            </Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Close photos" onPress={onClose} style={styles.close}>
              <Ionicons name="close" size={24} color="#FFFFFF" />
            </Pressable>
          </View>

          <View style={styles.body} onLayout={onLayout}>
            <FlatList
              data={paths}
              horizontal
              pagingEnabled
              showsHorizontalScrollIndicator={false}
              initialScrollIndex={Math.min(Math.max(initialIndex, 0), Math.max(paths.length - 1, 0))}
              getItemLayout={(_, itemIndex) => ({
                length: measuredWidth,
                offset: measuredWidth * itemIndex,
                index: itemIndex,
              })}
              keyExtractor={(item, itemIndex) => `${item}-full-${itemIndex}`}
              onMomentumScrollEnd={(event) => {
                const next = Math.round(event.nativeEvent.contentOffset.x / Math.max(measuredWidth, 1));
                setIndex(Math.min(Math.max(next, 0), Math.max(paths.length - 1, 0)));
              }}
              renderItem={({ item }) => (
                <View style={[styles.slide, { width: measuredWidth }]}>
                  <Image
                    source={{ uri: listingPhotoUrl(item) }}
                    style={styles.image}
                    contentFit="contain"
                    transition={120}
                    cachePolicy="memory-disk"
                  />
                </View>
              )}
            />
          </View>

          <Text style={styles.hint}>Swipe to see every photo</Text>
        </SafeAreaView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#0B1220' },
  safe: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  counter: { color: '#E2E8F0', fontSize: 13, fontWeight: '600' },
  close: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.12)',
  },
  body: { flex: 1 },
  slide: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  image: { width: '100%', height: '100%' },
  hint: { color: '#94A3B8', fontSize: 12, textAlign: 'center', paddingVertical: 10 },
});
