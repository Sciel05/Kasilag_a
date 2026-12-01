import React, { useState, useMemo, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  ScrollView,
  SafeAreaView,
  TextInput,
} from 'react-native';
import { colors, typography, radii, spacing } from '../theme';
import { Cluster, Course, Flashcard, FlashcardRating, FlashcardType } from '../types';
import { practiceService } from '../services/practiceService';
import { courseService } from '../services/courseService';
import { curriculumService } from '../services/curriculumService';
import { FlashcardPlayerModal } from './FlashcardPlayerModal';
import { AnimatedFlipCard } from './AnimatedFlipCard';
import { getMaterialAccessInfo } from '../utils/materialClassification';
import {
  generateFlashcardDrafts,
  GeneratorCardCategory,
  GeneratedCardDraft,
  parseImportedDeck,
  SourceMaterialInput,
} from '../utils/flashcardGenerator';
import { exportStudyHtml, exportStudyPdf } from '../utils/exportStudy';
import { CloseIcon, CardsIcon, PlusIcon, RefreshIcon, EditIcon, TrashIcon } from './Icons';

interface StudyFlashcardsModalProps {
  visible: boolean;
  courses: Course[];
  initialCourseId?: string;
  initialCluster?: string;
  initialTab?: 'review' | 'generate' | 'create' | 'import';
  onClose: () => void;
}

type HubTab = 'review' | 'generate' | 'create' | 'import';

const CARD_CATEGORIES: Array<{ key: GeneratorCardCategory; label: string }> = [
  { key: 'definition', label: 'Definitions' },
  { key: 'formula', label: 'Formulas' },
  { key: 'unit', label: 'Units' },
  { key: 'fill_blank', label: 'Fill-in-the-blank' },
  { key: 'solution_step', label: 'Solution steps' },
];

