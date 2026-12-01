import React, { useEffect, useState } from 'react';
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { colors, radii, typography } from '../theme';
import {
  practiceTimerService,
  PracticeTimerSnapshot,
} from '../services/practiceTimerService';
import { ClockIcon, CloseIcon } from './Icons';

const QUICK_MINUTES = [5, 10, 15, 30, 60];

interface PracticeTimerSelectorProps {
  selectedMode: 'untimed' | 'timed';
  selectedMinutes: number;
  onChange: (mode: 'untimed' | 'timed', minutes: number) => void;
}

export const PracticeTimerSelector: React.FC<PracticeTimerSelectorProps> = ({
  selectedMode,
  selectedMinutes,
  onChange,
}) => {
  const [customInput, setCustomInput] = useState(
    QUICK_MINUTES.includes(selectedMinutes) ? '' : String(selectedMinutes)
  );
  const [showCustom, setShowCustom] = useState(!QUICK_MINUTES.includes(selectedMinutes));

  return (
    <View style={styles.selectorCard}>
      <View style={styles.selectorHeader}>
        <ClockIcon color={colors.roseText} size={16} />
        <View style={{ flex: 1 }}>
          <Text style={styles.selectorTitle}>Practice Set Timer</Text>
          <Text style={styles.selectorNote}>
            Applies to the entire problem set. Separate from Study’s Pomodoro timer.
          </Text>
        </View>
      </View>

      <View style={styles.pillsRow}>
        <TouchableOpacity
          style={[styles.pill, selectedMode === 'untimed' && styles.pillActive]}
          onPress={() => {
            setShowCustom(false);
            onChange('untimed', selectedMinutes);
          }}
        >
          <Text style={[styles.pillText, selectedMode === 'untimed' && styles.pillTextActive]}>
            Untimed
          </Text>
        </TouchableOpacity>

        {QUICK_MINUTES.map((mins) => {
          const active = selectedMode === 'timed' && !showCustom && selectedMinutes === mins;
          return (
            <TouchableOpacity
              key={mins}
              style={[styles.pill, active && styles.pillActive]}
              onPress={() => {
                setShowCustom(false);
                onChange('timed', mins);
              }}
            >
              <Text style={[styles.pillText, active && styles.pillTextActive]}>
                {mins} min
              </Text>
            </TouchableOpacity>
          );
        })}

        <TouchableOpacity
          style={[styles.pill, selectedMode === 'timed' && showCustom && styles.pillActive]}
          onPress={() => {
            setShowCustom(true);
            const parsed = parseInt(customInput, 10);
            onChange('timed', Number.isFinite(parsed) && parsed > 0 ? parsed : selectedMinutes);
          }}
        >
          <Text
            style={[
              styles.pillText,
              selectedMode === 'timed' && showCustom && styles.pillTextActive,
            ]}
          >
            Custom
          </Text>
        </TouchableOpacity>
      </View>

      {selectedMode === 'timed' && showCustom && (
        <View style={styles.customRow}>
          <Text style={styles.customLabel}>Custom set duration (minutes):</Text>
          <TextInput
            style={styles.customInput}
            keyboardType="numeric"
            value={customInput}
            onChangeText={(txt) => {
              setCustomInput(txt);
              const parsed = parseInt(txt.trim(), 10);
              if (Number.isFinite(parsed) && parsed > 0) {
                onChange('timed', Math.min(360, parsed));
              }
            }}
            placeholder="e.g. 25"
            placeholderTextColor={colors.muted}
          />
        </View>
      )}
    </View>
  );
};

interface PracticeTimerBarProps {
  snapshot: PracticeTimerSnapshot | null;
  allowPauseResume?: boolean;
  onPauseToggle?: () => void;
}

