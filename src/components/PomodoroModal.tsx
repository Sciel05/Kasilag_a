import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  ScrollView,
  TextInput,
  Platform,
} from 'react-native';
import { colors, typography, radii } from '../theme';
import { Course } from '../types';
import {
  studySessionService,
  PomodoroState,
} from '../services/studySessionService';
import { formatSecondsToTimer } from '../utils/date';
import { CloseIcon, ClockIcon, CheckIcon, RefreshIcon } from './Icons';

interface PomodoroModalProps {
  visible: boolean;
  courses: Course[];
  onClose: () => void;
}

const FOCUS_PRESETS = [15, 25, 45, 50];
const BREAK_PRESETS = [5, 10, 15];

export const PomodoroModal: React.FC<PomodoroModalProps> = ({
  visible,
  courses,
  onClose,
}) => {
  const [pomo, setPomo] = useState<PomodoroState>(() =>
    studySessionService.getPomodoroState()
  );
  const [customFocus, setCustomFocus] = useState(String(pomo.focusMinutes));
  const [customBreak, setCustomBreak] = useState(String(pomo.breakMinutes));
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    const sync = () => {
      const st = studySessionService.getPomodoroState();
      setPomo(st);
    };
    sync();
    const unsub = studySessionService.subscribe(sync);
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!visible) return;
    setCustomFocus(String(pomo.focusMinutes));
    setCustomBreak(String(pomo.breakMinutes));
    setNotice(null);
  }, [visible]);

  useEffect(() => {
    if (pomo.status !== 'running') return;
    const interval = setInterval(() => {
      const latest = studySessionService.getPomodoroState();
      if (latest.remainingSeconds <= 0) {
        const res = studySessionService.completeCurrentPhase(true);
        setPomo(res.state);
        if (res.loggedSession) {
          setNotice(
            `Logged ${res.loggedSession.durationMinutes} min focus for ${res.loggedSession.courseName}. Break is ready.`
          );
        } else {
          setNotice('Break finished. Focus session is ready.');
        }
      } else {
        setPomo(latest);
      }
    }, 1000);
    return () => clearInterval(interval);
  }, [pomo.status]);

  if (!visible) return null;

  const activeElapsedSec =
    pomo.phase === 'focus'
      ? Math.max(0, pomo.phaseTotalSeconds - pomo.remainingSeconds)
      : 0;

  const progressPct =
    pomo.phaseTotalSeconds > 0
      ? Math.min(
          100,
          Math.round(
            ((pomo.phaseTotalSeconds - pomo.remainingSeconds) / pomo.phaseTotalSeconds) * 100
          )
        )
      : 0;

  const handleApplyCustom = () => {
    const f = parseInt(customFocus, 10);
    const b = parseInt(customBreak, 10);
    const next = studySessionService.configurePomodoro({
      focusMinutes: Number.isFinite(f) && f > 0 ? f : pomo.focusMinutes,
      breakMinutes: Number.isFinite(b) && b > 0 ? b : pomo.breakMinutes,
    });
    setPomo(next);
    setNotice('Updated timer lengths.');
  };

  const handleToggleRun = () => {
    setNotice(null);
    if (pomo.status === 'running') {
      setPomo(studySessionService.pausePomodoro());
    } else {
      setPomo(studySessionService.startPomodoro());
    }
  };

  const handleFinishAndSave = () => {
    const res = studySessionService.completeCurrentPhase(true);
    setPomo(res.state);
    if (res.loggedSession) {
      setNotice(
        `Saved ${res.loggedSession.durationMinutes} min focus (${res.loggedSession.courseName}) to Progress.`
      );
    } else {
      setNotice('Focus under 10s was not logged. Switched phase.');
    }
  };

  const handleReset = () => {
    setNotice(null);
    setPomo(studySessionService.resetPomodoro(pomo.phase));
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <TouchableOpacity style={styles.backdrop} activeOpacity={1} onPress={onClose} />
        <View style={styles.sheet}>
          <View style={styles.grabHandle} />

          <View style={styles.header}>
            <View style={styles.phasePill}>
              <ClockIcon
                color={pomo.phase === 'break' ? colors.blue : colors.roseText}
                size={14}
              />
              <Text
                style={[
                  styles.phasePillText,
                  pomo.phase === 'break' && { color: colors.blue },
                ]}
              >
                {pomo.phase === 'focus' ? 'POMODORO FOCUS' : 'BREAK PHASE'}
              </Text>
            </View>
            <TouchableOpacity style={styles.closeBtn} onPress={onClose}>
              <CloseIcon color={colors.muted} size={18} />
            </TouchableOpacity>
          </View>

          <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
            {/* Big Countdown */}
            <View style={styles.timerCard}>
              <Text style={styles.timerCourse} numberOfLines={1}>
                {pomo.courseName || 'General Study'}
              </Text>
              <Text style={styles.timerDigits}>
                {formatSecondsToTimer(pomo.remainingSeconds)}
              </Text>
              <View style={styles.track}>
                <View
                  style={[
                    styles.fill,
                    {
                      width: `${progressPct}%`,
                      backgroundColor: pomo.phase === 'break' ? colors.blue : colors.rose,
                    },
                  ]}
                />
              </View>
              <Text style={styles.timerSub}>
                {pomo.status === 'running'
                  ? 'Running (continues while browsing other tabs)'
                  : pomo.status === 'paused'
                  ? `Paused (${Math.floor(activeElapsedSec / 60)}m ${activeElapsedSec % 60}s active focus; pauses excluded)`
                  : `Ready · ${pomo.focusMinutes}m focus / ${pomo.breakMinutes}m break`}
              </Text>

              <View style={styles.controlsRow}>
                <TouchableOpacity
                  style={[
                    styles.primaryBtn,
                    pomo.phase === 'break' && { backgroundColor: colors.blue },
                  ]}
                  onPress={handleToggleRun}
                >
                  <Text style={styles.primaryBtnText}>
                    {pomo.status === 'running'
                      ? 'Pause'
                      : pomo.status === 'paused'
                      ? 'Resume'
                      : 'Start'}
                  </Text>
                </TouchableOpacity>

                {(pomo.status === 'running' || pomo.status === 'paused') && (
                  <TouchableOpacity style={styles.saveEarlyBtn} onPress={handleFinishAndSave}>
                    <CheckIcon color={colors.roseText} size={14} strokeWidth={2.6} />
                    <Text style={styles.saveEarlyText}>
                      {pomo.phase === 'focus' ? 'Save & Finish' : 'End Break'}
                    </Text>
                  </TouchableOpacity>
                )}

                <TouchableOpacity
                  style={styles.resetBtn}
                  onPress={handleReset}
                  accessibilityLabel="Reset timer"
                >
                  <RefreshIcon color={colors.muted} size={16} />
                </TouchableOpacity>
              </View>

              {!!notice && <Text style={styles.noticeText}>{notice}</Text>}
            </View>

            {/* Phase switch */}
            <View style={styles.section}>
              <Text style={styles.label}>Phase</Text>
              <View style={styles.pillsRow}>
                {(['focus', 'break'] as const).map((ph) => {
                  const active = pomo.phase === ph;
                  return (
                    <TouchableOpacity
                      key={ph}
                      style={[styles.pill, active && styles.pillActive]}
                      onPress={() => {
                        setPomo(studySessionService.resetPomodoro(ph));
                      }}
                    >
                      <Text style={[styles.pillText, active && styles.pillTextActive]}>
                        {ph === 'focus' ? 'Focus' : 'Break'}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            {/* Class selection */}
            <View style={styles.section}>
              <Text style={styles.label}>Assign focus time to class</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ gap: 6 }}
              >
                {courses.map((c) => {
                  const selected = pomo.courseId === c.id;
                  return (
                    <TouchableOpacity
                      key={c.id}
                      style={[styles.pill, selected && styles.pillActive]}
                      onPress={() =>
                        setPomo(
                          studySessionService.configurePomodoro({
                            courseId: c.id,
                            courseName: c.name,
                          })
                        )
                      }
                    >
                      <Text style={[styles.pillText, selected && styles.pillTextActive]}>
                        {c.name}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </View>

            {/* Focus & Break Durations */}
            <View style={styles.section}>
              <Text style={styles.label}>Focus duration (minutes)</Text>
              <View style={styles.pillsRow}>
                {FOCUS_PRESETS.map((m) => (
                  <TouchableOpacity
                    key={m}
                    style={[styles.pill, pomo.focusMinutes === m && styles.pillActive]}
                    onPress={() => {
                      setCustomFocus(String(m));
                      setPomo(studySessionService.configurePomodoro({ focusMinutes: m }));
                    }}
                  >
                    <Text
                      style={[
                        styles.pillText,
                        pomo.focusMinutes === m && styles.pillTextActive,
                      ]}
                    >
                      {m} min
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            <View style={styles.section}>
              <Text style={styles.label}>Break duration (minutes)</Text>
              <View style={styles.pillsRow}>
                {BREAK_PRESETS.map((m) => (
                  <TouchableOpacity
                    key={m}
                    style={[styles.pill, pomo.breakMinutes === m && styles.pillActive]}
                    onPress={() => {
                      setCustomBreak(String(m));
                      setPomo(studySessionService.configurePomodoro({ breakMinutes: m }));
                    }}
                  >
                    <Text
                      style={[
                        styles.pillText,
                        pomo.breakMinutes === m && styles.pillTextActive,
                      ]}
                    >
                      {m} min
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            <View style={styles.customRow}>
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={styles.label}>Custom Focus (m)</Text>
                <TextInput
                  style={styles.input}
                  keyboardType="number-pad"
                  value={customFocus}
                  onChangeText={setCustomFocus}
                />
              </View>
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={styles.label}>Custom Break (m)</Text>
                <TextInput
                  style={styles.input}
                  keyboardType="number-pad"
                  value={customBreak}
                  onChangeText={setCustomBreak}
                />
              </View>
              <TouchableOpacity style={styles.applyBtn} onPress={handleApplyCustom}>
                <Text style={styles.applyBtnText}>Apply</Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(58, 37, 48, 0.45)',
  },
  backdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    maxHeight: '90%',
    paddingTop: 10,
    paddingHorizontal: 20,
    paddingBottom: Platform.OS === 'ios' ? 36 : 24,
    borderWidth: 1,
    borderColor: colors.pinkLine,
  },
  grabHandle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.pinkInput,
    alignSelf: 'center',
    marginBottom: 12,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  phasePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.pinkSoft,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radii.pill,
  },
  phasePillText: {
    fontSize: 11,
    fontFamily: typography.fontFamily.bold,
    color: colors.roseText,
    letterSpacing: 0.7,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.pinkLine,
  },
  scrollContent: {
    gap: 14,
    paddingBottom: 12,
  },
  timerCard: {
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    borderRadius: radii.card,
    padding: 18,
    alignItems: 'center',
    gap: 10,
  },
  timerCourse: {
    fontSize: 14,
    fontFamily: typography.fontFamily.bold,
    color: colors.ink,
  },
  timerDigits: {
    fontSize: 44,
    fontFamily: typography.fontFamily.monoMedium,
    color: colors.ink,
  },
  track: {
    width: '100%',
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.pinkTrack,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: 3,
  },
  timerSub: {
    fontSize: 12,
    fontFamily: typography.fontFamily.regular,
    color: colors.muted,
    textAlign: 'center',
  },
  controlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 4,
  },
  primaryBtn: {
    backgroundColor: colors.rose,
    paddingHorizontal: 24,
    paddingVertical: 11,
    borderRadius: radii.button,
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontFamily: typography.fontFamily.bold,
  },
  saveEarlyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.pinkSoft,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: radii.button,
  },
  saveEarlyText: {
    color: colors.roseText,
    fontSize: 13,
    fontFamily: typography.fontFamily.bold,
  },
  resetBtn: {
    width: 40,
    height: 40,
    borderRadius: radii.chip,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    alignItems: 'center',
    justifyContent: 'center',
  },
  noticeText: {
    fontSize: 12,
    fontFamily: typography.fontFamily.medium,
    color: colors.roseText,
    textAlign: 'center',
  },
  section: { gap: 6 },
  label: {
    fontSize: 12,
    fontFamily: typography.fontFamily.bold,
    color: colors.ink,
  },
  pillsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  pill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radii.pill,
    backgroundColor: colors.bg,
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
  customRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
  },
  input: {
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.pinkInput,
    borderRadius: radii.input,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 13,
    color: colors.ink,
    fontFamily: typography.fontFamily.monoMedium,
  },
  applyBtn: {
    backgroundColor: colors.pinkSoft,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: radii.input,
  },
  applyBtnText: {
    fontSize: 13,
    fontFamily: typography.fontFamily.bold,
    color: colors.roseText,
  },
});
