import React, { useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Easing,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { colors, radii, typography } from '../theme';
import { FormulaText } from './FormulaText';
import { RefreshIcon } from './Icons';

export interface AnimatedFlipCardProps {
  cardKey: string;
  flipped: boolean;
  onFlipChange: (nextFlipped: boolean) => void;
  typeLabel?: string;
  clusterLabel?: string;
  prompt: string;
  answer: string;
  explanation?: string;
  formula?: string;
  tags?: string[];
  sourceTitle?: string;
  height?: number;
}

export const AnimatedFlipCard: React.FC<AnimatedFlipCardProps> = ({
  cardKey,
  flipped,
  onFlipChange,
  typeLabel = 'CARD',
  clusterLabel,
  prompt,
  answer,
  explanation,
  formula,
  tags,
  sourceTitle,
  height = 360,
}) => {
  const animValue = useRef(new Animated.Value(flipped ? 1 : 0)).current;
  const isAnimatingRef = useRef(false);
  const prevKeyRef = useRef(cardKey);
  const [reduceMotion, setReduceMotion] = useState(false);

  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        if (mounted) setReduceMotion(Boolean(enabled));
      })
      .catch(() => {});
    const sub = AccessibilityInfo.addEventListener?.('reduceMotionChanged', (enabled) => {
      setReduceMotion(Boolean(enabled));
    });
    return () => {
      mounted = false;
      sub?.remove?.();
    };
  }, []);

  // Reset immediately without backwards flip whenever switching to a new card
  useEffect(() => {
    if (prevKeyRef.current !== cardKey) {
      prevKeyRef.current = cardKey;
      animValue.stopAnimation();
      isAnimatingRef.current = false;
      animValue.setValue(flipped ? 1 : 0);
      return;
    }

    isAnimatingRef.current = true;
    Animated.timing(animValue, {
      toValue: flipped ? 1 : 0,
      duration: reduceMotion ? 160 : 380,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: Platform.OS !== 'web',
    }).start(() => {
      isAnimatingRef.current = false;
    });
  }, [flipped, cardKey, reduceMotion, animValue]);

  const handleTap = () => {
    if (isAnimatingRef.current) return;
    onFlipChange(!flipped);
  };

  const frontRotate = animValue.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '180deg'],
  });
  const backRotate = animValue.interpolate({
    inputRange: [0, 1],
    outputRange: ['180deg', '360deg'],
  });

  const frontOpacity = animValue.interpolate({
    inputRange: reduceMotion ? [0, 1] : [0, 0.49, 0.5, 1],
    outputRange: reduceMotion ? [1, 0] : [1, 1, 0, 0],
  });
  const backOpacity = animValue.interpolate({
    inputRange: reduceMotion ? [0, 1] : [0, 0.49, 0.5, 1],
    outputRange: reduceMotion ? [0, 1] : [0, 0, 1, 1],
  });

  const frontAnimatedStyle = reduceMotion
    ? { opacity: frontOpacity }
    : {
        opacity: frontOpacity,
        transform: [{ perspective: 1100 }, { rotateY: frontRotate }],
      };

  const backAnimatedStyle = reduceMotion
    ? { opacity: backOpacity }
    : {
        opacity: backOpacity,
        transform: [{ perspective: 1100 }, { rotateY: backRotate }],
      };

  return (
    <View style={[styles.stage, { height }]}>
      {/* FRONT FACE — Question only */}
      <Animated.View
        pointerEvents={flipped ? 'none' : 'auto'}
        accessibilityElementsHidden={flipped}
        importantForAccessibility={flipped ? 'no-hide-descendants' : 'yes'}
        style={[
          styles.faceCard,
          styles.frontFace,
          frontAnimatedStyle,
        ]}
      >
        <Pressable
          style={styles.faceHeader}
          onPress={handleTap}
          accessibilityRole="button"
          accessibilityLabel="Card header. Tap to flip card."
        >
          <View style={styles.typeBadge}>
            <Text style={styles.typeBadgeText}>{typeLabel}</Text>
          </View>
          {!!clusterLabel && (
            <View style={styles.clusterBadge}>
              <Text style={styles.clusterBadgeText}>{clusterLabel}</Text>
            </View>
          )}
        </Pressable>

        <ScrollView
          style={styles.faceScroll}
          contentContainerStyle={styles.faceScrollContent}
          showsVerticalScrollIndicator={false}
        >
          <Pressable
            onPress={handleTap}
            style={styles.tapBodyArea}
            accessibilityRole="button"
            accessibilityLabel="Question side. Tap to flip card and reveal answer."
          >
            <Text style={styles.sideLabel}>QUESTION</Text>
            <Text style={styles.promptText}>{prompt}</Text>
            {!!sourceTitle && (
              <Text style={styles.sourceRef} numberOfLines={2}>
                Source: {sourceTitle}
              </Text>
            )}
          </Pressable>
        </ScrollView>

        <Pressable style={styles.flipFooter} onPress={handleTap}>
          <RefreshIcon color={colors.roseText} size={14} />
          <Text style={styles.flipFooterText}>Tap card to flip to answer</Text>
        </Pressable>
      </Animated.View>

      {/* BACK FACE — Answer & Explanation only */}
      <Animated.View
        pointerEvents={flipped ? 'auto' : 'none'}
        accessibilityElementsHidden={!flipped}
        importantForAccessibility={!flipped ? 'no-hide-descendants' : 'yes'}
        style={[
          styles.faceCard,
          styles.backFace,
          backAnimatedStyle,
        ]}
      >
        <Pressable
          style={styles.faceHeader}
          onPress={handleTap}
          accessibilityRole="button"
          accessibilityLabel="Card header. Tap to flip back to question."
        >
          <View style={[styles.typeBadge, { backgroundColor: colors.blueSoft }]}>
            <Text style={[styles.typeBadgeText, { color: colors.blue }]}>ANSWER</Text>
          </View>
          {!!clusterLabel && (
            <View style={styles.clusterBadge}>
              <Text style={styles.clusterBadgeText}>{clusterLabel}</Text>
            </View>
          )}
        </Pressable>

        <ScrollView
          style={styles.faceScroll}
          contentContainerStyle={styles.faceScrollContent}
          showsVerticalScrollIndicator={false}
        >
          <Pressable
            onPress={handleTap}
            style={styles.tapBodyArea}
            accessibilityRole="button"
            accessibilityLabel="Answer side. Tap to flip back to question."
          >
            <Text style={styles.answerText}>{answer}</Text>

            {!!formula && (
              <View style={styles.formulaBox}>
                <FormulaText value={formula} />
              </View>
            )}

            {!!explanation && (
              <View style={styles.explanationBox}>
                <Text style={styles.sideLabel}>EXPLANATION</Text>
                <Text style={styles.explanationText}>{explanation}</Text>
              </View>
            )}

            {tags && tags.length > 0 && (
              <View style={styles.tagsWrap}>
                {tags.map((tag) => (
                  <View key={tag} style={styles.tagChip}>
                    <Text style={styles.tagChipText}>#{tag}</Text>
                  </View>
                ))}
              </View>
            )}

            {!!sourceTitle && (
              <Text style={styles.sourceRef} numberOfLines={2}>
                Source: {sourceTitle}
              </Text>
            )}
          </Pressable>
        </ScrollView>

        <Pressable style={styles.flipFooter} onPress={handleTap}>
          <RefreshIcon color={colors.blue} size={14} />
          <Text style={[styles.flipFooterText, { color: colors.blue }]}>
            Tap to flip back to question
          </Text>
        </Pressable>
      </Animated.View>
    </View>
  );
};

