import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
} from 'react-native';
import { colors, typography, radii } from '../theme';
import { Course } from '../types';
import {
  studySessionService,
  PomodoroState,
} from '../services/studySessionService';
import { formatSecondsToTimer } from '../utils/date';
import { ClockIcon, CheckIcon, RefreshIcon } from './Icons';

interface PomodoroTimerCardProps {
  courses: Course[];
}

const FOCUS_PRESETS = [15, 25, 45, 50];
const BREAK_PRESETS = [5, 10, 15];

export const PomodoroTimerCard: React.FC<PomodoroTimerCardProps> = ({ courses }) => {
  const [pomo, setPomo] = useState<PomodoroState>(() =>
    studySessionService.getPomodoroState()
  );
  const [showSettings, setShowSettings] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  useEffect(() => {
    const unsub = studySessionService.subscribe(() => {
      setPomo(studySessionService.getPomodoroState());
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (pomo.status !== 'running') return;
    const interval = setInterval(() => {
      const latest = studySessionService.getPomodoroState();
      if (latest.remainingSeconds <= 0) {
        const res = studySessionService.completeCurrentPhase(true);
        setPomo(res.state);
        if (res.loggedSession) {
          setStatusMessage(
            `Logged ${res.loggedSession.durationMinutes} min focus for ${res.loggedSession.courseName}. Break is ready.`
          );
        } else {
          setStatusMessage('Break finished. Focus phase is ready.');
        }
      } else {
        setPomo(latest);
      }
    }, 1000);
    return () => clearInterval(interval);
  }, [pomo.status]);

  const handleToggleRun = () => {
    setStatusMessage(null);
    if (pomo.status === 'running') {
      setPomo(studySessionService.pausePomodoro());
    } else {
      setPomo(studySessionService.startPomodoro());
    }
  };

  const handleFinishEarly = () => {
    const res = studySessionService.completeCurrentPhase(true);
    setPomo(res.state);
    if (res.loggedSession) {
      setStatusMessage(
        `Saved ${res.loggedSession.durationMinutes} min focus (${res.loggedSession.courseName}) to Progress.`
      );
    } else {
      setStatusMessage('Switched phase. Focus sessions over 10s are saved to Progress.');
    }
  };

  const handleReset = () => {
    setStatusMessage(null);
    setPomo(studySessionService.resetPomodoro());
  };

  const progressPct =
    pomo.phaseTotalSeconds > 0
      ? Math.min(
          100,
          Math.round(
            ((pomo.phaseTotalSeconds - pomo.remainingSeconds) / pomo.phaseTotalSeconds) * 100
          )
        )
      : 0;

  return (
    <View style={styles.card}>
      <View style={styles.topRow}>
        <View style={styles.leftInfo}>
          <View style={styles.phaseRow}>
            <View
              style={[
                styles.phaseBadge,
                pomo.phase === 'break' && styles.phaseBadgeBreak,
              ]}
            >
              <ClockIcon
                color={pomo.phase === 'break' ? colors.blue : colors.roseText}
                size={12}
              />
              <Text
                style={[
                  styles.phaseBadgeText,
                  pomo.phase === 'break' && { color: colors.blue },
                ]}
              >
                {pomo.phase === 'focus' ? 'POMODORO FOCUS' : 'BREAK TIME'}
              </Text>
            </View>
            <Text style={styles.configMeta}>
              {pomo.focusMinutes}m / {pomo.breakMinutes}m
            </Text>
          </View>

          <Text style={styles.courseLabel} numberOfLines={1}>
            {pomo.courseName || 'General Study'}
          </Text>
        </View>

        <Text style={styles.timerReadout}>{formatSecondsToTimer(pomo.remainingSeconds)}</Text>
      </View>

      {/* Progress Track */}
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

      {/* Controls */}
      <View style={styles.controlsRow}>
        <TouchableOpacity
          style={[
            styles.primaryBtn,
            pomo.phase === 'break' && { backgroundColor: colors.blue },
          ]}
          activeOpacity={0.85}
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
          <TouchableOpacity style={styles.secondaryBtn} onPress={handleFinishEarly}>
            <CheckIcon color={colors.roseText} size={13} strokeWidth={2.8} />
            <Text style={styles.secondaryBtnText}>Finish early</Text>
          </TouchableOpacity>
        )}

        <TouchableOpacity style={styles.iconBtn} onPress={handleReset} accessibilityLabel="Reset timer">
          <RefreshIcon color={colors.muted} size={15} />
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.settingsToggleBtn}
          onPress={() => setShowSettings(!showSettings)}
        >
          <Text style={styles.settingsToggleText}>
            {showSettings ? 'Hide' : 'Settings'}
          </Text>
        </TouchableOpacity>
      </View>

      {!!statusMessage && <Text style={styles.statusMsg}>{statusMessage}</Text>}

      {/* Expandable Settings */}
      {showSettings && (
        <View style={styles.settingsBox}>
          <View style={styles.settingGroup}>
            <Text style={styles.settingLabel}>Phase</Text>
            <View style={styles.pillsRow}>
              <TouchableOpacity
                style={[styles.pill, pomo.phase === 'focus' && styles.pillActive]}
                onPress={() => setPomo(studySessionService.resetPomodoro('focus'))}
              >
                <Text style={[styles.pillText, pomo.phase === 'focus' && styles.pillTextActive]}>
                  Focus
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.pill, pomo.phase === 'break' && styles.pillActive]}
                onPress={() => setPomo(studySessionService.resetPomodoro('break'))}
              >
                <Text style={[styles.pillText, pomo.phase === 'break' && styles.pillTextActive]}>
                  Break
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          <View style={styles.settingGroup}>
            <Text style={styles.settingLabel}>Focus length (min)</Text>
            <View style={styles.pillsRow}>
              {FOCUS_PRESETS.map((m) => (
                <TouchableOpacity
                  key={m}
                  style={[styles.pill, pomo.focusMinutes === m && styles.pillActive]}
                  onPress={() => setPomo(studySessionService.configurePomodoro({ focusMinutes: m }))}
                >
                  <Text style={[styles.pillText, pomo.focusMinutes === m && styles.pillTextActive]}>
                    {m}m
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          <View style={styles.settingGroup}>
            <Text style={styles.settingLabel}>Break length (min)</Text>
            <View style={styles.pillsRow}>
              {BREAK_PRESETS.map((m) => (
                <TouchableOpacity
                  key={m}
                  style={[styles.pill, pomo.breakMinutes === m && styles.pillActive]}
                  onPress={() => setPomo(studySessionService.configurePomodoro({ breakMinutes: m }))}
                >
                  <Text style={[styles.pillText, pomo.breakMinutes === m && styles.pillTextActive]}>
                    {m}m
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          <View style={styles.settingGroup}>
            <Text style={styles.settingLabel}>Log study time to class</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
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
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    borderRadius: radii.card,
    padding: 14,
    gap: 10,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  leftInfo: {
    flex: 1,
    minWidth: 0,
    gap: 4,
  },
  phaseRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  phaseBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.pinkSoft,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radii.badge,
  },
  phaseBadgeBreak: {
    backgroundColor: colors.blueSoft,
  },
  phaseBadgeText: {
    fontSize: 10,
    fontFamily: typography.fontFamily.bold,
    color: colors.roseText,
    letterSpacing: 0.6,
  },
  configMeta: {
    fontSize: 11,
    fontFamily: typography.fontFamily.monoRegular,
    color: colors.muted,
  },
  courseLabel: {
    fontSize: 14,
    fontFamily: typography.fontFamily.bold,
    color: colors.ink,
  },
  timerReadout: {
    fontSize: 28,
    fontFamily: typography.fontFamily.monoMedium,
    color: colors.ink,
  },
  track: {
    height: 5,
    borderRadius: 3,
    backgroundColor: colors.pinkTrack,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: 3,
  },
  controlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  primaryBtn: {
    backgroundColor: colors.rose,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: radii.chip,
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontFamily: typography.fontFamily.bold,
  },
  secondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.pinkSoft,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: radii.chip,
  },
  secondaryBtnText: {
    color: colors.roseText,
    fontSize: 12,
    fontFamily: typography.fontFamily.bold,
  },
  iconBtn: {
    width: 34,
    height: 34,
    borderRadius: radii.chip,
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    alignItems: 'center',
    justifyContent: 'center',
  },
  settingsToggleBtn: {
    marginLeft: 'auto',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radii.chip,
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.pinkLine,
  },
  settingsToggleText: {
    fontSize: 12,
    fontFamily: typography.fontFamily.bold,
    color: colors.muted,
  },
  statusMsg: {
    fontSize: 12,
    fontFamily: typography.fontFamily.medium,
    color: colors.roseText,
  },
  settingsBox: {
    backgroundColor: colors.bg,
    borderRadius: radii.cardSmall,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    padding: 12,
    gap: 10,
  },
  settingGroup: { gap: 5 },
  settingLabel: {
    fontSize: 11,
    fontFamily: typography.fontFamily.bold,
    color: colors.muted,
  },
  pillsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  pill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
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
});
