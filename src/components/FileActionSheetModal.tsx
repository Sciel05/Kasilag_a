import React, { useEffect, useState } from 'react';
import {
  Modal,
  View,
  Text,
  Pressable,
  ScrollView,
  TextInput,
  Alert,
  Platform,
  StyleSheet,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Chapter, Course, Source, SourceKind } from '../types';
import { courseService } from '../services/courseService';
import { curriculumService } from '../services/curriculumService';
import { getMaterialAccessInfo } from '../utils/materialClassification';
import {
  StudyExportDocument,
  downloadOriginalUploadedSource,
  exportStudyHtml,
  exportStudyPdf,
} from '../utils/exportStudy';
import { colors, typography } from '../theme';
import {
  ArrowLeftIcon,
  CloseIcon,
  DownloadIcon,
  EditIcon,
  FileTextIcon,
  PinIcon,
  TrashIcon,
} from './Icons';

type SheetMode = 'menu' | 'rename' | 'move' | 'tags' | 'confirmDelete';

interface FileActionSheetModalProps {
  visible: boolean;
  source: Source | null;
  courses: Course[];
  onClose: () => void;
  onChanged?: () => void;
  onDeleted?: (source: Source) => void;
}

const SUGGESTED_TAGS = ['important', 'formulas', 'midterms', 'board-exam', 'lab'];