export const PracticeTimerBar: React.FC<PracticeTimerBarProps> = ({
  snapshot,
  allowPauseResume = true,
  onPauseToggle,
}) => {
  if (!snapshot) return null;

  const isLow =
    !snapshot.isUntimed &&
    snapshot.totalBudgetSeconds > 0 &&
    snapshot.remainingSeconds <= 60;

  return (
    <View style={[styles.barWrap, isLow && styles.barWrapLow]}>
      <View style={styles.barLeft}>
        <ClockIcon color={isLow ? '#B91C1C' : colors.roseText} size={15} />
        <View>
          <Text style={[styles.barTimeText, isLow && { color: '#B91C1C' }]}>
            {snapshot.isUntimed
              ? `Untimed · Active ${practiceTimerService.formatDuration(
                  snapshot.activeTimeSpentSeconds
                )}`
              : `${practiceTimerService.formatDuration(snapshot.remainingSeconds)} left`}
          </Text>
          <Text style={styles.barMetaText}>
            {snapshot.isPaused
              ? 'Paused (excluded from active time)'
              : snapshot.isUntimed
              ? 'Whole-set active elapsed'
              : `Whole-set timer · Active ${practiceTimerService.formatDuration(
                  snapshot.activeTimeSpentSeconds
                )}`}
          </Text>
        </View>
      </View>

      {allowPauseResume && onPauseToggle && !snapshot.finished && (
        <TouchableOpacity style={styles.pauseBtn} onPress={onPauseToggle}>
          <Text style={styles.pauseBtnText}>
            {snapshot.isPaused ? 'Resume' : 'Pause'}
          </Text>
        </TouchableOpacity>
      )}
    </View>
  );
};

interface PracticeTimerExpiredModalProps {
  visible: boolean;
  setTitle: string;
  activeTimeSpentSeconds: number;
  onContinueUntimed: () => void;
  onAddTime: (minutes: number) => void;
  onFinishAndReview: () => void;
}

export const PracticeTimerExpiredModal: React.FC<PracticeTimerExpiredModalProps> = ({
  visible,
  setTitle,
  activeTimeSpentSeconds,
  onContinueUntimed,
  onAddTime,
  onFinishAndReview,
}) => {
  const [extraMinsInput, setExtraMinsInput] = useState('5');

  if (!visible) return null;

  const extraMins = Math.max(1, parseInt(extraMinsInput, 10) || 5);

  return (
    <Modal visible={visible} transparent animationType="fade">
      <View style={styles.modalOverlay}>
        <View style={styles.modalCard}>
          <View style={styles.modalHeader}>
            <ClockIcon color={colors.roseText} size={20} />
            <Text style={styles.modalTitle}>Set Time Reached 00:00</Text>
          </View>
          <Text style={styles.modalBody}>
            Your selected timer for &ldquo;{setTitle}&rdquo; reached zero after{' '}
            {practiceTimerService.formatDuration(activeTimeSpentSeconds)} of active solving. All your entered answers are preserved.
          </Text>

          <View style={styles.addTimeRow}>
            <Text style={styles.customLabel}>Extra minutes:</Text>
            <TextInput
              style={styles.customInput}
              keyboardType="numeric"
              value={extraMinsInput}
              onChangeText={setExtraMinsInput}
            />
            <TouchableOpacity
              style={styles.addBtn}
              onPress={() => onAddTime(extraMins)}
            >
              <Text style={styles.addBtnText}>Add +{extraMins} min</Text>
            </TouchableOpacity>
          </View>

          <TouchableOpacity style={styles.secondaryAction} onPress={onContinueUntimed}>
            <Text style={styles.secondaryActionText}>Continue untimed</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.primaryAction} onPress={onFinishAndReview}>
            <Text style={styles.primaryActionText}>Finish and review</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};

interface PracticeTimerPreStartModalProps {
  visible: boolean;
  setTitle: string;
  subtitle?: string;
  extraOptionsContent?: React.ReactNode;
  onCancel: () => void;
  onStart: (durationMinutes: number | null) => void;
}

