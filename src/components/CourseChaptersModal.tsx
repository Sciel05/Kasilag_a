import React, { useCallback, useEffect, useState } from 'react';
import {
  Modal,
  View,
  Text,
  Pressable,
  ScrollView,
  TextInput,
  Linking,
  StyleSheet,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, typography } from '../theme';
import {
  Course,
  Chapter,
  Source,
  Program,
  Formula,
  CurriculumLesson,
  Primer,
  VideoExplanation,
} from '../types';
import { courseService } from '../services/courseService';
import { practiceService } from '../services/practiceService';
import { curriculumService } from '../services/curriculumService';
import { videoService } from '../services/videoService';
import { YouTubePlayerModal } from './YouTubePlayerModal';
import { VideoFormModal } from './VideoFormModal';
import { FormulaDetailModal } from './FormulaDetailModal';
import { CurriculumLessonModal } from './CurriculumLessonModal';
import { NoteToFlashcardModal } from './NoteToFlashcardModal';
import { PrimerReaderModal } from './PrimerReaderModal';
import { BeamSupportReactionsModal } from './BeamSupportReactionsModal';
import { FileRow } from './FileRow';
import { FileActionSheetModal } from './FileActionSheetModal';
import { StudyAddSheetModal } from './StudyAddSheetModal';
import { SourceReaderModal } from './SourceReaderModal';
import {
  downloadOriginalUploadedSource,
  exportStudyHtml,
  exportStudyPdf,
} from '../utils/exportStudy';
import {
  ArrowLeftIcon,
  CardsIcon,
  ChevronRightIcon,
  CloseIcon,
  EditIcon,
  MoreVerticalIcon,
  PinIcon,
  PlayIcon,
  PlusIcon,
  PracticeIcon,
  TrashIcon,
} from './Icons';

interface CourseChaptersModalProps {
  visible: boolean;
  course: Course | null;
  programs: Program[];
  allCourses: Course[];
  onClose: () => void;
  onRenameSubject: (id: string, newName: string) => Promise<any>;
  onUpdateSubject?: (id: string, patch: { name?: string; semester?: string }) => Promise<any>;
  onDeleteSubject: (id: string) => Promise<any>;
  onAddChapter: (courseId: string, name: string) => Promise<any>;
  onRenameChapter: (courseId: string, chapterId: string, newName: string) => Promise<any>;
  onDeleteChapter: (courseId: string, chapterId: string) => Promise<any>;
  onReorderChapters: (courseId: string, chapterIds: string[]) => Promise<any>;
  onAddSource?: (courseId: string, source: any, chapterId?: string) => Promise<any>;
  onTogglePinSource: (sourceId: string) => Promise<any>;
  onOpenSolve?: (templateId: string, title?: string) => void;
  onOpenCourseFlashcards?: (course: Course, initialTab?: 'review' | 'generate') => void;
  onSourcesMutated?: () => void;
}

const SEMESTERS = ['1st Semester', '2nd Semester', 'Summer Term'];

