import React, { useState } from 'react';
import {
  Modal,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { colors, radii, spacing, typography } from '../theme';
import {
  ErrorLogEntry,
  ReworkActivityType,
  ReworkAssessmentMode,
  ReworkReasonCategory,
} from '../types';
import { AlertCircleIcon, CheckIcon, CloseIcon, PlayIcon, RefreshIcon } from './Icons';

const REASON_OPTIONS: ReworkReasonCategory[] = [
  'Concept misunderstanding',
  'Wrong equation or assumption',
  'Diagram interpretation',
  'Signs or directions',
  'Units',
  'Algebra or arithmetic',
  'Other or unsure',
];

interface ErrorLogModalProps {
  visible: boolean;
  errorLog: ErrorLogEntry[];
  completedHistory: ErrorLogEntry[];
  onClose: () => void;
  onOpenReworkItem: (entry: ErrorLogEntry) => void;
  onOpenExplanationOrVideo?: (entry: ErrorLogEntry) => void;
  onOpenGuidedRetry?: (entry: ErrorLogEntry) => void;
  onOpenFreshRetry?: (entry: ErrorLogEntry) => void;
  onSetSelfReportedReason?: (itemId: string, reason: ReworkReasonCategory) => void;
  onReworkAll: () => void;
}

function getActivityLabel(entry: ErrorLogEntry): string {
  const act: ReworkActivityType =
    entry.activityType ||
    (entry.itemType === 'flashcard'
      ? 'flashcard'
      : entry.itemType === 'situation'
      ? 'problem_set'
      : 'guided_problem');
  switch (act) {
    case 'guided_problem':
      return 'Guided problem';
    case 'formula_recall':
      return 'Formula recall';
    case 'problem_set':
      return 'Problem set';
    case 'flashcard':
      return 'Flashcard';
  }
}

function getAssessmentMode(entry: ErrorLogEntry): ReworkAssessmentMode {
  if (entry.assessmentMode) return entry.assessmentMode;
  if (entry.itemType === 'flashcard' || entry.activityType === 'flashcard') return 'flashcard';
  if (entry.activityType === 'formula_recall') return 'self_assessed';
  return 'checked';
}

function getCounterBadgeAndStatus(entry: ErrorLogEntry, isCompletedTab: boolean): {
  badge: string;
  statusLine: string;
} {
  const days = entry.correctUnassistedDates.length;
  const mode = getAssessmentMode(entry);

  if (mode === 'flashcard') {
    return {
      badge: `Successful recall: ${days}/2 days · self-assessed`,
      statusLine:
        isCompletedTab || days >= 2
          ? 'Completed: self-assessed recall recorded on two separate days.'
          : days === 1
          ? 'First self-assessed recall completed. Try again another day.'
          : 'No successful self-assessed recall recorded.',
    };
  }

  if (mode === 'self_assessed') {
    return {
      badge: `Self-assessed: ${days}/2 days`,
      statusLine:
        isCompletedTab || days >= 2
          ? 'Completed: self-assessed recall recorded on two separate days.'
          : days === 1
          ? 'First self-assessed completion recorded. Try again another day.'
          : 'No unassisted self-check recorded.',
    };
  }

  return {
    badge: `Independent solves: ${days}/2 days`,
    statusLine:
      isCompletedTab || days >= 2
        ? 'Review completed across two separate days.'
        : days === 1
        ? 'First independent solve completed. Try again another day.'
        : 'No independent solve recorded.',
  };
}

export const ErrorLogModal: React.FC<ErrorLogModalProps> = ({
  visible,
  errorLog,
  completedHistory,
  onClose,
  onOpenReworkItem,
  onOpenExplanationOrVideo,
  onOpenGuidedRetry,
  onOpenFreshRetry,
  onSetSelfReportedReason,
  onReworkAll,
}) => {
  const [viewTab, setViewTab] = useState<'active' | 'history'>('active');

  if (!visible) return null;

  const activeList = viewTab === 'active' ? errorLog : completedHistory;

  const groupedByCluster = activeList.reduce<Record<string, ErrorLogEntry[]>>(
    (acc, item) => {
      if (!acc[item.cluster]) acc[item.cluster] = [];
      acc[item.cluster].push(item);
      return acc;
    },
    {}
  );

  const clusterKeys = Object.keys(groupedByCluster);

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
      onRequestClose={onClose}
    >
      <SafeAreaView style={styles.safeContainer}>
        {/* Top Navbar */}
        <View style={styles.navbar}>
          <Text style={styles.navTitle}>Rework &amp; Review</Text>
          <TouchableOpacity
            style={styles.closeBtn}
            onPress={onClose}
            accessibilityLabel="Close rework list"
          >
            <CloseIcon color={colors.ink} size={18} strokeWidth={2.5} />
          </TouchableOpacity>
        </View>

        {/* Active vs Completed History Tabs */}
        <View style={styles.tabRow}>
          <Pressable
            style={[styles.tabPill, viewTab === 'active' && styles.tabPillActive]}
            onPress={() => setViewTab('active')}
          >
            <Text style={[styles.tabPillText, viewTab === 'active' && styles.tabPillTextActive]}>
              Active Rework ({errorLog.length})
            </Text>
          </Pressable>
          <Pressable
            style={[styles.tabPill, viewTab === 'history' && styles.tabPillActive]}
            onPress={() => setViewTab('history')}
          >
            <Text style={[styles.tabPillText, viewTab === 'history' && styles.tabPillTextActive]}>
              Completed History ({completedHistory.length})
            </Text>
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          {/* Explanation Card */}
          <View style={styles.headerInfoCard}>
            <View style={styles.headerIconCircle}>
              <AlertCircleIcon color={colors.roseText} size={20} />
            </View>
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={styles.headerCountTitle}>
                {viewTab === 'active'
                  ? `${errorLog.length} item${errorLog.length === 1 ? '' : 's'} to rework`
                  : `${completedHistory.length} completed review${completedHistory.length === 1 ? '' : 's'}`}
              </Text>
              <Text style={styles.headerRuleText}>
                Solve correctly without hints or revealed solutions on two different days to complete this review.
              </Text>
              <Text style={styles.headerSubRuleText}>
                Completing two review days fulfills the revisit check (not proof of mastery). Self-assessed flashcards are tracked separately from verified problems.
              </Text>
            </View>
          </View>

          {viewTab === 'active' && errorLog.length > 0 && (
            <TouchableOpacity style={styles.reworkAllBtn} activeOpacity={0.85} onPress={onReworkAll}>
              <RefreshIcon color="#FFFFFF" size={16} />
              <Text style={styles.reworkAllBtnText}>Rework all ({errorLog.length})</Text>
            </TouchableOpacity>
          )}

          {activeList.length === 0 ? (
            <View style={styles.emptyCard}>
              <View style={styles.emptyCheckCircle}>
                <CheckIcon color="#FFFFFF" size={24} strokeWidth={3} />
              </View>
              <Text style={styles.emptyTitle}>
                {viewTab === 'active' ? 'No items in Rework' : 'No completed reviews yet'}
              </Text>
              <Text style={styles.emptySubtitle}>
                {viewTab === 'active'
                  ? 'Items appear here when you miss a checked step, solve with hints, mark a problem Needs review, or rate a card Again / Hard.'
                  : 'Once you complete an item across two different days, its preserved history will appear here.'}
              </Text>
            </View>
          ) : (
            clusterKeys.map((clusterKey) => {
              const items = groupedByCluster[clusterKey];
              return (
                <View key={clusterKey} style={styles.clusterGroup}>
                  <View style={styles.clusterGroupHeader}>
                    <View style={styles.clusterBadge}>
                      <Text style={styles.clusterBadgeText}>{clusterKey}</Text>
                    </View>
                    <Text style={styles.clusterCountText}>
                      {items.length} item{items.length > 1 ? 's' : ''}
                    </Text>
                  </View>

                  {items.map((entry) => {
                    const activityLabel = getActivityLabel(entry);
                    const isFlashcard = activityLabel === 'Flashcard';
                    const { badge, statusLine } = getCounterBadgeAndStatus(
                      entry,
                      viewTab === 'history'
                    );

                    return (
                      <Pressable
                        key={entry.id}
                        style={({ pressed }) => [
                          styles.errorItemCard,
                          pressed && { opacity: 0.88 },
                        ]}
                        onPress={() => onOpenReworkItem(entry)}
                        accessibilityRole="button"
                        accessibilityLabel={`${activityLabel}: ${entry.title}`}
                      >
                        <View style={styles.itemTopRow}>
                          <View style={styles.itemTypeBadge}>
                            <Text style={styles.itemTypeBadgeText}>{activityLabel}</Text>
                          </View>
                          <View
                            style={[
                              styles.streakBadge,
                              viewTab === 'history' && { backgroundColor: '#DCFCE7' },
                            ]}
                          >
                            <Text
                              style={[
                                styles.streakBadgeText,
                                viewTab === 'history' && { color: '#15803D' },
                              ]}
                            >
                              {badge}
                            </Text>
                          </View>
                        </View>

                        <Text style={styles.itemTitle}>{entry.title}</Text>
                        <Text style={styles.statusCopy}>{statusLine}</Text>

                        <View style={styles.mistakeBox}>
                          <Text style={styles.mistakeLabel}>Review reason</Text>
                          {entry.selfReportedReason ? (
                            <Text style={styles.mistakeText}>
                              Student reason: {entry.selfReportedReason}
                            </Text>
                          ) : (
                            <Text style={styles.mistakeText}>
                              {entry.mistakeType || 'Marked for review'}
                            </Text>
                          )}
                          {entry.autoDetectedPattern ? (
                            <Text style={[styles.mistakeText, { color: colors.muted, fontSize: 12 }]}>
                              Detected pattern: {entry.autoDetectedPattern}
                            </Text>
                          ) : null}

                          {viewTab === 'active' && onSetSelfReportedReason && (
                            <View style={styles.reasonChipsWrap}>
                              {REASON_OPTIONS.map((r) => {
                                const selected = entry.selfReportedReason === r;
                                return (
                                  <Pressable
                                    key={r}
                                    style={[
                                      styles.reasonChip,
                                      selected && styles.reasonChipSelected,
                                    ]}
                                    onPress={() => onSetSelfReportedReason(entry.itemId, r)}
                                  >
                                    <Text
                                      style={[
                                        styles.reasonChipText,
                                        selected && styles.reasonChipTextSelected,
                                      ]}
                                    >
                                      {r}
                                    </Text>
                                  </Pressable>
                                );
                              })}
                            </View>
                          )}
                        </View>

                        <View style={styles.itemSupportActions}>
                          {onOpenExplanationOrVideo && (
                            <Pressable
                              style={styles.supportPill}
                              onPress={() => onOpenExplanationOrVideo(entry)}
                            >
                              <PlayIcon color={colors.roseText} size={12} />
                              <Text style={styles.supportPillText}>Explanation / Video</Text>
                            </Pressable>
                          )}
                          {!isFlashcard && onOpenGuidedRetry && (
                            <Pressable
                              style={styles.supportPill}
                              onPress={() => onOpenGuidedRetry(entry)}
                            >
                              <Text style={styles.supportPillText}>Guided practice</Text>
                            </Pressable>
                          )}
                          {!isFlashcard && entry.relatedFreshId && onOpenFreshRetry && (
                            <Pressable
                              style={styles.supportPill}
                              onPress={() => onOpenFreshRetry(entry)}
                            >
                              <Text style={styles.supportPillText}>Fresh retry</Text>
                            </Pressable>
                          )}
                        </View>

                        <View style={styles.itemActionFooter}>
                          <Text style={styles.datesLine}>
                            {entry.correctUnassistedDates.length > 0
                              ? `Dates: ${entry.correctUnassistedDates.join(', ')}`
                              : 'Not yet cleared today'}
                          </Text>
                          <View style={styles.ctaPill}>
                            <Text style={styles.ctaPillText}>
                              {isFlashcard ? 'Review card' : 'Practice again'}
                            </Text>
                          </View>
                        </View>
                      </Pressable>
                    );
                  })}
                </View>
              );
            })
          )}
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  safeContainer: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  navbar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.screenPaddingHorizontal,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.pinkLine,
    backgroundColor: colors.surface,
  },
  navTitle: {
    fontSize: 17,
    fontFamily: typography.fontFamily.bold,
    color: colors.ink,
  },
  closeBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.pinkLine,
  },
  tabRow: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: spacing.screenPaddingHorizontal,
    paddingVertical: 10,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.pinkSoft,
  },
  tabPill: {
    flex: 1,
    minHeight: 40,
    borderRadius: 12,
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabPillActive: {
    backgroundColor: colors.pinkSoft,
    borderColor: colors.rose,
  },
  tabPillText: {
    fontSize: 13,
    fontFamily: typography.fontFamily.medium,
    color: colors.muted,
  },
  tabPillTextActive: {
    fontFamily: typography.fontFamily.bold,
    color: colors.roseText,
  },
  scrollContent: {
    width: '100%',
    maxWidth: 780,
    alignSelf: 'center',
    padding: spacing.screenPaddingHorizontal,
    gap: 14,
    paddingBottom: 32,
  },
  headerInfoCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: colors.surface,
    padding: 14,
    borderRadius: radii.cardSmall,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    gap: 12,
  },
  headerIconCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.pinkSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerCountTitle: {
    fontSize: 15,
    fontFamily: typography.fontFamily.bold,
    color: colors.ink,
  },
  headerRuleText: {
    fontSize: 13,
    fontFamily: typography.fontFamily.regular,
    color: colors.ink,
    lineHeight: 19,
  },
  headerSubRuleText: {
    fontSize: 12,
    fontFamily: typography.fontFamily.regular,
    color: colors.muted,
    lineHeight: 17,
  },
  reworkAllBtn: {
    backgroundColor: colors.rose,
    borderRadius: radii.button,
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  reworkAllBtnText: {
    color: '#FFFFFF',
    fontFamily: typography.fontFamily.bold,
    fontSize: 14,
  },
  emptyCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.card,
    padding: 28,
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    marginTop: 12,
  },
  emptyCheckCircle: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: '#10B981',
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: {
    fontSize: 17,
    fontFamily: typography.fontFamily.bold,
    color: colors.ink,
  },
  emptySubtitle: {
    fontSize: 13.5,
    fontFamily: typography.fontFamily.regular,
    color: colors.muted,
    textAlign: 'center',
    lineHeight: 20,
  },
  clusterGroup: {
    gap: 10,
  },
  clusterGroupHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  clusterBadge: {
    backgroundColor: colors.pinkSoft,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  clusterBadgeText: {
    fontSize: 12.5,
    fontFamily: typography.fontFamily.bold,
    color: colors.roseText,
  },
  clusterCountText: {
    fontSize: 12.5,
    fontFamily: typography.fontFamily.medium,
    color: colors.muted,
  },
  errorItemCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.cardSmall,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    padding: 14,
    gap: 8,
  },
  itemTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  itemTypeBadge: {
    backgroundColor: colors.blueSoft,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  itemTypeBadgeText: {
    fontSize: 11,
    fontFamily: typography.fontFamily.bold,
    color: colors.blue,
  },
  streakBadge: {
    backgroundColor: colors.pinkSoft,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 6,
  },
  streakBadgeText: {
    fontSize: 11.5,
    fontFamily: typography.fontFamily.bold,
    color: colors.roseText,
  },
  itemTitle: {
    fontSize: 15,
    fontFamily: typography.fontFamily.bold,
    color: colors.ink,
    lineHeight: 21,
  },
  statusCopy: {
    fontSize: 12.5,
    fontFamily: typography.fontFamily.medium,
    color: colors.muted,
  },
  mistakeBox: {
    backgroundColor: colors.bg,
    borderRadius: 10,
    padding: 10,
    gap: 3,
  },
  mistakeLabel: {
    fontSize: 11,
    fontFamily: typography.fontFamily.bold,
    color: colors.roseText,
  },
  mistakeText: {
    fontSize: 13,
    fontFamily: typography.fontFamily.regular,
    color: colors.ink,
  },
  itemActionFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginTop: 2,
  },
  datesLine: {
    flex: 1,
    fontSize: 11.5,
    fontFamily: typography.fontFamily.regular,
    color: colors.muted,
  },
  ctaPill: {
    backgroundColor: colors.rose,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    minHeight: 36,
    justifyContent: 'center',
  },
  ctaPillText: {
    fontSize: 12.5,
    fontFamily: typography.fontFamily.bold,
    color: '#FFFFFF',
  },
  reasonChipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 5,
    marginTop: 6,
  },
  reasonChip: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  reasonChipSelected: {
    backgroundColor: colors.rose,
    borderColor: colors.rose,
  },
  reasonChipText: {
    fontSize: 10.5,
    fontFamily: typography.fontFamily.medium,
    color: colors.ink,
  },
  reasonChipTextSelected: {
    color: '#FFFFFF',
  },
  itemSupportActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  supportPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.pinkSoft,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  supportPillText: {
    fontSize: 11.5,
    fontFamily: typography.fontFamily.bold,
    color: colors.roseText,
  },
});