const styles = StyleSheet.create({
  stage: {
    position: 'relative',
    width: '100%',
    flexShrink: 0,
  },
  faceCard: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: colors.surface,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    backfaceVisibility: 'hidden',
    overflow: 'hidden',
    shadowColor: '#3A2530',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.06,
    shadowRadius: 10,
    elevation: 3,
  },
  frontFace: {
    backgroundColor: colors.surface,
  },
  backFace: {
    backgroundColor: '#FFFDFE',
    borderColor: '#C7D7F6',
  },
  faceHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.pinkSoft,
  },
  typeBadge: {
    backgroundColor: colors.pinkSoft,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  typeBadgeText: {
    fontSize: 10.5,
    fontFamily: typography.fontFamily.bold,
    color: colors.roseText,
    letterSpacing: 0.4,
  },
  clusterBadge: {
    backgroundColor: colors.blueSoft,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  clusterBadgeText: {
    fontSize: 10.5,
    fontFamily: typography.fontFamily.bold,
    color: colors.blue,
  },
  faceScroll: {
    flex: 1,
  },
  faceScrollContent: {
    flexGrow: 1,
  },
  tapBodyArea: {
    flexGrow: 1,
    gap: 12,
    width: '100%',
    paddingHorizontal: 16,
    paddingVertical: 16,
    justifyContent: 'center',
  },
  sideLabel: {
    fontSize: 10.5,
    fontFamily: typography.fontFamily.bold,
    color: colors.muted,
    letterSpacing: 0.8,
  },
  promptText: {
    fontSize: 18,
    lineHeight: 26,
    fontFamily: typography.fontFamily.bold,
    color: colors.ink,
  },
  answerText: {
    fontSize: 16,
    lineHeight: 24,
    fontFamily: typography.fontFamily.bold,
    color: colors.ink,
  },
  formulaBox: {
    backgroundColor: colors.bg,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    padding: 12,
    alignItems: 'center',
  },
  explanationBox: {
    backgroundColor: colors.pinkSoft,
    borderRadius: 12,
    padding: 12,
    gap: 4,
  },
  explanationText: {
    fontSize: 13.5,
    lineHeight: 20,
    fontFamily: typography.fontFamily.regular,
    color: colors.ink,
  },
  tagsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  tagChip: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
    backgroundColor: colors.pinkSoft,
  },
  tagChipText: {
    fontSize: 11,
    fontFamily: typography.fontFamily.medium,
    color: colors.roseText,
  },
  sourceRef: {
    fontSize: 11.5,
    fontFamily: typography.fontFamily.medium,
    color: colors.muted,
    marginTop: 4,
  },
  flipFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 11,
    borderTopWidth: 1,
    borderTopColor: colors.pinkSoft,
    backgroundColor: '#FFF9FB',
    minHeight: 44,
  },
  flipFooterText: {
    fontSize: 12,
    fontFamily: typography.fontFamily.bold,
    color: colors.roseText,
  },
});