export const CourseChaptersModal: React.FC<CourseChaptersModalProps> = ({
  visible,
  course,
  programs,
  allCourses,
  onClose,
  onRenameSubject,
  onUpdateSubject,
  onDeleteSubject,
  onAddChapter,
  onRenameChapter,
  onDeleteChapter,
  onReorderChapters,
  onAddSource,
  onTogglePinSource,
  onOpenSolve,
  onOpenCourseFlashcards,
  onSourcesMutated,
}) => {
  const insets = useSafeAreaInsets();

  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [unsortedSources, setUnsortedSources] = useState<Source[]>([]);
  const [collapsedChapters, setCollapsedChapters] = useState<Record<string, boolean>>({});
  const [resourcesCollapsed, setResourcesCollapsed] = useState(false);

  // Content viewers
  const [activeFormula, setActiveFormula] = useState<Formula | null>(null);
  const [activePrimer, setActivePrimer] = useState<Primer | null>(null);
  const [showBeamModal, setShowBeamModal] = useState(false);
  const [activeCurriculumLesson, setActiveCurriculumLesson] = useState<{
    lesson: CurriculumLesson;
    mode: 'study' | 'practice';
  } | null>(null);
  const [activePreviewSource, setActivePreviewSource] = useState<Source | null>(null);
  const [previewActionNotice, setPreviewActionNotice] = useState<string | null>(null);
  const [noteCardDraft, setNoteCardDraft] = useState<{ front: string; back: string } | null>(null);

  // Action bottom sheet for files
  const [actionSource, setActionSource] = useState<Source | null>(null);

  // Class overflow / edit / delete dialogs
  const [showSubjectMenu, setShowSubjectMenu] = useState(false);
  const [showEditSubjectModal, setShowEditSubjectModal] = useState(false);
  const [editSubjectName, setEditSubjectName] = useState('');
  const [editSubjectSemester, setEditSubjectSemester] = useState('1st Semester');
  const [confirmDeleteSubject, setConfirmDeleteSubject] = useState(false);

  // Chapter overflow / add / rename / delete dialogs
  const [showAddChapterModal, setShowAddChapterModal] = useState(false);
  const [newChapterName, setNewChapterName] = useState('');
  const [activeChapterForMenu, setActiveChapterForMenu] = useState<Chapter | null>(null);
  const [showRenameChapterModal, setShowRenameChapterModal] = useState(false);
  const [renameChapterName, setRenameChapterName] = useState('');
  const [chapterToConfirmDelete, setChapterToConfirmDelete] = useState<Chapter | null>(null);
  const [addSheetTarget, setAddSheetTarget] = useState<{
    visible: boolean;
    chapterId?: string;
  }>({ visible: false });
  const [showResourcesMenu, setShowResourcesMenu] = useState(false);

  // Video explanations state
  const [courseVideos, setCourseVideos] = useState<VideoExplanation[]>([]);
  const [playingVideo, setPlayingVideo] = useState<{
    video: VideoExplanation;
    startSeconds: number;
  } | null>(null);
  const [videoFormTarget, setVideoFormTarget] = useState<{
    visible: boolean;
    chapterId?: string;
    topic?: string;
    editing?: VideoExplanation | null;
  }>({ visible: false });

  const loadFolderData = useCallback(async () => {
    if (!course) return;
    const [chs, unsorted] = await Promise.all([
      courseService.getChaptersByCourse(course.id),
      courseService.getUnsortedSources(course.id),
    ]);
    setChapters(chs);
    setUnsortedSources(unsorted);
    setCourseVideos(videoService.getAllVideos().filter((v) => v.courseId === course.id));
  }, [course?.id]);

  useEffect(() => {
    if (visible && course) {
      loadFolderData();
      const unsubCourses = courseService.subscribe(() => {
        loadFolderData();
      });
      const unsubVideos = videoService.subscribe(() => {
        setCourseVideos(videoService.getAllVideos().filter((v) => v.courseId === course.id));
      });
      return () => {
        unsubCourses();
        unsubVideos();
      };
    }
  }, [visible, course, loadFolderData]);

  if (!course) return null;

  const currentCourse = allCourses.find((c) => c.id === course.id) || course;
  const currentProgram = programs.find((p) => p.id === currentCourse.programId);
  const semesterLabel = currentCourse.semester || '1st Semester';
  const actualSourcesCount =
    chapters.reduce((sum, ch) => sum + (ch.sources?.length || 0), 0) + unsortedSources.length;
  const actualCardsCount = practiceService.getCourseFlashcardCount(currentCourse.id);
  const curriculumCourse = curriculumService.getCourseByAppCourseId(currentCourse.id);

  const solveTemplateId =
    currentCourse.id === 'deformable'
      ? 'torsion_hollow'
      : currentCourse.id === 'structural'
      ? 'beam_reactions_guided'
      : undefined;

  const toggleChapterCollapse = (chId: string) => {
    setCollapsedChapters((prev) => ({
      ...prev,
      [chId]: !prev[chId],
    }));
  };

  const openSourceItem = async (item: Source) => {
    if (
      item.id === 'src-str-pinned-beam' ||
      item.companions?.primerId === 'primer-beam-reactions'
    ) {
      setShowBeamModal(true);
      return;
    }

    if (item.companions?.primerId) {
      const primer = await courseService.getPrimerById(item.companions.primerId);
      if (primer) {
        setActivePrimer(primer);
        return;
      }
    }

    if (item.companions?.formulaId) {
      const formula = courseService
        .getFormulasSync(currentCourse.id)
        .find((f) => f.id === item.companions?.formulaId);
      if (formula) {
        setActiveFormula(formula);
        return;
      }
    }

    if (item.companions?.lessonId) {
      const hit = curriculumService.getLessonById(item.companions.lessonId);
      if (hit) {
        setActiveCurriculumLesson({ lesson: hit.lesson, mode: 'study' });
        return;
      }
    }

    setPreviewActionNotice(null);
    setActivePreviewSource(item);
  };

  const handleSaveSubjectEdit = async () => {
    const trimmed = editSubjectName.trim();
    if (!trimmed) return;
    if (onUpdateSubject) {
      await onUpdateSubject(currentCourse.id, {
        name: trimmed,
        semester: editSubjectSemester,
      });
    } else {
      await onRenameSubject(currentCourse.id, trimmed);
    }
    setShowEditSubjectModal(false);
    onSourcesMutated?.();
  };

  const handleConfirmDeleteSubject = async () => {
    await onDeleteSubject(currentCourse.id);
    setConfirmDeleteSubject(false);
    onSourcesMutated?.();
    onClose();
  };

  const handleSaveNewChapter = async () => {
    const trimmed = newChapterName.trim();
    if (!trimmed) return;
    await onAddChapter(currentCourse.id, trimmed);
    setShowAddChapterModal(false);
    setNewChapterName('');
    await loadFolderData();
    onSourcesMutated?.();
  };

  const handleSaveRenameChapter = async () => {
    if (!activeChapterForMenu) return;
    const trimmed = renameChapterName.trim();
    if (!trimmed) return;
    await onRenameChapter(currentCourse.id, activeChapterForMenu.id, trimmed);
    setShowRenameChapterModal(false);
    setActiveChapterForMenu(null);
    await loadFolderData();
    onSourcesMutated?.();
  };

  const handleMoveChapter = async (ch: Chapter, direction: 'up' | 'down') => {
    setActiveChapterForMenu(null);
    const idx = chapters.findIndex((c) => c.id === ch.id);
    if (idx === -1) return;
    const nextIdx = direction === 'up' ? idx - 1 : idx + 1;
    if (nextIdx < 0 || nextIdx >= chapters.length) return;
    const copy = [...chapters];
    const [moved] = copy.splice(idx, 1);
    copy.splice(nextIdx, 0, moved);
    await onReorderChapters(
      currentCourse.id,
      copy.map((c) => c.id)
    );
    await loadFolderData();
  };

  const handleConfirmDeleteChapter = async () => {
    if (!chapterToConfirmDelete) return;
    await onDeleteChapter(currentCourse.id, chapterToConfirmDelete.id);
    setChapterToConfirmDelete(null);
    await loadFolderData();
    onSourcesMutated?.();
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
      onRequestClose={onClose}
    >
      <View
        style={[
          styles.pageRoot,
          {
            paddingTop: Math.max(10, insets.top),
            paddingBottom: Math.max(12, insets.bottom),
          },
        ]}
      >
        <View style={styles.constrainedFrame}>
          {/* Top Navigation Bar */}
          <View style={styles.topBar}>
            <Pressable
              style={styles.navIconBtn}
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Back to Study"
            >
              <ArrowLeftIcon color={colors.ink} size={20} />
            </Pressable>

            <View style={styles.hierarchyWrap}>
              <Text style={styles.eyebrow} numberOfLines={1}>
                {semesterLabel}
                {currentCourse.cluster ? ` · ${currentCourse.cluster}` : ''}
                {currentProgram ? ` · ${currentProgram.name}` : ''}
              </Text>
              <Text style={styles.classTitle} numberOfLines={2}>
                {currentCourse.name}
              </Text>
              <Text style={styles.countsLine}>
                {chapters.length} {chapters.length === 1 ? 'chapter' : 'chapters'} ·{' '}
                {actualSourcesCount} {actualSourcesCount === 1 ? 'material' : 'materials'} ·{' '}
                {actualCardsCount} {actualCardsCount === 1 ? 'card' : 'cards'}
              </Text>
            </View>

            <Pressable
              style={styles.navIconBtn}
              onPress={() => setShowSubjectMenu(true)}
              accessibilityRole="button"
              accessibilityLabel="Class folder options"
            >
              <MoreVerticalIcon color={colors.ink} size={20} />
            </Pressable>
          </View>

          {/* Compact Action Row */}
          <View style={styles.actionBar}>
            {onOpenCourseFlashcards && (
              <>
                <Pressable
                  style={styles.actionBtn}
                  onPress={() => onOpenCourseFlashcards(currentCourse, 'review')}
                >
                  <CardsIcon color={colors.roseText} size={15} />
                  <Text style={styles.actionBtnText} numberOfLines={1}>
                    Review cards
                  </Text>
                </Pressable>
                <Pressable
                  style={styles.actionBtn}
                  onPress={() => onOpenCourseFlashcards(currentCourse, 'generate')}
                >
                  <PlusIcon color={colors.roseText} size={15} strokeWidth={2.4} />
                  <Text style={styles.actionBtnText} numberOfLines={1}>
                    Generate cards
                  </Text>
                </Pressable>
              </>
            )}

            {(solveTemplateId && onOpenSolve) || curriculumCourse?.lessons[0] ? (
              <Pressable
                style={[styles.actionBtn, styles.actionBtnPrimary]}
                onPress={() => {
                  if (solveTemplateId && onOpenSolve) {
                    onClose();
                    onOpenSolve(solveTemplateId, currentCourse.name);
                  } else if (curriculumCourse?.lessons[0]) {
                    setActiveCurriculumLesson({
                      lesson: curriculumCourse.lessons[0],
                      mode: 'practice',
                    });
                  }
                }}
              >
                <PracticeIcon color="#FFFFFF" size={14} />
                <Text style={styles.actionBtnPrimaryText} numberOfLines={1}>
                  Practice
                </Text>
              </Pressable>
            ) : null}
          </View>

          {/* Unified Chapter List */}
          <ScrollView
            style={styles.scrollArea}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
          >
            {chapters.map((ch) => {
              const isCollapsed = Boolean(collapsedChapters[ch.id]);
              return (
                <View key={ch.id} style={styles.chapterCard}>
                  <View style={styles.chapterHeader}>
                    <Pressable
                      style={styles.chapterToggleArea}
                      onPress={() => toggleChapterCollapse(ch.id)}
                      accessibilityRole="button"
                      accessibilityLabel={`${ch.name}, ${ch.sources.length} materials`}
                    >
                      <ChevronRightIcon
                        color={colors.muted}
                        size={16}
                        style={{
                          transform: [{ rotate: isCollapsed ? '0deg' : '90deg' }],
                        }}
                      />
                      <View style={styles.chapterTextWrap}>
                        <Text style={styles.chapterTitle} numberOfLines={2}>
                          {ch.name}
                        </Text>
                        <Text style={styles.chapterMeta}>
                          {ch.sources.length} {ch.sources.length === 1 ? 'material' : 'materials'}
                          {ch.keyFormulas?.length ? ` · ${ch.keyFormulas.length} formulas` : ''}
                        </Text>
                      </View>
                    </Pressable>

                    <Pressable
                      style={styles.overflowBtn}
                      onPress={() => setActiveChapterForMenu(ch)}
                      accessibilityRole="button"
                      accessibilityLabel={`Options for ${ch.name}`}
                    >
                      <MoreVerticalIcon color={colors.muted} size={18} />
                    </Pressable>
                  </View>

                  {!isCollapsed && (
                    <View style={styles.chapterBody}>
                      {ch.sources.length === 0 ? (
                        <Text style={styles.emptyText}>
                          No materials in this chapter yet. Open the chapter menu to add one.
                        </Text>
                      ) : (
                        ch.sources.map((item, idx) => (
                          <FileRow
                            key={item.id}
                            source={item}
                            showCourseName={false}
                            isLast={idx === ch.sources.length - 1}
                            onPress={() => openSourceItem(item)}
                            onPressActions={() => setActionSource(item)}
                          />
                        ))
                      )}

                      {/* Video Explanations Section inside Chapter */}
                      {(() => {
                        const chapterVideos = courseVideos.filter(
                          (v) =>
                            v.chapterId === ch.id ||
                            (!v.chapterId && ch.order === 1)
                        );
                        return (
                          <View style={styles.chapterVideosBox}>
                            <View style={styles.chapterVideosHeader}>
                              <Text style={styles.chapterVideosLabel}>
                                VIDEO EXPLANATIONS ({chapterVideos.length})
                              </Text>
                              <Pressable
                                style={styles.addVideoMiniBtn}
                                onPress={() =>
                                  setVideoFormTarget({
                                    visible: true,
                                    chapterId: ch.id,
                                    topic: ch.name,
                                    editing: null,
                                  })
                                }
                              >
                                <PlusIcon color={colors.roseText} size={12} strokeWidth={2.5} />
                                <Text style={styles.addVideoMiniBtnText}>Add YouTube link</Text>
                              </Pressable>
                            </View>
                            {chapterVideos.length === 0 ? (
                              <Text style={styles.chapterVideoEmpty}>
                                No curated YouTube videos attached yet. Tap Add YouTube link above (playback requires internet).
                              </Text>
                            ) : (
                              chapterVideos.map((vid) => (
                                <View key={vid.id} style={styles.videoCard}>
                                  <Pressable
                                    style={styles.videoMainPress}
                                    onPress={() =>
                                      setPlayingVideo({
                                        video: vid,
                                        startSeconds: vid.timestamps[0]?.seconds || 0,
                                      })
                                    }
                                  >
                                    <View style={styles.videoPlayBadge}>
                                      <PlayIcon color="#FFFFFF" size={14} />
                                    </View>
                                    <View style={{ flex: 1, gap: 2 }}>
                                      <Text style={styles.videoTitleText} numberOfLines={2}>
                                        {vid.title}
                                      </Text>
                                      <Text style={styles.videoMetaText} numberOfLines={1}>
                                        {vid.creator} · {vid.timestamps.length} timestamps · Requires internet
                                      </Text>
                                      <Text style={styles.videoWatchText} numberOfLines={2}>
                                        Watch to understand: {vid.watchToUnderstand}
                                      </Text>
                                    </View>
                                  </Pressable>
                                  <View style={styles.videoCardActions}>
                                    <Pressable
                                      style={styles.videoActionIconBtn}
                                      onPress={() =>
                                        setVideoFormTarget({
                                          visible: true,
                                          chapterId: vid.chapterId || ch.id,
                                          topic: vid.topic,
                                          editing: vid,
                                        })
                                      }
                                      accessibilityLabel={`Edit ${vid.title}`}
                                    >
                                      <EditIcon color={colors.muted} size={14} />
                                    </Pressable>
                                    <Pressable
                                      style={styles.videoActionIconBtn}
                                      onPress={() => videoService.removeVideo(vid.id)}
                                      accessibilityLabel={`Remove ${vid.title}`}
                                    >
                                      <TrashIcon color={colors.roseText} size={14} />
                                    </Pressable>
                                  </View>
                                </View>
                              ))
                            )}
                          </View>
                        );
                      })()}
                    </View>
                  )}
                </View>
              );
            })}

            {/* Class Resources (only if materials are not scoped to a single chapter) */}
            {unsortedSources.length > 0 && (
              <View style={styles.chapterCard}>
                <View style={styles.chapterHeader}>
                  <Pressable
                    style={styles.chapterToggleArea}
                    onPress={() => setResourcesCollapsed(!resourcesCollapsed)}
                  >
                    <ChevronRightIcon
                      color={colors.muted}
                      size={16}
                      style={{
                        transform: [{ rotate: resourcesCollapsed ? '0deg' : '90deg' }],
                      }}
                    />
                    <View style={styles.chapterTextWrap}>
                      <Text style={styles.chapterTitle}>Class resources</Text>
                      <Text style={styles.chapterMeta}>
                        {unsortedSources.length}{' '}
                        {unsortedSources.length === 1 ? 'material' : 'materials'}
                      </Text>
                    </View>
                  </Pressable>

                  <Pressable
                    style={styles.overflowBtn}
                    onPress={() => setShowResourcesMenu(true)}
                    accessibilityRole="button"
                    accessibilityLabel="Options for Class resources"
                  >
                    <MoreVerticalIcon color={colors.muted} size={18} />
                  </Pressable>
                </View>

                {!resourcesCollapsed && (
                  <View style={styles.chapterBody}>
                    {unsortedSources.map((item, idx) => (
                      <FileRow
                        key={item.id}
                        source={item}
                        showCourseName={false}
                        isLast={idx === unsortedSources.length - 1}
                        onPress={() => openSourceItem(item)}
                        onPressActions={() => setActionSource(item)}
                      />
                    ))}
                  </View>
                )}
              </View>
            )}

            <Pressable
              style={styles.addChapterBtn}
              onPress={() => {
                setNewChapterName(`Chapter ${chapters.length + 1}`);
                setShowAddChapterModal(true);
              }}
            >
              <PlusIcon color={colors.roseText} size={16} strokeWidth={2.4} />
              <Text style={styles.addChapterBtnText}>Add chapter</Text>
            </Pressable>
          </ScrollView>
        </View>

        {/* Bottom Sheet: File Actions */}
        <FileActionSheetModal
          visible={Boolean(actionSource)}
          source={actionSource}
          courses={allCourses}
          onClose={() => setActionSource(null)}
          onChanged={() => {
            loadFolderData();
            onSourcesMutated?.();
          }}
        />

        {/* Bottom Sheet: Class Options */}
        <Modal
          transparent
          visible={showSubjectMenu}
          animationType="slide"
          onRequestClose={() => setShowSubjectMenu(false)}
        >
          <View style={styles.sheetBackdrop}>
            <Pressable style={StyleSheet.absoluteFill} onPress={() => setShowSubjectMenu(false)} />
            <View style={[styles.bottomSheet, { paddingBottom: Math.max(20, insets.bottom + 12) }]}>
              <View style={styles.grabHandle} />
              <Text style={styles.sheetTitle}>{currentCourse.name}</Text>

              <Pressable
                style={styles.sheetRow}
                onPress={() => {
                  setShowSubjectMenu(false);
                  setEditSubjectName(currentCourse.name);
                  setEditSubjectSemester(semesterLabel);
                  setShowEditSubjectModal(true);
                }}
              >
                <EditIcon color={colors.ink} size={17} />
                <Text style={styles.sheetRowText}>Edit class name & semester</Text>
              </Pressable>

              <Pressable
                style={styles.sheetRow}
                onPress={() => {
                  setShowSubjectMenu(false);
                  setNewChapterName(`Chapter ${chapters.length + 1}`);
                  setShowAddChapterModal(true);
                }}
              >
                <PlusIcon color={colors.roseText} size={17} strokeWidth={2.4} />
                <Text style={styles.sheetRowText}>Add chapter</Text>
              </Pressable>

              <Pressable
                style={[styles.sheetRow, styles.sheetRowLast]}
                onPress={() => {
                  setShowSubjectMenu(false);
                  setConfirmDeleteSubject(true);
                }}
              >
                <TrashIcon color={colors.roseText} size={17} />
                <Text style={[styles.sheetRowText, { color: colors.roseText }]}>
                  Delete class folder
                </Text>
              </Pressable>
            </View>
          </View>
        </Modal>

        {/* Bottom Sheet: Chapter Overflow Menu (one menu per chapter) */}
        <Modal
          transparent
          visible={Boolean(activeChapterForMenu) && !showRenameChapterModal}
          animationType="slide"
          onRequestClose={() => setActiveChapterForMenu(null)}
        >
          <View style={styles.sheetBackdrop}>
            <Pressable
              style={StyleSheet.absoluteFill}
              onPress={() => setActiveChapterForMenu(null)}
            />
            {activeChapterForMenu && (
              <View
                style={[styles.bottomSheet, { paddingBottom: Math.max(20, insets.bottom + 12) }]}
              >
                <View style={styles.grabHandle} />
                <Text style={styles.sheetTitle} numberOfLines={2}>
                  {activeChapterForMenu.name}
                </Text>

                <Pressable
                  style={styles.sheetRow}
                  onPress={() => {
                    const chId = activeChapterForMenu.id;
                    setActiveChapterForMenu(null);
                    setAddSheetTarget({ visible: true, chapterId: chId });
                  }}
                >
                  <PlusIcon color={colors.roseText} size={17} strokeWidth={2.4} />
                  <Text style={styles.sheetRowText}>Add material to chapter</Text>
                </Pressable>

                <Pressable
                  style={styles.sheetRow}
                  onPress={() => {
                    const ch = activeChapterForMenu;
                    setActiveChapterForMenu(null);
                    setVideoFormTarget({
                      visible: true,
                      chapterId: ch.id,
                      topic: ch.name,
                      editing: null,
                    });
                  }}
                >
                  <PlayIcon color={colors.roseText} size={17} />
                  <Text style={styles.sheetRowText}>Add YouTube explanation</Text>
                </Pressable>

                <Pressable
                  style={styles.sheetRow}
                  onPress={() => {
                    setRenameChapterName(activeChapterForMenu.name);
                    setShowRenameChapterModal(true);
                  }}
                >
                  <EditIcon color={colors.ink} size={17} />
                  <Text style={styles.sheetRowText}>Rename chapter</Text>
                </Pressable>

                <Pressable
                  style={styles.sheetRow}
                  onPress={() => handleMoveChapter(activeChapterForMenu, 'up')}
                >
                  <ChevronRightIcon
                    color={colors.ink}
                    size={16}
                    style={{ transform: [{ rotate: '-90deg' }] }}
                  />
                  <Text style={styles.sheetRowText}>Move up</Text>
                </Pressable>

                <Pressable
                  style={styles.sheetRow}
                  onPress={() => handleMoveChapter(activeChapterForMenu, 'down')}
                >
                  <ChevronRightIcon
                    color={colors.ink}
                    size={16}
                    style={{ transform: [{ rotate: '90deg' }] }}
                  />
                  <Text style={styles.sheetRowText}>Move down</Text>
                </Pressable>

                <Pressable
                  style={[styles.sheetRow, styles.sheetRowLast]}
                  onPress={() => {
                    const target = activeChapterForMenu;
                    setActiveChapterForMenu(null);
                    setChapterToConfirmDelete(target);
                  }}
                >
                  <TrashIcon color={colors.roseText} size={17} />
                  <Text style={[styles.sheetRowText, { color: colors.roseText }]}>
                    Delete chapter
                  </Text>
                </Pressable>
              </View>
            )}
          </View>
        </Modal>

        {/* Dialog: Edit Class Name & Semester */}
        <Modal
          transparent
          visible={showEditSubjectModal}
          animationType="fade"
          onRequestClose={() => setShowEditSubjectModal(false)}
        >
          <View style={styles.centerOverlay}>
            <Pressable
              style={StyleSheet.absoluteFill}
              onPress={() => setShowEditSubjectModal(false)}
            />
            <View style={styles.dialogCard}>
              <Text style={styles.dialogTitle}>Edit Class Folder</Text>
              <TextInput
                style={styles.input}
                value={editSubjectName}
                onChangeText={setEditSubjectName}
                placeholder="Class name"
                placeholderTextColor={colors.muted}
              />
              <View style={styles.chipWrap}>
                {SEMESTERS.map((sem) => {
                  const active = editSubjectSemester === sem;
                  return (
                    <Pressable
                      key={sem}
                      style={[styles.chip, active && styles.chipActive]}
                      onPress={() => setEditSubjectSemester(sem)}
                    >
                      <Text style={[styles.chipText, active && styles.chipTextActive]}>{sem}</Text>
                    </Pressable>
                  );
                })}
              </View>
              <View style={styles.dialogBtns}>
                <Pressable
                  style={styles.secondaryBtn}
                  onPress={() => setShowEditSubjectModal(false)}
                >
                  <Text style={styles.secondaryBtnText}>Cancel</Text>
                </Pressable>
                <Pressable style={styles.primaryBtn} onPress={handleSaveSubjectEdit}>
                  <Text style={styles.primaryBtnText}>Save</Text>
                </Pressable>
              </View>
            </View>
          </View>
        </Modal>

        {/* Dialog: Add Chapter */}
        <Modal
          transparent
          visible={showAddChapterModal}
          animationType="fade"
          onRequestClose={() => setShowAddChapterModal(false)}
        >
          <View style={styles.centerOverlay}>
            <Pressable
              style={StyleSheet.absoluteFill}
              onPress={() => setShowAddChapterModal(false)}
            />
            <View style={styles.dialogCard}>
              <Text style={styles.dialogTitle}>New Chapter</Text>
              <TextInput
                style={styles.input}
                value={newChapterName}
                onChangeText={setNewChapterName}
                placeholder="e.g. Chapter 4 · Stresses in Beams"
                placeholderTextColor={colors.muted}
                autoFocus
              />
              <View style={styles.dialogBtns}>
                <Pressable
                  style={styles.secondaryBtn}
                  onPress={() => setShowAddChapterModal(false)}
                >
                  <Text style={styles.secondaryBtnText}>Cancel</Text>
                </Pressable>
                <Pressable style={styles.primaryBtn} onPress={handleSaveNewChapter}>
                  <Text style={styles.primaryBtnText}>Add</Text>
                </Pressable>
              </View>
            </View>
          </View>
        </Modal>

        {/* Dialog: Rename Chapter */}
        <Modal
          transparent
          visible={showRenameChapterModal}
          animationType="fade"
          onRequestClose={() => setShowRenameChapterModal(false)}
        >
          <View style={styles.centerOverlay}>
            <Pressable
              style={StyleSheet.absoluteFill}
              onPress={() => setShowRenameChapterModal(false)}
            />
            <View style={styles.dialogCard}>
              <Text style={styles.dialogTitle}>Rename Chapter</Text>
              <TextInput
                style={styles.input}
                value={renameChapterName}
                onChangeText={setRenameChapterName}
                autoFocus
              />
              <View style={styles.dialogBtns}>
                <Pressable
                  style={styles.secondaryBtn}
                  onPress={() => {
                    setShowRenameChapterModal(false);
                    setActiveChapterForMenu(null);
                  }}
                >
                  <Text style={styles.secondaryBtnText}>Cancel</Text>
                </Pressable>
                <Pressable style={styles.primaryBtn} onPress={handleSaveRenameChapter}>
                  <Text style={styles.primaryBtnText}>Save</Text>
                </Pressable>
              </View>
            </View>
          </View>
        </Modal>

        {/* Confirm Delete Chapter */}
        <Modal
          transparent
          visible={Boolean(chapterToConfirmDelete)}
          animationType="fade"
          onRequestClose={() => setChapterToConfirmDelete(null)}
        >
          <View style={styles.centerOverlay}>
            <Pressable
              style={StyleSheet.absoluteFill}
              onPress={() => setChapterToConfirmDelete(null)}
            />
            <View style={styles.dialogCard}>
              <Text style={styles.dialogTitle}>Delete Chapter?</Text>
              <Text style={styles.dialogCopy}>
                &ldquo;{chapterToConfirmDelete?.name}&rdquo; will be removed. Its materials will be
                moved safely to Class resources.
              </Text>
              <View style={styles.dialogBtns}>
                <Pressable
                  style={styles.secondaryBtn}
                  onPress={() => setChapterToConfirmDelete(null)}
                >
                  <Text style={styles.secondaryBtnText}>Cancel</Text>
                </Pressable>
                <Pressable
                  style={[styles.primaryBtn, { backgroundColor: colors.rose }]}
                  onPress={handleConfirmDeleteChapter}
                >
                  <Text style={styles.primaryBtnText}>Delete</Text>
                </Pressable>
              </View>
            </View>
          </View>
        </Modal>

        {/* Confirm Delete Class */}
        <Modal
          transparent
          visible={confirmDeleteSubject}
          animationType="fade"
          onRequestClose={() => setConfirmDeleteSubject(false)}
        >
          <View style={styles.centerOverlay}>
            <Pressable
              style={StyleSheet.absoluteFill}
              onPress={() => setConfirmDeleteSubject(false)}
            />
            <View style={styles.dialogCard}>
              <Text style={styles.dialogTitle}>Delete Class Folder?</Text>
              <Text style={styles.dialogCopy}>
                Remove &ldquo;{currentCourse.name}&rdquo;? This cannot be undone.
              </Text>
              <View style={styles.dialogBtns}>
                <Pressable
                  style={styles.secondaryBtn}
                  onPress={() => setConfirmDeleteSubject(false)}
                >
                  <Text style={styles.secondaryBtnText}>Cancel</Text>
                </Pressable>
                <Pressable
                  style={[styles.primaryBtn, { backgroundColor: colors.rose }]}
                  onPress={handleConfirmDeleteSubject}
                >
                  <Text style={styles.primaryBtnText}>Delete</Text>
                </Pressable>
              </View>
            </View>
          </View>
        </Modal>

        {/* Reader / Preview Modal for notes, PDFs, uploaded files, and sample entries */}
        <SourceReaderModal
          visible={Boolean(activePreviewSource)}
          source={activePreviewSource}
          courseName={currentCourse.name}
          onClose={() => setActivePreviewSource(null)}
          onSourceUpdated={(updated) => {
            setActivePreviewSource(updated);
            loadFolderData();
            onSourcesMutated?.();
          }}
          onCreateCardFromSource={(src) => {
            setActivePreviewSource(null);
            setNoteCardDraft({
              front: `Key concept from ${src.title}`,
              back: src.noteBody || '',
            });
          }}
        />

        {/* Sub-viewers preserved */}
        <FormulaDetailModal
          visible={Boolean(activeFormula)}
          formula={activeFormula}
          courseName={currentCourse.name}
          onClose={() => setActiveFormula(null)}
          onTogglePin={async (formulaId) => {
            const updated = await courseService.togglePinFormula(formulaId);
            setActiveFormula(updated);
            await loadFolderData();
          }}
        />

        <CurriculumLessonModal
          visible={Boolean(activeCurriculumLesson)}
          course={curriculumCourse}
          lesson={activeCurriculumLesson?.lesson || null}
          initialMode={activeCurriculumLesson?.mode || 'study'}
          onClose={() => setActiveCurriculumLesson(null)}
        />

        <NoteToFlashcardModal
          visible={Boolean(noteCardDraft)}
          courseId={currentCourse.id}
          cluster={currentCourse.cluster || 'Other'}
          initialFront={noteCardDraft?.front}
          initialBack={noteCardDraft?.back}
          onClose={() => setNoteCardDraft(null)}
        />

        <PrimerReaderModal
          visible={Boolean(activePrimer)}
          primer={activePrimer}
          courseName={currentCourse.name}
          cluster={currentCourse.cluster}
          onClose={() => setActivePrimer(null)}
        />

        <BeamSupportReactionsModal
          visible={showBeamModal}
          onClose={() => setShowBeamModal(false)}
          onNavigateToSolve={() => {
            setShowBeamModal(false);
            onClose();
            onOpenSolve?.('beam_reactions_guided', 'Beam Support Reactions');
          }}
        />

        <YouTubePlayerModal
          visible={Boolean(playingVideo)}
          video={playingVideo?.video || null}
          initialStartSeconds={playingVideo?.startSeconds || 0}
          onClose={() => setPlayingVideo(null)}
          onTryItYourself={
            playingVideo?.video.linkedProblemIds?.[0] && onOpenSolve
              ? () => {
                  const firstLinked = playingVideo.video.linkedProblemIds[0];
                  setPlayingVideo(null);
                  onClose();
                  onOpenSolve(
                    firstLinked.startsWith('beam_') ||
                      firstLinked === 'torsion_hollow' ||
                      firstLinked.startsWith('ce04_')
                      ? firstLinked
                      : 'beam_reactions_guided',
                    playingVideo.video.topic
                  );
                }
              : undefined
          }
        />

        <VideoFormModal
          visible={videoFormTarget.visible}
          courses={allCourses}
          defaultCourseId={currentCourse.id}
          defaultChapterId={videoFormTarget.chapterId}
          defaultTopic={videoFormTarget.topic}
          editingVideo={videoFormTarget.editing}
          onClose={() => setVideoFormTarget({ visible: false })}
          onSaved={() => {
            setCourseVideos(videoService.getAllVideos().filter((v) => v.courseId === currentCourse.id));
          }}
        />

        {/* Bottom Sheet: Class Resources Overflow */}
        <Modal
          transparent
          visible={showResourcesMenu}
          animationType="slide"
          onRequestClose={() => setShowResourcesMenu(false)}
        >
          <View style={styles.sheetBackdrop}>
            <Pressable style={StyleSheet.absoluteFill} onPress={() => setShowResourcesMenu(false)} />
            <View style={[styles.bottomSheet, { paddingBottom: Math.max(20, insets.bottom + 12) }]}>
              <View style={styles.grabHandle} />
              <Text style={styles.sheetTitle}>Class resources</Text>
              <Pressable
                style={[styles.sheetRow, styles.sheetRowLast]}
                onPress={() => {
                  setShowResourcesMenu(false);
                  setAddSheetTarget({ visible: true, chapterId: undefined });
                }}
              >
                <PlusIcon color={colors.roseText} size={17} strokeWidth={2.4} />
                <Text style={styles.sheetRowText}>Add material to Class resources</Text>
              </Pressable>
            </View>
          </View>
        </Modal>

        <StudyAddSheetModal
          visible={addSheetTarget.visible}
          courses={allCourses}
          defaultCourseId={currentCourse.id}
          defaultChapterId={addSheetTarget.chapterId}
          onClose={() => setAddSheetTarget({ visible: false })}
          onAddSource={async (cId, sourceData, chId) => {
            if (onAddSource) {
              await onAddSource(cId, sourceData, chId);
            } else {
              await courseService.addSourceToCourse(cId, chId, sourceData);
            }
            await loadFolderData();
            onSourcesMutated?.();
          }}
        />
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  pageRoot: {
    flex: 1,
    backgroundColor: colors.bg,
    alignItems: 'center',
  },
  constrainedFrame: {
    flex: 1,
    width: '100%',
    maxWidth: 780,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    paddingHorizontal: 16,
    paddingTop: 6,
    paddingBottom: 10,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.pinkLine,
  },
  navIconBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.pinkSoft,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  hierarchyWrap: {
    flex: 1,
    minWidth: 0,
    gap: 2,
    paddingTop: 2,
  },
  eyebrow: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.roseText,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    fontFamily: typography.fontFamily.regular,
  },
  classTitle: {
    fontSize: 19,
    fontWeight: '800',
    color: colors.ink,
    fontFamily: typography.fontFamily.regular,
    lineHeight: 24,
  },
  countsLine: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.muted,
    fontFamily: typography.fontFamily.regular,
    marginTop: 2,
  },
  actionBar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.pinkSoft,
  },
  actionBtn: {
    minHeight: 44,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    backgroundColor: colors.pinkSoft,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  actionBtnPrimary: {
    backgroundColor: colors.blue,
    borderColor: colors.blue,
  },
  actionBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.roseText,
    fontFamily: typography.fontFamily.regular,
  },
  actionBtnPrimaryText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
    fontFamily: typography.fontFamily.regular,
  },
  scrollArea: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 28,
    gap: 12,
  },
  chapterCard: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    overflow: 'hidden',
  },
  chapterHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 12,
    paddingRight: 4,
    paddingVertical: 8,
    backgroundColor: '#FFF9FB',
    borderBottomWidth: 1,
    borderBottomColor: '#F8DFE8',
    minHeight: 54,
  },
  chapterToggleArea: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 44,
    minWidth: 0,
  },
  chapterTextWrap: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  chapterTitle: {
    fontSize: 14.5,
    fontWeight: '800',
    color: colors.ink,
    fontFamily: typography.fontFamily.regular,
    lineHeight: 19,
  },
  chapterMeta: {
    fontSize: 11.5,
    fontWeight: '600',
    color: colors.muted,
    fontFamily: typography.fontFamily.regular,
  },
  overflowBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  chapterBody: {
    backgroundColor: colors.surface,
  },
  emptyText: {
    padding: 14,
    fontSize: 12.5,
    color: colors.muted,
    fontFamily: typography.fontFamily.regular,
  },
  addChapterBtn: {
    minHeight: 48,
    borderRadius: 14,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: colors.roseText,
    backgroundColor: colors.surface,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  addChapterBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.roseText,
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
  },
  grabHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.pinkLine,
    alignSelf: 'center',
    marginBottom: 12,
  },
  sheetTitle: {
    fontSize: 15.5,
    fontWeight: '800',
    color: colors.ink,
    fontFamily: typography.fontFamily.regular,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.pinkSoft,
  },
  sheetRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 50,
    borderBottomWidth: 1,
    borderBottomColor: '#FBE8EF',
  },
  sheetRowLast: {
    borderBottomWidth: 0,
  },
  sheetRowText: {
    fontSize: 14.5,
    fontWeight: '700',
    color: colors.ink,
    fontFamily: typography.fontFamily.regular,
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
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    minHeight: 38,
    paddingHorizontal: 12,
    borderRadius: 12,
    backgroundColor: colors.pinkSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipActive: {
    backgroundColor: colors.blue,
  },
  chipText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: colors.roseText,
    fontFamily: typography.fontFamily.regular,
  },
  chipTextActive: {
    color: '#FFFFFF',
  },
  dialogBtns: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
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
  previewHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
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
  chapterVideosBox: {
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: colors.pinkLine,
    gap: 8,
  },
  chapterVideosHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  chapterVideosLabel: {
    fontSize: 10.5,
    fontFamily: typography.fontFamily.bold,
    color: colors.muted,
    letterSpacing: 0.6,
  },
  addVideoMiniBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.pinkSoft,
    borderRadius: 10,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  addVideoMiniBtnText: {
    fontSize: 11,
    fontFamily: typography.fontFamily.bold,
    color: colors.roseText,
  },
  chapterVideoEmpty: {
    fontSize: 11.5,
    fontFamily: typography.fontFamily.regular,
    color: colors.muted,
    lineHeight: 16,
  },
  videoCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    borderRadius: 12,
    padding: 10,
  },
  videoMainPress: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  videoPlayBadge: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: colors.rose,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  videoTitleText: {
    fontSize: 13,
    fontFamily: typography.fontFamily.bold,
    color: colors.ink,
  },
  videoMetaText: {
    fontSize: 11,
    fontFamily: typography.fontFamily.medium,
    color: colors.roseText,
  },
  videoWatchText: {
    fontSize: 11.5,
    fontFamily: typography.fontFamily.regular,
    color: colors.muted,
    lineHeight: 16,
  },
  videoCardActions: {
    flexDirection: 'column',
    gap: 6,
  },
  videoActionIconBtn: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