export const StudyFlashcardsModal: React.FC<StudyFlashcardsModalProps> = ({
  visible,
  courses,
  initialCourseId,
  initialCluster = 'All',
  initialTab = 'review',
  onClose,
}) => {
  const [tab, setTab] = useState<HubTab>(initialTab);
  const [selectedCourseId, setSelectedCourseId] = useState<string>(initialCourseId || 'ALL');
  const [dueOnly, setDueOnly] = useState<boolean>(true);
  const [flashcards, setFlashcards] = useState<Flashcard[]>([]);
  const [playerVisible, setPlayerVisible] = useState(false);
  const [exportNotice, setExportNotice] = useState('');

  // Edit saved card modal state
  const [editingCard, setEditingCard] = useState<Flashcard | null>(null);
  const [editPrompt, setEditPrompt] = useState('');
  const [editAnswer, setEditAnswer] = useState('');
  const [editExplanation, setEditExplanation] = useState('');
  const [editFormula, setEditFormula] = useState('');
  const [editTagsInput, setEditTagsInput] = useState('');

  // Manual create state
  const [createCourseId, setCreateCourseId] = useState<string>(
    initialCourseId || courses[0]?.id || 'deformable'
  );
  const [createChapterId, setCreateChapterId] = useState<string>('');
  const [createSourceId, setCreateSourceId] = useState<string>('');
  const [promptInput, setPromptInput] = useState('');
  const [answerInput, setAnswerInput] = useState('');
  const [explanationInput, setExplanationInput] = useState('');
  const [formulaInput, setFormulaInput] = useState('');
  const [tagsInput, setTagsInput] = useState('');
  const [showCreatePreview, setShowCreatePreview] = useState(false);
  const [previewFlipped, setPreviewFlipped] = useState(false);
  const [createNotice, setCreateNotice] = useState('');

  // 7-step Generator state
  const [genCourseId, setGenCourseId] = useState<string>(
    initialCourseId || courses[0]?.id || 'deformable'
  );
  const [genChapterId, setGenChapterId] = useState<string>('ALL');
  const [genSourceId, setGenSourceId] = useState<string>('');
  const [usePastedSource, setUsePastedSource] = useState<boolean>(false);
  const [pastedSourceTitle, setPastedSourceTitle] = useState<string>('Pasted Study Material');
  const [pastedSourceText, setPastedSourceText] = useState<string>('');
  const [selectedCategories, setSelectedCategories] = useState<GeneratorCardCategory[]>([
    'definition',
    'formula',
    'unit',
    'fill_blank',
    'solution_step',
  ]);
  const [drafts, setDrafts] = useState<GeneratedCardDraft[]>([]);
  const [genMessage, setGenMessage] = useState<string>('');

  // ChatGPT Deck Import state
  const [importText, setImportText] = useState('');
  const [importNotice, setImportNotice] = useState('');
  const [importPreview, setImportPreview] = useState<
    Array<{ prompt: string; answer: string; cardType?: FlashcardType; latexFormula?: string }>
  >([]);

  const loadCards = async () => {
    const list = await practiceService.getFlashcards(
      initialCluster !== 'All' && selectedCourseId === 'ALL' ? initialCluster : 'All',
      selectedCourseId === 'ALL' ? undefined : selectedCourseId
    );
    setFlashcards(list);
  };

  useEffect(() => {
    if (visible) {
      setSelectedCourseId(initialCourseId || 'ALL');
      const fallbackCourse = initialCourseId || courses[0]?.id || 'deformable';
      setCreateCourseId(fallbackCourse);
      setCreateChapterId('');
      setCreateSourceId('');
      setExplanationInput('');
      setTagsInput('');
      setShowCreatePreview(false);
      setPreviewFlipped(false);
      setGenCourseId(fallbackCourse);
      setGenChapterId('ALL');
      setGenSourceId('');
      setUsePastedSource(false);
      setTab(initialTab);
      setCreateNotice('');
      setGenMessage('');
      setDrafts([]);
      setExportNotice('');
      setImportNotice('');
      setImportPreview([]);
    }
  }, [visible, initialCourseId, initialTab]);

  useEffect(() => {
    if (visible) {
      loadCards();
    }
  }, [visible, selectedCourseId, initialCluster]);

  useEffect(() => {
    const unsub = practiceService.subscribe(() => {
      if (visible) loadCards();
    });
    return () => unsub();
  }, [visible, selectedCourseId]);

  const deckCards = useMemo(() => {
    return dueOnly ? flashcards.filter((c) => c.dueToday) : flashcards;
  }, [flashcards, dueOnly]);

  const dueCount = useMemo(
    () => flashcards.filter((c) => c.dueToday).length,
    [flashcards]
  );

  const createChapters = useMemo(
    () => courseService.getChaptersByCourseSync(createCourseId),
    [createCourseId, visible]
  );

  const createCourseSources = useMemo(() => {
    const chs = courseService.getChaptersByCourseSync(createCourseId);
    const list = createChapterId
      ? (chs.find((c) => c.id === createChapterId)?.sources || [])
      : [...chs.flatMap((c) => c.sources), ...courseService.getUnsortedSourcesSync(createCourseId)];
    return list;
  }, [createCourseId, createChapterId, visible]);

  // Build available chapters and source materials for Step 2 of Generator
  const genChapters = useMemo(
    () => courseService.getChaptersByCourseSync(genCourseId),
    [genCourseId, visible]
  );

  const availableSourcesForClass = useMemo<Array<{
    id: string;
    label: string;
    chapterId?: string;
    kindLabel: string;
    readable: boolean;
    unavailableReason?: string;
    material: SourceMaterialInput;
  }>>(() => {
    const items: Array<{
      id: string;
      label: string;
      chapterId?: string;
      kindLabel: string;
      readable: boolean;
      unavailableReason?: string;
      material: SourceMaterialInput;
    }> = [];

    // 1. Chapter notes & sources
    const chs = courseService.getChaptersByCourseSync(genCourseId);
    chs.forEach((ch) => {
      if (genChapterId !== 'ALL' && ch.id !== genChapterId) return;
      ch.sources.forEach((src) => {
        const hasText = Boolean(src.noteBody && src.noteBody.trim().length > 0);
        const access = getMaterialAccessInfo(src);
        items.push({
          id: src.id,
          label: src.title,
          chapterId: ch.id,
          kindLabel: src.fileExt || src.kind.toUpperCase(),
          readable: hasText,
          unavailableReason: hasText
            ? undefined
            : access.status === 'sample'
            ? 'Sample entry — file not attached. Attach a file in Study or switch to Paste text below.'
            : `Text extraction is unavailable for ${src.fileExt || src.kind.toUpperCase()} attachments offline. The file remains viewable in Study; switch to Paste text below or create cards manually.`,
          material: {
            id: src.id,
            title: src.title,
            courseId: genCourseId,
            chapterId: ch.id,
            sourceType: 'note',
            text: src.noteBody || '',
          },
        });
      });
    });

    // 2. Unsorted sources (when chapter is ALL)
    if (genChapterId === 'ALL') {
      courseService.getUnsortedSourcesSync(genCourseId).forEach((src) => {
        const hasText = Boolean(src.noteBody && src.noteBody.trim().length > 0);
        const access = getMaterialAccessInfo(src);
        items.push({
          id: src.id,
          label: src.title,
          kindLabel: src.fileExt || src.kind.toUpperCase(),
          readable: hasText,
          unavailableReason: hasText
            ? undefined
            : access.status === 'sample'
            ? 'Sample entry — file not attached. Attach a file in Study or switch to Paste text below.'
            : `Text extraction is unavailable for ${src.fileExt || src.kind.toUpperCase()} files offline. Switch to Paste text below or create cards manually.`,
          material: {
            id: src.id,
            title: src.title,
            courseId: genCourseId,
            sourceType: 'note',
            text: src.noteBody || '',
          },
        });
      });
    }

    // 3. Primers for this class
    courseService.getPrimersSync(genCourseId).forEach((primer) => {
      items.push({
        id: primer.id,
        label: primer.title,
        kindLabel: 'PRIMER',
        readable: true,
        material: {
          id: primer.id,
          title: primer.title,
          courseId: genCourseId,
          sourceType: 'primer',
          text: `${primer.summary}\n\n${primer.body}`,
        },
      });
    });

    // 4. Formulas for this class
    courseService.getFormulasSync(genCourseId).forEach((formula) => {
      items.push({
        id: formula.id,
        label: formula.label,
        kindLabel: 'FORMULA',
        readable: true,
        material: {
          id: formula.id,
          title: formula.label,
          courseId: genCourseId,
          sourceType: 'formula',
          text: `${formula.label}: ${formula.plainText}\n${formula.variables
            .map((v) => `${v.symbol} = ${v.meaning} (${v.unit})`)
            .join('\n')}\n${formula.derivationSteps.map((s, i) => `${i + 1}. ${s}`).join('\n')}`,
          formula,
        },
      });
    });

    // 5. Curriculum lessons (worked examples & formulas)
    curriculumService.getLessonsForCourse(genCourseId).forEach((lesson) => {
      items.push({
        id: `curr-${lesson.id}`,
        label: `${lesson.title} (Lesson & Example)`,
        kindLabel: 'LESSON',
        readable: true,
        material: {
          id: `curr-${lesson.id}`,
          title: lesson.title,
          courseId: genCourseId,
          sourceType: 'lesson',
          text: `${lesson.whatItSolves}\n\n${lesson.whatItIs}\n\nWorked Example: ${lesson.workedExample.prompt}\nAnswer: ${lesson.workedExample.answer}`,
          lesson,
        },
      });
    });

    return items;
  }, [genCourseId, genChapterId, visible]);

  useEffect(() => {
    if (
      !usePastedSource &&
      availableSourcesForClass.length > 0 &&
      !availableSourcesForClass.some((s) => s.id === genSourceId)
    ) {
      const firstReadable =
        availableSourcesForClass.find((s) => s.readable) || availableSourcesForClass[0];
      setGenSourceId(firstReadable.id);
    }
  }, [availableSourcesForClass, usePastedSource, genSourceId]);

  const selectedSourceEntry = useMemo(
    () => availableSourcesForClass.find((s) => s.id === genSourceId) || null,
    [availableSourcesForClass, genSourceId]
  );

  const parsedCreateTags = useMemo(
    () =>
      tagsInput
        .split(',')
        .map((t) => t.trim().replace(/^#/, ''))
        .filter(Boolean),
    [tagsInput]
  );

  const selectedCreateSource = useMemo(
    () => createCourseSources.find((s) => s.id === createSourceId) || null,
    [createCourseSources, createSourceId]
  );

  if (!visible) return null;

  const getCourseCluster = (courseId: string): Cluster => {
    return courses.find((c) => c.id === courseId)?.cluster || 'Other';
  };

  const getCourseName = (courseId: string): string => {
    return courses.find((c) => c.id === courseId)?.name || 'Course';
  };

  const handleToggleCategory = (cat: GeneratorCardCategory) => {
    setSelectedCategories((prev) =>
      prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat]
    );
  };

  const handleRunGenerator = () => {
    let sourceInput: SourceMaterialInput;
    if (usePastedSource) {
      sourceInput = {
        id: `pasted-${Date.now()}`,
        title: pastedSourceTitle.trim() || 'Pasted Study Text',
        courseId: genCourseId,
        chapterId: genChapterId === 'ALL' ? undefined : genChapterId,
        sourceType: 'pasted',
        text: pastedSourceText,
      };
    } else if (selectedSourceEntry) {
      if (!selectedSourceEntry.readable) {
        setDrafts([]);
        setGenMessage(
          selectedSourceEntry.unavailableReason ||
            'Cannot extract text from this file type. Switch to Paste Text or Create Manually.'
        );
        return;
      }
      sourceInput = selectedSourceEntry.material;
    } else {
      setDrafts([]);
      setGenMessage('Select a Kasilag source material or switch to Paste Text.');
      return;
    }

    const result = generateFlashcardDrafts(sourceInput, selectedCategories);
    setDrafts(result.drafts);
    if (result.drafts.length === 0) {
      setGenMessage(
        result.unextractableReason ||
          'No cards could be generated. Try pasting clearer text or creating cards manually.'
      );
    } else {
      setGenMessage(
        `Generated ${result.drafts.length} draft card${result.drafts.length > 1 ? 's' : ''} from "${sourceInput.title}". Review, edit, or deselect before saving.`
      );
    }
  };

  const handleSaveGeneratedDrafts = async () => {
    const chosen = drafts.filter((d) => d.selected && d.prompt.trim() && d.answer.trim());
    if (chosen.length === 0) {
      setGenMessage('Select at least one valid draft card to save.');
      return;
    }
    const sourceTitle = usePastedSource
      ? pastedSourceTitle.trim() || 'Pasted Study Text'
      : selectedSourceEntry?.label || 'Kasilag Source';
    const sourceId = usePastedSource ? undefined : selectedSourceEntry?.id;
    const chapterId = usePastedSource
      ? genChapterId === 'ALL'
        ? undefined
        : genChapterId
      : selectedSourceEntry?.chapterId;
    const sourceType = usePastedSource
      ? 'pasted'
      : selectedSourceEntry?.material.sourceType || 'note';

    await practiceService.addFlashcardsBatch(
      chosen.map((d) => ({
        courseId: genCourseId,
        cluster: getCourseCluster(genCourseId),
        cardType: d.cardType,
        prompt: d.prompt,
        answer: d.answer,
        latexFormula: d.latexFormula,
        sourceId,
        sourceTitle,
        chapterId,
        sourceType,
      }))
    );

    setDrafts([]);
    setGenMessage(`Saved ${chosen.length} cards to ${getCourseName(genCourseId)}!`);
    await loadCards();
  };

  const handleOpenManualCreate = () => {
    const targetClass =
      selectedCourseId !== 'ALL' ? selectedCourseId : initialCourseId || courses[0]?.id || 'deformable';
    setCreateCourseId(targetClass);
    setCreateChapterId('');
    setCreateSourceId('');
    setCreateNotice('');
    setShowCreatePreview(false);
    setPreviewFlipped(false);
    setTab('create');
  };

  const handleSaveManual = async () => {
    if (!promptInput.trim() || !answerInput.trim()) {
      setCreateNotice('Enter both a front question and back answer.');
      return;
    }
    const chObj = createChapters.find((c) => c.id === createChapterId);
    await practiceService.addFlashcard({
      courseId: createCourseId,
      cluster: getCourseCluster(createCourseId),
      cardType: formulaInput.trim() ? 'formula' : 'concept',
      prompt: promptInput.trim(),
      answer: answerInput.trim(),
      explanation: explanationInput.trim() || undefined,
      tags: parsedCreateTags,
      latexFormula: formulaInput.trim() || undefined,
      chapterId: createChapterId || undefined,
      sourceId: selectedCreateSource?.id,
      sourceTitle: selectedCreateSource?.title || chObj?.name,
      sourceType: 'manual',
    });
    setPromptInput('');
    setAnswerInput('');
    setExplanationInput('');
    setFormulaInput('');
    setTagsInput('');
    setShowCreatePreview(false);
    setPreviewFlipped(false);
    setSelectedCourseId(createCourseId);
    setCreateNotice(`Card saved to ${getCourseName(createCourseId)} and scheduled for animated review.`);
    await loadCards();
  };

  const handlePreviewImport = () => {
    const res = parseImportedDeck(importText);
    if (res.error) {
      setImportPreview([]);
      setImportNotice(res.error);
    } else {
      setImportPreview(res.cards);
      setImportNotice(`Ready to import ${res.cards.length} cards into ${getCourseName(createCourseId)}.`);
    }
  };

  const handleConfirmImport = async () => {
    if (importPreview.length === 0) return;
    await practiceService.addFlashcardsBatch(
      importPreview.map((c) => ({
        courseId: createCourseId,
        cluster: getCourseCluster(createCourseId),
        cardType: c.cardType || 'concept',
        prompt: c.prompt,
        answer: c.answer,
        latexFormula: c.latexFormula,
        sourceTitle: 'ChatGPT Deck Import',
        sourceType: 'import',
      }))
    );
    const count = importPreview.length;
    setImportPreview([]);
    setImportText('');
    setImportNotice(`Imported ${count} cards into ${getCourseName(createCourseId)}.`);
    await loadCards();
  };

  const handleSaveCardEdit = async () => {
    if (!editingCard) return;
    if (!editPrompt.trim() || !editAnswer.trim()) return;
    const parsedTags = editTagsInput
      .split(',')
      .map((t) => t.trim().replace(/^#/, ''))
      .filter(Boolean);
    await practiceService.updateFlashcard(editingCard.id, {
      prompt: editPrompt,
      answer: editAnswer,
      explanation: editExplanation.trim() || undefined,
      tags: parsedTags.length > 0 ? parsedTags : undefined,
      latexFormula: editFormula.trim() || undefined,
    });
    setEditingCard(null);
    await loadCards();
  };

  const exportCourseLabel =
    selectedCourseId === 'ALL' ? 'All Selected Classes' : getCourseName(selectedCourseId);

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
      onRequestClose={onClose}
    >
      <SafeAreaView style={styles.safe}>
        <View style={styles.navbar}>
          <TouchableOpacity style={styles.closeBtn} onPress={onClose}>
            <CloseIcon color={colors.ink} size={18} strokeWidth={2.5} />
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Text style={styles.navEyebrow}>STUDY · FLASHCARDS</Text>
            <Text style={styles.navTitle}>
              {initialCourseId ? getCourseName(initialCourseId) : 'Flashcard Library'}
            </Text>
          </View>
          <View style={styles.duePill}>
            <Text style={styles.duePillText}>{dueCount} due</Text>
          </View>
        </View>

        {/* Sub-tabs */}
        <View style={styles.tabsRow}>
          {[
            { id: 'review' as const, label: 'Review cards' },
            { id: 'generate' as const, label: 'Generate cards' },
            { id: 'create' as const, label: '+ Create' },
            { id: 'import' as const, label: 'Import ChatGPT' },
          ].map((t) => (
            <TouchableOpacity
              key={t.id}
              style={[styles.tabBtn, tab === t.id && styles.tabBtnActive]}
              onPress={() => setTab(t.id)}
            >
              <Text style={[styles.tabText, tab === t.id && styles.tabTextActive]}>
                {t.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          {/* ================= TAB 1: REVIEW CARDS ================= */}
          {tab === 'review' && (
            <View style={{ gap: 14 }}>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                <TouchableOpacity
                  style={[styles.pill, selectedCourseId === 'ALL' && styles.pillActive]}
                  onPress={() => setSelectedCourseId('ALL')}
                >
                  <Text style={[styles.pillText, selectedCourseId === 'ALL' && styles.pillTextActive]}>
                    All Courses
                  </Text>
                </TouchableOpacity>
                {courses.map((c) => (
                  <TouchableOpacity
                    key={c.id}
                    style={[styles.pill, selectedCourseId === c.id && styles.pillActive]}
                    onPress={() => setSelectedCourseId(c.id)}
                  >
                    <Text style={[styles.pillText, selectedCourseId === c.id && styles.pillTextActive]}>
                      {c.name}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>

              <View style={styles.rowGap}>
                <TouchableOpacity
                  style={[styles.pill, dueOnly && styles.pillActive]}
                  onPress={() => setDueOnly(true)}
                >
                  <Text style={[styles.pillText, dueOnly && styles.pillTextActive]}>
                    Due today ({dueCount})
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.pill, !dueOnly && styles.pillActive]}
                  onPress={() => setDueOnly(false)}
                >
                  <Text style={[styles.pillText, !dueOnly && styles.pillTextActive]}>
                    All cards ({flashcards.length})
                  </Text>
                </TouchableOpacity>
              </View>

              {/* Launch Player + Export PDF / HTML */}
              <View style={styles.heroCard}>
                <View style={styles.heroTop}>
                  <View style={styles.heroIcon}>
                    <CardsIcon color={colors.roseText} size={22} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.heroTitle}>
                      {deckCards.length} card{deckCards.length === 1 ? '' : 's'} in deck
                    </Text>
                    <Text style={styles.meta}>
                      Tap-to-flip cards with Again / Hard / Good / Easy ratings, or export offline.
                    </Text>
                  </View>
                </View>

                <View style={styles.rowGap}>
                  <TouchableOpacity
                    style={[styles.primaryBtn, { flex: 1 }, deckCards.length === 0 && { opacity: 0.5 }]}
                    disabled={deckCards.length === 0}
                    onPress={() => setPlayerVisible(true)}
                  >
                    <RefreshIcon color="#FFFFFF" size={15} />
                    <Text style={styles.primaryBtnText}>
                      {deckCards.length > 0 ? 'Review Cards' : 'No cards yet'}
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.secondaryBtn}
                    onPress={handleOpenManualCreate}
                  >
                    <Text style={styles.secondaryBtnText}>+ Add card</Text>
                  </TouchableOpacity>
                </View>

                {deckCards.length === 0 && (
                  <View style={styles.emptyDeckBanner}>
                    <Text style={styles.meta}>
                      This deck has no matching cards right now. Add a card manually or generate cards from study text.
                    </Text>
                  </View>
                )}

                {deckCards.length > 0 && (
                  <View style={styles.rowGap}>
                    <TouchableOpacity
                      style={[styles.secondaryBtn, { flex: 1 }]}
                      onPress={async () => {
                        const res = await exportStudyPdf({
                          title: `${exportCourseLabel} Flashcards`,
                          courseName: exportCourseLabel,
                          subtitle: `${deckCards.length} cards (Questions + Answer Key)`,
                          flashcards: deckCards,
                        });
                        setExportNotice(res.message);
                      }}
                    >
                      <Text style={styles.secondaryBtnText}>Export PDF</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.secondaryBtn, { flex: 1 }]}
                      onPress={async () => {
                        const res = await exportStudyHtml({
                          title: `${exportCourseLabel} Flashcards`,
                          courseName: exportCourseLabel,
                          subtitle: `${deckCards.length} interactive tap-to-flip cards`,
                          flashcards: deckCards,
                        });
                        setExportNotice(res.message);
                      }}
                    >
                      <Text style={styles.secondaryBtnText}>Export HTML</Text>
                    </TouchableOpacity>
                  </View>
                )}

                {!!exportNotice && <Text style={styles.noticeText}>{exportNotice}</Text>}
              </View>

              {/* Saved Cards Management (Edit / Delete) */}
              <Text style={styles.sectionHeading}>Saved cards ({deckCards.length})</Text>
              {deckCards.slice(0, 35).map((card) => (
                <View key={card.id} style={styles.cardRow}>
                  <View style={{ flex: 1, gap: 3 }}>
                    <View style={styles.rowGap}>
                      <View style={styles.typeChip}>
                        <Text style={styles.typeChipText}>
                          {card.cardType.replace(/_/g, ' ').toUpperCase()}
                        </Text>
                      </View>
                      {card.sourceTitle && (
                        <Text style={styles.sourceRefText} numberOfLines={1}>
                          {card.sourceTitle}
                        </Text>
                      )}
                    </View>
                    <Text style={styles.cardPrompt}>{card.prompt}</Text>
                    <Text style={styles.meta} numberOfLines={2}>
                      {card.answer}
                    </Text>
                  </View>
                  <TouchableOpacity
                    style={styles.cardIconBtn}
                    onPress={() => {
                      setEditingCard(card);
                      setEditPrompt(card.prompt);
                      setEditAnswer(card.answer);
                      setEditExplanation(card.explanation || '');
                      setEditFormula(card.latexFormula || '');
                      setEditTagsInput((card.tags || []).join(', '));
                    }}
                    accessibilityLabel="Edit card"
                  >
                    <EditIcon color={colors.muted} size={14} />
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.cardIconBtn}
                    onPress={() => practiceService.deleteFlashcard(card.id)}
                    accessibilityLabel="Delete card"
                  >
                    <TrashIcon color={colors.roseText} size={14} />
                  </TouchableOpacity>
                </View>
              ))}
              {deckCards.length > 35 && (
                <Text style={styles.meta}>
                  Showing first 35 of {deckCards.length} cards. Use Review Cards Now or course filter to browse all.
                </Text>
              )}
            </View>
          )}

          {/* ================= TAB 2: 7-STEP DETERMINISTIC GENERATOR ================= */}
          {tab === 'generate' && (
            <View style={{ gap: 14 }}>
              {/* Step 1: Select a class */}
              <View style={styles.formCard}>
                <Text style={styles.stepLabel}>1. Select a class</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                  {courses.map((c) => (
                    <TouchableOpacity
                      key={c.id}
                      style={[styles.pill, genCourseId === c.id && styles.pillActive]}
                      onPress={() => {
                        setGenCourseId(c.id);
                        setGenChapterId('ALL');
                        setGenSourceId('');
                        setDrafts([]);
                        setGenMessage('');
                      }}
                    >
                      <Text style={[styles.pillText, genCourseId === c.id && styles.pillTextActive]}>
                        {c.name}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>

              {/* Step 2: Select chapter and existing Kasilag source (or paste text) */}
              <View style={styles.formCard}>
                <View style={styles.rowBetween}>
                  <Text style={styles.stepLabel}>2. Select chapter & source material</Text>
                  <TouchableOpacity
                    style={styles.pill}
                    onPress={() => {
                      setUsePastedSource(!usePastedSource);
                      setDrafts([]);
                      setGenMessage('');
                    }}
                  >
                    <Text style={styles.pillText}>
                      {usePastedSource ? 'Use Kasilag source' : 'Paste text instead'}
                    </Text>
                  </TouchableOpacity>
                </View>

                {genChapters.length > 0 && (
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                    <TouchableOpacity
                      style={[styles.pill, genChapterId === 'ALL' && styles.pillActive]}
                      onPress={() => setGenChapterId('ALL')}
                    >
                      <Text style={[styles.pillText, genChapterId === 'ALL' && styles.pillTextActive]}>
                        All chapters & references
                      </Text>
                    </TouchableOpacity>
                    {genChapters.map((ch) => (
                      <TouchableOpacity
                        key={ch.id}
                        style={[styles.pill, genChapterId === ch.id && styles.pillActive]}
                        onPress={() => setGenChapterId(ch.id)}
                      >
                        <Text style={[styles.pillText, genChapterId === ch.id && styles.pillTextActive]}>
                          {ch.name}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>
                )}

                {usePastedSource ? (
                  <View style={{ gap: 8 }}>
                    <TextInput
                      style={styles.input}
                      placeholder="Source title (e.g. Lecture Summary)"
                      placeholderTextColor={colors.muted}
                      value={pastedSourceTitle}
                      onChangeText={setPastedSourceTitle}
                    />
                    <TextInput
                      style={[styles.input, { minHeight: 110, textAlignVertical: 'top' }]}
                      placeholder={'Paste definitions, formulas, or numbered steps...\nExample:\nTorsion formula: τ = Tρ / J'}
                      placeholderTextColor={colors.muted}
                      value={pastedSourceText}
                      onChangeText={setPastedSourceText}
                      multiline
                    />
                  </View>
                ) : (
                  <View style={{ gap: 6 }}>
                    {availableSourcesForClass.map((src) => {
                      const active = src.id === genSourceId;
                      return (
                        <TouchableOpacity
                          key={src.id}
                          style={[styles.sourcePickRow, active && styles.sourcePickRowActive]}
                          onPress={() => {
                            setGenSourceId(src.id);
                            setDrafts([]);
                            setGenMessage('');
                          }}
                        >
                          <View style={styles.typeChip}>
                            <Text style={styles.typeChipText}>{src.kindLabel}</Text>
                          </View>
                          <Text style={styles.sourcePickTitle} numberOfLines={1}>
                            {src.label}
                          </Text>
                          {!src.readable && (
                            <Text style={styles.noExtractTag}>No text</Text>
                          )}
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                )}
              </View>

              {/* Step 3: Preview the source text */}
              <View style={styles.formCard}>
                <Text style={styles.stepLabel}>3. Preview source text</Text>
                {usePastedSource ? (
                  <Text style={styles.previewSourceBox}>
                    {pastedSourceText.trim() || 'Paste study text in Step 2 to preview it here.'}
                  </Text>
                ) : selectedSourceEntry ? (
                  selectedSourceEntry.readable ? (
                    <ScrollView style={{ maxHeight: 160 }}>
                      <Text selectable style={styles.previewSourceBox}>
                        {selectedSourceEntry.material.text}
                      </Text>
                    </ScrollView>
                  ) : (
                    <View style={styles.warnBox}>
                      <Text style={styles.warnText}>
                        {selectedSourceEntry.unavailableReason}
                      </Text>
                      <View style={styles.rowGap}>
                        <TouchableOpacity
                          style={styles.secondaryBtn}
                          onPress={() => setUsePastedSource(true)}
                        >
                          <Text style={styles.secondaryBtnText}>Paste text</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={styles.secondaryBtn}
                          onPress={() => {
                            setCreateCourseId(genCourseId);
                            setTab('create');
                          }}
                        >
                          <Text style={styles.secondaryBtnText}>Create manually</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  )
                ) : (
                  <Text style={styles.meta}>Select a source material above.</Text>
                )}
              </View>

              {/* Step 4 & 5: Choose card types & generate deterministic drafts */}
              <View style={styles.formCard}>
                <Text style={styles.stepLabel}>4. Choose card types</Text>
                <View style={styles.pillsWrap}>
                  {CARD_CATEGORIES.map((cat) => {
                    const active = selectedCategories.includes(cat.key);
                    return (
                      <TouchableOpacity
                        key={cat.key}
                        style={[styles.pill, active && styles.pillActive]}
                        onPress={() => handleToggleCategory(cat.key)}
                      >
                        <Text style={[styles.pillText, active && styles.pillTextActive]}>
                          {cat.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                <Text style={styles.stepLabel}>5. Generate drafts (offline rules)</Text>
                <TouchableOpacity style={styles.primaryBtn} onPress={handleRunGenerator}>
                  <Text style={styles.primaryBtnText}>Generate Draft Cards</Text>
                </TouchableOpacity>

                {!!genMessage && (
                  <View style={styles.infoBanner}>
                    <Text style={styles.noticeText}>{genMessage}</Text>
                    {drafts.length === 0 && (
                      <TouchableOpacity
                        style={[styles.secondaryBtn, { marginTop: 6 }]}
                        onPress={() => {
                          setCreateCourseId(genCourseId);
                          setTab('create');
                        }}
                      >
                        <Text style={styles.secondaryBtnText}>Create card manually</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                )}
              </View>

              {/* Step 6 & 7: Edit, deselect, or delete drafts, then save with source ref */}
              {drafts.length > 0 && (
                <View style={styles.formCard}>
                  <Text style={styles.stepLabel}>
                    6. Edit, deselect, or delete drafts ({drafts.filter((d) => d.selected).length}/{drafts.length} selected)
                  </Text>

                  {drafts.map((d, idx) => (
                    <View
                      key={d.id}
                      style={[styles.draftBox, !d.selected && { opacity: 0.55 }]}
                    >
                      <View style={styles.rowBetween}>
                        <View style={styles.typeChip}>
                          <Text style={styles.typeChipText}>
                            #{idx + 1} · {d.category.replace(/_/g, ' ').toUpperCase()}
                          </Text>
                        </View>
                        <View style={styles.rowGap}>
                          <TouchableOpacity
                            onPress={() =>
                              setDrafts((prev) =>
                                prev.map((item) =>
                                  item.id === d.id
                                    ? { ...item, selected: !item.selected }
                                    : item
                                )
                              )
                            }
                          >
                            <Text style={styles.toggleText}>
                              {d.selected ? 'Selected' : 'Deselected'}
                            </Text>
                          </TouchableOpacity>
                          <TouchableOpacity
                            onPress={() =>
                              setDrafts((prev) => prev.filter((item) => item.id !== d.id))
                            }
                          >
                            <TrashIcon color={colors.roseText} size={14} />
                          </TouchableOpacity>
                        </View>
                      </View>

                      <Text style={styles.fieldMiniLabel}>Question / Front</Text>
                      <TextInput
                        style={styles.input}
                        value={d.prompt}
                        onChangeText={(val) =>
                          setDrafts((prev) =>
                            prev.map((item) =>
                              item.id === d.id ? { ...item, prompt: val } : item
                            )
                          )
                        }
                        multiline
                      />

                      <Text style={styles.fieldMiniLabel}>Answer / Back</Text>
                      <TextInput
                        style={styles.input}
                        value={d.answer}
                        onChangeText={(val) =>
                          setDrafts((prev) =>
                            prev.map((item) =>
                              item.id === d.id ? { ...item, answer: val } : item
                            )
                          )
                        }
                        multiline
                      />
                    </View>
                  ))}

                  <Text style={styles.stepLabel}>7. Save cards to {getCourseName(genCourseId)}</Text>
                  <TouchableOpacity style={styles.primaryBtn} onPress={handleSaveGeneratedDrafts}>
                    <Text style={styles.primaryBtnText}>
                      Save {drafts.filter((d) => d.selected).length} Cards to Class
                    </Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>
          )}

          {/* ================= TAB 3: MANUAL CREATE ================= */}
          {tab === 'create' && (
            <View style={styles.formCard}>
              <Text style={styles.sectionHeading}>Create Card Manually</Text>

              <Text style={styles.label}>Class</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                {courses.map((c) => (
                  <TouchableOpacity
                    key={c.id}
                    style={[styles.pill, createCourseId === c.id && styles.pillActive]}
                    onPress={() => {
                      setCreateCourseId(c.id);
                      setCreateChapterId('');
                      setCreateSourceId('');
                    }}
                  >
                    <Text style={[styles.pillText, createCourseId === c.id && styles.pillTextActive]}>
                      {c.name}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>

              {createChapters.length > 0 && (
                <>
                  <Text style={styles.label}>Chapter / Topic</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                    <TouchableOpacity
                      style={[styles.pill, !createChapterId && styles.pillActive]}
                      onPress={() => {
                        setCreateChapterId('');
                        setCreateSourceId('');
                      }}
                    >
                      <Text style={[styles.pillText, !createChapterId && styles.pillTextActive]}>
                        General class deck
                      </Text>
                    </TouchableOpacity>
                    {createChapters.map((ch) => (
                      <TouchableOpacity
                        key={ch.id}
                        style={[styles.pill, createChapterId === ch.id && styles.pillActive]}
                        onPress={() => {
                          setCreateChapterId(ch.id);
                          setCreateSourceId('');
                        }}
                      >
                        <Text style={[styles.pillText, createChapterId === ch.id && styles.pillTextActive]}>
                          {ch.name}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>
                </>
              )}

              {createCourseSources.length > 0 && (
                <>
                  <Text style={styles.label}>Source material (Optional)</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                    <TouchableOpacity
                      style={[styles.pill, !createSourceId && styles.pillActive]}
                      onPress={() => setCreateSourceId('')}
                    >
                      <Text style={[styles.pillText, !createSourceId && styles.pillTextActive]}>
                        None
                      </Text>
                    </TouchableOpacity>
                    {createCourseSources.slice(0, 10).map((src) => (
                      <TouchableOpacity
                        key={src.id}
                        style={[styles.pill, createSourceId === src.id && styles.pillActive]}
                        onPress={() => setCreateSourceId(src.id)}
                      >
                        <Text style={[styles.pillText, createSourceId === src.id && styles.pillTextActive]} numberOfLines={1}>
                          {src.title}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>
                </>
              )}

              <Text style={styles.label}>Question / Front</Text>
              <TextInput
                style={[styles.input, { minHeight: 74, textAlignVertical: 'top' }]}
                placeholder="e.g. Find shear stress in a hollow circular shaft under torque T."
                placeholderTextColor={colors.muted}
                value={promptInput}
                onChangeText={setPromptInput}
                multiline
              />

              <Text style={styles.label}>Answer / Back</Text>
              <TextInput
                style={[styles.input, { minHeight: 90, textAlignVertical: 'top' }]}
                placeholder="e.g. τ = Tρ / J, where J = π(D⁴ − d⁴)/32 and ρ = D/2 at the outer surface."
                placeholderTextColor={colors.muted}
                value={answerInput}
                onChangeText={setAnswerInput}
                multiline
              />

              <Text style={styles.label}>Explanation / Units (Optional)</Text>
              <TextInput
                style={[styles.input, { minHeight: 68, textAlignVertical: 'top' }]}
                placeholder="Explain why or state unit conversions (T in N·mm, D in mm → MPa)."
                placeholderTextColor={colors.muted}
                value={explanationInput}
                onChangeText={setExplanationInput}
                multiline
              />

              <Text style={styles.label}>Equation / Formula (Optional)</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g. τ = Tρ / J"
                placeholderTextColor={colors.muted}
                value={formulaInput}
                onChangeText={setFormulaInput}
              />

              <Text style={styles.label}>Tags (Optional, comma-separated)</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g. torsion, formulas, midterms"
                placeholderTextColor={colors.muted}
                value={tagsInput}
                onChangeText={setTagsInput}
              />

              <TouchableOpacity
                style={styles.secondaryBtn}
                onPress={() => {
                  setPreviewFlipped(false);
                  setShowCreatePreview((p) => !p);
                }}
              >
                <Text style={styles.secondaryBtnText}>
                  {showCreatePreview ? 'Hide card preview' : 'Preview both sides'}
                </Text>
              </TouchableOpacity>

              {showCreatePreview && (
                <View style={{ marginVertical: 4 }}>
                  <AnimatedFlipCard
                    cardKey="manual-create-preview"
                    flipped={previewFlipped}
                    onFlipChange={setPreviewFlipped}
                    typeLabel={formulaInput.trim() ? 'FORMULA' : 'CONCEPT'}
                    clusterLabel={getCourseCluster(createCourseId)}
                    prompt={promptInput.trim() || 'Question preview will appear here...'}
                    answer={answerInput.trim() || 'Answer preview will appear here...'}
                    explanation={explanationInput.trim() || undefined}
                    formula={formulaInput.trim() || undefined}
                    tags={parsedCreateTags}
                    sourceTitle={
                      selectedCreateSource?.title ||
                      createChapters.find((c) => c.id === createChapterId)?.name
                    }
                    height={270}
                  />
                </View>
              )}

              {!!createNotice && (
                <View style={styles.infoBanner}>
                  <Text style={styles.noticeText}>{createNotice}</Text>
                  <TouchableOpacity
                    style={[styles.secondaryBtn, { marginTop: 4 }]}
                    onPress={() => setTab('review')}
                  >
                    <Text style={styles.secondaryBtnText}>Open deck &amp; review</Text>
                  </TouchableOpacity>
                </View>
              )}

              <TouchableOpacity style={styles.primaryBtn} onPress={handleSaveManual}>
                <PlusIcon color="#FFFFFF" size={15} />
                <Text style={styles.primaryBtnText}>Save Flashcard</Text>
              </TouchableOpacity>
            </View>
          )}

          {/* ================= TAB 4: IMPORT PREPARED DECK FROM CHATGPT ================= */}
          {tab === 'import' && (
            <View style={styles.formCard}>
              <Text style={styles.sectionHeading}>Import Prepared Deck (ChatGPT)</Text>
              <Text style={styles.meta}>
                Paste JSON (`[{`"front"`}, {`"back"`}]`), `Q: ... / A: ...`, `Front :: Back`, or tab-separated lines exported from ChatGPT.
              </Text>

              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                {courses.map((c) => (
                  <TouchableOpacity
                    key={c.id}
                    style={[styles.pill, createCourseId === c.id && styles.pillActive]}
                    onPress={() => setCreateCourseId(c.id)}
                  >
                    <Text style={[styles.pillText, createCourseId === c.id && styles.pillTextActive]}>
                      {c.name}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>

              <TextInput
                style={[styles.input, { minHeight: 140, textAlignVertical: 'top' }]}
                placeholder={'Example:\nQ: What is the torsion shear stress formula?\nA: τ = Tρ / J'}
                placeholderTextColor={colors.muted}
                value={importText}
                onChangeText={setImportText}
                multiline
              />

              <TouchableOpacity style={styles.secondaryBtn} onPress={handlePreviewImport}>
                <Text style={styles.secondaryBtnText}>Preview Imported Cards</Text>
              </TouchableOpacity>

              {!!importNotice && <Text style={styles.noticeText}>{importNotice}</Text>}

              {importPreview.map((c, idx) => (
                <View key={idx} style={styles.draftBox}>
                  <Text style={styles.cardPrompt}>
                    {idx + 1}. {c.prompt}
                  </Text>
                  <Text style={styles.meta}>{c.answer}</Text>
                </View>
              ))}

              {importPreview.length > 0 && (
                <TouchableOpacity style={styles.primaryBtn} onPress={handleConfirmImport}>
                  <Text style={styles.primaryBtnText}>
                    Save {importPreview.length} Imported Cards
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          )}
        </ScrollView>

        {/* Edit Saved Card Modal */}
        <Modal
          visible={Boolean(editingCard)}
          transparent
          animationType="fade"
          onRequestClose={() => setEditingCard(null)}
        >
          <View style={styles.modalOverlay}>
            <TouchableOpacity
              style={styles.modalBackdrop}
              activeOpacity={1}
              onPress={() => setEditingCard(null)}
            />
            <View style={[styles.modalCard, { maxHeight: '85%' }]}>
              <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
                <View style={styles.rowBetween}>
                  <Text style={styles.sectionHeading}>Edit Flashcard</Text>
                  <TouchableOpacity onPress={() => setEditingCard(null)}>
                    <CloseIcon color={colors.muted} size={16} />
                  </TouchableOpacity>
                </View>
              <Text style={styles.label}>Question / Prompt</Text>
              <TextInput
                style={styles.input}
                value={editPrompt}
                onChangeText={setEditPrompt}
                multiline
              />
              <Text style={styles.label}>Answer</Text>
              <TextInput
                style={[styles.input, { minHeight: 80, textAlignVertical: 'top' }]}
                value={editAnswer}
                onChangeText={setEditAnswer}
                multiline
              />
              <Text style={styles.label}>Explanation (Optional)</Text>
              <TextInput
                style={[styles.input, { minHeight: 60, textAlignVertical: 'top' }]}
                value={editExplanation}
                onChangeText={setEditExplanation}
                multiline
              />
              <Text style={styles.label}>Formula (Optional)</Text>
              <TextInput
                style={styles.input}
                value={editFormula}
                onChangeText={setEditFormula}
              />
              <Text style={styles.label}>Tags (Optional, comma-separated)</Text>
              <TextInput
                style={styles.input}
                value={editTagsInput}
                onChangeText={setEditTagsInput}
              />
              <TouchableOpacity style={styles.primaryBtn} onPress={handleSaveCardEdit}>
                <Text style={styles.primaryBtnText}>Save Changes</Text>
              </TouchableOpacity>
              </ScrollView>
            </View>
          </View>
        </Modal>

        <FlashcardPlayerModal
          visible={playerVisible}
          flashcards={deckCards}
          onClose={() => setPlayerVisible(false)}
          onRateCard={async (cardId: string, rating: FlashcardRating) => {
            await practiceService.rateFlashcard(cardId, rating);
          }}
        />
      </SafeAreaView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  navbar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: spacing.screenPaddingHorizontal,
    paddingVertical: 12,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.pinkLine,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navEyebrow: {
    fontSize: 11,
    fontFamily: typography.fontFamily.bold,
    color: colors.roseText,
    letterSpacing: 0.6,
  },
  navTitle: {
    fontSize: 16,
    fontFamily: typography.fontFamily.bold,
    color: colors.ink,
  },
  duePill: {
    backgroundColor: colors.pinkSoft,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radii.pill,
  },
  duePillText: {
    fontSize: 12,
    fontFamily: typography.fontFamily.bold,
    color: colors.roseText,
  },
  tabsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    paddingHorizontal: spacing.screenPaddingHorizontal,
    paddingVertical: 10,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.pinkLine,
  },
  tabBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radii.chip,
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.pinkLine,
  },
  tabBtnActive: {
    backgroundColor: colors.pinkSoft,
    borderColor: colors.rose,
  },
  tabText: {
    fontSize: 12,
    fontFamily: typography.fontFamily.medium,
    color: colors.muted,
  },
  tabTextActive: {
    color: colors.roseText,
    fontFamily: typography.fontFamily.bold,
  },
  scrollContent: {
    width: '100%',
    maxWidth: 960,
    alignSelf: 'center',
    padding: spacing.screenPaddingHorizontal,
    paddingBottom: 40,
    gap: 14,
  },
  pill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radii.pill,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.pinkLine,
  },
  pillActive: {
    backgroundColor: colors.rose,
    borderColor: colors.rose,
  },
  pillText: {
    fontSize: 12,
    fontFamily: typography.fontFamily.medium,
    color: colors.muted,
  },
  pillTextActive: {
    color: '#FFFFFF',
    fontFamily: typography.fontFamily.bold,
  },
  pillsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  rowGap: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  heroCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    padding: 16,
    gap: 12,
  },
  heroTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  heroIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.pinkSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroTitle: {
    fontSize: 16,
    fontFamily: typography.fontFamily.bold,
    color: colors.ink,
  },
  meta: {
    fontSize: 12,
    fontFamily: typography.fontFamily.regular,
    color: colors.muted,
    lineHeight: 18,
  },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: colors.rose,
    borderRadius: radii.button,
    paddingVertical: 12,
    paddingHorizontal: 16,
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontFamily: typography.fontFamily.bold,
  },
  secondaryBtn: {
    backgroundColor: colors.pinkSoft,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    borderRadius: radii.button,
    paddingVertical: 10,
    paddingHorizontal: 12,
    alignItems: 'center',
  },
  secondaryBtnText: {
    color: colors.roseText,
    fontSize: 13,
    fontFamily: typography.fontFamily.bold,
  },
  sectionHeading: {
    fontSize: 14,
    fontFamily: typography.fontFamily.bold,
    color: colors.ink,
  },
  stepLabel: {
    fontSize: 13,
    fontFamily: typography.fontFamily.bold,
    color: colors.roseText,
  },
  cardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    borderRadius: radii.cardSmall,
    padding: 12,
  },
  cardPrompt: {
    fontSize: 13,
    fontFamily: typography.fontFamily.bold,
    color: colors.ink,
  },
  typeChip: {
    backgroundColor: colors.pinkSoft,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  typeChipText: {
    fontSize: 10,
    fontFamily: typography.fontFamily.bold,
    color: colors.roseText,
  },
  sourceRefText: {
    fontSize: 11,
    fontFamily: typography.fontFamily.regular,
    color: colors.muted,
    flex: 1,
  },
  cardIconBtn: {
    width: 30,
    height: 30,
    borderRadius: 8,
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    alignItems: 'center',
    justifyContent: 'center',
  },
  formCard: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    borderRadius: radii.card,
    padding: 16,
    gap: 10,
  },
  sourcePickRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderRadius: radii.chip,
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.pinkLine,
  },
  sourcePickRowActive: {
    backgroundColor: colors.pinkSoft,
    borderColor: colors.rose,
  },
  sourcePickTitle: {
    flex: 1,
    fontSize: 13,
    fontFamily: typography.fontFamily.medium,
    color: colors.ink,
  },
  noExtractTag: {
    fontSize: 10,
    fontFamily: typography.fontFamily.bold,
    color: colors.muted,
  },
  previewSourceBox: {
    backgroundColor: colors.bg,
    borderRadius: radii.chip,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    padding: 10,
    fontSize: 12,
    fontFamily: typography.fontFamily.regular,
    color: colors.ink,
    lineHeight: 18,
  },
  warnBox: {
    backgroundColor: colors.pinkSoft,
    borderRadius: radii.chip,
    borderWidth: 1,
    borderColor: colors.pinkAccent,
    padding: 12,
    gap: 8,
  },
  warnText: {
    fontSize: 12,
    fontFamily: typography.fontFamily.medium,
    color: colors.roseText,
  },
  infoBanner: {
    backgroundColor: colors.bg,
    borderRadius: radii.chip,
    padding: 10,
    borderWidth: 1,
    borderColor: colors.pinkLine,
  },
  label: {
    fontSize: 12,
    fontFamily: typography.fontFamily.bold,
    color: colors.ink,
  },
  fieldMiniLabel: {
    fontSize: 11,
    fontFamily: typography.fontFamily.bold,
    color: colors.muted,
  },
  input: {
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.pinkInput,
    borderRadius: radii.input,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13,
    fontFamily: typography.fontFamily.regular,
    color: colors.ink,
  },
  noticeText: {
    fontSize: 12,
    fontFamily: typography.fontFamily.medium,
    color: colors.roseText,
  },
  emptyDeckBanner: {
    backgroundColor: colors.bg,
    borderRadius: radii.cardSmall,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    padding: 12,
  },
  draftBox: {
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    borderRadius: radii.cardSmall,
    padding: 10,
    gap: 6,
  },
  toggleText: {
    fontSize: 12,
    fontFamily: typography.fontFamily.bold,
    color: colors.blue,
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
    maxWidth: 400,
    backgroundColor: colors.surface,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    padding: 18,
    gap: 10,
  },
});
