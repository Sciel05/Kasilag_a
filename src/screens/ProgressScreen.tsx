import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Modal,
  TextInput,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { TabScreenProps } from '../navigation/types';
import { colors, typography, radii, spacing } from '../theme';
import { useProgress } from '../hooks/useProgress';
import { StudySession } from '../types';
import { CloseIcon, EditIcon, TrashIcon } from '../components/Icons';

export const ProgressScreen: React.FC<TabScreenProps<'Progress'>> = () => {
  const insets = useSafeAreaInsets();
  const {
    metrics,
    weeklySummary,
    sessions,
    reviewStats,
    updateWeeklyGoal,
    updateSession,
    deleteSession,
  } = useProgress();

  const [showGoalModal, setShowGoalModal] = useState(false);
  const [goalInput, setGoalInput] = useState(String(weeklySummary.weeklyGoalHours));

  const [editingSession, setEditingSession] = useState<StudySession | null>(null);
  const [editMinutes, setEditMinutes] = useState('');
  const [editCourseName, setEditCourseName] = useState('');
  const [editNote, setEditNote] = useState('');

  const unassistedPct = metrics?.unassistedAccuracyPct ?? 78;
  const insightText =
    metrics?.learningInsight ??
    'Your method on torque and power relations is solid. Most errors occur in polar moment of inertia (confusing diameter formulas π/32 with radius formulas π/2).';
  const courses = metrics?.courseReadiness ?? [];
  const formulaMastery = metrics?.formulaMastery ?? { recall: 24, choose: 18, apply: 12 };
  const topMistake = metrics?.topMistake ?? {
    label: 'Used π/16 instead of π/32 for polar moment of inertia',
    details: 'Detected in 3 recent shaft torsion attempts',
    count: 3,
  };

  const weeklyHours = Math.round((weeklySummary.totalMinutesThisWeek / 60) * 10) / 10;
  const weeklyGoalPct = Math.min(
    100,
    Math.round((weeklyHours / Math.max(0.5, weeklySummary.weeklyGoalHours)) * 100)
  );
  const maxDayMinutes = Math.max(
    30,
    ...weeklySummary.weekDays.map((d) => d.minutes)
  );

  const handleSaveGoal = () => {
    const parsed = parseFloat(goalInput);
    if (Number.isFinite(parsed) && parsed > 0) {
      updateWeeklyGoal(parsed);
      setShowGoalModal(false);
    }
  };

  const handleOpenEditSession = (sess: StudySession) => {
    setEditingSession(sess);
    setEditMinutes(String(sess.durationMinutes));
    setEditCourseName(sess.courseName);
    setEditNote(sess.note || '');
  };

  const handleSaveEditSession = () => {
    if (!editingSession) return;
    const mins = parseInt(editMinutes, 10);
    if (!Number.isFinite(mins) || mins <= 0) return;
    updateSession(editingSession.id, {
      durationMinutes: mins,
      courseName: editCourseName.trim() || editingSession.courseName,
      note: editNote.trim() || undefined,
    });
    setEditingSession(null);
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top + 12 }]}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Progress</Text>
          <Text style={styles.headerSub}>
            Descriptive learning evidence (not yet mapped to an official board exam syllabus)
          </Text>
        </View>

        {/* Headline Ring Card */}
        <View style={styles.headlineCard}>
          <View style={styles.ringContainer}>
            <View style={styles.ringOuter}>
              <Text style={styles.ringValue}>
                {metrics?.firstAttemptIndependentPct ?? unassistedPct}%
              </Text>
            </View>
          </View>
          <View style={styles.headlineTextWrap}>
            <Text style={styles.headlineTitle}>First-attempt independent accuracy</Text>
            <Text style={styles.headlineDesc}>
              {metrics?.firstAttemptCorrect ?? 0} of {metrics?.firstAttemptTotal ?? 0} first attempts solved cleanly without hints, reveals, or video help
            </Text>
          </View>
        </View>

        {/* Descriptive Evidence Summary */}
        <View style={styles.insightCard}>
          <Text style={styles.insightTag}>EVIDENCE SUMMARY</Text>
          <Text style={styles.insightText}>{insightText}</Text>
        </View>

        {/* Study Hours & Weekly Goal */}
        <View style={styles.section}>
          <View style={styles.sectionRow}>
            <Text style={styles.sectionHeading}>Study hours (Mon–Sun)</Text>
            <TouchableOpacity
              style={styles.goalEditPill}
              onPress={() => {
                setGoalInput(String(weeklySummary.weeklyGoalHours));
                setShowGoalModal(true);
              }}
            >
              <Text style={styles.goalEditPillText}>
                Goal: {weeklySummary.weeklyGoalHours}h
              </Text>
            </TouchableOpacity>
          </View>

          <View style={styles.cardContainer}>
            <View style={styles.hoursHeaderRow}>
              <View>
                <Text style={styles.hoursBigValue}>{weeklyHours} hrs</Text>
                <Text style={styles.hoursSubText}>
                  {weeklySummary.todayMinutes} min focused today · {weeklyGoalPct}% of weekly goal
                </Text>
              </View>
            </View>

            <View style={styles.progressBarBg}>
              <View
                style={[
                  styles.progressBarFill,
                  { width: `${weeklyGoalPct}%`, backgroundColor: colors.rose },
                ]}
              />
            </View>

            {/* 7-day chart */}
            <View style={styles.chartRow}>
              {weeklySummary.weekDays.map((day) => {
                const barHeight =
                  day.minutes > 0
                    ? Math.max(8, Math.round((day.minutes / maxDayMinutes) * 60))
                    : 3;
                return (
                  <View key={day.date} style={styles.chartCol}>
                    <Text style={styles.chartMinText}>
                      {day.minutes > 0 ? `${day.minutes}m` : ''}
                    </Text>
                    <View style={styles.chartBarWrap}>
                      <View
                        style={[
                          styles.chartBar,
                          {
                            height: barHeight,
                            backgroundColor:
                              day.minutes > 0 ? colors.blue : colors.pinkTrack,
                          },
                        ]}
                      />
                    </View>
                    <Text style={styles.chartDayLabel}>{day.label}</Text>
                  </View>
                );
              })}
            </View>

            {/* Time per class */}
            {weeklySummary.perCourse.length > 0 && (
              <View style={styles.perCourseWrap}>
                <Text style={styles.subLabel}>Time per class</Text>
                {weeklySummary.perCourse.map((pc) => {
                  const pct = Math.min(
                    100,
                    Math.round(
                      (pc.minutes / Math.max(1, weeklySummary.totalMinutesThisWeek)) * 100
                    )
                  );
                  return (
                    <View key={pc.courseId} style={styles.courseProgressRow}>
                      <View style={styles.courseProgressHeader}>
                        <Text style={styles.courseProgressName} numberOfLines={1}>
                          {pc.courseName}
                        </Text>
                        <Text style={styles.courseProgressPct}>
                          {Math.round((pc.minutes / 60) * 10) / 10}h ({pc.minutes}m)
                        </Text>
                      </View>
                      <View style={styles.progressBarBg}>
                        <View
                          style={[
                            styles.progressBarFill,
                            { width: `${pct}%`, backgroundColor: colors.rose },
                          ]}
                        />
                      </View>
                    </View>
                  );
                })}
              </View>
            )}
          </View>
        </View>

        {/* Flashcard Reviews */}
        <View style={styles.section}>
          <Text style={styles.sectionHeading}>Flashcard reviews</Text>
          <View style={styles.formulaLevelsRow}>
            <View style={styles.levelCard}>
              <Text style={styles.levelTitle}>Today</Text>
              <Text style={styles.levelCount}>{reviewStats.reviewedToday}</Text>
              <Text style={styles.levelMeta}>Reviewed</Text>
            </View>
            <View style={styles.levelCard}>
              <Text style={styles.levelTitle}>Due now</Text>
              <Text style={styles.levelCount}>{reviewStats.dueTodayCount}</Text>
              <Text style={styles.levelMeta}>In queue</Text>
            </View>
            <View style={styles.levelCard}>
              <Text style={styles.levelTitle}>Mature</Text>
              <Text style={styles.levelCount}>{reviewStats.matureCount}</Text>
              <Text style={styles.levelMeta}>≥ 7d interval</Text>
            </View>
          </View>
        </View>

        {/* Evidence Breakdown: Separated Metrics (Never Merged with Video Views or Self-Checks) */}
        <View style={styles.section}>
          <Text style={styles.sectionHeading}>Evidence of understanding</Text>
          <View style={styles.formulaLevelsRow}>
            <View style={styles.levelCard}>
              <Text style={styles.levelTitle}>Unseen problems</Text>
              <Text style={styles.levelCount}>
                {metrics?.unseenCorrect ?? 0}/{metrics?.unseenTotal ?? 0}
              </Text>
              <Text style={styles.levelMeta}>
                {(metrics?.unseenTotal ?? 0) > 0
                  ? `${metrics?.unseenAccuracyPct ?? 0}% unassisted`
                  : 'Try fresh problems'}
              </Text>
            </View>
            <View style={styles.levelCard}>
              <Text style={styles.levelTitle}>Assisted vs Indep.</Text>
              <Text style={styles.levelCount}>
                {metrics?.independentAttemptsCount ?? 0} / {metrics?.assistedAttemptsCount ?? 0}
              </Text>
              <Text style={styles.levelMeta}>Indep. · Assisted</Text>
            </View>
            <View style={styles.levelCard}>
              <Text style={styles.levelTitle}>Delayed review</Text>
              <Text style={styles.levelCount}>
                {metrics?.delayedReviewCompletedCount ?? 0} cleared
              </Text>
              <Text style={styles.levelMeta}>
                {metrics?.delayedReviewActiveCount ?? 0} active · {metrics?.delayedReviewSelfAssessedCount ?? 0} cards
              </Text>
            </View>
          </View>

          <View style={[styles.formulaLevelsRow, { marginTop: 8 }]}>
            <View style={styles.levelCard}>
              <Text style={styles.levelTitle}>Checked math</Text>
              <Text style={styles.levelCount}>{metrics?.numericAccuracyPct ?? 0}%</Text>
              <Text style={styles.levelMeta}>{metrics?.numericTotal ?? 0} numeric steps</Text>
            </View>
            <View style={styles.levelCard}>
              <Text style={styles.levelTitle}>Self-assessed</Text>
              <Text style={styles.levelCount}>
                {metrics?.selfCheckRight ?? 0}/{metrics?.selfCheckTotal ?? 0}
              </Text>
              <Text style={styles.levelMeta}>Concept responses</Text>
            </View>
            <View style={styles.levelCard}>
              <Text style={styles.levelTitle}>Indep. pace</Text>
              <Text style={styles.levelCount}>
                {(metrics?.correctIndependentTimedCount ?? 0) > 0
                  ? `${metrics?.avgCorrectIndependentSeconds}s`
                  : '—'}
              </Text>
              <Text style={styles.levelMeta}>
                {metrics?.correctIndependentTimedCount ?? 0} timed solves
              </Text>
            </View>
          </View>

          <View style={[styles.cardContainer, { marginTop: 8 }]}>
            <Text style={styles.subLabel}>Aid &amp; video activity (does not count toward mastery)</Text>
            <Text style={styles.hoursSubText}>
              Hints used: {metrics?.totalHintsUsed ?? 0} · Step reveals: {metrics?.stepRevealsCount ?? 0} · Video player opens: {metrics?.videoOpenedCount ?? 0} · Playback progressed: {metrics?.videoProgressedCount ?? 0}
            </Text>
          </View>
        </View>

        {/* Coursework Recall Interval Check */}
        <View style={styles.section}>
          <Text style={styles.sectionHeading}>Class interval snapshots</Text>
          <View style={styles.cardContainer}>
            {courses.map((c) => (
              <View key={c.courseId} style={styles.courseProgressRow}>
                <View style={styles.courseProgressHeader}>
                  <Text style={styles.courseProgressName} numberOfLines={1}>
                    {c.courseName}
                  </Text>
                  <Text style={styles.courseProgressPct}>{c.pct}%</Text>
                </View>
                <View style={styles.progressBarBg}>
                  <View
                    style={[
                      styles.progressBarFill,
                      { width: `${c.pct}%`, backgroundColor: colors.blue },
                    ]}
                  />
                </View>
              </View>
            ))}
          </View>
        </View>

        {/* Formula Activity Counts */}
        <View style={styles.section}>
          <Text style={styles.sectionHeading}>Equation &amp; recall activity counts</Text>
          <View style={styles.formulaLevelsRow}>
            <View style={styles.levelCard}>
              <Text style={styles.levelTitle}>Flashcards</Text>
              <Text style={styles.levelCount}>{formulaMastery.recall}</Text>
              <Text style={styles.levelMeta}>Total reviews</Text>
            </View>
            <View style={styles.levelCard}>
              <Text style={styles.levelTitle}>Eq. choice</Text>
              <Text style={styles.levelCount}>{formulaMastery.choose}</Text>
              <Text style={styles.levelMeta}>Recalled right</Text>
            </View>
            <View style={styles.levelCard}>
              <Text style={styles.levelTitle}>Numeric</Text>
              <Text style={styles.levelCount}>{formulaMastery.apply}</Text>
              <Text style={styles.levelMeta}>Checked solves</Text>
            </View>
          </View>
        </View>

        {/* Recurring Error Reasons & Topics to Revisit */}
        <View style={styles.mistakeCard}>
          <Text style={styles.mistakeTag}>RECURRING ERROR REASONS &amp; REVISIT TOPICS</Text>
          <Text style={styles.mistakeTitle}>{topMistake.label}</Text>
          <Text style={styles.mistakeMeta}>{topMistake.details}</Text>
          {metrics?.recurringReasons && metrics.recurringReasons.length > 0 && (
            <View style={styles.revisitWrap}>
              <Text style={styles.subLabel}>Recorded reasons breakdown:</Text>
              {metrics.recurringReasons.slice(0, 4).map((rr, idx) => (
                <Text key={idx} style={styles.revisitItem}>
                  • [{rr.source === 'self-reported' ? 'Student reason' : 'Detected'}] {rr.reason} ({rr.count}×)
                </Text>
              ))}
            </View>
          )}
          {metrics?.revisitTopics && metrics.revisitTopics.length > 0 && (
            <View style={styles.revisitWrap}>
              <Text style={styles.subLabel}>Topics still open in Rework:</Text>
              {metrics.revisitTopics.slice(0, 4).map((rt) => (
                <Text key={rt.id} style={styles.revisitItem}>
                  • [{rt.cluster}] {rt.title}
                </Text>
              ))}
            </View>
          )}
        </View>

        {/* Session History (Edit / Delete) */}
        <View style={styles.section}>
          <View style={styles.sectionRow}>
            <Text style={styles.sectionHeading}>Session history</Text>
            <Text style={styles.hoursSubText}>{sessions.length} logged</Text>
          </View>
          <View style={styles.cardContainer}>
            {sessions.length === 0 ? (
              <Text style={styles.hoursSubText}>
                No focus sessions logged yet. Start the Pomodoro timer inside Study to track hours.
              </Text>
            ) : (
              sessions.slice(0, 12).map((sess) => (
                <View key={sess.id} style={styles.sessionRow}>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={styles.sessionTitle} numberOfLines={1}>
                      {sess.courseName} · {sess.durationMinutes} min
                    </Text>
                    <Text style={styles.sessionMeta}>
                      {sess.date}
                      {sess.note ? ` · ${sess.note}` : ''}
                    </Text>
                  </View>
                  <TouchableOpacity
                    style={styles.sessionIconBtn}
                    onPress={() => handleOpenEditSession(sess)}
                    accessibilityLabel="Edit session"
                  >
                    <EditIcon color={colors.muted} size={15} />
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.sessionIconBtn}
                    onPress={() => deleteSession(sess.id)}
                    accessibilityLabel="Delete session"
                  >
                    <TrashIcon color={colors.roseText} size={15} />
                  </TouchableOpacity>
                </View>
              ))
            )}
          </View>
        </View>
      </ScrollView>

      {/* Weekly Goal Edit Modal */}
      <Modal
        visible={showGoalModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowGoalModal(false)}
      >
        <View style={styles.modalOverlay}>
          <TouchableOpacity
            style={styles.modalBackdrop}
            activeOpacity={1}
            onPress={() => setShowGoalModal(false)}
          />
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Weekly Study Goal (hours)</Text>
              <TouchableOpacity onPress={() => setShowGoalModal(false)}>
                <CloseIcon color={colors.muted} size={16} />
              </TouchableOpacity>
            </View>
            <TextInput
              style={styles.modalInput}
              keyboardType="decimal-pad"
              value={goalInput}
              onChangeText={setGoalInput}
            />
            <TouchableOpacity style={styles.modalSaveBtn} onPress={handleSaveGoal}>
              <Text style={styles.modalSaveText}>Save Goal</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Edit Session Modal */}
      <Modal
        visible={Boolean(editingSession)}
        transparent
        animationType="fade"
        onRequestClose={() => setEditingSession(null)}
      >
        <View style={styles.modalOverlay}>
          <TouchableOpacity
            style={styles.modalBackdrop}
            activeOpacity={1}
            onPress={() => setEditingSession(null)}
          />
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Edit Study Session</Text>
              <TouchableOpacity onPress={() => setEditingSession(null)}>
                <CloseIcon color={colors.muted} size={16} />
              </TouchableOpacity>
            </View>
            <Text style={styles.subLabel}>Class / Subject</Text>
            <TextInput
              style={styles.modalInput}
              value={editCourseName}
              onChangeText={setEditCourseName}
            />
            <Text style={styles.subLabel}>Duration (minutes)</Text>
            <TextInput
              style={styles.modalInput}
              keyboardType="number-pad"
              value={editMinutes}
              onChangeText={setEditMinutes}
            />
            <Text style={styles.subLabel}>Note</Text>
            <TextInput
              style={styles.modalInput}
              value={editNote}
              onChangeText={setEditNote}
              placeholder="Optional session note"
              placeholderTextColor={colors.muted}
            />
            <TouchableOpacity style={styles.modalSaveBtn} onPress={handleSaveEditSession}>
              <Text style={styles.modalSaveText}>Save Changes</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  scrollContent: {
    paddingHorizontal: spacing.screenPaddingHorizontal,
    paddingBottom: 32,
    gap: spacing.sectionGap,
  },
  header: {
    marginTop: 4,
  },
  headerTitle: {
    fontSize: typography.sizes.screenTitle,
    fontFamily: typography.fontFamily.bold,
    color: colors.ink,
  },
  headerSub: {
    fontSize: typography.sizes.body,
    color: colors.muted,
    fontFamily: typography.fontFamily.regular,
    marginTop: 2,
  },
  headlineCard: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    borderRadius: radii.cardLarge,
    padding: 18,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  ringContainer: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  ringOuter: {
    width: 76,
    height: 76,
    borderRadius: 38,
    borderWidth: 4,
    borderColor: colors.blue,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.blueSoft,
  },
  ringValue: {
    fontFamily: typography.fontFamily.monoMedium,
    fontSize: 22,
    color: colors.blue,
  },
  headlineTextWrap: {
    flex: 1,
    gap: 3,
  },
  headlineTitle: {
    fontSize: 17,
    fontFamily: typography.fontFamily.bold,
    color: colors.ink,
  },
  headlineDesc: {
    fontSize: typography.sizes.caption,
    color: colors.muted,
    fontFamily: typography.fontFamily.regular,
    lineHeight: 18,
  },
  insightCard: {
    backgroundColor: colors.pinkSoft,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    borderRadius: radii.card,
    padding: 16,
    gap: 6,
  },
  insightTag: {
    fontSize: 10,
    fontFamily: typography.fontFamily.bold,
    color: colors.roseText,
    letterSpacing: 0.8,
  },
  insightText: {
    fontSize: typography.sizes.body,
    lineHeight: 20,
    color: colors.ink,
    fontFamily: typography.fontFamily.regular,
  },
  section: {
    gap: spacing.listGap,
  },
  sectionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sectionHeading: {
    fontSize: typography.sizes.sectionHeading,
    fontFamily: typography.fontFamily.bold,
    color: colors.ink,
  },
  goalEditPill: {
    backgroundColor: colors.pinkSoft,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radii.pill,
  },
  goalEditPillText: {
    fontSize: 12,
    fontFamily: typography.fontFamily.bold,
    color: colors.roseText,
  },
  cardContainer: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    borderRadius: radii.card,
    padding: 16,
    gap: 12,
  },
  hoursHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  hoursBigValue: {
    fontSize: 22,
    fontFamily: typography.fontFamily.monoMedium,
    color: colors.ink,
  },
  hoursSubText: {
    fontSize: 12,
    fontFamily: typography.fontFamily.regular,
    color: colors.muted,
  },
  chartRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 6,
    paddingTop: 6,
  },
  chartCol: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
  },
  chartMinText: {
    fontSize: 10,
    fontFamily: typography.fontFamily.monoRegular,
    color: colors.muted,
    height: 14,
  },
  chartBarWrap: {
    height: 62,
    justifyContent: 'flex-end',
    alignItems: 'center',
    width: '100%',
  },
  chartBar: {
    width: 18,
    borderRadius: 6,
  },
  chartDayLabel: {
    fontSize: 11,
    fontFamily: typography.fontFamily.bold,
    color: colors.muted,
  },
  perCourseWrap: {
    borderTopWidth: 1,
    borderTopColor: colors.pinkLine,
    paddingTop: 10,
    gap: 10,
  },
  subLabel: {
    fontSize: 12,
    fontFamily: typography.fontFamily.bold,
    color: colors.roseText,
  },
  courseProgressRow: {
    gap: 6,
  },
  courseProgressHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  courseProgressName: {
    fontSize: 13,
    fontFamily: typography.fontFamily.semiBold,
    color: colors.ink,
    flex: 1,
    marginRight: 10,
  },
  courseProgressPct: {
    fontFamily: typography.fontFamily.monoMedium,
    fontSize: 12,
    color: colors.muted,
  },
  progressBarBg: {
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.pinkTrack,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 3,
  },
  formulaLevelsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  levelCard: {
    flex: 1,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    borderRadius: radii.cardSmall,
    padding: 12,
    alignItems: 'center',
    gap: 4,
  },
  levelTitle: {
    fontSize: 12,
    fontFamily: typography.fontFamily.bold,
    color: colors.roseText,
  },
  levelCount: {
    fontFamily: typography.fontFamily.monoMedium,
    fontSize: 20,
    color: colors.ink,
  },
  levelMeta: {
    fontSize: 10,
    color: colors.muted,
    fontFamily: typography.fontFamily.regular,
    textAlign: 'center',
  },
  mistakeCard: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.pinkAccent,
    borderRadius: radii.card,
    padding: 16,
    gap: 6,
  },
  mistakeTag: {
    fontSize: 10,
    fontFamily: typography.fontFamily.bold,
    color: colors.pinkDot,
    letterSpacing: 0.8,
  },
  mistakeTitle: {
    fontSize: 14,
    fontFamily: typography.fontFamily.bold,
    color: colors.ink,
  },
  mistakeMeta: {
    fontSize: typography.sizes.caption,
    color: colors.muted,
    fontFamily: typography.fontFamily.regular,
  },
  revisitWrap: {
    marginTop: 6,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: colors.pinkLine,
    gap: 3,
  },
  revisitItem: {
    fontSize: 12,
    fontFamily: typography.fontFamily.regular,
    color: colors.ink,
  },
  sessionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: colors.bg,
  },
  sessionTitle: {
    fontSize: 13,
    fontFamily: typography.fontFamily.semiBold,
    color: colors.ink,
  },
  sessionMeta: {
    fontSize: 12,
    fontFamily: typography.fontFamily.regular,
    color: colors.muted,
  },
  sessionIconBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(58, 37, 48, 0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalBackdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  modalCard: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: colors.surface,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    padding: 18,
    gap: 10,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  modalTitle: {
    fontSize: 16,
    fontFamily: typography.fontFamily.bold,
    color: colors.ink,
  },
  modalInput: {
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.pinkInput,
    borderRadius: radii.input,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 14,
    fontFamily: typography.fontFamily.regular,
    color: colors.ink,
  },
  modalSaveBtn: {
    backgroundColor: colors.rose,
    borderRadius: radii.buttonSmall,
    paddingVertical: 11,
    alignItems: 'center',
    marginTop: 4,
  },
  modalSaveText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontFamily: typography.fontFamily.bold,
  },
});