export function FileActionSheetModal({
  visible,
  source,
  courses,
  onClose,
  onChanged,
  onDeleted,
}: FileActionSheetModalProps) {
  const insets = useSafeAreaInsets();
  const [mode, setMode] = useState<SheetMode>('menu');
  const [renameText, setRenameText] = useState('');
  const [tagsText, setTagsText] = useState('');
  const [targetCourseId, setTargetCourseId] = useState('');
  const [targetChapters, setTargetChapters] = useState<Chapter[]>([]);
  const [statusNote, setStatusNote] = useState<string | null>(null);

  useEffect(() => {
    if (visible && source) {
      setMode('menu');
      setRenameText(source.title);
      setTagsText((source.tags || []).join(', '));
      setTargetCourseId(source.courseId);
      setTargetChapters(courseService.getChaptersByCourseSync(source.courseId));
      setStatusNote(null);
    }
  }, [visible, source]);

  if (!source) return null;

  const sourceCourse = courses.find((c) => c.id === source.courseId);
  const sourceChapter = source.chapterId
    ? courseService
        .getChaptersByCourseSync(source.courseId)
        .find((ch) => ch.id === source.chapterId)
    : undefined;

  const accessInfo = getMaterialAccessInfo(source);
  const hasOriginalUpload = Boolean(source.fileDataUrl || source.rawHtml);
  const canExportText = Boolean(
    source.noteBody ||
      source.companions?.primerId ||
      source.companions?.formulaId ||
      source.companions?.lessonId
  );

  const handleAttachFile = () => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') {
      setStatusNote('File picker on native is unavailable here; open the item to paste study text instead.');
      return;
    }
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.pdf,.html,.htm,.txt,.md,.png,.jpg,.jpeg,.webp,.docx,.pptx';
    input.onchange = () => {
      const file = input.files?.[0];
      if (!file) return;
      const dotIdx = file.name.lastIndexOf('.');
      const fileExt = dotIdx !== -1 ? file.name.slice(dotIdx + 1).toUpperCase() : 'FILE';
      const isText = file.type.startsWith('text/') || ['TXT', 'MD', 'HTML', 'HTM'].includes(fileExt);
      const kind: SourceKind =
        fileExt === 'PDF'
          ? 'pdf'
          : ['PNG', 'JPG', 'JPEG', 'WEBP'].includes(fileExt)
          ? 'photo'
          : ['TXT', 'MD'].includes(fileExt)
          ? 'note'
          : 'file';

      const reader = new FileReader();
      reader.onload = async () => {
        const result = String(reader.result || '');
        try {
          await courseService.attachFileToSource(source.id, {
            title: file.name,
            kind,
            fileExt,
            mimeType: file.type || (fileExt === 'PDF' ? 'application/pdf' : undefined),
            fileDataUrl: isText && fileExt !== 'HTML' && fileExt !== 'HTM' ? undefined : result,
            rawHtml: fileExt === 'HTML' || fileExt === 'HTM' ? result : undefined,
            noteBody: fileExt === 'TXT' || fileExt === 'MD' ? result : undefined,
          });
          onChanged?.();
          onClose();
        } catch (err: any) {
          setStatusNote(err?.message || 'Failed to attach file.');
        }
      };
      if (isText) reader.readAsText(file);
      else reader.readAsDataURL(file);
    };
    input.click();
  };

  const buildExportDoc = async (): Promise<StudyExportDocument> => {
    const courseName = sourceCourse?.name || 'Kasilag Course';
    const chapterName = sourceChapter?.name || (source.chapterId ? undefined : 'Class resources');

    if (source.companions?.primerId) {
      const primer = await courseService.getPrimerById(source.companions.primerId);
      if (primer) {
        return {
          title: primer.title,
          courseName,
          chapterName,
          subtitle: primer.summary,
          bodyText: primer.body,
        };
      }
    }

    if (source.companions?.formulaId) {
      const formula = courseService
        .getFormulasSync(source.courseId)
        .find((f) => f.id === source.companions?.formulaId);
      if (formula) {
        const bodyLines = [
          formula.variables.length
            ? `Variables:\n${formula.variables
                .map((v) => `- ${v.symbol}: ${v.meaning} (${v.unit})`)
                .join('\n')}`
            : '',
          formula.derivationSteps.length
            ? `Derivation / Steps:\n${formula.derivationSteps
                .map((s, idx) => `${idx + 1}. ${s}`)
                .join('\n')}`
            : '',
        ]
          .filter(Boolean)
          .join('\n\n');
        return {
          title: formula.label,
          courseName,
          chapterName,
          equations: [formula.plainText],
          bodyText: bodyLines || source.noteBody,
        };
      }
    }

    if (source.companions?.lessonId) {
      const hit = curriculumService.getLessonById(source.companions.lessonId);
      if (hit) {
        const { lesson } = hit;
        const bodyText = [
          `What It Solves:\n${lesson.whatItSolves}`,
          `Core Concept:\n${lesson.whatItIs}`,
          lesson.workedExample
            ? `Worked Example:\n${lesson.workedExample.prompt}\nAnswer: ${lesson.workedExample.answer}`
            : '',
          lesson.workedExample?.solutionStages?.length
            ? `Solution Steps:\n${lesson.workedExample.solutionStages
                .map((st, idx) => `${idx + 1}. ${st.title}: ${st.explanation}`)
                .join('\n')}`
            : '',
        ]
          .filter(Boolean)
          .join('\n\n');
        return {
          title: lesson.title,
          courseName,
          chapterName,
          equations: lesson.formulas.map((f) => f.expression),
          bodyText,
        };
      }
    }

    return {
      title: source.title,
      courseName,
      chapterName,
      subtitle: `${(source.fileExt || source.kind).toUpperCase()} · ${source.createdAt}`,
      bodyText: source.noteBody || '',
    };
  };

  const handleTogglePin = async () => {
    await courseService.togglePinSource(source.id);
    onChanged?.();
    onClose();
  };

  const handleSaveRename = async () => {
    if (!renameText.trim()) return;
    await courseService.renameSource(source.id, renameText.trim());
    onChanged?.();
    onClose();
  };

  const handleSaveTags = async () => {
    const parsed = Array.from(
      new Set(
        tagsText
          .split(',')
          .map((t) => t.trim().toLowerCase())
          .filter(Boolean)
      )
    );
    await courseService.updateSource(source.id, { tags: parsed });
    onChanged?.();
    onClose();
  };

  const handleSelectTargetCourse = (cId: string) => {
    setTargetCourseId(cId);
    setTargetChapters(courseService.getChaptersByCourseSync(cId));
  };

  const handleMoveTo = async (courseId: string, chapterId?: string) => {
    await courseService.moveSource(source.id, courseId, chapterId);
    onChanged?.();
    onClose();
  };

  const handleDownloadOriginal = () => {
    const res = downloadOriginalUploadedSource(source);
    if (!res.ok) {
      setStatusNote(res.message);
      return;
    }
    onClose();
  };

  const handleExport = async (kind: 'pdf' | 'html') => {
    const doc = await buildExportDoc();
    const res = kind === 'pdf' ? await exportStudyPdf(doc) : await exportStudyHtml(doc);
    if (!res.ok) {
      Alert.alert('Export unavailable', res.message);
      setStatusNote(res.message);
      return;
    }
    setStatusNote(res.message);
    onClose();
  };

  const handleConfirmDelete = async () => {
    const deleted = source;
    await courseService.deleteSource(source.id);
    onDeleted?.(deleted);
    onChanged?.();
    onClose();
  };

  const appendSuggestedTag = (tag: string) => {
    const existing = tagsText
      .split(',')
      .map((t) => t.trim().toLowerCase())
      .filter(Boolean);
    if (existing.includes(tag)) return;
    setTagsText([...existing, tag].join(', '));
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <View style={[styles.sheet, { paddingBottom: Math.max(20, insets.bottom + 12) }]}>
          <View style={styles.grabHandle} />

          <View style={styles.header}>
            {mode !== 'menu' ? (
              <Pressable
                style={styles.iconBtn}
                onPress={() => {
                  setStatusNote(null);
                  setMode('menu');
                }}
                accessibilityLabel="Back to file actions"
              >
                <ArrowLeftIcon color={colors.ink} size={18} />
              </Pressable>
            ) : null}

            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={styles.title} numberOfLines={2}>
                {mode === 'menu'
                  ? source.title
                  : mode === 'rename'
                  ? 'Rename material'
                  : mode === 'move'
                  ? 'Move material'
                  : mode === 'tags'
                  ? 'Edit tags'
                  : 'Delete material?'}
              </Text>
              <Text style={styles.subtitle} numberOfLines={1}>
                {[
                  sourceCourse?.name,
                  sourceChapter?.name || (source.chapterId ? undefined : 'Class resources'),
                  accessInfo.status === 'sample' ? 'Sample · file not attached' : undefined,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </Text>
            </View>

            <Pressable style={styles.iconBtn} onPress={onClose} accessibilityLabel="Close actions">
              <CloseIcon color={colors.muted} size={18} />
            </Pressable>
          </View>

          {statusNote ? <Text style={styles.statusBanner}>{statusNote}</Text> : null}

          {mode === 'menu' && (
            <ScrollView style={styles.scrollBody} showsVerticalScrollIndicator={false}>
              <Pressable style={styles.actionRow} onPress={handleTogglePin}>
                <View style={[styles.actionIcon, { backgroundColor: colors.pinkSoft }]}>
                  <PinIcon color={colors.roseText} size={17} filled={Boolean(source.pinned)} />
                </View>
                <Text style={styles.actionLabel}>
                  {source.pinned ? 'Unpin from Study' : 'Pin to top of Study'}
                </Text>
              </Pressable>

              <Pressable style={styles.actionRow} onPress={() => setMode('rename')}>
                <View style={[styles.actionIcon, { backgroundColor: colors.blueSoft }]}>
                  <EditIcon color={colors.blue} size={17} />
                </View>
                <Text style={styles.actionLabel}>Rename</Text>
              </Pressable>

              <Pressable style={styles.actionRow} onPress={() => setMode('move')}>
                <View style={[styles.actionIcon, { backgroundColor: colors.blueSoft }]}>
                  <FileTextIcon color={colors.blue} size={17} />
                </View>
                <Text style={styles.actionLabel}>Move to class or chapter</Text>
              </Pressable>

              <Pressable style={styles.actionRow} onPress={() => setMode('tags')}>
                <View style={[styles.actionIcon, { backgroundColor: colors.pinkSoft }]}>
                  <EditIcon color={colors.roseText} size={17} />
                </View>
                <Text style={styles.actionLabel}>
                  Edit tags{source.tags?.length ? ` (${source.tags.length})` : ''}
                </Text>
              </Pressable>

              {(accessInfo.status === 'sample' || accessInfo.status === 'uploaded') && (
                <Pressable style={styles.actionRow} onPress={handleAttachFile}>
                  <View style={[styles.actionIcon, { backgroundColor: '#FEF3C7' }]}>
                    <FileTextIcon color="#B45309" size={17} />
                  </View>
                  <Text style={styles.actionLabel}>
                    {accessInfo.status === 'sample' ? 'Attach PDF / file' : 'Replace attached file'}
                  </Text>
                </Pressable>
              )}

              {hasOriginalUpload && (
                <Pressable style={styles.actionRow} onPress={handleDownloadOriginal}>
                  <View style={[styles.actionIcon, { backgroundColor: colors.blueSoft }]}>
                    <DownloadIcon color={colors.blue} size={17} />
                  </View>
                  <Text style={styles.actionLabel}>Download original file</Text>
                </Pressable>
              )}

              {canExportText && (
                <>
                  <Pressable style={styles.actionRow} onPress={() => handleExport('pdf')}>
                    <View style={[styles.actionIcon, { backgroundColor: colors.pinkSoft }]}>
                      <FileTextIcon color={colors.roseText} size={17} />
                    </View>
                    <Text style={styles.actionLabel}>Export PDF</Text>
                  </Pressable>
                  <Pressable style={styles.actionRow} onPress={() => handleExport('html')}>
                    <View style={[styles.actionIcon, { backgroundColor: colors.blueSoft }]}>
                      <FileTextIcon color={colors.blue} size={17} />
                    </View>
                    <Text style={styles.actionLabel}>Export HTML</Text>
                  </Pressable>
                </>
              )}

              <Pressable
                style={[styles.actionRow, styles.actionRowLast]}
                onPress={() => setMode('confirmDelete')}
              >
                <View style={[styles.actionIcon, { backgroundColor: '#FEE2E2' }]}>
                  <TrashIcon color={colors.roseText} size={17} />
                </View>
                <Text style={[styles.actionLabel, { color: colors.roseText }]}>Delete</Text>
              </Pressable>
            </ScrollView>
          )}

          {mode === 'rename' && (
            <View style={styles.subView}>
              <TextInput
                style={styles.input}
                value={renameText}
                onChangeText={setRenameText}
                placeholder="Material title"
                placeholderTextColor={colors.muted}
                autoFocus
              />
              <View style={styles.footerRow}>
                <Pressable style={styles.secondaryBtn} onPress={() => setMode('menu')}>
                  <Text style={styles.secondaryBtnText}>Cancel</Text>
                </Pressable>
                <Pressable style={styles.primaryBtn} onPress={handleSaveRename}>
                  <Text style={styles.primaryBtnText}>Save</Text>
                </Pressable>
              </View>
            </View>
          )}

          {mode === 'tags' && (
            <View style={styles.subView}>
              <Text style={styles.helperText}>Separate tags with commas (e.g. formulas, midterms)</Text>
              <TextInput
                style={styles.input}
                value={tagsText}
                onChangeText={setTagsText}
                placeholder="formulas, exam-1"
                placeholderTextColor={colors.muted}
              />
              <View style={styles.tagRow}>
                {SUGGESTED_TAGS.map((tag) => (
                  <Pressable key={tag} style={styles.tagChip} onPress={() => appendSuggestedTag(tag)}>
                    <Text style={styles.tagChipText}>+ #{tag}</Text>
                  </Pressable>
                ))}
              </View>
              <View style={styles.footerRow}>
                <Pressable style={styles.secondaryBtn} onPress={() => setMode('menu')}>
                  <Text style={styles.secondaryBtnText}>Cancel</Text>
                </Pressable>
                <Pressable style={styles.primaryBtn} onPress={handleSaveTags}>
                  <Text style={styles.primaryBtnText}>Save tags</Text>
                </Pressable>
              </View>
            </View>
          )}

          {mode === 'move' && (
            <ScrollView style={styles.scrollBody} showsVerticalScrollIndicator={false}>
              <Text style={styles.fieldLabel}>1. Select class folder</Text>
              <View style={styles.courseGrid}>
                {courses.map((c) => {
                  const active = c.id === targetCourseId;
                  return (
                    <Pressable
                      key={c.id}
                      style={[styles.choicePill, active && styles.choicePillActive]}
                      onPress={() => handleSelectTargetCourse(c.id)}
                    >
                      <Text
                        style={[styles.choicePillText, active && styles.choicePillTextActive]}
                        numberOfLines={1}
                      >
                        {c.name}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <Text style={styles.fieldLabel}>2. Select destination chapter</Text>
              <Pressable
                style={[
                  styles.destRow,
                  source.courseId === targetCourseId && !source.chapterId && styles.destRowCurrent,
                ]}
                onPress={() => handleMoveTo(targetCourseId, undefined)}
              >
                <Text style={styles.destTitle}>Class resources (general)</Text>
                <Text style={styles.destAction}>Move here</Text>
              </Pressable>

              {targetChapters.map((ch) => {
                const isCurrent =
                  source.courseId === targetCourseId && source.chapterId === ch.id;
                return (
                  <Pressable
                    key={ch.id}
                    style={[styles.destRow, isCurrent && styles.destRowCurrent]}
                    onPress={() => handleMoveTo(targetCourseId, ch.id)}
                  >
                    <Text style={[styles.destTitle, { flex: 1 }]} numberOfLines={2}>
                      {ch.name}
                    </Text>
                    <Text style={styles.destAction}>{isCurrent ? 'Current' : 'Move'}</Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          )}

          {mode === 'confirmDelete' && (
            <View style={styles.subView}>
              <Text style={styles.helperText}>
                Remove &ldquo;{source.title}&rdquo; from this class? This cannot be undone.
              </Text>
              <View style={styles.footerRow}>
                <Pressable style={styles.secondaryBtn} onPress={() => setMode('menu')}>
                  <Text style={styles.secondaryBtnText}>Keep</Text>
                </Pressable>
                <Pressable style={[styles.primaryBtn, { backgroundColor: colors.rose }]} onPress={handleConfirmDelete}>
                  <Text style={styles.primaryBtnText}>Delete</Text>
                </Pressable>
              </View>
            </View>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(58, 37, 48, 0.36)',
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  sheet: {
    width: '100%',
    maxWidth: 620,
    maxHeight: '84%',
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
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.pinkSoft,
  },
  iconBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.pinkSoft,
  },
  title: {
    fontSize: 15.5,
    fontWeight: '800',
    color: colors.ink,
    fontFamily: typography.fontFamily.regular,
  },
  subtitle: {
    fontSize: 12,
    fontWeight: '500',
    color: colors.muted,
    fontFamily: typography.fontFamily.regular,
    marginTop: 2,
  },
  statusBanner: {
    marginTop: 10,
    padding: 10,
    borderRadius: 12,
    backgroundColor: colors.pinkSoft,
    color: colors.roseText,
    fontSize: 12,
    fontWeight: '600',
    fontFamily: typography.fontFamily.regular,
  },
  scrollBody: {
    marginTop: 6,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 50,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#FBE8EF',
  },
  actionRowLast: {
    borderBottomWidth: 0,
  },
  actionIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionLabel: {
    fontSize: 14.5,
    fontWeight: '700',
    color: colors.ink,
    fontFamily: typography.fontFamily.regular,
  },
  subView: {
    paddingTop: 14,
    gap: 12,
  },
  helperText: {
    fontSize: 13,
    color: colors.muted,
    fontFamily: typography.fontFamily.regular,
    lineHeight: 19,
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
  tagRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  tagChip: {
    minHeight: 36,
    paddingHorizontal: 12,
    borderRadius: 18,
    backgroundColor: colors.pinkSoft,
    justifyContent: 'center',
  },
  tagChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.roseText,
    fontFamily: typography.fontFamily.regular,
  },
  footerRow: {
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
  fieldLabel: {
    fontSize: 12,
    fontWeight: '800',
    color: colors.roseText,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    marginTop: 12,
    marginBottom: 8,
    fontFamily: typography.fontFamily.regular,
  },
  courseGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  choicePill: {
    minHeight: 40,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    backgroundColor: colors.bg,
    justifyContent: 'center',
    maxWidth: '48%',
  },
  choicePillActive: {
    backgroundColor: colors.blue,
    borderColor: colors.blue,
  },
  choicePillText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: colors.ink,
    fontFamily: typography.fontFamily.regular,
  },
  choicePillTextActive: {
    color: '#FFFFFF',
  },
  destRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    minHeight: 46,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 12,
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    marginBottom: 8,
  },
  destRowCurrent: {
    backgroundColor: colors.pinkSoft,
  },
  destTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    color: colors.ink,
    fontFamily: typography.fontFamily.regular,
  },
  destAction: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.blue,
    fontFamily: typography.fontFamily.regular,
  },
});
