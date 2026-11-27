import Ionicons from '@expo/vector-icons/Ionicons';
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { availabilityBadge, formatINR, freshnessLabel, propertyTypeLabel } from '@/lib/format';
import { colors, radius, shadows, spacing } from '@/lib/theme';
import type { ListingFeedItem } from '@/lib/types';
import { PhotoCarousel } from './PhotoCarousel';
import { PhotoViewer } from './PhotoViewer';
import { SaveButton } from './SaveButton';

export function ListingCard({
  listing,
  onPress,
  onToggled,
  compact = false,
}: {
  listing: ListingFeedItem;
  onPress: () => void;
  onToggled?: (saved: boolean) => void;
  /** Grid tile for the two-column browse feed: smaller type, whole photo visible. */
  compact?: boolean;
}) {
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${listing.title}, ${formatINR(listing.expected_rent)}`}
      onPress={onPress}
      style={({ pressed }) => [styles.card, compact && styles.cardCompact, pressed && styles.pressed]}
    >
      <View style={styles.photoWrap}>
        <PhotoCarousel
          paths={listing.photo_paths ?? []}
          height={compact ? 118 : 200}
          contentFit={compact ? 'contain' : 'cover'}
          onPressPhoto={(index) => setViewerIndex(index)}
        />
        <View style={[styles.typeChip, compact && styles.typeChipCompact]}>
          <Text style={[styles.typeText, compact && styles.typeTextCompact]}>
            {propertyTypeLabel(listing.property_type)}
          </Text>
        </View>
        <View style={[styles.saveWrap, compact && styles.saveWrapCompact]} onStartShouldSetResponder={() => true}>
          <SaveButton listingId={listing.id} onToggled={onToggled} size={compact ? 17 : 22} />
        </View>
        {compact ? null : (
          <View style={styles.availabilityChip}>
            <Ionicons name="key-outline" size={11} color={colors.emeraldDark} />
            <Text style={styles.availabilityText}>{availabilityBadge(listing)}</Text>
          </View>
        )}
      </View>

      <View style={[styles.body, compact && styles.bodyCompact]}>
        <View style={styles.titleRow}>
          <Text style={[styles.title, compact && styles.titleCompact]} numberOfLines={compact ? 2 : 1}>
            {listing.title}
          </Text>
          {compact ? null : <Text style={styles.freshness}>{freshnessLabel(listing.created_at)}</Text>}
        </View>

        <View style={[styles.priceRow, compact && styles.priceRowCompact]}>
          <Text style={[styles.rent, compact && styles.rentCompact]}>
            {formatINR(listing.expected_rent)}
            <Text style={styles.perMonth}> /mo</Text>
          </Text>
          {compact ? null : <Text style={styles.deposit}>Deposit {formatINR(listing.deposit)}</Text>}
        </View>

        <View style={[styles.landmarkRow, compact && styles.landmarkRowCompact]}>
          <Ionicons name="location-outline" size={compact ? 12 : 16} color={colors.emerald} />
          <Text style={[styles.landmark, compact && styles.landmarkCompact]} numberOfLines={compact ? 1 : 2}>
            {listing.approx_landmark}
          </Text>
        </View>

        {compact ? (
          <View style={styles.compactAvailability}>
            <Text style={styles.compactAvailabilityText} numberOfLines={1}>
              {availabilityBadge(listing)}
            </Text>
          </View>
        ) : null}

        {!compact && listing.notes ? (
          <Text style={styles.notes} numberOfLines={2}>
            {listing.notes}
          </Text>
        ) : null}

        {compact ? null : (
          <View style={styles.footer}>
            <Ionicons name="lock-closed-outline" size={13} color={colors.slateMedium} />
            <Text style={styles.footerText}>Exact pin &amp; owner number unlock after verification</Text>
          </View>
        )}
      </View>

      <PhotoViewer
        paths={listing.photo_paths ?? []}
        initialIndex={viewerIndex ?? 0}
        visible={viewerIndex !== null}
        onClose={() => setViewerIndex(null)}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    overflow: 'hidden',
    marginHorizontal: spacing.lg,
    marginBottom: spacing.lg,
    ...shadows.card,
  },
  cardCompact: {
    flex: 1,
    marginHorizontal: 0,
    marginBottom: 0,
    borderRadius: radius.md,
  },
  pressed: { opacity: 0.96, transform: [{ scale: 0.995 }] },
  photoWrap: { position: 'relative' },
  typeChip: {
    position: 'absolute',
    top: spacing.md,
    left: spacing.md,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(4, 120, 87, 0.94)',
  },
  typeChipCompact: { top: 6, left: 6, paddingHorizontal: 7, paddingVertical: 3 },
  typeText: { color: '#FFFFFF', fontSize: 11, fontWeight: '700', letterSpacing: 0.3 },
  typeTextCompact: { fontSize: 9 },
  availabilityChip: {
    position: 'absolute',
    left: 10,
    bottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(209,250,229,0.95)',
  },
  availabilityText: { fontSize: 10, fontWeight: '700', color: colors.emeraldDark },
  saveWrap: { position: 'absolute', top: spacing.md, right: spacing.md },
  saveWrapCompact: { top: 4, right: 4 },
  body: { padding: spacing.lg },
  bodyCompact: { padding: spacing.sm },
  titleRow: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: spacing.sm },
  title: { flex: 1, fontSize: 17, fontWeight: '700', color: colors.slateDark },
  titleCompact: { fontSize: 12.5, lineHeight: 16 },
  freshness: {
    fontSize: 10,
    color: colors.emeraldDark,
    backgroundColor: colors.emeraldLight,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: radius.pill,
    overflow: 'hidden',
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginTop: spacing.md,
    gap: spacing.sm,
  },
  priceRowCompact: { marginTop: 4 },
  rent: { fontSize: 20, fontWeight: '800', color: colors.emeraldDark },
  rentCompact: { fontSize: 14 },
  perMonth: { fontSize: 12, fontWeight: '500', color: colors.slateMedium },
  deposit: { fontSize: 12, color: colors.slateMedium },
  landmarkRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 6, marginTop: spacing.md },
  landmarkRowCompact: { marginTop: 4, gap: 4 },
  landmark: { flex: 1, fontSize: 13, lineHeight: 18, color: colors.slate, fontWeight: '500' },
  landmarkCompact: { fontSize: 10.5, lineHeight: 14 },
  compactAvailability: { marginTop: 5, alignSelf: 'flex-start' },
  compactAvailabilityText: { fontSize: 9, fontWeight: '700', color: colors.emeraldDark },
  notes: { fontSize: 12, lineHeight: 17, color: colors.slateMedium, marginTop: spacing.sm },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: spacing.md,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.background,
  },
  footerText: { flex: 1, fontSize: 10, color: colors.slateMedium },
});
