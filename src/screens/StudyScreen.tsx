import React, { useEffect, useMemo, useState } from 'react';
import {
  Linking,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { TabScreenProps } from '../navigation/types';
import { colors, typography } from '../theme';
import {
  CardsIcon,
  ClockIcon,
  CloseIcon,
  EditIcon,
  FilterIcon,
  PinIcon,
  PlusIcon,
  SearchIcon,
} from '../components/Icons';
import { useCourses } from '../hooks/useCourses';
import { courseService } from '../services/courseService';
import { curriculumService } from '../services/curriculumService';
import { practiceService } from '../services/practiceService';
import { PomodoroState, studySessionService } from '../services/studySessionService';
import { Cluster, Course, CurriculumLesson, Formula, Primer, Source } from '../types';
import { StudyAddSheetModal } from '../components/StudyAddSheetModal';
import { NewCourseModal } from '../components/NewCourseModal';
import { CourseChaptersModal } from '../components/CourseChaptersModal';
import { PomodoroModal } from '../components/PomodoroModal';
import { StudyFlashcardsModal } from '../components/StudyFlashcardsModal';
import { NoteToFlashcardModal } from '../components/NoteToFlashcardModal';
import { FileRow } from '../components/FileRow';
import { FileActionSheetModal } from '../components/FileActionSheetModal';
import { SourceReaderModal } from '../components/SourceReaderModal';
import { PrimerReaderModal } from '../components/PrimerReaderModal';
import { BeamSupportReactionsModal } from '../components/BeamSupportReactionsModal';
import { FormulaDetailModal } from '../components/FormulaDetailModal';
import { CurriculumLessonModal } from '../components/CurriculumLessonModal';
import { formatSecondsToTimer } from '../utils/date';
import {
  downloadOriginalUploadedSource,
  exportStudyHtml,
  exportStudyPdf,
} from '../utils/exportStudy';

const SEMESTERS = ['1st Semester', '2nd Semester', 'Summer Term'];

export const StudyScreen: React.FC<TabScreenProps<'Study'>> = ({ navigation }) => {
  const insets = useSafeAreaInsets();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSemester, setSelectedSemester] = useState<string>('ALL');
  const [selectedClassId, setSelectedClassId] = useState<string>('ALL');
  const [selectedFileType, setSelectedFileType] = useState<string>('ALL');
  const [selectedTag, setSelectedTag] = useState<string>('ALL');
  const [showFiltersSheet, setShowFiltersSheet] = useState<boolean>(false);

  const [showAllPinned, setShowAllPinned] = useState<boolean>(false);
  const [showAllRecent, setShowAllRecent] = useState<boolean>(false);

  const {
    programs,
    courses,
    cluster,
    setCluster,
    pinnedSources,
    recentSources,
    addProgram,
    deleteProgram,
    addSubject,
    updateSubject,
    renameSubject,
    deleteSubject,
    addChapter,
    renameChapter,
    deleteChapter,
    reorderChapters,
    togglePinSource,
    addSource,
  } = useCourses(undefined, 'All');

  // Compact Pomodoro indicator state
  const [pomo, setPomo] = useState<PomodoroState>(() =>
    studySessionService.getPomodoroState()
  );

  useEffect(() => {
    const sync = () => setPomo(studySessionService.getPomodoroState());
    const unsub = studySessionService.subscribe(sync);
    return () => unsub();
  }, []);

  useEffect(() => {
    if (pomo.status !== 'running') return;
    const id = setInterval(() => {
      const latest = studySessionService.getPomodoroState();
      if (latest.remainingSeconds <= 0) {
        const res = studySessionService.completeCurrentPhase(true);
        setPomo(res.state);
      } else {
        setPomo(latest);
      }
    }, 1000);
    return () => clearInterval(id);
  }, [pomo.status]);

  // Modals state
  const [activeCourseFolder, setActiveCourseFolder] = useState<Course | null>(null);
  const [showAddSheet, setShowAddSheet] = useState(false);
  const [showNewCourseModal, setShowNewCourseModal] = useState(false);
  const [showPomodoroModal, setShowPomodoroModal] = useState(false);
  const [showFlashcardsModal, setShowFlashcardsModal] = useState(false);
  const [flashcardsCourseId, setFlashcardsCourseId] = useState<string | undefined>(undefined);
  const [flashcardsInitialTab, setFlashcardsInitialTab] = useState<'review' | 'generate'>('review');

  // File actions & readers
  const [actionSource, setActionSource] = useState<Source | null>(null);
  const [activePreviewSource, setActivePreviewSource] = useState<Source | null>(null);
  const [previewActionNotice, setPreviewActionNotice] = useState<string | null>(null);
  const [activePrimer, setActivePrimer] = useState<Primer | null>(null);
  const [activeFormula, setActiveFormula] = useState<Formula | null>(null);
  const [showBeamModal, setShowBeamModal] = useState(false);
  const [activeCurriculumLesson, setActiveCurriculumLesson] = useState<{
    course: ReturnType<typeof curriculumService.getCourseByAppCourseId>;
    lesson: CurriculumLesson;
  } | null>(null);
  const [noteCardDraft, setNoteCardDraft] = useState<{
    courseId: string;
    cluster: Cluster;
    front: string;
    back: string;
  } | null>(null);

  // Quick class name + semester edit modal directly from folder grid
  const [editingCourse, setEditingCourse] = useState<Course | null>(null);
  const [editClassName, setEditClassName] = useState('');
  const [editClassSemester, setEditClassSemester] = useState('1st Semester');

  const allCourses = courseService.getCoursesSync();
  const allSources = courseService.getAllSourcesSync();

  const availableClusters = useMemo(() => {
    const used = new Set<string>();
    allCourses.forEach((c) => {
      if (c.cluster) used.add(c.cluster);
    });
    const standardOrder: Cluster[] = ['PSAD', 'HGE', 'MSTE', 'Other'];
    return ['All', ...standardOrder.filter((cl) => used.has(cl))];
  }, [allCourses]);

  const availableSemesters = useMemo(() => {
    const sems = new Set<string>();
    allCourses.forEach((c) => {
      sems.add(c.semester || '1st Semester');
    });
    return Array.from(sems);
  }, [allCourses]);

  const availableFileTypes = useMemo(() => {
    const exts = new Set<string>();
    allSources.forEach((s) => {
      exts.add((s.fileExt || s.kind).toUpperCase());
    });
    return Array.from(exts).sort();
  }, [allSources]);

  const availableTags = useMemo(() => {
    const tags = new Set<string>();
    allSources.forEach((s) => {
      (s.tags || []).forEach((t) => tags.add(t));
    });
    return Array.from(tags).sort();
  }, [allSources]);

  const activeExtraFilterCount =
    (selectedSemester !== 'ALL' ? 1 : 0) +
    (selectedClassId !== 'ALL' ? 1 : 0) +
    (selectedFileType !== 'ALL' ? 1 : 0) +
    (selectedTag !== 'ALL' ? 1 : 0);

  const getCourseName = (courseId: string) =>
    allCourses.find((c) => c.id === courseId)?.name || 'General';

  const getCourseCluster = (courseId: string) =>
    allCourses.find((c) => c.id === courseId)?.cluster;

  const getCourseSemester = (courseId: string) =>
    allCourses.find((c) => c.id === courseId)?.semester || '1st Semester';

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const matchesSourceFilters = (src: Source) => {
    if (selectedClassId !== 'ALL' && src.courseId !== selectedClassId) return false;
    if (selectedSemester !== 'ALL' && getCourseSemester(src.courseId) !== selectedSemester) {
      return false;
    }
    const ext = (src.fileExt || src.kind).toUpperCase();
    if (selectedFileType !== 'ALL' && ext !== selectedFileType) return false;
    if (selectedTag !== 'ALL' && !(src.tags || []).includes(selectedTag)) return false;

    if (normalizedQuery) {
      const courseName = getCourseName(src.courseId).toLowerCase();
      const tagStr = (src.tags || []).join(' ').toLowerCase();
      const hit =
        src.title.toLowerCase().includes(normalizedQuery) ||
        courseName.includes(normalizedQuery) ||
        tagStr.includes(normalizedQuery) ||
        (src.noteBody || '').toLowerCase().includes(normalizedQuery);
      if (!hit) return false;
    }
    return true;
  };

  const filteredCourses = useMemo(() => {
    return courses.filter((c) => {
      if (selectedSemester !== 'ALL' && (c.semester || '1st Semester') !== selectedSemester) {
        return false;
      }
      if (selectedClassId !== 'ALL' && c.id !== selectedClassId) {
        return false;
      }
      const chs = courseService.getChaptersByCourseSync(c.id);
      const unsorted = courseService.getUnsortedSourcesSync(c.id);
      const courseSources = [...chs.flatMap((ch) => ch.sources), ...unsorted];

      if (selectedFileType !== 'ALL') {
        const hasType = courseSources.some(
          (s) => (s.fileExt || s.kind).toUpperCase() === selectedFileType
        );
        if (!hasType) return false;
      }
      if (selectedTag !== 'ALL') {
        const hasTag = courseSources.some((s) => (s.tags || []).includes(selectedTag));
        if (!hasTag) return false;
      }
      if (normalizedQuery) {
        const nameHit =
          c.name.toLowerCase().includes(normalizedQuery) ||
          (c.cluster || '').toLowerCase().includes(normalizedQuery) ||
          (c.semester || '').toLowerCase().includes(normalizedQuery);
        const chapterHit = chs.some(
          (ch) =>
            ch.name.toLowerCase().includes(normalizedQuery) ||
            ch.sources.some(
              (s) =>
                s.title.toLowerCase().includes(normalizedQuery) ||
                (s.tags || []).some((t) => t.toLowerCase().includes(normalizedQuery))
            )
        );
        if (!nameHit && !chapterHit) return false;
      }
      return true;
    });
  }, [courses, selectedSemester, selectedClassId, selectedFileType, selectedTag, normalizedQuery]);

  const coursesBySemester = useMemo(() => {
    const groups: Record<string, Course[]> = {};
    filteredCourses.forEach((c) => {
      const sem = c.semester || '1st Semester';
      if (!groups[sem]) groups[sem] = [];
      groups[sem].push(c);
    });
    return Object.entries(groups);
  }, [filteredCourses]);

  const filteredPinnedSources = useMemo(
    () => pinnedSources.filter(matchesSourceFilters),
    [pinnedSources, selectedClassId, selectedSemester, selectedFileType, selectedTag, normalizedQuery, courses]
  );

  // Exclude pinned files from Recently Added so there are no duplicate shortcuts
  const filteredRecentNonPinned = useMemo(
    () => recentSources.filter((s) => !s.pinned && matchesSourceFilters(s)),
    [recentSources, selectedClassId, selectedSemester, selectedFileType, selectedTag, normalizedQuery, courses]
  );

  const visiblePinnedSources = showAllPinned
    ? filteredPinnedSources
    : filteredPinnedSources.slice(0, 3);

  const visibleRecentSources = showAllRecent
    ? filteredRecentNonPinned
    : filteredRecentNonPinned.slice(0, 5);

  const openSourceItem = async (src: Source) => {
    if (src.id === 'src-str-pinned-beam' || src.companions?.primerId === 'primer-beam-reactions') {
      setShowBeamModal(true);
      return;
    }
    if (src.companions?.primerId) {
      const primer = await courseService.getPrimerById(src.companions.primerId);
      if (primer) {
        setActivePrimer(primer);
        return;
      }
    }
    if (src.companions?.formulaId) {
      const formula = courseService
        .getFormulasSync(src.courseId)
        .find((f) => f.id === src.companions?.formulaId);
      if (formula) {
        setActiveFormula(formula);
        return;
      }
    }
    if (src.companions?.lessonId) {
      const hit = curriculumService.getLessonById(src.companions.lessonId);
      if (hit) {
        setActiveCurriculumLesson({ course: hit.course, lesson: hit.lesson });
        return;
      }
    }
    setPreviewActionNotice(null);
    setActivePreviewSource(src);
  };

  const handleCreateNewFolder = async (data: {
    name: string;
    programId: string;
    semester?: string;
    cluster?: Cluster;
  }) => {
    const created = await addSubject(data);
    setActiveCourseFolder(created);
    return created;
  };

  const handleSaveCourseQuickEdit = async () => {
    if (!editingCourse || !editClassName.trim()) return;
    await updateSubject(editingCourse.id, {
      name: editClassName.trim(),
      semester: editClassSemester.trim() || '1st Semester',
    });
    setEditingCourse(null);
  };

  const clearAllFilters = () => {
    setCluster('All');
    setSelectedSemester('ALL');
    setSelectedClassId('ALL');
    setSelectedFileType('ALL');
    setSelectedTag('ALL');
  };

  const pomoIsActive = pomo.status === 'running' || pomo.status === 'paused';

  return (
    <View style={[styles.root, { paddingTop: Math.max(10, insets.top + 6) }]}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(24, insets.bottom + 18) },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.constrainedContainer}>
          {/* 1. COMPACT HEADER: Study, Add, Pomodoro, and Flashcards */}
          <View style={styles.header}>
            <View style={styles.headerTitleWrap}>
              <Text style={styles.headerTitle}>Study</Text>
              <Text style={styles.headerSub} numberOfLines={1}>
                Courses, notes &amp; tools
              </Text>
            </View>

            <View style={styles.headerActions}>
              <Pressable
                style={[styles.headerPillBtn, pomoIsActive && styles.headerPillBtnActive]}
                onPress={() => setShowPomodoroModal(true)}
                accessibilityRole="button"
                accessibilityLabel="Open Pomodoro timer"
              >
                <ClockIcon color={pomoIsActive ? '#FFFFFF' : colors.roseText} size={15} />
                <Text
                  style={[
                    styles.headerPillText,
                    pomoIsActive && {
                      color: '#FFFFFF',
                      fontFamily: typography.fontFamily.monoMedium,
                    },
                  ]}
                >
                  {pomoIsActive ? formatSecondsToTimer(pomo.remainingSeconds) : 'Timer'}
                </Text>
              </Pressable>

              <Pressable
                style={styles.headerPillBtn}
                onPress={() => {
                  setFlashcardsCourseId(undefined);
                  setFlashcardsInitialTab('review');
                  setShowFlashcardsModal(true);
                }}
                accessibilityRole="button"
                accessibilityLabel="Open Flashcards"
              >
                <CardsIcon color={colors.roseText} size={15} />
                <Text style={styles.headerPillText}>Cards</Text>
              </Pressable>

              <Pressable
                style={styles.headerAddBtn}
                onPress={() => setShowAddSheet(true)}
                accessibilityRole="button"
                accessibilityLabel="Add study material"
              >
                <PlusIcon color="#FFFFFF" size={20} strokeWidth={2.5} />
              </Pressable>
            </View>
          </View>

          {/* 2. SEARCH AND FILTERS */}
          <View style={styles.searchSection}>
            <View style={styles.searchBox}>
              <SearchIcon color={colors.muted} size={17} />
              <TextInput
                style={styles.searchInput}
                placeholder="Search classes, chapters, files, tags..."
                placeholderTextColor={colors.muted}
                value={searchQuery}
                onChangeText={setSearchQuery}
              />
              {searchQuery.length > 0 && (
                <Pressable
                  style={styles.searchClearBtn}
                  onPress={() => setSearchQuery('')}
                  accessibilityLabel="Clear search"
                >
                  <CloseIcon color={colors.muted} size={14} />
                </Pressable>
              )}
            </View>

            <View style={styles.filterBarRow}>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.clusterPillsScroll}
                style={{ flex: 1 }}
              >
                {availableClusters.map((cl) => {
                  const active = cluster === cl;
                  return (
                    <Pressable
                      key={cl}
                      style={[styles.clusterPill, active && styles.clusterPillActive]}
                      onPress={() => setCluster(cl)}
                    >
                      <Text
                        style={[styles.clusterPillText, active && styles.clusterPillTextActive]}
                      >
                        {cl}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>

              <Pressable
                style={[
                  styles.filterTriggerBtn,
                  activeExtraFilterCount > 0 && styles.filterTriggerBtnActive,
                ]}
                onPress={() => setShowFiltersSheet(true)}
                accessibilityRole="button"
                accessibilityLabel="More filters"
              >
                <FilterIcon
                  color={activeExtraFilterCount > 0 ? '#FFFFFF' : colors.roseText}
                  size={15}
                />
                <Text
                  style={[
                    styles.filterTriggerText,
                    activeExtraFilterCount > 0 && { color: '#FFFFFF' },
                  ]}
                >
                  Filters{activeExtraFilterCount > 0 ? ` (${activeExtraFilterCount})` : ''}
                </Text>
              </Pressable>
            </View>

            {/* Removable active-filter chips */}
            {(activeExtraFilterCount > 0 || cluster !== 'All') && (
              <View style={styles.activeChipsWrap}>
                {cluster !== 'All' && (
                  <Pressable style={styles.activeChip} onPress={() => setCluster('All')}>
                    <Text style={styles.activeChipText}>{cluster} ×</Text>
                  </Pressable>
                )}
                {selectedSemester !== 'ALL' && (
                  <Pressable
                    style={styles.activeChip}
                    onPress={() => setSelectedSemester('ALL')}
                  >
                    <Text style={styles.activeChipText}>{selectedSemester} ×</Text>
                  </Pressable>
                )}
                {selectedClassId !== 'ALL' && (
                  <Pressable style={styles.activeChip} onPress={() => setSelectedClassId('ALL')}>
                    <Text style={styles.activeChipText} numberOfLines={1}>
                      {getCourseName(selectedClassId)} ×
                    </Text>
                  </Pressable>
                )}
                {selectedFileType !== 'ALL' && (
                  <Pressable
                    style={styles.activeChip}
                    onPress={() => setSelectedFileType('ALL')}
                  >
                    <Text style={styles.activeChipText}>{selectedFileType} ×</Text>
                  </Pressable>
                )}
                {selectedTag !== 'ALL' && (
                  <Pressable style={styles.activeChip} onPress={() => setSelectedTag('ALL')}>
                    <Text style={styles.activeChipText}>#{selectedTag} ×</Text>
                  </Pressable>
                )}
                <Pressable style={styles.clearAllChip} onPress={clearAllFilters}>
                  <Text style={styles.clearAllChipText}>Clear all</Text>
                </Pressable>
              </View>
            )}
          </View>

          {/* 3. PINNED FILES */}
          <View style={styles.sectionBlock}>
            <View style={styles.sectionHeaderRow}>
              <Text style={styles.sectionTitle}>
                Pinned files ({filteredPinnedSources.length})
              </Text>
              {filteredPinnedSources.length > 3 && (
                <Pressable
                  style={styles.viewAllBtn}
                  onPress={() => setShowAllPinned((prev) => !prev)}
                >
                  <Text style={styles.viewAllText}>
                    {showAllPinned ? 'Show less' : `View all (${filteredPinnedSources.length})`}
                  </Text>
                </Pressable>
              )}
            </View>

            <View style={styles.listCard}>
              {filteredPinnedSources.length === 0 ? (
                <Text style={styles.emptyBoxText}>
                  No pinned files yet. Use any file’s ⋯ menu to pin key reviewers to the top.
                </Text>
              ) : (
                visiblePinnedSources.map((src, idx) => (
                  <FileRow
                    key={src.id}
                    source={src}
                    courseName={getCourseName(src.courseId)}
                    showCourseName
                    showPinnedIndicator
                    isLast={idx === visiblePinnedSources.length - 1}
                    onPress={() => openSourceItem(src)}
                    onPressActions={() => setActionSource(src)}
                  />
                ))
              )}
            </View>
          </View>

          {/* 4. CLASS FOLDERS GROUPED BY SEMESTER */}
          <View style={styles.sectionBlock}>
            <View style={styles.sectionHeaderRow}>
              <Text style={styles.sectionTitle}>
                Class folders ({filteredCourses.length})
              </Text>
              <Pressable
                style={styles.viewAllBtn}
                onPress={() => setShowNewCourseModal(true)}
              >
                <Text style={styles.viewAllText}>+ New folder</Text>
              </Pressable>
            </View>

            {coursesBySemester.length === 0 ? (
              <View style={styles.listCard}>
                <Text style={styles.emptyBoxText}>
                  No class folders match the active search or filters.
                </Text>
                <Pressable
                  style={styles.dashedNewFolderRow}
                  onPress={() => setShowNewCourseModal(true)}
                >
                  <PlusIcon color={colors.roseText} size={16} strokeWidth={2.5} />
                  <Text style={styles.dashedNewFolderText}>New class folder</Text>
                </Pressable>
              </View>
            ) : (
              coursesBySemester.map(([semesterName, semCourses], semIdx) => {
                const isLastSemester = semIdx === coursesBySemester.length - 1;
                return (
                  <View key={semesterName} style={styles.semesterGroup}>
                    <Text style={styles.semesterHeading}>{semesterName}</Text>
                    <View style={styles.folderGrid}>
                      {semCourses.map((course) => {
                        const actualChs = courseService.getChaptersByCourseSync(course.id);
                        const actualUnsorted = courseService.getUnsortedSourcesSync(course.id);
                        const actualSourcesCount =
                          actualChs.reduce((sum, ch) => sum + (ch.sources?.length || 0), 0) +
                          actualUnsorted.length;
                        const actualCards = practiceService.getCourseFlashcardCount(course.id);

                        return (
                          <View key={course.id} style={styles.folderCard}>
                            <View style={styles.folderTopRow}>
                              <Pressable
                                style={styles.folderBadgeTap}
                                onPress={() => setActiveCourseFolder(course)}
                              >
                                <View style={styles.clusterBadge}>
                                  <Text style={styles.clusterBadgeText}>
                                    {course.cluster || 'CE'}
                                  </Text>
                                </View>
                              </Pressable>
                              <Pressable
                                style={styles.folderEditBtn}
                                onPress={() => {
                                  setEditingCourse(course);
                                  setEditClassName(course.name);
                                  setEditClassSemester(course.semester || '1st Semester');
                                }}
                                accessibilityRole="button"
                                accessibilityLabel={`Edit ${course.name}`}
                              >
                                <EditIcon color={colors.muted} size={15} />
                              </Pressable>
                            </View>

                            <Pressable
                              style={({ pressed }) => [
                                styles.folderOpenArea,
                                pressed && { opacity: 0.84 },
                              ]}
                              onPress={() => setActiveCourseFolder(course)}
                              accessibilityRole="button"
                              accessibilityLabel={`Open ${course.name} class folder`}
                            >
                              <Text style={styles.folderTitle}>{course.name}</Text>

                              <Text style={styles.folderMeta}>
                                {actualChs.length} ch · {actualSourcesCount} files · {actualCards} cards
                              </Text>
                            </Pressable>
                          </View>
                        );
                      })}

                      {isLastSemester && (
                        <Pressable
                          style={[styles.folderCard, styles.newFolderCard]}
                          onPress={() => setShowNewCourseModal(true)}
                          accessibilityRole="button"
                          accessibilityLabel="Create new class folder"
                        >
                          <PlusIcon color={colors.roseText} size={20} strokeWidth={2.5} />
                          <Text style={styles.newFolderText}>New class folder</Text>
                        </Pressable>
                      )}
                    </View>
                  </View>
                );
              })
            )}
          </View>

          {/* 5. RECENTLY ADDED FILES (pinned excluded) */}
          <View style={styles.sectionBlock}>
            <View style={styles.sectionHeaderRow}>
              <Text style={styles.sectionTitle}>
                Recently added ({filteredRecentNonPinned.length})
              </Text>
              {filteredRecentNonPinned.length > 5 && (
                <Pressable
                  style={styles.viewAllBtn}
                  onPress={() => setShowAllRecent((prev) => !prev)}
                >
                  <Text style={styles.viewAllText}>
                    {showAllRecent
                      ? 'Show less'
                      : `View all (${filteredRecentNonPinned.length})`}
                  </Text>
                </Pressable>
              )}
            </View>

            <View style={styles.listCard}>
              {filteredRecentNonPinned.length === 0 ? (
                <Text style={styles.emptyBoxText}>
                  No unpinned recent materials match the current filters.
                </Text>
              ) : (
                visibleRecentSources.map((src, idx) => (
                  <FileRow
                    key={src.id}
                    source={src}
                    courseName={getCourseName(src.courseId)}
                    showCourseName
                    showPinnedIndicator={false}
                    isLast={idx === visibleRecentSources.length - 1}
                    onPress={() => openSourceItem(src)}
                    onPressActions={() => setActionSource(src)}
                  />
                ))
              )}
            </View>
          </View>
        </View>
      </ScrollView>

      {/* ================= BOTTOM SHEETS & MODALS ================= */}

      {/* Advanced Filters Bottom Sheet */}
      <Modal
        visible={showFiltersSheet}
        transparent
        animationType="slide"
        onRequestClose={() => setShowFiltersSheet(false)}
      >
        <View style={styles.sheetBackdrop}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setShowFiltersSheet(false)} />
          <View style={[styles.bottomSheet, { paddingBottom: Math.max(20, insets.bottom + 12) }]}>
            <View style={styles.grabHandle} />
            <View style={styles.sheetHeaderRow}>
              <Text style={styles.sheetTitle}>Filter materials</Text>
              <Pressable
                style={styles.sheetIconBtn}
                onPress={() => setShowFiltersSheet(false)}
                accessibilityLabel="Close filters"
              >
                <CloseIcon color={colors.muted} size={18} />
              </Pressable>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 420 }}>
              <Text style={styles.filterGroupLabel}>Semester</Text>
              <View style={styles.sheetChipsWrap}>
                <Pressable
                  style={[styles.sheetChip, selectedSemester === 'ALL' && styles.sheetChipActive]}
                  onPress={() => setSelectedSemester('ALL')}
                >
                  <Text
                    style={[
                      styles.sheetChipText,
                      selectedSemester === 'ALL' && styles.sheetChipTextActive,
                    ]}
                  >
                    All semesters
                  </Text>
                </Pressable>
                {availableSemesters.map((sem) => {
                  const active = selectedSemester === sem;
                  return (
                    <Pressable
                      key={sem}
                      style={[styles.sheetChip, active && styles.sheetChipActive]}
                      onPress={() => setSelectedSemester(active ? 'ALL' : sem)}
                    >
                      <Text style={[styles.sheetChipText, active && styles.sheetChipTextActive]}>
                        {sem}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <Text style={styles.filterGroupLabel}>Class</Text>
              <View style={styles.sheetChipsWrap}>
                <Pressable
                  style={[styles.sheetChip, selectedClassId === 'ALL' && styles.sheetChipActive]}
                  onPress={() => setSelectedClassId('ALL')}
                >
                  <Text
                    style={[
                      styles.sheetChipText,
                      selectedClassId === 'ALL' && styles.sheetChipTextActive,
                    ]}
                  >
                    All classes
                  </Text>
                </Pressable>
                {allCourses.map((c) => {
                  const active = selectedClassId === c.id;
                  return (
                    <Pressable
                      key={c.id}
                      style={[styles.sheetChip, active && styles.sheetChipActive]}
                      onPress={() => setSelectedClassId(active ? 'ALL' : c.id)}
                    >
                      <Text style={[styles.sheetChipText, active && styles.sheetChipTextActive]}>
                        {c.name}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <Text style={styles.filterGroupLabel}>Material Type</Text>
              <View style={styles.sheetChipsWrap}>
                <Pressable
                  style={[styles.sheetChip, selectedFileType === 'ALL' && styles.sheetChipActive]}
                  onPress={() => setSelectedFileType('ALL')}
                >
                  <Text
                    style={[
                      styles.sheetChipText,
                      selectedFileType === 'ALL' && styles.sheetChipTextActive,
                    ]}
                  >
                    All types
                  </Text>
                </Pressable>
                {availableFileTypes.map((ext) => {
                  const active = selectedFileType === ext;
                  return (
                    <Pressable
                      key={ext}
                      style={[styles.sheetChip, active && styles.sheetChipActive]}
                      onPress={() => setSelectedFileType(active ? 'ALL' : ext)}
                    >
                      <Text style={[styles.sheetChipText, active && styles.sheetChipTextActive]}>
                        {ext}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              {availableTags.length > 0 && (
                <>
                  <Text style={styles.filterGroupLabel}>Tag</Text>
                  <View style={styles.sheetChipsWrap}>
                    <Pressable
                      style={[styles.sheetChip, selectedTag === 'ALL' && styles.sheetChipActive]}
                      onPress={() => setSelectedTag('ALL')}
                    >
                      <Text
                        style={[
                          styles.sheetChipText,
                          selectedTag === 'ALL' && styles.sheetChipTextActive,
                        ]}
                      >
                        All tags
                      </Text>
                    </Pressable>
                    {availableTags.map((tag) => {
                      const active = selectedTag === tag;
                      return (
                        <Pressable
                          key={tag}
                          style={[styles.sheetChip, active && styles.sheetChipActive]}
                          onPress={() => setSelectedTag(active ? 'ALL' : tag)}
                        >
                          <Text
                            style={[styles.sheetChipText, active && styles.sheetChipTextActive]}
                          >
                            #{tag}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </>
              )}
            </ScrollView>

            <View style={styles.dialogBtns}>
              <Pressable style={styles.secondaryBtn} onPress={clearAllFilters}>
                <Text style={styles.secondaryBtnText}>Reset</Text>
              </Pressable>
              <Pressable style={styles.primaryBtn} onPress={() => setShowFiltersSheet(false)}>
                <Text style={styles.primaryBtnText}>Done</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* File Actions Bottom Sheet */}
      <FileActionSheetModal
        visible={Boolean(actionSource)}
        source={actionSource}
        courses={allCourses}
        onClose={() => setActionSource(null)}
      />

      {/* Add Study Material Bottom Sheet */}
      <StudyAddSheetModal
        visible={showAddSheet}
        courses={allCourses}
        onClose={() => setShowAddSheet(false)}
        onAddSource={addSource}
      />

      {/* New Course Folder Modal */}
      <NewCourseModal
        visible={showNewCourseModal}
        programs={programs}
        courses={allCourses}
        onClose={() => setShowNewCourseModal(false)}
        onCreateSubject={handleCreateNewFolder}
        onAddProgram={addProgram}
        onDeleteProgram={deleteProgram}
      />

      {/* Full-screen Class -> Chapter -> Material Browser */}
      <CourseChaptersModal
        visible={Boolean(activeCourseFolder)}
        course={activeCourseFolder}
        programs={programs}
        allCourses={allCourses}
        onClose={() => setActiveCourseFolder(null)}
        onRenameSubject={renameSubject}
        onUpdateSubject={updateSubject}
        onDeleteSubject={deleteSubject}
        onAddChapter={addChapter}
        onRenameChapter={renameChapter}
        onDeleteChapter={deleteChapter}
        onReorderChapters={reorderChapters}
        onAddSource={addSource}
        onTogglePinSource={togglePinSource}
        onOpenSolve={(templateId, title) => {
          navigation.navigate('Solve', { templateId, title });
        }}
        onOpenCourseFlashcards={(targetCourse, initialTab = 'review') => {
          setActiveCourseFolder(null);
          setFlashcardsCourseId(targetCourse.id);
          setFlashcardsInitialTab(initialTab);
          setShowFlashcardsModal(true);
        }}
      />

      {/* Pomodoro Modal */}
      <PomodoroModal
        visible={showPomodoroModal}
        courses={allCourses}
        onClose={() => setShowPomodoroModal(false)}
      />

      {/* Study Flashcards Library & Generator Modal */}
      <StudyFlashcardsModal
        visible={showFlashcardsModal}
        courses={allCourses}
        initialCourseId={flashcardsCourseId}
        initialCluster={cluster}
        initialTab={flashcardsInitialTab}
        onClose={() => setShowFlashcardsModal(false)}
      />

      {/* Note to Flashcard Modal */}
      <NoteToFlashcardModal
        visible={Boolean(noteCardDraft)}
        courseId={noteCardDraft?.courseId || allCourses[0]?.id || 'deformable'}
        cluster={noteCardDraft?.cluster || 'PSAD'}
        initialFront={noteCardDraft?.front}
        initialBack={noteCardDraft?.back}
        onClose={() => setNoteCardDraft(null)}
      />

      {/* Quick Class Name & Semester Edit Modal */}
      <Modal
        visible={Boolean(editingCourse)}
        transparent
        animationType="fade"
        onRequestClose={() => setEditingCourse(null)}
      >
        <View style={styles.centerOverlay}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setEditingCourse(null)} />
          <View style={styles.dialogCard}>
            <Text style={styles.dialogTitle}>Edit Class &amp; Semester</Text>
            <TextInput
              style={styles.input}
              value={editClassName}
              onChangeText={setEditClassName}
              placeholder="Class name"
              placeholderTextColor={colors.muted}
            />
            <View style={styles.sheetChipsWrap}>
              {SEMESTERS.map((sem) => {
                const active = editClassSemester === sem;
                return (
                  <Pressable
                    key={sem}
                    style={[styles.sheetChip, active && styles.sheetChipActive]}
                    onPress={() => setEditClassSemester(sem)}
                  >
                    <Text style={[styles.sheetChipText, active && styles.sheetChipTextActive]}>
                      {sem}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <View style={styles.dialogBtns}>
              <Pressable style={styles.secondaryBtn} onPress={() => setEditingCourse(null)}>
                <Text style={styles.secondaryBtnText}>Cancel</Text>
              </Pressable>
              <Pressable style={styles.primaryBtn} onPress={handleSaveCourseQuickEdit}>
                <Text style={styles.primaryBtnText}>Save</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* File Reader / Sample Attach-File Viewer */}
      <SourceReaderModal
        visible={Boolean(activePreviewSource)}
        source={activePreviewSource}
        courseName={activePreviewSource ? getCourseName(activePreviewSource.courseId) : ''}
        onClose={() => setActivePreviewSource(null)}
        onSourceUpdated={(updated) => setActivePreviewSource(updated)}
        onCreateCardFromSource={(src) => {
          setActivePreviewSource(null);
          setNoteCardDraft({
            courseId: src.courseId,
            cluster: getCourseCluster(src.courseId) || 'PSAD',
            front: `Key concept from ${src.title}`,
            back: src.noteBody || '',
          });
        }}
      />

      {/* Specialized Readers (Primers, Beam Reactions, Formulas, Lessons) */}
      <PrimerReaderModal
        visible={Boolean(activePrimer)}
        primer={activePrimer}
        courseName={activePrimer ? getCourseName(activePrimer.courseId) : ''}
        cluster={activePrimer ? getCourseCluster(activePrimer.courseId) : undefined}
        onClose={() => setActivePrimer(null)}
      />

      <BeamSupportReactionsModal
        visible={showBeamModal}
        onClose={() => setShowBeamModal(false)}
        onNavigateToSolve={() => {
          setShowBeamModal(false);
          navigation.navigate('Solve', {
            templateId: 'beam_reactions_guided',
            title: 'Beam Support Reactions',
          });
        }}
      />

      <FormulaDetailModal
        visible={Boolean(activeFormula)}
        formula={activeFormula}
        courseName={activeFormula ? getCourseName(activeFormula.courseId) : ''}
        onClose={() => setActiveFormula(null)}
        onTogglePin={async (formulaId) => {
          const updated = await courseService.togglePinFormula(formulaId);
          setActiveFormula(updated);
        }}
      />

      <CurriculumLessonModal
        visible={Boolean(activeCurriculumLesson)}
        course={activeCurriculumLesson?.course ?? null}
        lesson={activeCurriculumLesson?.lesson || null}
        initialMode="study"
        onClose={() => setActiveCurriculumLesson(null)}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
  },
  constrainedContainer: {
    width: '100%',
    maxWidth: 780,
    alignSelf: 'center',
    gap: 18,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingTop: 2,
  },
  headerTitleWrap: {
    flex: 1,
    minWidth: 0,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: '800',
    color: colors.ink,
    fontFamily: typography.fontFamily.regular,
  },
  headerSub: {
    fontSize: 12.5,
    fontWeight: '600',
    color: colors.muted,
    fontFamily: typography.fontFamily.regular,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 0,
  },
  headerPillBtn: {
    minHeight: 44,
    paddingHorizontal: 11,
    borderRadius: 22,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  headerPillBtnActive: {
    backgroundColor: colors.rose,
    borderColor: colors.rose,
  },
  headerPillText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: colors.roseText,
    fontFamily: typography.fontFamily.regular,
  },
  headerAddBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.rose,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchSection: {
    gap: 10,
  },
  searchBox: {
    minHeight: 46,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    borderRadius: 14,
    paddingLeft: 12,
    paddingRight: 4,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    minHeight: 44,
    fontSize: 14,
    color: colors.ink,
    fontFamily: typography.fontFamily.regular,
  },
  searchClearBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterBarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  clusterPillsScroll: {
    gap: 6,
    paddingRight: 4,
  },
  clusterPill: {
    minHeight: 38,
    paddingHorizontal: 13,
    borderRadius: 19,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    justifyContent: 'center',
  },
  clusterPillActive: {
    backgroundColor: colors.rose,
    borderColor: colors.rose,
  },
  clusterPillText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: colors.roseText,
    fontFamily: typography.fontFamily.regular,
  },
  clusterPillTextActive: {
    color: '#FFFFFF',
  },
  filterTriggerBtn: {
    minHeight: 40,
    paddingHorizontal: 12,
    borderRadius: 20,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    flexShrink: 0,
  },
  filterTriggerBtnActive: {
    backgroundColor: colors.blue,
    borderColor: colors.blue,
  },
  filterTriggerText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: colors.roseText,
    fontFamily: typography.fontFamily.regular,
  },
  activeChipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    alignItems: 'center',
  },
  activeChip: {
    minHeight: 32,
    paddingHorizontal: 10,
    borderRadius: 16,
    backgroundColor: colors.pinkSoft,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    justifyContent: 'center',
    maxWidth: 200,
  },
  activeChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.roseText,
    fontFamily: typography.fontFamily.regular,
  },
  clearAllChip: {
    minHeight: 32,
    paddingHorizontal: 8,
    justifyContent: 'center',
  },
  clearAllChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.blue,
    fontFamily: typography.fontFamily.regular,
  },
  sectionBlock: {
    gap: 10,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.ink,
    fontFamily: typography.fontFamily.regular,
  },
  viewAllBtn: {
    minHeight: 36,
    paddingHorizontal: 8,
    justifyContent: 'center',
  },
  viewAllText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.roseText,
    fontFamily: typography.fontFamily.regular,
  },
  listCard: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    overflow: 'hidden',
  },
  emptyBoxText: {
    padding: 16,
    fontSize: 13,
    color: colors.muted,
    fontFamily: typography.fontFamily.regular,
    lineHeight: 19,
  },
  dashedNewFolderRow: {
    margin: 12,
    minHeight: 46,
    borderRadius: 12,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: colors.roseText,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  dashedNewFolderText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: colors.roseText,
    fontFamily: typography.fontFamily.regular,
  },
  semesterGroup: {
    gap: 8,
    marginTop: 2,
  },
  semesterHeading: {
    fontSize: 12,
    fontWeight: '800',
    color: colors.roseText,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    fontFamily: typography.fontFamily.regular,
  },
  folderGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 10,
  },
  folderCard: {
    width: '48.6%',
    backgroundColor: colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    paddingLeft: 12,
    paddingRight: 6,
    paddingTop: 6,
    paddingBottom: 12,
    justifyContent: 'space-between',
    gap: 8,
    minHeight: 118,
  },
  folderTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  folderBadgeTap: {
    flex: 1,
    alignItems: 'flex-start',
    justifyContent: 'center',
    minHeight: 36,
  },
  folderOpenArea: {
    flex: 1,
    justifyContent: 'space-between',
    gap: 8,
  },
  clusterBadge: {
    backgroundColor: colors.pinkSoft,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  clusterBadgeText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: colors.roseText,
    fontFamily: typography.fontFamily.regular,
  },
  folderEditBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  folderTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.ink,
    fontFamily: typography.fontFamily.regular,
    lineHeight: 19,
    paddingRight: 6,
  },
  folderMeta: {
    fontSize: 11.5,
    fontWeight: '600',
    color: colors.muted,
    fontFamily: typography.fontFamily.regular,
    paddingRight: 6,
  },
  newFolderCard: {
    borderStyle: 'dashed',
    borderWidth: 1.5,
    borderColor: colors.roseText,
    backgroundColor: '#FFF9FB',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
    gap: 8,
  },
  newFolderText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.roseText,
    textAlign: 'center',
    fontFamily: typography.fontFamily.regular,
  },
  sheetBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(58, 37, 48, 0.36)',
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  bottomSheet: {
    width: '100%',
    maxWidth: 620,
    backgroundColor: colors.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 18,
    paddingTop: 10,
    gap: 10,
  },
  grabHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.pinkLine,
    alignSelf: 'center',
    marginBottom: 4,
  },
  sheetHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  sheetTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: colors.ink,
    fontFamily: typography.fontFamily.regular,
  },
  sheetIconBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.pinkSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterGroupLabel: {
    fontSize: 12,
    fontWeight: '800',
    color: colors.roseText,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    marginTop: 12,
    marginBottom: 8,
    fontFamily: typography.fontFamily.regular,
  },
  sheetChipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  sheetChip: {
    minHeight: 38,
    paddingHorizontal: 12,
    borderRadius: 12,
    backgroundColor: colors.pinkSoft,
    justifyContent: 'center',
    alignItems: 'center',
  },
  sheetChipActive: {
    backgroundColor: colors.blue,
  },
  sheetChipText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: colors.roseText,
    fontFamily: typography.fontFamily.regular,
  },
  sheetChipTextActive: {
    color: '#FFFFFF',
  },
  centerOverlay: {
    flex: 1,
    backgroundColor: 'rgba(58, 37, 48, 0.4)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  dialogCard: {
    width: '100%',
    maxWidth: 460,
    backgroundColor: colors.surface,
    borderRadius: 20,
    padding: 18,
    gap: 12,
  },
  dialogTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: colors.ink,
    fontFamily: typography.fontFamily.regular,
  },
  dialogCopy: {
    fontSize: 13.5,
    color: colors.muted,
    lineHeight: 20,
    fontFamily: typography.fontFamily.regular,
  },
  input: {
    borderWidth: 1,
    borderColor: colors.pinkLine,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 14.5,
    color: colors.ink,
    backgroundColor: colors.bg,
    fontFamily: typography.fontFamily.regular,
  },
  dialogBtns: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 6,
  },
  secondaryBtn: {
    flex: 1,
    minHeight: 44,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.ink,
    fontFamily: typography.fontFamily.regular,
  },
  primaryBtn: {
    flex: 1,
    minHeight: 44,
    borderRadius: 14,
    backgroundColor: colors.blue,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
    fontFamily: typography.fontFamily.regular,
  },
  previewMeta: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.muted,
    fontFamily: typography.fontFamily.regular,
    marginTop: 2,
  },
  previewBody: {
    fontSize: 14,
    lineHeight: 22,
    color: colors.ink,
    fontFamily: typography.fontFamily.regular,
  },
  noticeText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: colors.roseText,
    fontFamily: typography.fontFamily.regular,
  },
});
