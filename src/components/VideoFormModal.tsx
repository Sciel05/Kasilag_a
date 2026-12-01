import React, { useEffect, useState } from 'react';
import {
  Modal,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { colors, radii, typography } from '../theme';
import { Chapter, Course, VideoExplanation, VideoTimestamp } from '../types';
import {
  formatVideoTimestamp,
  parseTimestampText,
  parseYouTubeVideoId,
  videoService,
} from '../services/videoService';
import { courseService } from '../services/courseService';
import { CloseIcon, PlusIcon, TrashIcon } from './Icons';

interface VideoFormModalProps {
  visible: boolean;
  courses: Course[];
  defaultCourseId?: string;
  defaultChapterId?: string;
  defaultTopic?: string;
  editingVideo?: VideoExplanation | null;
  onClose: () => void;
  onSaved?: (video: VideoExplanation) => void;
}

const KNOWN_PROBLEM_TARGETS = [
  { id: 'beam_reactions_guided', label: 'Beam Support Reactions (Guided)' },
  { id: 'beam_reactions_completion', label: 'Beam Support Reactions (Completion)' },
  { id: 'beam_reactions_independent', label: 'Beam Support Reactions (Independent)' },
  { id: 'ce04-04-q01', label: 'CE04-04 Pin-Roller Numeric Problem' },
  { id: 'torsion_hollow', label: 'Torsion: Hollow Shaft' },
  { id: 'ce04_axial_rod', label: 'Axial Rod Deformation' },
  { id: 'ce04_flexure_beam', label: 'Flexure Bending Stress' },
];

export const VideoFormModal: React.FC<VideoFormModalProps> = ({
  visible,
  courses,
  defaultCourseId,
  defaultChapterId,
  defaultTopic,
  editingVideo,
  onClose,
  onSaved,
}) => {
  const [urlInput, setUrlInput] = useState('');
  const [titleInput, setTitleInput] = useState('');
  const [creatorInput, setCreatorInput] = useState('');
  const [courseId, setCourseId] = useState(defaultCourseId || courses[0]?.id || 'structural');
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [chapterId, setChapterId] = useState<string | undefined>(defaultChapterId);
  const [topicInput, setTopicInput] = useState(defaultTopic || 'Beam Support Reactions');
  const [watchDescInput, setWatchDescInput] = useState('');
  const [timestamps, setTimestamps] = useState<VideoTimestamp[]>([]);
  const [tsTimeInput, setTsTimeInput] = useState('');
  const [tsLabelInput, setTsLabelInput] = useState('');
  const [tsStepInput, setTsStepInput] = useState('');
  const [selectedProblemIds, setSelectedProblemIds] = useState<string[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) return;
    if (editingVideo) {
      setUrlInput(editingVideo.url);
      setTitleInput(editingVideo.title);
      setCreatorInput(editingVideo.creator);
      setCourseId(editingVideo.courseId);
      setChapterId(editingVideo.chapterId);
      setTopicInput(editingVideo.topic);
      setWatchDescInput(editingVideo.watchToUnderstand);
      setTimestamps(editingVideo.timestamps || []);
      setSelectedProblemIds(editingVideo.linkedProblemIds || []);
    } else {
      setUrlInput('');
      setTitleInput('');
      setCreatorInput('');
      setCourseId(defaultCourseId || courses[0]?.id || 'structural');
      setChapterId(defaultChapterId);
      setTopicInput(defaultTopic || '');
      setWatchDescInput('');
      setTimestamps([]);
      setSelectedProblemIds([]);
    }
    setTsTimeInput('');
    setTsLabelInput('');
    setTsStepInput('');
    setErrorMsg(null);
  }, [visible, editingVideo, defaultCourseId, defaultChapterId, defaultTopic, courses]);

  useEffect(() => {
    if (!visible || !courseId) return;
    courseService.getChaptersByCourse(courseId).then((chs) => {
      setChapters(chs);
      if (chs.length > 0 && !chs.some((c) => c.id === chapterId)) {
        setChapterId(chs[0].id);
      }
    });
  }, [visible, courseId]);

  if (!visible) return null;

  const parsedPreviewId = parseYouTubeVideoId(urlInput);

  const handleAddTimestamp = () => {
    const secs = parseTimestampText(tsTimeInput);
    if (secs === null) {
      setErrorMsg('Enter timestamp as m:ss (e.g. 1:30) or total seconds.');
      return;
    }
    if (!tsLabelInput.trim()) {
      setErrorMsg('Add a short label describing what happens at that timestamp.');
      return;
    }
    const parsedStep = tsStepInput.trim() ? parseInt(tsStepInput.trim(), 10) : undefined;
    setTimestamps((prev) => [
      ...prev,
      {
        id: `ts-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        seconds: secs,
        label: tsLabelInput.trim(),
        stepOrder: Number.isFinite(parsedStep) ? parsedStep : undefined,
      },
    ]);
    setTsTimeInput('');
    setTsLabelInput('');
    setTsStepInput('');
    setErrorMsg(null);
  };

  const toggleProblemLink = (pid: string) => {
    setSelectedProblemIds((prev) =>
      prev.includes(pid) ? prev.filter((x) => x !== pid) : [...prev, pid]
    );
  };

  const handleSave = () => {
    if (!parsedPreviewId) {
      setErrorMsg('Enter a valid YouTube video URL or 11-character video ID.');
      return;
    }
    if (!titleInput.trim() || !creatorInput.trim()) {
      setErrorMsg('Enter both a video title and creator/channel.');
      return;
    }

    const payload = {
      urlOrId: urlInput,
      title: titleInput,
      creator: creatorInput,
      courseId,
      chapterId,
      topic: topicInput.trim() || 'General',
      watchToUnderstand: watchDescInput.trim(),
      timestamps,
      linkedProblemIds: selectedProblemIds,
      linkedStepOrders: timestamps
        .map((t) => t.stepOrder)
        .filter((s): s is number => typeof s === 'number'),
    };

    const res = editingVideo
      ? videoService.updateVideo(editingVideo.id, payload)
      : videoService.addVideo(payload);

    if (!res.ok || !res.video) {
      setErrorMsg(res.error || 'Could not save video explanation.');
      return;
    }
    onSaved?.(res.video);
    onClose();
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>
            {editingVideo ? 'Edit YouTube explanation' : 'Add YouTube explanation'}
          </Text>
          <TouchableOpacity style={styles.closeBtn} onPress={onClose}>
            <CloseIcon color={colors.muted} size={18} strokeWidth={2.5} />
          </TouchableOpacity>
        </View>

        <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
          <View style={styles.infoNote}>
            <Text style={styles.infoNoteText}>
              Manually curated links save offline metadata, timestamps, and problem links locally. Playback streams via official YouTube embed when online (no video downloading).
            </Text>
          </View>

          {!!errorMsg && (
            <View style={styles.errorBanner}>
              <Text style={styles.errorBannerText}>{errorMsg}</Text>
            </View>
          )}

          <Text style={styles.fieldLabel}>YOUTUBE URL OR VIDEO ID *</Text>
          <TextInput
            style={styles.input}
            value={urlInput}
            onChangeText={(txt) => {
              setUrlInput(txt);
              if (errorMsg) setErrorMsg(null);
            }}
            placeholder="https://www.youtube.com/watch?v=... or 11-char ID"
            placeholderTextColor={colors.muted}
            autoCapitalize="none"
          />
          {parsedPreviewId ? (
            <Text style={styles.validHint}>Detected Video ID: {parsedPreviewId}</Text>
          ) : null}

          <Text style={styles.fieldLabel}>TITLE *</Text>
          <TextInput
            style={styles.input}
            value={titleInput}
            onChangeText={setTitleInput}
            placeholder="e.g. Statics problem #1 with support reactions"
            placeholderTextColor={colors.muted}
          />

          <Text style={styles.fieldLabel}>CREATOR / CHANNEL *</Text>
          <TextInput
            style={styles.input}
            value={creatorInput}
            onChangeText={setCreatorInput}
            placeholder="e.g. Engineer4Free or Jeff Hanson"
            placeholderTextColor={colors.muted}
          />

          <Text style={styles.fieldLabel}>CLASS</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsRow}>
            {courses.map((c) => {
              const active = c.id === courseId;
              return (
                <TouchableOpacity
                  key={c.id}
                  style={[styles.chip, active && styles.chipActive]}
                  onPress={() => setCourseId(c.id)}
                >
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>{c.name}</Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          {chapters.length > 0 && (
            <>
              <Text style={styles.fieldLabel}>CHAPTER</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsRow}>
                {chapters.map((ch) => {
                  const active = ch.id === chapterId;
                  return (
                    <TouchableOpacity
                      key={ch.id}
                      style={[styles.chip, active && styles.chipActive]}
                      onPress={() => setChapterId(ch.id)}
                    >
                      <Text style={[styles.chipText, active && styles.chipTextActive]}>{ch.name}</Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </>
          )}

          <Text style={styles.fieldLabel}>TOPIC</Text>
          <TextInput
            style={styles.input}
            value={topicInput}
            onChangeText={setTopicInput}
            placeholder="e.g. Beam Support Reactions"
            placeholderTextColor={colors.muted}
          />

          <Text style={styles.fieldLabel}>WATCH THIS TO UNDERSTAND...</Text>
          <TextInput
            style={[styles.input, styles.textArea]}
            multiline
            value={watchDescInput}
            onChangeText={setWatchDescInput}
            placeholder="Briefly explain which concept or obstacle this video clarifies..."
            placeholderTextColor={colors.muted}
          />

          <Text style={styles.fieldLabel}>OPTIONAL LABELED TIMESTAMPS</Text>
          {timestamps.map((ts) => (
            <View key={ts.id} style={styles.tsItem}>
              <Text style={styles.tsBadgeText}>{formatVideoTimestamp(ts.seconds)}</Text>
              <Text style={styles.tsLabelText} numberOfLines={1}>
                {ts.label}
                {ts.stepOrder ? ` (Step ${ts.stepOrder})` : ''}
              </Text>
              <TouchableOpacity
                onPress={() => setTimestamps((prev) => prev.filter((item) => item.id !== ts.id))}
              >
                <TrashIcon color={colors.roseText} size={15} />
              </TouchableOpacity>
            </View>
          ))}

          <View style={styles.tsBuilderCard}>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <TextInput
                style={[styles.input, { width: 84 }]}
                value={tsTimeInput}
                onChangeText={setTsTimeInput}
                placeholder="1:30"
                placeholderTextColor={colors.muted}
              />
              <TextInput
                style={[styles.input, { flex: 1 }]}
                value={tsLabelInput}
                onChangeText={setTsLabelInput}
                placeholder="Moment about pin A"
                placeholderTextColor={colors.muted}
              />
              <TextInput
                style={[styles.input, { width: 70 }]}
                value={tsStepInput}
                onChangeText={setTsStepInput}
                keyboardType="numeric"
                placeholder="Step#"
                placeholderTextColor={colors.muted}
              />
            </View>
            <TouchableOpacity style={styles.addTsBtn} onPress={handleAddTimestamp}>
              <PlusIcon color={colors.roseText} size={14} />
              <Text style={styles.addTsBtnText}>Add timestamp</Text>
            </TouchableOpacity>
          </View>

          <Text style={styles.fieldLabel}>LINK TO PRACTICE PROBLEMS (OPTIONAL)</Text>
          <View style={styles.problemsWrap}>
            {KNOWN_PROBLEM_TARGETS.map((p) => {
              const active = selectedProblemIds.includes(p.id);
              return (
                <TouchableOpacity
                  key={p.id}
                  style={[styles.chip, active && styles.chipActive]}
                  onPress={() => toggleProblemLink(p.id)}
                >
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>{p.label}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </ScrollView>

        <View style={styles.footer}>
          <TouchableOpacity style={styles.cancelBtn} onPress={onClose}>
            <Text style={styles.cancelBtnText}>Cancel</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.saveBtn} onPress={handleSave}>
            <Text style={styles.saveBtnText}>{editingVideo ? 'Save changes' : 'Save link'}</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 14,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.pinkLine,
  },
  headerTitle: {
    fontSize: 17,
    fontFamily: typography.fontFamily.bold,
    color: colors.ink,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollContent: {
    padding: 16,
    gap: 10,
    paddingBottom: 32,
  },
  infoNote: {
    backgroundColor: colors.pinkSoft,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    borderRadius: 12,
    padding: 10,
  },
  infoNoteText: {
    fontSize: 11,
    fontFamily: typography.fontFamily.regular,
    color: colors.roseText,
    lineHeight: 16,
  },
  errorBanner: {
    backgroundColor: '#FEE2E2',
    borderWidth: 1,
    borderColor: '#FCA5A5',
    borderRadius: 10,
    padding: 10,
  },
  errorBannerText: {
    fontSize: 12,
    fontFamily: typography.fontFamily.medium,
    color: '#B91C1C',
  },
  fieldLabel: {
    fontSize: 10,
    fontFamily: typography.fontFamily.bold,
    color: colors.muted,
    letterSpacing: 0.6,
    marginTop: 6,
  },
  input: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    fontFamily: typography.fontFamily.regular,
    color: colors.ink,
  },
  textArea: {
    minHeight: 74,
    textAlignVertical: 'top',
  },
  validHint: {
    fontSize: 11,
    fontFamily: typography.fontFamily.monoMedium,
    color: '#15803D',
  },
  chipsRow: {
    gap: 8,
    paddingVertical: 2,
  },
  problemsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    borderRadius: radii.chip,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  chipActive: {
    backgroundColor: colors.rose,
    borderColor: colors.rose,
  },
  chipText: {
    fontSize: 12,
    fontFamily: typography.fontFamily.medium,
    color: colors.ink,
  },
  chipTextActive: {
    color: '#FFFFFF',
  },
  tsItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  tsBadgeText: {
    fontSize: 12,
    fontFamily: typography.fontFamily.monoMedium,
    color: colors.roseText,
    minWidth: 42,
  },
  tsLabelText: {
    flex: 1,
    fontSize: 13,
    fontFamily: typography.fontFamily.regular,
    color: colors.ink,
  },
  tsBuilderCard: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    borderRadius: 12,
    padding: 10,
    gap: 8,
  },
  addTsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: colors.pinkSoft,
    borderRadius: radii.chip,
    paddingVertical: 8,
  },
  addTsBtnText: {
    fontSize: 12,
    fontFamily: typography.fontFamily.bold,
    color: colors.roseText,
  },
  footer: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.pinkLine,
  },
  cancelBtn: {
    flex: 1,
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    borderRadius: radii.chip,
    paddingVertical: 12,
    alignItems: 'center',
  },
  cancelBtnText: {
    fontSize: 14,
    fontFamily: typography.fontFamily.bold,
    color: colors.ink,
  },
  saveBtn: {
    flex: 1,
    backgroundColor: colors.rose,
    borderRadius: radii.chip,
    paddingVertical: 12,
    alignItems: 'center',
  },
  saveBtnText: {
    fontSize: 14,
    fontFamily: typography.fontFamily.bold,
    color: '#FFFFFF',
  },
});