export const PracticeTimerPreStartModal: React.FC<PracticeTimerPreStartModalProps> = ({
  visible,
  setTitle,
  subtitle,
  extraOptionsContent,
  onCancel,
  onStart,
}) => {
  const [mode, setMode] = useState<'untimed' | 'timed'>('timed');
  const [minutes, setMinutes] = useState<number>(10);

  useEffect(() => {
    if (visible) {
      const pref = practiceTimerService.getLastPreference();
      setMode(pref.mode);
      setMinutes(pref.minutes || 10);
    }
  }, [visible]);

  if (!visible) return null;

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onCancel}>
      <View style={styles.modalOverlay}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onCancel} />
        <View style={styles.preStartCard}>
          <View style={styles.preStartHeader}>
            <View style={{ flex: 1 }}>
              <Text style={styles.modalTitle} numberOfLines={2}>
                {setTitle}
              </Text>
              {!!subtitle && <Text style={styles.preStartSub}>{subtitle}</Text>}
            </View>
            <TouchableOpacity style={styles.closeBtn} onPress={onCancel}>
              <CloseIcon color={colors.muted} size={18} />
            </TouchableOpacity>
          </View>

          <PracticeTimerSelector
            selectedMode={mode}
            selectedMinutes={minutes}
            onChange={(nextMode, nextMins) => {
              setMode(nextMode);
              setMinutes(nextMins);
            }}
          />

          {extraOptionsContent}

          <TouchableOpacity
            style={styles.primaryAction}
            onPress={() => onStart(mode === 'untimed' ? null : minutes)}
          >
            <Text style={styles.primaryActionText}>
              {mode === 'untimed' ? 'Start Untimed Set' : `Start ${minutes}-Min Set`}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  selectorCard: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    padding: 14,
    gap: 10,
  },
  selectorHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  selectorTitle: {
    fontSize: 14,
    fontFamily: typography.fontFamily.bold,
    color: colors.ink,
  },
  selectorNote: {
    fontSize: 11.5,
    fontFamily: typography.fontFamily.regular,
    color: colors.muted,
    lineHeight: 16,
  },
  pillsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
  },
  pill: {
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    borderRadius: radii.chip,
    paddingHorizontal: 11,
    paddingVertical: 7,
  },
  pillActive: {
    backgroundColor: colors.rose,
    borderColor: colors.rose,
  },
  pillText: {
    fontSize: 12.5,
    fontFamily: typography.fontFamily.medium,
    color: colors.ink,
  },
  pillTextActive: {
    color: '#FFFFFF',
    fontFamily: typography.fontFamily.bold,
  },
  customRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingTop: 4,
  },
  customLabel: {
    fontSize: 12,
    fontFamily: typography.fontFamily.medium,
    color: colors.ink,
  },
  customInput: {
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
    width: 72,
    fontSize: 13,
    fontFamily: typography.fontFamily.monoMedium,
    color: colors.ink,
    textAlign: 'center',
  },
  barWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    backgroundColor: colors.pinkSoft,
    borderBottomWidth: 1,
    borderBottomColor: colors.pinkLine,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  barWrapLow: {
    backgroundColor: '#FEE2E2',
    borderBottomColor: '#FCA5A5',
  },
  barLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  barTimeText: {
    fontSize: 13,
    fontFamily: typography.fontFamily.monoMedium,
    color: colors.roseText,
  },
  barMetaText: {
    fontSize: 10.5,
    fontFamily: typography.fontFamily.regular,
    color: colors.muted,
  },
  pauseBtn: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  pauseBtnText: {
    fontSize: 12,
    fontFamily: typography.fontFamily.bold,
    color: colors.roseText,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(58, 37, 48, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 18,
  },
  modalCard: {
    width: '100%',
    maxWidth: 400,
    backgroundColor: colors.surface,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    padding: 18,
    gap: 12,
  },
  preStartCard: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: colors.bg,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    padding: 18,
    gap: 14,
  },
  preStartHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  preStartSub: {
    fontSize: 12,
    fontFamily: typography.fontFamily.regular,
    color: colors.muted,
    marginTop: 2,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  modalTitle: {
    fontSize: 16,
    fontFamily: typography.fontFamily.bold,
    color: colors.ink,
  },
  modalBody: {
    fontSize: 13,
    fontFamily: typography.fontFamily.regular,
    color: colors.ink,
    lineHeight: 19,
  },
  addTimeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  addBtn: {
    flex: 1,
    backgroundColor: colors.pinkSoft,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    borderRadius: radii.chip,
    paddingVertical: 9,
    alignItems: 'center',
  },
  addBtnText: {
    fontSize: 12.5,
    fontFamily: typography.fontFamily.bold,
    color: colors.roseText,
  },
  secondaryAction: {
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    borderRadius: radii.chip,
    paddingVertical: 11,
    alignItems: 'center',
  },
  secondaryActionText: {
    fontSize: 13.5,
    fontFamily: typography.fontFamily.bold,
    color: colors.ink,
  },
  primaryAction: {
    backgroundColor: colors.rose,
    borderRadius: radii.chip,
    paddingVertical: 12,
    alignItems: 'center',
  },
  primaryActionText: {
    fontSize: 14,
    fontFamily: typography.fontFamily.bold,
    color: '#FFFFFF',
  },
});
