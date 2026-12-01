import React, { useState, useEffect } from 'react';
import {
  Modal,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { colors, radii, typography } from '../theme';
import { problemSetService } from '../services/problemSetService';
import { CheckIcon, CloseIcon } from './Icons';

interface WorksheetGuideModalProps {
  visible: boolean;
  onClose: () => void;
}

const GUIDE_STEPS = [
  '1. Choose your school worksheet in PDF or HTML format.',
  '2. Add an answer key or worked solutions if you have them.',
  '3. Choose the class and topic.',
  '4. Check the detected questions. Fix text, split or combine questions, and include any diagrams.',
  '5. Confirm the answers. If no answer is supplied, keep the question as Self-check.',
  '6. Preview your reviewer, then save it to Practice.',
];

export const WorksheetGuideModal: React.FC<WorksheetGuideModalProps> = ({
  visible,
  onClose,
}) => {
  const [dontShowAuto, setDontShowAuto] = useState(
    !problemSetService.shouldShowWorksheetGuide()
  );

  useEffect(() => {
    if (visible) {
      setDontShowAuto(!problemSetService.shouldShowWorksheetGuide());
    }
  }, [visible]);

  if (!visible) return null;

  const handleToggleAuto = () => {
    const next = !dontShowAuto;
    setDontShowAuto(next);
    problemSetService.setHideWorksheetGuide(next);
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.cardWrap}>
          <SafeAreaView style={styles.cardInner}>
            <View style={styles.header}>
              <View style={{ flex: 1 }}>
                <Text style={styles.eyebrow}>WORKSHEET GUIDE</Text>
                <Text style={styles.title}>Turn a worksheet into practice</Text>
              </View>
              <TouchableOpacity
                style={styles.closeBtn}
                onPress={onClose}
                accessibilityLabel="Close worksheet guide"
              >
                <CloseIcon color={colors.muted} size={18} strokeWidth={2.5} />
              </TouchableOpacity>
            </View>

            <ScrollView
              contentContainerStyle={styles.scrollBody}
              showsVerticalScrollIndicator={false}
            >
              <View style={styles.stepsBox}>
                {GUIDE_STEPS.map((line, i) => (
                  <Text key={i} style={styles.stepText}>
                    {line}
                  </Text>
                ))}
              </View>

              <View style={styles.tipBox}>
                <Text style={styles.tipTitle}>Tip</Text>
                <Text style={styles.tipBody}>
                  Text-based PDFs usually import more easily. For scanned pages or complicated
                  equations, keep a crop of the original question.
                </Text>
              </View>

              <View style={styles.importantBox}>
                <Text style={styles.importantTitle}>Important</Text>
                <Text style={styles.importantBody}>
                  Importing organizes existing material. It does not automatically write missing
                  answers or worked solutions.
                </Text>
              </View>

              <TouchableOpacity
                style={styles.checkRow}
                onPress={handleToggleAuto}
                activeOpacity={0.8}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: dontShowAuto }}
              >
                <View style={[styles.checkBox, dontShowAuto && styles.checkBoxChecked]}>
                  {dontShowAuto && <CheckIcon color="#FFFFFF" size={12} strokeWidth={3} />}
                </View>
                <Text style={styles.checkLabel}>Don’t show automatically again</Text>
              </TouchableOpacity>
            </ScrollView>

            <TouchableOpacity style={styles.primaryBtn} onPress={onClose}>
              <Text style={styles.primaryBtnText}>Got it — continue</Text>
            </TouchableOpacity>
          </SafeAreaView>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(58, 37, 48, 0.5)',
    justifyContent: 'center',
    padding: 18,
  },
  cardWrap: {
    backgroundColor: colors.surface,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    maxHeight: '88%',
    overflow: 'hidden',
  },
  cardInner: {
    padding: 18,
    gap: 12,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  eyebrow: {
    fontSize: 10.5,
    fontFamily: typography.fontFamily.bold,
    color: colors.roseText,
    letterSpacing: 0.8,
  },
  title: {
    fontSize: 19,
    fontFamily: typography.fontFamily.bold,
    color: colors.ink,
    marginTop: 2,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollBody: {
    gap: 12,
    paddingBottom: 6,
  },
  stepsBox: {
    backgroundColor: colors.bg,
    borderRadius: radii.cardSmall,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    padding: 14,
    gap: 8,
  },
  stepText: {
    fontSize: 13.5,
    lineHeight: 20,
    fontFamily: typography.fontFamily.medium,
    color: colors.ink,
  },
  tipBox: {
    backgroundColor: colors.blueSoft,
    borderRadius: radii.cardSmall,
    padding: 12,
    gap: 4,
  },
  tipTitle: {
    fontSize: 12,
    fontFamily: typography.fontFamily.bold,
    color: colors.blue,
  },
  tipBody: {
    fontSize: 13,
    lineHeight: 19,
    fontFamily: typography.fontFamily.regular,
    color: colors.ink,
  },
  importantBox: {
    backgroundColor: colors.pinkSoft,
    borderRadius: radii.cardSmall,
    borderWidth: 1,
    borderColor: colors.pinkAccent,
    padding: 12,
    gap: 4,
  },
  importantTitle: {
    fontSize: 12,
    fontFamily: typography.fontFamily.bold,
    color: colors.roseText,
  },
  importantBody: {
    fontSize: 13,
    lineHeight: 19,
    fontFamily: typography.fontFamily.regular,
    color: colors.ink,
  },
  checkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 4,
  },
  checkBox: {
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: colors.roseText,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
  },
  checkBoxChecked: {
    backgroundColor: colors.rose,
    borderColor: colors.rose,
  },
  checkLabel: {
    fontSize: 13,
    fontFamily: typography.fontFamily.medium,
    color: colors.ink,
  },
  primaryBtn: {
    backgroundColor: colors.rose,
    borderRadius: radii.button,
    paddingVertical: 13,
    alignItems: 'center',
  },
  primaryBtnText: {
    fontSize: 14,
    fontFamily: typography.fontFamily.bold,
    color: '#FFFFFF',
  },
});
