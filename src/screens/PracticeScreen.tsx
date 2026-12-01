import React, { useState, useMemo, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Modal,
  Platform,
  Share,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { TabScreenProps } from '../navigation/types';
import { colors, typography, radii, spacing } from '../theme';
import {
  CardsIcon,
  AlertCircleIcon,
  ChevronRightIcon,
  PlusIcon,
  PracticeIcon,
  CloseIcon,
  BookOpenIcon,
  RefreshIcon,
  EditIcon,
  TrashIcon,
  DownloadIcon,
} from '../components/Icons';
import { usePractice } from '../hooks/usePractice';
import { curriculumService } from '../services/curriculumService';
import { practiceService } from '../services/practiceService';
import { courseService } from '../services/courseService';
import { problemSetService } from '../services/problemSetService';
import { getSupportedModesForSet } from '../utils/problemSetImport';
import {
  ClusterTopic,
  Cluster,
  TemplateDifficulty,
  CurriculumCourse,
  CurriculumLesson,
  ErrorLogEntry,
  Flashcard,
  CustomProblemSet,
  Source,
  Course,
  WorksheetImportDraft,
} from '../types';
import { FlashcardPlayerModal } from '../components/FlashcardPlayerModal';
import { SituationDrillModal } from '../components/SituationDrillModal';
import { ErrorLogModal } from '../components/ErrorLogModal';
import { CustomSetModal } from '../components/CustomSetModal';
import { GoalEditModal } from '../components/GoalEditModal';
import { FormulaRecallModal } from '../components/FormulaRecallModal';
import { CurriculumLessonModal } from '../components/CurriculumLessonModal';
import { BeamSupportReactionsModal } from '../components/BeamSupportReactionsModal';
import { YouTubePlayerModal } from '../components/YouTubePlayerModal';
import { CustomProblemSetBuilderModal } from '../components/CustomProblemSetBuilderModal';
import { ProblemSetImportModal } from '../components/ProblemSetImportModal';
import { ProblemSetPlayerModal } from '../components/ProblemSetPlayerModal';
import { SourceReaderModal } from '../components/SourceReaderModal';
import { WorksheetImportWizardModal } from '../components/WorksheetImportWizardModal';
import { WorksheetGuideModal } from '../components/WorksheetGuideModal';
import { videoService } from '../services/videoService';
import { VideoExplanation } from '../types';

export const PracticeScreen: React.FC<TabScreenProps<'Practice'>> = ({ navigation }) => {
  const insets = useSafeAreaInsets();

  const {
    cluster,
    setCluster,
    dailyGoalData,
    updateDailyGoal,
    topics,
    dueFlashcards,
    dueFlashcardsCount,
    situations,
    errorLog,
    errorLogCount,
    completedReworkHistory,
    rateFlashcard,
    recordAttemptOutcome,
    loading,
  } = usePractice('All');

  // Modals
  const [showFlashcards, setShowFlashcards] = useState(false);
  const [reworkFlashcards, setReworkFlashcards] = useState<Flashcard[] | null>(null);
  const [showDrill, setShowDrill] = useState(false);
  const [showFormulaRecall, setShowFormulaRecall] = useState(false);
  const [reworkRecallItemId, setReworkRecallItemId] = useState<string | undefined>(undefined);
  const [showErrorLog, setShowErrorLog] = useState(false);
  const [showCustomSet, setShowCustomSet] = useState(false);
  const [showGoalEdit, setShowGoalEdit] = useState(false);
  const [showBeamLevelPicker, setShowBeamLevelPicker] = useState(false);
  const [showBeamWorkedModal, setShowBeamWorkedModal] = useState(false);
  const [showAddProblemSetMenu, setShowAddProblemSetMenu] = useState(false);
  const [showProblemSetBuilder, setShowProblemSetBuilder] = useState(false);
  const [editingProblemSet, setEditingProblemSet] = useState<CustomProblemSet | null>(null);
  const [showProblemSetImport, setShowProblemSetImport] = useState(false);
  const [activeProblemSet, setActiveProblemSet] = useState<CustomProblemSet | null>(null);
  const [studySourcePreview, setStudySourcePreview] = useState<Source | null>(null);
  const [userProblemSets, setUserProblemSets] = useState<CustomProblemSet[]>(() =>
    problemSetService.getUserSets('All')
  );
  const [worksheetDrafts, setWorksheetDrafts] = useState<WorksheetImportDraft[]>(() =>
    problemSetService.getWorksheetDrafts()
  );
  const [showWorksheetWizard, setShowWorksheetWizard] = useState(false);
  const [editingWorksheetDraft, setEditingWorksheetDraft] = useState<WorksheetImportDraft | null>(null);
  const [showWorksheetGuide, setShowWorksheetGuide] = useState(false);
  const [coursesList, setCoursesList] = useState<Course[]>(() => courseService.getCoursesSync());

  useEffect(() => {
    setUserProblemSets(problemSetService.getUserSets(cluster));
    setWorksheetDrafts(problemSetService.getWorksheetDrafts());
    const unsubPset = problemSetService.subscribe(() => {
      setUserProblemSets(problemSetService.getUserSets(cluster));
      setWorksheetDrafts(problemSetService.getWorksheetDrafts());
    });
    const unsubCourses = courseService.subscribe(() => {
      setCoursesList(courseService.getCoursesSync());
    });
    return () => {
      unsubPset();
      unsubCourses();
    };
  }, [cluster]);
  const [reworkVideoPreview, setReworkVideoPreview] = useState<{
    video: VideoExplanation;
    startSeconds: number;
    problemId?: string;
  } | null>(null);
  const [customDrillConfig, setCustomDrillConfig] = useState<{
    clusters?: Cluster[];
    timerEnabled?: boolean;
    questionCount?: number;
    targetSituationIds?: string[];
    hideMethodDisclosure?: boolean;
    resumeSaved?: boolean;
  } | null>(null);
  const [reworkQueue, setReworkQueue] = useState<ErrorLogEntry[]>([]);
  const [expandedCourses, setExpandedCourses] = useState<Record<string, boolean>>({});
  const [activeLessonModal, setActiveLessonModal] = useState<{
    course: CurriculumCourse;
    lesson: CurriculumLesson;
  } | null>(null);

  const openReworkEntry = (entry: ErrorLogEntry) => {
    const targetId = entry.linkedTargetId || entry.itemId;
    const allCards = practiceService.getFlashcardsSync();
    const isFlashcardEntry =
      entry.activityType === 'flashcard' ||
      (entry.itemType === 'flashcard' && allCards.some((c) => c.id === targetId));

    if (isFlashcardEntry) {
      const card = allCards.find((c) => c.id === targetId);
      if (card) {
        setReworkFlashcards([card]);
        setShowFlashcards(true);
        return;
      }
    }

    if (entry.activityType === 'formula_recall' || recallItems.some((ri) => ri.id === targetId)) {
      setReworkRecallItemId(targetId);
      setShowFormulaRecall(true);
      return;
    }

    if (entry.activityType === 'guided_problem' || entry.itemId.includes('-step-')) {
      const resolvedTemplateId =
        entry.linkedTargetId || entry.itemId.replace(/-step-\d+$/, '');
      navigation.navigate('Solve', {
        templateId: resolvedTemplateId,
        title: entry.title,
      });
      return;
    }

    const lessonHit = curriculumService.getLessonById(targetId);
    if (lessonHit) {
      setActiveLessonModal({ course: lessonHit.course, lesson: lessonHit.lesson });
      return;
    }

    const situationHit = situations.find((s) => s.id === targetId);
    if (situationHit) {
      setCustomDrillConfig({
        targetSituationIds: [situationHit.id],
        timerEnabled: true,
      });
      setShowDrill(true);
      return;
    }

    // Fallback to matching cluster drill if specific record ID was from legacy v1
    setCustomDrillConfig({
      clusters: [entry.cluster],
      timerEnabled: true,
    });
    setShowDrill(true);
  };

  const advanceReworkQueue = () => {
    if (reworkQueue.length === 0) return;
    const [nextEntry, ...rest] = reworkQueue;
    setReworkQueue(rest);
    openReworkEntry(nextEntry);
  };

  const handleStartReworkAll = () => {
    if (errorLog.length === 0) return;
    setShowErrorLog(false);

    const allCards = practiceService.getFlashcardsSync();
    const flashcardEntries = errorLog.filter(
      (entry) =>
        entry.activityType === 'flashcard' ||
        (entry.itemType === 'flashcard' &&
          allCards.some((c) => c.id === (entry.linkedTargetId || entry.itemId)))
    );
    const nonFlashcardEntries = errorLog.filter(
      (entry) => !flashcardEntries.includes(entry)
    );

    if (flashcardEntries.length > 0) {
      const cards = flashcardEntries
        .map((entry) =>
          allCards.find((c) => c.id === (entry.linkedTargetId || entry.itemId))
        )
        .filter((card): card is Flashcard => Boolean(card));
      if (cards.length > 0) {
        setReworkQueue(nonFlashcardEntries);
        setReworkFlashcards(cards);
        setShowFlashcards(true);
        return;
      }
    }

    const [firstEntry, ...rest] = errorLog;
    setReworkQueue(rest);
    openReworkEntry(firstEntry);
  };

  const curriculumCourses = useMemo(
    () => curriculumService.getCoursesByCluster(cluster),
    [cluster]
  );
  const recallItems = useMemo(() => practiceService.getRecallItems(), []);

  // Collapsible cluster states (by default all open)
  const [collapsedClusters, setCollapsedClusters] = useState<Record<string, boolean>>({});

  const toggleClusterCollapse = (cl: string) => {
    setCollapsedClusters((prev) => ({
      ...prev,
      [cl]: !prev[cl],
    }));
  };

  const filterChips = ['All', 'MSTE', 'HGE', 'PSAD'] as const;

  // Group topics by cluster
  const topicsByCluster = useMemo(() => {
    const map: Record<string, ClusterTopic[]> = {};
    topics.forEach((t) => {
      if (!map[t.cluster]) map[t.cluster] = [];
      map[t.cluster].push(t);
    });
    return map;
  }, [topics]);

  const clusterKeys = Object.keys(topicsByCluster);

  // Daily goal progress percent
  const goalProgressPct = Math.min(
    100,
    Math.round((dailyGoalData.solvedToday / dailyGoalData.goal) * 100)
  );

  return (
    <View style={[styles.container, { paddingTop: insets.top + 12 }]}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* 1. Header with prominent + Add problem set action */}
        <View style={styles.headerRowTop}>
          <View style={styles.header}>
            <Text style={styles.headerTitle}>Practice</Text>
            <Text style={styles.headerSub}>Choose a topic or add your own problem set.</Text>
          </View>
          <TouchableOpacity
            style={styles.addProblemSetBtn}
            activeOpacity={0.85}
            onPress={() => setShowAddProblemSetMenu(true)}
            accessibilityRole="button"
            accessibilityLabel="Add problem set"
          >
            <PlusIcon color="#FFFFFF" size={14} strokeWidth={2.6} />
            <Text style={styles.addProblemSetBtnText}>Add problem set</Text>
          </TouchableOpacity>
        </View>

        {/* 2. Daily Goal Card (Tappable to edit) */}
        <TouchableOpacity
          style={styles.dailyGoalCard}
          activeOpacity={0.8}
          onPress={() => setShowGoalEdit(true)}
        >
          <View style={styles.goalTopRow}>
            <View style={styles.goalInfo}>
              <Text style={styles.goalBadgeLabel}>DAILY RETENTION GOAL</Text>
              <Text style={styles.goalMainText}>
                <Text style={styles.goalSolvedNumber}>{dailyGoalData.solvedToday}</Text> / {dailyGoalData.goal} solved without hints today
              </Text>
            </View>
            <View style={styles.streakBadge}>
              <Text style={styles.streakIconText}>🔥</Text>
              <Text style={styles.streakText}>{dailyGoalData.streakDays}d streak</Text>
            </View>
          </View>

          {/* Goal progress bar */}
          <View style={styles.goalProgressBg}>
            <View
              style={[
                styles.goalProgressFill,
                { width: `${goalProgressPct}%`, backgroundColor: colors.rose },
              ]}
            />
          </View>
          <Text style={styles.goalTapHint}>Tap to adjust target goal</Text>
        </TouchableOpacity>

        {/* 3. Cluster Filter Pills */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
        >
          {filterChips.map((chip) => {
            const isSelected = cluster === chip;
            return (
              <TouchableOpacity
                key={chip}
                style={[styles.filterChip, isSelected && styles.filterChipActive]}
                onPress={() => setCluster(chip)}
                activeOpacity={0.8}
              >
                <Text
                  style={[
                    styles.filterChipText,
                    isSelected && styles.filterChipTextActive,
                  ]}
                >
                  {chip}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Loading state */}
        {loading && (
          <View style={styles.loadingBox}>
            <ActivityIndicator size="small" color={colors.rose} />
            <Text style={styles.loadingText}>Loading practice topics...</Text>
          </View>
        )}

        {/* 4. Three Mode Cards */}
        <View style={styles.modesContainer}>
          {/* Row of 2: Flashcards & Error Log */}
          <View style={styles.modesRow}>
            {/* Flashcards Card */}
            <TouchableOpacity
              style={styles.modeCardHalf}
              activeOpacity={0.8}
              onPress={() => setShowFlashcards(true)}
            >
              <View style={[styles.modeIconCircle, { backgroundColor: '#F3E8FF' }]}>
                <CardsIcon color="#7C3AED" size={20} />
              </View>
              <Text style={styles.modeCardTitle}>Flashcards</Text>
              <Text style={styles.modeCardBadge}>
                {dueFlashcardsCount} due
              </Text>
              <Text style={styles.modeCardDesc}>Review due cards</Text>
            </TouchableOpacity>

            {/* Error Log Card */}
            <TouchableOpacity
              style={styles.modeCardHalf}
              activeOpacity={0.8}
              onPress={() => setShowErrorLog(true)}
            >
              <View style={[styles.modeIconCircle, { backgroundColor: '#FEE2E2' }]}>
                <AlertCircleIcon color="#DC2626" size={20} />
              </View>
              <Text style={styles.modeCardTitle}>Rework Log</Text>
              <Text style={[styles.modeCardBadge, { color: '#DC2626' }]}>
                {errorLogCount} to rework
              </Text>
              <Text style={styles.modeCardDesc}>Independent 2-day mastery</Text>
            </TouchableOpacity>
          </View>

          {/* Full-width: Mixed & Delayed Practice (or Resume Saved Unfinished Set) */}
          {practiceService.getSavedUnfinishedDrill() && (
            <TouchableOpacity
              style={[styles.modeCardFull, { borderColor: colors.rose, backgroundColor: colors.pinkSoft }]}
              activeOpacity={0.85}
              onPress={() => {
                setCustomDrillConfig({ resumeSaved: true });
                setShowDrill(true);
              }}
            >
              <View style={[styles.modeIconCircle, { backgroundColor: '#FFFFFF' }]}>
                <RefreshIcon color={colors.roseText} size={20} />
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={styles.modeCardTitle}>Resume saved practice set</Text>
                <Text style={styles.modeCardDesc}>
                  Continue your saved unfinished mixed or timed drill right where you left off.
                </Text>
              </View>
              <ChevronRightIcon color={colors.roseText} size={18} />
            </TouchableOpacity>
          )}

          {/* Full-width: Situation Drill Card */}
          <TouchableOpacity
            style={styles.modeCardFull}
            activeOpacity={0.8}
            onPress={() => setShowDrill(true)}
          >
            <View style={[styles.modeIconCircle, { backgroundColor: colors.pinkSoft }]}>
              <PracticeIcon color={colors.roseText} size={22} />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <View style={styles.situationTitleRow}>
                <Text style={styles.modeCardTitle}>Mixed &amp; Situation Drills</Text>
                <View style={styles.drillCountPill}>
                  <Text style={styles.drillCountPillText}>
                    {situations.length} available
                  </Text>
                </View>
              </View>
              <Text style={styles.modeCardDesc}>
                Connected problems across chapters · optional method-hidden mixed mode &amp; optional timer
              </Text>
            </View>
            <ChevronRightIcon color={colors.chevron} size={18} />
          </TouchableOpacity>

          {/* Full-width: Formula Recall Card */}
          <TouchableOpacity
            style={styles.modeCardFull}
            activeOpacity={0.8}
            onPress={() => setShowFormulaRecall(true)}
          >
            <View style={[styles.modeIconCircle, { backgroundColor: colors.blueSoft }]}>
              <RefreshIcon color={colors.blue} size={20} />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <View style={styles.situationTitleRow}>
                <Text style={styles.modeCardTitle}>Formula Recall</Text>
                <View style={styles.drillCountPill}>
                  <Text style={styles.drillCountPillText}>
                    {recallItems.length} drills
                  </Text>
                </View>
              </View>
              <Text style={styles.modeCardDesc}>
                Pick which equation applies to engineering problems &amp; progress to solving
              </Text>
            </View>
            <ChevronRightIcon color={colors.chevron} size={18} />
          </TouchableOpacity>
        </View>

        {/* 4b. Saved & Imported User Problem Sets */}
        <View style={styles.section}>
          <View style={styles.sectionRow}>
            <Text style={styles.sectionHeading}>
              Saved &amp; Imported Problem Sets ({userProblemSets.length})
            </Text>
            <TouchableOpacity onPress={() => setShowAddProblemSetMenu(true)}>
              <Text style={styles.addInlineLink}>+ Add set</Text>
            </TouchableOpacity>
          </View>

          {worksheetDrafts.map((wd) => (
            <View
              key={wd.id}
              style={[
                styles.userSetCard,
                { borderColor: colors.blue, backgroundColor: colors.blueSoft },
              ]}
            >
              <View style={styles.userSetTopRow}>
                <View style={[styles.clusterBadge, { backgroundColor: '#FFFFFF' }]}>
                  <Text style={[styles.clusterBadgeText, { color: colors.blue }]}>
                    WORKSHEET DRAFT · STEP {wd.step}/5
                  </Text>
                </View>
                <Text style={styles.userSetCount}>{wd.questions.length} Qs</Text>
              </View>
              <Text style={styles.userSetTitle}>{wd.title}</Text>
              <View style={styles.userSetActionsRow}>
                <TouchableOpacity
                  style={[styles.solveBtn, { backgroundColor: colors.blue }]}
                  onPress={() => {
                    setEditingWorksheetDraft(wd);
                    setShowWorksheetWizard(true);
                  }}
                >
                  <Text style={styles.solveBtnText}>Resume wizard</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.userSetIconBtn}
                  onPress={() => problemSetService.deleteWorksheetDraft(wd.id)}
                  accessibilityLabel={`Delete draft ${wd.title}`}
                >
                  <TrashIcon color={colors.roseText} size={14} />
                </TouchableOpacity>
              </View>
            </View>
          ))}

          {userProblemSets.length === 0 ? (
            <View style={styles.emptyUserSetCard}>
              <Text style={styles.emptyUserSetText}>
                No custom or imported sets yet. Tap + Add problem set above to import a PDF/HTML worksheet, create one manually, or import a structured JSON/ZIP set.
              </Text>
            </View>
          ) : (
            userProblemSets.map((pset) => {
              const supported = getSupportedModesForSet(pset.questions);
              const hasUnfinished = Boolean(problemSetService.getUnfinishedAttempt(pset.id));
              return (
                <View key={pset.id} style={styles.userSetCard}>
                  <View style={styles.userSetTopRow}>
                    <View style={[styles.clusterBadge, { backgroundColor: colors.pinkSoft }]}>
                      <Text style={styles.clusterBadgeText}>
                        {pset.cluster} · {pset.origin.toUpperCase()}
                      </Text>
                    </View>
                    {pset.status === 'draft' && (
                      <View style={styles.draftBadge}>
                        <Text style={styles.draftBadgeText}>DRAFT</Text>
                      </View>
                    )}
                    {hasUnfinished && (
                      <View style={[styles.draftBadge, { backgroundColor: colors.blueSoft }]}>
                        <Text style={[styles.draftBadgeText, { color: colors.blue }]}>
                          IN PROGRESS
                        </Text>
                      </View>
                    )}
                    <Text style={styles.userSetCount}>
                      {pset.questions.length} Q{pset.questions.length === 1 ? '' : 's'}
                    </Text>
                  </View>

                  <Text style={styles.userSetTitle}>{pset.title}</Text>
                  <Text style={styles.userSetModes}>
                    Supports: {supported.modes.join(' · ')}
                  </Text>
                  {!!pset.sourceMaterialTitle && (
                    <Text style={styles.userSetSource}>Source: {pset.sourceMaterialTitle}</Text>
                  )}

                  <View style={styles.userSetActionsRow}>
                    <TouchableOpacity
                      style={styles.solveBtn}
                      onPress={() => setActiveProblemSet(pset)}
                    >
                      <Text style={styles.solveBtnText}>Practice</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.userSetIconBtn}
                      onPress={() => {
                        setEditingProblemSet(pset);
                        setShowProblemSetBuilder(true);
                      }}
                      accessibilityLabel={`Edit ${pset.title}`}
                    >
                      <EditIcon color={colors.ink} size={14} />
                      <Text style={styles.userSetIconBtnText}>Edit</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.userSetIconBtn}
                      onPress={() => {
                        const json = problemSetService.exportSetAsJson(pset);
                        if (Platform.OS === 'web' && typeof document !== 'undefined') {
                          const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
                          const url = URL.createObjectURL(blob);
                          const a = document.createElement('a');
                          a.href = url;
                          a.download = `${pset.id}.json`;
                          document.body.appendChild(a);
                          a.click();
                          document.body.removeChild(a);
                          URL.revokeObjectURL(url);
                        } else {
                          Share.share({ title: pset.title, message: json }).catch(() => {});
                        }
                      }}
                      accessibilityLabel={`Export ${pset.title}`}
                    >
                      <DownloadIcon color={colors.blue} size={14} />
                      <Text style={styles.userSetIconBtnText}>Export</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.userSetIconBtn}
                      onPress={() => problemSetService.deleteUserSet(pset.id)}
                      accessibilityLabel={`Delete ${pset.title}`}
                    >
                      <TrashIcon color={colors.roseText} size={14} />
                    </TouchableOpacity>
                  </View>
                </View>
              );
            })
          )}
        </View>

        {/* 4c. Course Problem Sets (kasilag-content connected sets) */}
        <View style={styles.section}>
          <Text style={styles.sectionHeading}>Course Problem Sets</Text>
          {curriculumCourses.map((cc) => {
            const isOpen = Boolean(expandedCourses[cc.id]);
            const totalActivities = cc.lessons.reduce(
              (acc, l) => acc + l.practiceSet.questions.length,
              0
            );
            return (
              <View key={cc.id} style={styles.clusterAccordion}>
                <TouchableOpacity
                  style={styles.accordionHeader}
                  activeOpacity={0.75}
                  onPress={() =>
                    setExpandedCourses((prev) => ({ ...prev, [cc.id]: !prev[cc.id] }))
                  }
                >
                  <View style={styles.clusterBadge}>
                    <Text style={styles.clusterBadgeText}>{cc.id}</Text>
                  </View>
                  <Text style={styles.accordionTitle} numberOfLines={1}>
                    {cc.title}
                  </Text>
                  <Text style={styles.accordionCount}>
                    {cc.lessons.length} sets · {totalActivities} Qs
                  </Text>
                </TouchableOpacity>

                {isOpen && (
                  <View style={styles.topicsList}>
                    {cc.lessons.map((lesson) => {
                      const unified = problemSetService.getSetById(lesson.practiceSet?.id || '');
                      const supported = unified ? getSupportedModesForSet(unified.questions) : null;
                      return (
                        <View key={lesson.id} style={styles.topicRow}>
                          <View style={styles.topicInfo}>
                            <Text style={styles.topicName}>{lesson.title}</Text>
                            <Text style={styles.topicAccuracy}>
                              {lesson.practiceSet.questions.length} Qs ·{' '}
                              {supported ? supported.modes.join(', ') : 'diagrams, hints & solutions'}
                            </Text>
                          </View>
                          <TouchableOpacity
                            style={styles.solveBtn}
                            activeOpacity={0.8}
                            onPress={() => setActiveLessonModal({ course: cc, lesson })}
                          >
                            <Text style={styles.solveBtnText}>Practice</Text>
                          </TouchableOpacity>
                        </View>
                      );
                    })}
                  </View>
                )}
              </View>
            );
          })}
        </View>

        {/* 5. By Cluster (Collapsible Sections) */}
        <View style={styles.section}>
          <Text style={styles.sectionHeading}>More practice</Text>

          {clusterKeys.map((clusterKey) => {
            const topicList = topicsByCluster[clusterKey] || [];
            const isCollapsed = collapsedClusters[clusterKey];

            return (
              <View key={clusterKey} style={styles.clusterAccordion}>
                {/* Accordion Header */}
                <TouchableOpacity
                  style={styles.accordionHeader}
                  activeOpacity={0.7}
                  onPress={() => toggleClusterCollapse(clusterKey)}
                >
                  <View style={styles.clusterBadge}>
                    <Text style={styles.clusterBadgeText}>{clusterKey}</Text>
                  </View>
                  <Text style={styles.accordionTitle}>
                    {clusterKey === 'PSAD'
                      ? 'Structural Analysis & Design'
                      : clusterKey === 'HGE'
                      ? 'Hydraulics & Geotechnical'
                      : 'Mathematics & Surveying'}
                  </Text>
                  <Text style={styles.accordionCount}>
                    {topicList.length} topic{topicList.length > 1 ? 's' : ''}
                  </Text>
                </TouchableOpacity>

                {/* Topics Rows */}
                {!isCollapsed && (
                  <View style={styles.topicsList}>
                    {topicList.map((top) => {
                      const hasTemplate = !!top.templateId;
                      const accuracyText =
                        top.attemptsCount < 5
                          ? '—'
                          : `${top.unassistedAccuracyPct}% · ${top.attemptsCount} attempts`;

                      return (
                        <View key={top.id} style={styles.topicRow}>
                          <View style={styles.topicInfo}>
                            <Text style={styles.topicName}>{top.name}</Text>
                            <Text style={styles.topicAccuracy}>
                              Unassisted: {accuracyText}
                            </Text>
                          </View>

                          {hasTemplate ? (
                            <TouchableOpacity
                              style={styles.solveBtn}
                              activeOpacity={0.8}
                              onPress={() => {
                                if (top.name === 'Beam Support Reactions') {
                                  setShowBeamLevelPicker(true);
                                } else {
                                  navigation.navigate('Solve', {
                                    templateId: top.templateId!,
                                    title: top.name,
                                  });
                                }
                              }}
                            >
                              <Text style={styles.solveBtnText}>Solve</Text>
                            </TouchableOpacity>
                          ) : (
                            <View style={styles.comingSoonPill}>
                              <Text style={styles.comingSoonText}>Coming soon</Text>
                            </View>
                          )}
                        </View>
                      );
                    })}
                  </View>
                )}
              </View>
            );
          })}
        </View>

        {/* 6. Custom Set Button */}
        <TouchableOpacity
          style={styles.customSetBtn}
          activeOpacity={0.85}
          onPress={() => setShowCustomSet(true)}
        >
          <View style={styles.customSetIconCircle}>
            <PlusIcon color={colors.roseText} size={16} strokeWidth={2.8} />
          </View>
          <Text style={styles.customSetBtnText}>+ Create practice set</Text>
        </TouchableOpacity>
      </ScrollView>

      {/* Flashcard Player Modal */}
      <FlashcardPlayerModal
        visible={showFlashcards}
        flashcards={reworkFlashcards ?? dueFlashcards}
        onClose={() => {
          setShowFlashcards(false);
          setReworkFlashcards(null);
          advanceReworkQueue();
        }}
        onRateCard={rateFlashcard}
      />

      {/* Situation Drill Modal */}
      <SituationDrillModal
        visible={showDrill}
        situations={situations}
        initialConfig={customDrillConfig}
        onClose={() => {
          setShowDrill(false);
          setCustomDrillConfig(null);
          advanceReworkQueue();
        }}
        onRecordAttempt={(sitId, sitCluster, title, isCorrect, isAssisted, mistakeType) =>
          recordAttemptOutcome(
            sitId,
            'situation',
            sitCluster,
            title,
            isCorrect,
            isAssisted,
            mistakeType,
            {
              activityType: 'problem_set',
              assessmentMode: 'checked',
              linkedTargetId: sitId,
            }
          )
        }
        onOpenSource={() => {
          setShowDrill(false);
          setReworkQueue([]);
          navigation.navigate('Study');
        }}
      />

      {/* Formula Recall Modal */}
      <FormulaRecallModal
        visible={showFormulaRecall}
        items={
          cluster === 'All' || reworkRecallItemId
            ? recallItems
            : recallItems.filter((ri) => !ri.cluster || ri.cluster === cluster)
        }
        initialItemId={reworkRecallItemId}
        onClose={() => {
          setShowFormulaRecall(false);
          setReworkRecallItemId(undefined);
          advanceReworkQueue();
        }}
        onOpenGuidedSolve={(templateId, title) => {
          setReworkQueue([]);
          navigation.navigate('Solve', { templateId, title });
        }}
        onOpenLessonPractice={(lessonId) => {
          const hit = curriculumService.getLessonById(lessonId);
          if (hit) {
            setActiveLessonModal({ course: hit.course, lesson: hit.lesson });
          }
        }}
      />

      {/* Curriculum Problem Set Modal */}
      <CurriculumLessonModal
        visible={Boolean(activeLessonModal)}
        course={activeLessonModal?.course || null}
        lesson={activeLessonModal?.lesson || null}
        initialMode="practice"
        onClose={() => {
          setActiveLessonModal(null);
          advanceReworkQueue();
        }}
      />

      {/* Error Log Modal */}
      <ErrorLogModal
        visible={showErrorLog}
        errorLog={errorLog}
        completedHistory={completedReworkHistory}
        onClose={() => setShowErrorLog(false)}
        onOpenReworkItem={(entry) => {
          setShowErrorLog(false);
          setReworkQueue([]);
          openReworkEntry(entry);
        }}
        onOpenFreshRetry={(entry) => {
          setShowErrorLog(false);
          setReworkQueue([]);
          navigation.navigate('Solve', {
            templateId: entry.relatedFreshId || 'beam_reactions_independent',
            title: 'Fresh Problem Retry',
          });
        }}
        onOpenExplanationOrVideo={(entry) => {
          setShowErrorLog(false);
          const match = videoService.getVideoForProblemStep(
            entry.linkedTargetId || entry.itemId,
            undefined,
            entry.title.toLowerCase().includes('beam') ? 'Beam Support Reactions' : undefined
          );
          if (match) {
            setReworkVideoPreview({
              video: match.video,
              startSeconds: match.startSeconds,
              problemId: entry.linkedTargetId || entry.itemId,
            });
          } else if (entry.cluster === 'PSAD') {
            setShowBeamWorkedModal(true);
          } else {
            setShowFormulaRecall(true);
          }
        }}
        onOpenGuidedRetry={(entry) => {
          setShowErrorLog(false);
          navigation.navigate('Solve', {
            templateId:
              entry.relatedGuidedId ||
              entry.linkedTargetId ||
              (entry.cluster === 'PSAD' ? 'beam_reactions_guided' : 'torsion_hollow'),
            title: entry.title,
          });
        }}
        onSetSelfReportedReason={(itemId, reason) => {
          practiceService.setReworkSelfReportedReason(itemId, reason);
        }}
        onReworkAll={handleStartReworkAll}
      />

      {/* Custom Set Setup Modal */}
      <CustomSetModal
        visible={showCustomSet}
        topics={topics}
        onClose={() => setShowCustomSet(false)}
        onStartCustomSet={(cfg) => {
          setCustomDrillConfig({
            clusters: cfg.clusters,
            timerEnabled: cfg.timerEnabled,
            questionCount: cfg.questionCount,
            hideMethodDisclosure: cfg.clusters.length > 1,
          });
          setShowDrill(true);
        }}
      />

      {/* Beam Worked Example Modal (Stage 1) */}
      <BeamSupportReactionsModal
        visible={showBeamWorkedModal}
        initialMode="Worked example"
        onClose={() => setShowBeamWorkedModal(false)}
        onNavigateToSolve={(targetId) => {
          setShowBeamWorkedModal(false);
          navigation.navigate('Solve', {
            templateId: targetId || 'beam_reactions_completion',
            title: 'Beam Support Reactions',
          });
        }}
      />

      {/* Video preview opened directly from Rework */}
      <YouTubePlayerModal
        visible={Boolean(reworkVideoPreview)}
        video={reworkVideoPreview?.video || null}
        initialStartSeconds={reworkVideoPreview?.startSeconds || 0}
        linkedProblemId={reworkVideoPreview?.problemId}
        returnActionLabel="Return to Rework"
        onClose={() => setReworkVideoPreview(null)}
        onTryItYourself={() => {
          setReworkVideoPreview(null);
          navigation.navigate('Solve', {
            templateId: 'beam_reactions_independent',
            title: 'Beam Reactions: Independent Solve',
          });
        }}
      />

      {/* Goal Edit Modal */}
      <GoalEditModal
        visible={showGoalEdit}
        currentGoal={dailyGoalData.goal}
        onClose={() => setShowGoalEdit(false)}
        onSaveGoal={updateDailyGoal}
      />

      {/* Beam Reactions 4-Stage Learning Progression Picker Modal */}
      <Modal
        visible={showBeamLevelPicker}
        transparent
        animationType="slide"
        onRequestClose={() => setShowBeamLevelPicker(false)}
      >
        <View style={styles.levelOverlay}>
          <TouchableOpacity
            style={styles.levelBackdrop}
            activeOpacity={1}
            onPress={() => setShowBeamLevelPicker(false)}
          />
          <View style={styles.levelSheetContainer}>
            <View style={styles.levelGrabHandle} />
            <View style={styles.levelHeader}>
              <View style={{ flex: 1 }}>
                <Text style={styles.levelSheetTitle}>Beam Support Reactions</Text>
                <Text style={styles.levelSheetSubtitle}>
                  4-stage progression from explanation to independent solving (CE04 Lesson 4)
                </Text>
              </View>
              <TouchableOpacity
                style={styles.levelCloseBtn}
                onPress={() => setShowBeamLevelPicker(false)}
              >
                <CloseIcon color={colors.muted} size={18} strokeWidth={2.5} />
              </TouchableOpacity>
            </View>

            <View style={styles.levelCardsList}>
              {/* Stage 1: Worked example */}
              <TouchableOpacity
                style={styles.levelCard}
                activeOpacity={0.8}
                onPress={() => {
                  setShowBeamLevelPicker(false);
                  setShowBeamWorkedModal(true);
                }}
              >
                <View style={styles.levelNumberBadge}>
                  <Text style={styles.levelNumberText}>1</Text>
                </View>
                <View style={styles.levelCardContent}>
                  <Text style={styles.levelCardTitle}>Worked example (12 kN at 2 m)</Text>
                  <Text style={styles.levelCardDesc}>
                    Complete reasoning, interactive FBD diagram, equilibrium equations, and optional video explanation.
                  </Text>
                </View>
                <ChevronRightIcon color={colors.muted} size={16} />
              </TouchableOpacity>

              {/* Stage 2: Complete the solution */}
              <TouchableOpacity
                style={styles.levelCard}
                activeOpacity={0.8}
                onPress={() => {
                  setShowBeamLevelPicker(false);
                  navigation.navigate('Solve', {
                    templateId: 'beam_reactions_completion',
                    title: 'Stage 2: Complete the Solution',
                  });
                }}
              >
                <View style={styles.levelNumberBadge}>
                  <Text style={styles.levelNumberText}>2</Text>
                </View>
                <View style={styles.levelCardContent}>
                  <Text style={styles.levelCardTitle}>
                    Complete the solution (18 kN at 3 m){' '}
                    {!practiceService.hasAttemptedProblem('beam_reactions_completion') ? '· Fresh' : ''}
                  </Text>
                  <Text style={styles.levelCardDesc}>
                    Fill in missing moment equations, lever arms, and reactions By &amp; Ay from a partial setup.
                  </Text>
                </View>
                <ChevronRightIcon color={colors.muted} size={16} />
              </TouchableOpacity>

              {/* Stage 3: Guided solving */}
              <TouchableOpacity
                style={styles.levelCard}
                activeOpacity={0.8}
                onPress={() => {
                  setShowBeamLevelPicker(false);
                  navigation.navigate('Solve', {
                    templateId: 'beam_reactions_guided',
                    title: 'Stage 3: Guided Solving',
                  });
                }}
              >
                <View style={styles.levelNumberBadge}>
                  <Text style={styles.levelNumberText}>3</Text>
                </View>
                <View style={styles.levelCardContent}>
                  <Text style={styles.levelCardTitle}>Guided solving (pre-calc prompts &amp; video)</Text>
                  <Text style={styles.levelCardDesc}>
                    Identify unknowns, assumptions, and expected sign before computing; separate hints, step reveal, and step video.
                  </Text>
                </View>
                <ChevronRightIcon color={colors.muted} size={16} />
              </TouchableOpacity>

              {/* Stage 4: Independent solving */}
              <TouchableOpacity
                style={styles.levelCard}
                activeOpacity={0.8}
                onPress={() => {
                  setShowBeamLevelPicker(false);
                  navigation.navigate('Solve', {
                    templateId: 'beam_reactions_independent',
                    title: 'Stage 4: Independent Solve',
                  });
                }}
              >
                <View style={[styles.levelNumberBadge, { backgroundColor: colors.pinkSoft }]}>
                  <Text style={[styles.levelNumberText, { color: colors.roseText }]}>4</Text>
                </View>
                <View style={styles.levelCardContent}>
                  <Text style={styles.levelCardTitle}>
                    Independent solving (18 kN at 4 m){' '}
                    {!practiceService.hasAttemptedProblem('beam_reactions_independent') ? '· Fresh' : ''}
                  </Text>
                  <Text style={styles.levelCardDesc}>
                    Fresh reviewed problem. Hints and solution tools stay hidden unless you explicitly request assistance.
                  </Text>
                </View>
                <ChevronRightIcon color={colors.muted} size={16} />
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* + Add Problem Set Option Modal */}
      <Modal
        visible={showAddProblemSetMenu}
        transparent
        animationType="slide"
        onRequestClose={() => setShowAddProblemSetMenu(false)}
      >
        <View style={styles.levelOverlay}>
          <TouchableOpacity
            style={styles.levelBackdrop}
            activeOpacity={1}
            onPress={() => setShowAddProblemSetMenu(false)}
          />
          <View style={styles.levelSheetContainer}>
            <View style={styles.levelGrabHandle} />
            <View style={styles.levelHeader}>
              <View style={{ flex: 1 }}>
                <Text style={styles.levelSheetTitle}>Add Problem Set</Text>
                <Text style={styles.levelSheetSubtitle}>
                  Import a school worksheet, build one manually, or load a structured set
                </Text>
              </View>
              <TouchableOpacity
                style={styles.levelCloseBtn}
                onPress={() => setShowAddProblemSetMenu(false)}
              >
                <CloseIcon color={colors.muted} size={18} strokeWidth={2.5} />
              </TouchableOpacity>
            </View>

            <View style={styles.levelCardsList}>
              <View style={{ gap: 6 }}>
                <TouchableOpacity
                  style={styles.levelCard}
                  onPress={() => {
                    setShowAddProblemSetMenu(false);
                    setEditingWorksheetDraft(null);
                    setShowWorksheetWizard(true);
                  }}
                >
                  <View style={styles.levelNumberBadge}>
                    <BookOpenIcon color="#FFFFFF" size={16} />
                  </View>
                  <View style={styles.levelCardContent}>
                    <Text style={styles.levelCardTitle}>Import PDF or HTML</Text>
                    <Text style={styles.levelCardDesc}>
                      Turn your worksheet into practice questions. Add an answer key or worked solutions if available. You’ll review the extracted questions before saving.
                    </Text>
                  </View>
                  <ChevronRightIcon color={colors.muted} size={16} />
                </TouchableOpacity>

                <TouchableOpacity
                  style={{
                    alignSelf: 'flex-end',
                    backgroundColor: colors.blueSoft,
                    paddingHorizontal: 12,
                    paddingVertical: 6,
                    borderRadius: radii.pill,
                  }}
                  onPress={() => {
                    setShowAddProblemSetMenu(false);
                    setShowWorksheetGuide(true);
                  }}
                  accessibilityRole="button"
                  accessibilityLabel="How to import a worksheet"
                >
                  <Text
                    style={{
                      fontSize: 12,
                      fontFamily: typography.fontFamily.bold,
                      color: colors.blue,
                    }}
                  >
                    How to import a worksheet
                  </Text>
                </TouchableOpacity>
              </View>

              <TouchableOpacity
                style={styles.levelCard}
                onPress={() => {
                  setShowAddProblemSetMenu(false);
                  setEditingProblemSet(null);
                  setShowProblemSetBuilder(true);
                }}
              >
                <View style={[styles.levelNumberBadge, { backgroundColor: colors.pinkSoft }]}>
                  <PlusIcon color={colors.roseText} size={16} />
                </View>
                <View style={styles.levelCardContent}>
                  <Text style={styles.levelCardTitle}>Create manually</Text>
                  <Text style={styles.levelCardDesc}>
                    Add numeric, MCQ, or self-check questions with diagrams, hints, and solution steps.
                  </Text>
                </View>
                <ChevronRightIcon color={colors.muted} size={16} />
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.levelCard}
                onPress={() => {
                  setShowAddProblemSetMenu(false);
                  setShowProblemSetImport(true);
                }}
              >
                <View style={[styles.levelNumberBadge, { backgroundColor: colors.blueSoft }]}>
                  <DownloadIcon color={colors.blue} size={16} />
                </View>
                <View style={styles.levelCardContent}>
                  <Text style={styles.levelCardTitle}>Import structured set</Text>
                  <Text style={styles.levelCardDesc}>
                    Import a versioned JSON or ZIP package (with bundled diagram images and schema templates).
                  </Text>
                </View>
                <ChevronRightIcon color={colors.muted} size={16} />
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <CustomProblemSetBuilderModal
        visible={showProblemSetBuilder}
        courses={coursesList}
        editingSet={editingProblemSet}
        onClose={() => {
          setShowProblemSetBuilder(false);
          setEditingProblemSet(null);
        }}
      />

      <ProblemSetImportModal
        visible={showProblemSetImport}
        courses={coursesList}
        onClose={() => setShowProblemSetImport(false)}
        onOpenOriginalInStudy={(src) => setStudySourcePreview(src)}
      />

      <WorksheetImportWizardModal
        visible={showWorksheetWizard}
        courses={coursesList}
        initialDraft={editingWorksheetDraft}
        onClose={() => {
          setShowWorksheetWizard(false);
          setEditingWorksheetDraft(null);
        }}
        onOpenOriginalInStudy={(src) => setStudySourcePreview(src)}
      />

      <WorksheetGuideModal
        visible={showWorksheetGuide}
        onClose={() => setShowWorksheetGuide(false)}
      />

      <ProblemSetPlayerModal
        visible={Boolean(activeProblemSet)}
        problemSet={activeProblemSet}
        onClose={() => setActiveProblemSet(null)}
        onOpenLinkedSource={(sourceId) => {
          const hit = courseService.getSourceById(sourceId);
          if (hit) setStudySourcePreview(hit);
        }}
      />

      <SourceReaderModal
        visible={Boolean(studySourcePreview)}
        source={studySourcePreview}
        courseName={
          studySourcePreview
            ? coursesList.find((c) => c.id === studySourcePreview.courseId)?.name || 'Study Source'
            : 'Study Source'
        }
        onClose={() => setStudySourcePreview(null)}
        onSourceUpdated={(updated) => setStudySourcePreview(updated)}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  levelOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(58, 37, 48, 0.45)',
  },
  levelBackdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  levelSheetContainer: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    maxHeight: '85%',
    paddingTop: 10,
    paddingHorizontal: 20,
    paddingBottom: Platform.OS === 'ios' ? 36 : 24,
    borderWidth: 1,
    borderColor: colors.pinkLine,
  },
  levelGrabHandle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.pinkLine,
    alignSelf: 'center',
    marginBottom: 12,
  },
  levelHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 14,
  },
  levelSheetTitle: {
    fontSize: 17,
    fontFamily: typography.fontFamily.bold,
    color: colors.ink,
  },
  levelSheetSubtitle: {
    fontSize: 14,
    fontFamily: typography.fontFamily.regular,
    color: colors.muted,
    marginTop: 2,
  },
  levelCloseBtn: {
    padding: 6,
    borderRadius: 8,
    backgroundColor: colors.bg,
  },
  levelCardsList: {
    gap: 10,
    paddingBottom: 12,
  },
  levelCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: radii.cardSmall,
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    gap: 12,
  },
  levelNumberBadge: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.rose,
    alignItems: 'center',
    justifyContent: 'center',
  },
  levelNumberText: {
    fontSize: 14,
    fontFamily: typography.fontFamily.bold,
    color: '#FFFFFF',
  },
  levelCardContent: {
    flex: 1,
    gap: 2,
  },
  levelCardTitle: {
    fontSize: 14,
    fontFamily: typography.fontFamily.bold,
    color: colors.ink,
  },
  levelCardDesc: {
    fontSize: 14,
    fontFamily: typography.fontFamily.regular,
    color: colors.muted,
    lineHeight: 16,
  },
  container: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  scrollContent: {
    width: '100%',
    maxWidth: 1120,
    alignSelf: 'center',
    paddingHorizontal: spacing.screenPaddingHorizontal,
    paddingBottom: 32,
    gap: spacing.sectionGap,
  },
  header: {
    marginTop: 4,
  },
  headerTitle: {
    marginTop: 12,
    marginBottom: 4,
    fontSize: typography.sizes.screenTitle,
    fontFamily: typography.fontFamily.bold,
    color: colors.ink,
    letterSpacing: -0.3,
  },
  headerSub: {
    fontSize: typography.sizes.body,
    color: colors.muted,
    fontFamily: typography.fontFamily.regular,
    marginTop: 2,
  },
  dailyGoalCard: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    borderRadius: radii.card,
    padding: 14,
    gap: 10,
  },
  goalTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  goalInfo: {
    gap: 3,
    flex: 1,
  },
  goalBadgeLabel: {
    fontSize: 12,
    fontFamily: typography.fontFamily.bold,
    color: colors.roseText,
    letterSpacing: 0.8,
  },
  goalMainText: {
    fontSize: 14,
    fontFamily: typography.fontFamily.medium,
    color: colors.ink,
  },
  goalSolvedNumber: {
    fontSize: 17,
    fontFamily: typography.fontFamily.bold,
    color: colors.roseText,
  },
  streakBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.pinkSoft,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: radii.pill,
  },
  streakIconText: {
    fontSize: 14,
  },
  streakText: {
    fontSize: 13,
    fontFamily: typography.fontFamily.bold,
    color: colors.roseText,
  },
  goalProgressBg: {
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.pinkTrack,
    overflow: 'hidden',
  },
  goalProgressFill: {
    height: '100%',
    borderRadius: 3,
  },
  goalTapHint: {
    fontSize: 12,
    fontFamily: typography.fontFamily.regular,
    color: colors.muted,
    textAlign: 'right',
  },
  filterRow: {
    flexDirection: 'row',
    gap: 8,
    paddingVertical: 2,
  },
  filterChip: {
    paddingVertical: 6,
    paddingHorizontal: 14,
    borderRadius: radii.chip,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.pinkLine,
  },
  filterChipActive: {
    backgroundColor: colors.pinkSoft,
    borderColor: colors.rose,
  },
  filterChipText: {
    fontSize: 14,
    fontFamily: typography.fontFamily.medium,
    color: colors.muted,
  },
  filterChipTextActive: {
    color: colors.roseText,
    fontFamily: typography.fontFamily.bold,
  },
  loadingBox: {
    padding: 16,
    alignItems: 'center',
    gap: 6,
  },
  loadingText: {
    fontSize: 14,
    fontFamily: typography.fontFamily.regular,
    color: colors.muted,
  },
  modesContainer: {
    gap: 10,
  },
  modesRow: {
    flexDirection: 'row',
    gap: 10,
  },
  modeCardHalf: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: radii.cardSmall,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    padding: 14,
    gap: 4,
  },
  modeIconCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  modeCardTitle: {
    fontSize: 14,
    fontFamily: typography.fontFamily.bold,
    color: colors.ink,
  },
  modeCardBadge: {
    fontSize: 14,
    fontFamily: typography.fontFamily.bold,
    color: '#7C3AED',
  },
  modeCardDesc: {
    fontSize: 13,
    fontFamily: typography.fontFamily.regular,
    color: colors.muted,
    lineHeight: 20,
  },
  modeCardFull: {
    backgroundColor: colors.surface,
    borderRadius: radii.cardSmall,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  situationTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  drillCountPill: {
    backgroundColor: colors.pinkSoft,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  drillCountPillText: {
    fontSize: 12,
    fontFamily: typography.fontFamily.bold,
    color: colors.roseText,
  },
  section: {
    gap: 10,
  },
  sectionHeading: {
    fontSize: typography.sizes.sectionHeading,
    fontFamily: typography.fontFamily.bold,
    color: colors.ink,
  },
  clusterAccordion: {
    backgroundColor: colors.surface,
    borderRadius: radii.cardSmall,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    overflow: 'hidden',
  },
  accordionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    gap: 8,
    backgroundColor: colors.surface,
  },
  clusterBadge: {
    backgroundColor: colors.pinkSoft,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  clusterBadgeText: {
    fontSize: 12,
    fontFamily: typography.fontFamily.bold,
    color: colors.roseText,
  },
  accordionTitle: {
    flex: 1,
    fontSize: 13,
    fontFamily: typography.fontFamily.bold,
    color: colors.ink,
  },
  accordionCount: {
    fontSize: 13,
    fontFamily: typography.fontFamily.regular,
    color: colors.muted,
  },
  topicsList: {
    borderTopWidth: 1,
    borderTopColor: colors.pinkLine,
  },
  topicRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.bg,
    gap: 8,
  },
  topicInfo: {
    flex: 1,
    gap: 2,
  },
  topicName: {
    fontSize: 13,
    fontFamily: typography.fontFamily.medium,
    color: colors.ink,
  },
  topicAccuracy: {
    fontSize: 13,
    fontFamily: typography.fontFamily.regular,
    color: colors.muted,
  },
  solveBtn: {
    backgroundColor: colors.rose,
    paddingVertical: 6,
    paddingHorizontal: 14,
    borderRadius: radii.chip,
  },
  solveBtnText: {
    fontSize: 14,
    fontFamily: typography.fontFamily.bold,
    color: '#FFFFFF',
  },
  comingSoonPill: {
    backgroundColor: colors.bg,
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: radii.chip,
    borderWidth: 1,
    borderColor: colors.pinkLine,
  },
  comingSoonText: {
    fontSize: 13,
    fontFamily: typography.fontFamily.medium,
    color: colors.muted,
  },
  customSetBtn: {
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: colors.pinkAccent,
    borderRadius: radii.cardSmall,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  customSetIconCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: colors.pinkSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  customSetBtnText: {
    fontSize: 13,
    fontFamily: typography.fontFamily.bold,
    color: colors.roseText,
  },
  headerRowTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  addProblemSetBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.rose,
    borderRadius: radii.chip,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  addProblemSetBtnText: {
    fontSize: 12.5,
    fontFamily: typography.fontFamily.bold,
    color: '#FFFFFF',
  },
  sectionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  addInlineLink: {
    fontSize: 12.5,
    fontFamily: typography.fontFamily.bold,
    color: colors.roseText,
  },
  emptyUserSetCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.cardSmall,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    padding: 12,
  },
  emptyUserSetText: {
    fontSize: 12.5,
    fontFamily: typography.fontFamily.regular,
    color: colors.muted,
    lineHeight: 18,
  },
  userSetCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.cardSmall,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    padding: 12,
    gap: 6,
  },
  userSetTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  draftBadge: {
    backgroundColor: '#FEF3C7',
    borderRadius: 6,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  draftBadgeText: {
    fontSize: 10,
    fontFamily: typography.fontFamily.bold,
    color: '#92400E',
  },
  userSetCount: {
    marginLeft: 'auto',
    fontSize: 11.5,
    fontFamily: typography.fontFamily.medium,
    color: colors.muted,
  },
  userSetTitle: {
    fontSize: 15,
    fontFamily: typography.fontFamily.bold,
    color: colors.ink,
  },
  userSetModes: {
    fontSize: 12,
    fontFamily: typography.fontFamily.medium,
    color: colors.blue,
  },
  userSetSource: {
    fontSize: 11.5,
    fontFamily: typography.fontFamily.regular,
    color: colors.muted,
  },
  userSetActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 4,
    flexWrap: 'wrap',
  },
  userSetIconBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    borderRadius: radii.chip,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  userSetIconBtnText: {
    fontSize: 12,
    fontFamily: typography.fontFamily.bold,
    color: colors.ink,
  },
});
