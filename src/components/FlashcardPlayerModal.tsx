import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Modal,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AnimatedFlipCard } from './AnimatedFlipCard';
import { colors, radii, spacing, typography } from '../theme';
import { Flashcard, FlashcardRating } from '../types';
import { CardsIcon, CheckIcon, CloseIcon } from './Icons';

interface FlashcardPlayerModalProps {
  visible: boolean;
  flashcards: Flashcard[];
  onClose: () => void;
  onRateCard: (cardId: string, rating: FlashcardRating) => Promise<any>;
}

export const FlashcardPlayerModal: React.FC<FlashcardPlayerModalProps> = ({
  visible,
  flashcards,
  onClose,
  onRateCard,
}) => {
  const insets = useSafeAreaInsets();
  const [sessionCards, setSessionCards] = useState<Flashcard[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [hasRevealed, setHasRevealed] = useState(false);
  const [sessionCompleted, setSessionCompleted] = useState(false);
  const [ratingBusy, setRatingBusy] = useState(false);
  const [sessionRatings, setSessionRatings] = useState<Record<string, FlashcardRating>>({});
  const wasVisibleRef = useRef(false);

  // Snapshot session queue on modal open so rating cards doesn't shrink the active queue mid-session
  useEffect(() => {
    if (visible && !wasVisibleRef.current) {
      setSessionCards([...flashcards]);
      setCurrentIndex(0);
      setIsFlipped(false);
      setHasRevealed(false);
      setSessionCompleted(false);
      setRatingBusy(false);
      setSessionRatings({});
    }
    wasVisibleRef.current = visible;
  }, [visible, flashcards]);

  const currentCard = sessionCards[currentIndex];
  const existingRating = currentCard ? sessionRatings[currentCard.id] : undefined;
  const isLastCard = sessionCards.length > 0 && currentIndex === sessionCards.length - 1;

  const summary = useMemo(() => {
    const ratedEntries = Object.entries(sessionRatings);
    const ratedCount = ratedEntries.length;
    const recalledCount = ratedEntries.filter(
      ([, r]) => r === 'Good' || r === 'Easy'
    ).length;
    const revisitCount = ratedEntries.filter(
      ([, r]) => r === 'Again' || r === 'Hard'
    ).length;
    const skippedCount = Math.max(0, sessionCards.length - ratedCount);
    return { ratedCount, recalledCount, revisitCount, skippedCount };
  }, [sessionRatings, sessionCards.length]);

  const handleFlipChange = (nextFlipped: boolean) => {
    setIsFlipped(nextFlipped);
    if (nextFlipped) {
      setHasRevealed(true);
    }
  };

  const goToIndex = (nextIdx: number) => {
    setIsFlipped(false);
    setHasRevealed(false);
    setCurrentIndex(nextIdx);
  };

  const handlePrevious = () => {
    if (currentIndex <= 0 || ratingBusy) return;
    goToIndex(currentIndex - 1);
  };

  const handleNextOrFinish = () => {
    if (ratingBusy) return;
    if (!isLastCard) {
      goToIndex(currentIndex + 1);
    } else {
      setSessionCompleted(true);
    }
  };

  const handleRating = async (rating: FlashcardRating) => {
    if (!currentCard || ratingBusy || !hasRevealed) return;
    if (sessionRatings[currentCard.id]) {
      // Already recorded once during this session; advance without duplicating
      if (!isLastCard) {
        goToIndex(currentIndex + 1);
      } else {
        setSessionCompleted(true);
      }
      return;
    }

    try {
      setRatingBusy(true);
      await onRateCard(currentCard.id, rating);
      setSessionRatings((prev) => ({ ...prev, [currentCard.id]: rating }));
      if (!isLastCard) {
        goToIndex(currentIndex + 1);
      } else {
        setSessionCompleted(true);
      }
    } finally {
      setRatingBusy(false);
    }
  };

  const handleResetAndClose = () => {
    setSessionCompleted(false);
    setIsFlipped(false);
    setHasRevealed(false);
    onClose();
  };

  if (!visible) return null;

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
      onRequestClose={handleResetAndClose}
    >
      <SafeAreaView style={styles.safeContainer}>
        {/* Top Navbar */}
        <View style={styles.navbar}>
          <TouchableOpacity
            style={styles.closeBtn}
            onPress={handleResetAndClose}
            accessibilityLabel="Close flashcard review"
          >
            <CloseIcon color={colors.ink} size={18} strokeWidth={2.5} />
          </TouchableOpacity>
          <Text style={styles.progressCounter}>
            {sessionCards.length === 0
              ? 'No Cards'
              : sessionCompleted
              ? 'Session Summary'
              : `Card ${currentIndex + 1} of ${sessionCards.length}`}
          </Text>
          <View style={styles.deckBadge}>
            <CardsIcon color={colors.roseText} size={14} />
            <Text style={styles.deckBadgeText}>Review</Text>
          </View>
        </View>

        {sessionCards.length === 0 ? (
          <View style={styles.emptyContainer}>
            <View style={styles.emptyIconCircle}>
              <CheckIcon color={colors.roseText} size={28} strokeWidth={3} />
            </View>
            <Text style={styles.emptyTitle}>No Cards to Review</Text>
            <Text style={styles.emptySubtitle}>
              No matching flashcards are due right now. Add cards or switch to All cards.
            </Text>
            <TouchableOpacity style={styles.emptyDoneBtn} onPress={handleResetAndClose}>
              <Text style={styles.emptyDoneBtnText}>Back</Text>
            </TouchableOpacity>
          </View>
        ) : sessionCompleted ? (
          <ScrollView
            contentContainerStyle={styles.completedScroll}
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.completedContainer}>
              <View style={styles.completedCircle}>
                <CheckIcon color="#FFFFFF" size={32} strokeWidth={3} />
              </View>
              <Text style={styles.completedTitle}>Review Session Finished</Text>
              <Text style={styles.completedSubtitle}>
                Only rated cards count toward spaced repetition and self-assessed recall. Skipped cards were left unrated.
              </Text>

              <View style={styles.summaryGrid}>
                <View style={styles.summaryBox}>
                  <Text style={styles.summaryVal}>{summary.ratedCount}</Text>
                  <Text style={styles.summaryLabel}>Rated</Text>
                </View>
                <View style={styles.summaryBox}>
                  <Text style={[styles.summaryVal, { color: colors.muted }]}>
                    {summary.skippedCount}
                  </Text>
                  <Text style={styles.summaryLabel}>Skipped</Text>
                </View>
              </View>

              {summary.ratedCount > 0 && (
                <View style={styles.breakdownCard}>
                  <Text style={styles.breakdownTitle}>SELF-ASSESSED BREAKDOWN</Text>
                  <Text style={styles.breakdownRow}>
                    • Good / Easy (successful recall): {summary.recalledCount}
                  </Text>
                  <Text style={styles.breakdownRow}>
                    • Again / Hard (sent to Rework): {summary.revisitCount}
                  </Text>
                </View>
              )}

              <TouchableOpacity style={styles.completedBtn} onPress={handleResetAndClose}>
                <Text style={styles.completedBtnText}>Done</Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        ) : (
          <View style={styles.playerBody}>
            <ScrollView
              contentContainerStyle={[
                styles.cardStageWrap,
                { paddingBottom: Math.max(18, insets.bottom + 12) },
              ]}
              showsVerticalScrollIndicator={false}
            >
              {currentCard && (
                <AnimatedFlipCard
                  cardKey={`${currentCard.id}-${currentIndex}`}
                  flipped={isFlipped}
                  onFlipChange={handleFlipChange}
                  typeLabel={currentCard.cardType.replace(/_/g, ' ').toUpperCase()}
                  clusterLabel={currentCard.cluster}
                  prompt={currentCard.prompt}
                  answer={currentCard.answer}
                  explanation={currentCard.explanation}
                  formula={currentCard.latexFormula}
                  tags={currentCard.tags}
                  sourceTitle={currentCard.sourceTitle}
                  height={350}
                />
              )}

              {/* Previous / Next (or Finish) Navigation Row — directly beneath card, outside flip area */}
              <View style={[styles.navRow, { marginTop: 12 }]}>
                <Pressable
                  style={[styles.navBtn, currentIndex === 0 && styles.navBtnDisabled]}
                  onPress={handlePrevious}
                  disabled={currentIndex === 0 || ratingBusy}
                  accessibilityRole="button"
                  accessibilityLabel="Previous card"
                >
                  <Text
                    style={[
                      styles.navBtnText,
                      currentIndex === 0 && { color: colors.muted },
                    ]}
                  >
                    ← Previous
                  </Text>
                </Pressable>

                <Pressable
                  style={[
                    styles.navBtn,
                    isLastCard ? styles.navBtnFinish : styles.navBtnNext,
                  ]}
                  onPress={handleNextOrFinish}
                  disabled={ratingBusy}
                  accessibilityRole="button"
                  accessibilityLabel={isLastCard ? 'Finish review' : 'Next card'}
                >
                  <Text
                    style={[
                      styles.navBtnText,
                      isLastCard ? { color: '#FFFFFF' } : { color: colors.roseText },
                    ]}
                  >
                    {isLastCard ? 'Finish' : 'Next →'}
                  </Text>
                </Pressable>
              </View>

              {/* Ratings — below Previous/Next, shown ONLY after revealing the answer */}
              {hasRevealed ? (
                existingRating ? (
                  <View style={[styles.alreadyRatedBox, { marginTop: 12 }]}>
                    <Text style={styles.alreadyRatedText}>
                      Rated in this session: {existingRating} (self-assessed)
                    </Text>
                  </View>
                ) : (
                  <View style={[styles.ratingBar, { marginTop: 12 }]}>
                    <Text style={styles.ratingBarLabel}>
                      Did you recall it before flipping? (Self-assessed)
                    </Text>
                    <View style={styles.ratingsRow}>
                      <TouchableOpacity
                        style={[styles.ratingBtn, { backgroundColor: '#FEE2E2', borderColor: '#FCA5A5' }]}
                        onPress={() => handleRating('Again')}
                        disabled={ratingBusy}
                      >
                        <Text style={[styles.ratingBtnText, { color: '#B91C1C' }]}>Again</Text>
                        <Text style={styles.intervalText}>1d</Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={[styles.ratingBtn, { backgroundColor: '#FEF3C7', borderColor: '#FCD34D' }]}
                        onPress={() => handleRating('Hard')}
                        disabled={ratingBusy}
                      >
                        <Text style={[styles.ratingBtnText, { color: '#B45309' }]}>Hard</Text>
                        <Text style={styles.intervalText}>
                          {Math.max(1, Math.round((currentCard?.interval || 1) * 1.2))}d
                        </Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={[styles.ratingBtn, { backgroundColor: '#E0E7FF', borderColor: '#A5B4FC' }]}
                        onPress={() => handleRating('Good')}
                        disabled={ratingBusy}
                      >
                        <Text style={[styles.ratingBtnText, { color: '#4338CA' }]}>Good</Text>
                        <Text style={styles.intervalText}>
                          {(currentCard?.interval || 1) === 1
                            ? '3d'
                            : `${Math.round((currentCard?.interval || 1) * (currentCard?.ease || 2.5))}d`}
                        </Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={[styles.ratingBtn, { backgroundColor: '#DCFCE7', borderColor: '#86EFAC' }]}
                        onPress={() => handleRating('Easy')}
                        disabled={ratingBusy}
                      >
                        <Text style={[styles.ratingBtnText, { color: '#15803D' }]}>Easy</Text>
                        <Text style={styles.intervalText}>
                          {(currentCard?.interval || 1) === 1
                            ? '5d'
                            : `${Math.round((currentCard?.interval || 1) * (currentCard?.ease || 2.5) * 1.3)}d`}
                        </Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                )
              ) : (
                <View style={[styles.peekHelper, { marginTop: 12 }]}>
                  <Text style={styles.peekHelperText}>
                    {existingRating
                      ? `Saved rating: ${existingRating} · Tap card to view answer`
                      : 'Tap anywhere on the card to flip and reveal the answer.'}
                  </Text>
                </View>
              )}
            </ScrollView>
          </View>
        )}
      </SafeAreaView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  safeContainer: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  navbar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.screenPaddingHorizontal,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.pinkLine,
    backgroundColor: colors.surface,
  },
  closeBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.pinkLine,
  },
  progressCounter: {
    fontSize: 14,
    fontFamily: typography.fontFamily.bold,
    color: colors.ink,
  },
  deckBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.pinkSoft,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
  },
  deckBadgeText: {
    fontSize: 13,
    fontFamily: typography.fontFamily.bold,
    color: colors.roseText,
  },
  playerBody: {
    flex: 1,
    width: '100%',
    maxWidth: 740,
    alignSelf: 'center',
  },
  cardStageWrap: {
    flexGrow: 1,
    paddingHorizontal: spacing.screenPaddingHorizontal,
    paddingTop: 14,
  },
  bottomControls: {
    paddingHorizontal: spacing.screenPaddingHorizontal,
    paddingTop: 10,
    gap: 10,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.pinkLine,
  },
  ratingBar: {
    gap: 8,
    paddingBottom: Platform.OS === 'ios' ? 4 : 0,
  },
  ratingBarLabel: {
    fontSize: 12.5,
    fontFamily: typography.fontFamily.medium,
    color: colors.muted,
    textAlign: 'center',
  },
  ratingsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  ratingBtn: {
    flex: 1,
    minHeight: 48,
    paddingVertical: 8,
    borderRadius: radii.button,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  ratingBtnText: {
    fontSize: 13,
    fontFamily: typography.fontFamily.bold,
  },
  intervalText: {
    fontSize: 11,
    fontFamily: typography.fontFamily.monoMedium,
    color: colors.muted,
    marginTop: 1,
  },
  alreadyRatedBox: {
    backgroundColor: colors.pinkSoft,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    paddingVertical: 10,
    paddingHorizontal: 12,
    alignItems: 'center',
  },
  alreadyRatedText: {
    fontSize: 12.5,
    fontFamily: typography.fontFamily.bold,
    color: colors.roseText,
  },
  peekHelper: {
    alignItems: 'center',
    paddingVertical: 8,
  },
  peekHelperText: {
    fontSize: 12.5,
    fontFamily: typography.fontFamily.regular,
    color: colors.muted,
    textAlign: 'center',
  },
  navRow: {
    flexDirection: 'row',
    gap: 10,
  },
  navBtn: {
    flex: 1,
    minHeight: 46,
    borderRadius: radii.button,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    backgroundColor: colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navBtnDisabled: {
    opacity: 0.45,
  },
  navBtnNext: {
    backgroundColor: colors.pinkSoft,
    borderColor: colors.pinkLine,
  },
  navBtnFinish: {
    backgroundColor: colors.blue,
    borderColor: colors.blue,
  },
  navBtnText: {
    fontSize: 14,
    fontFamily: typography.fontFamily.bold,
    color: colors.ink,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
    gap: 12,
  },
  emptyIconCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: colors.pinkSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: {
    fontSize: 19,
    fontFamily: typography.fontFamily.bold,
    color: colors.ink,
  },
  emptySubtitle: {
    fontSize: 13.5,
    fontFamily: typography.fontFamily.regular,
    color: colors.muted,
    textAlign: 'center',
    lineHeight: 20,
  },
  emptyDoneBtn: {
    backgroundColor: colors.blue,
    paddingVertical: 13,
    paddingHorizontal: 28,
    borderRadius: radii.button,
    minHeight: 46,
    justifyContent: 'center',
  },
  emptyDoneBtnText: {
    color: '#FFFFFF',
    fontFamily: typography.fontFamily.bold,
    fontSize: 14,
  },
  completedScroll: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 20,
  },
  completedContainer: {
    width: '100%',
    maxWidth: 460,
    alignSelf: 'center',
    backgroundColor: colors.surface,
    borderRadius: radii.cardLarge,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    padding: 24,
    alignItems: 'center',
    gap: 14,
  },
  completedCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: colors.blue,
    alignItems: 'center',
    justifyContent: 'center',
  },
  completedTitle: {
    fontSize: 20,
    fontFamily: typography.fontFamily.bold,
    color: colors.ink,
  },
  completedSubtitle: {
    fontSize: 13.5,
    fontFamily: typography.fontFamily.regular,
    color: colors.muted,
    textAlign: 'center',
    lineHeight: 20,
  },
  summaryGrid: {
    flexDirection: 'row',
    gap: 10,
    width: '100%',
  },
  summaryBox: {
    flex: 1,
    backgroundColor: colors.bg,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    paddingVertical: 14,
    alignItems: 'center',
    gap: 2,
  },
  summaryVal: {
    fontSize: 22,
    fontFamily: typography.fontFamily.bold,
    color: colors.blue,
  },
  summaryLabel: {
    fontSize: 12,
    fontFamily: typography.fontFamily.medium,
    color: colors.muted,
  },
  breakdownCard: {
    width: '100%',
    backgroundColor: '#FFF9FB',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    padding: 12,
    gap: 5,
  },
  breakdownTitle: {
    fontSize: 11,
    fontFamily: typography.fontFamily.bold,
    color: colors.roseText,
    letterSpacing: 0.4,
  },
  breakdownRow: {
    fontSize: 13,
    fontFamily: typography.fontFamily.regular,
    color: colors.ink,
  },
  completedBtn: {
    width: '100%',
    minHeight: 48,
    backgroundColor: colors.blue,
    borderRadius: radii.button,
    alignItems: 'center',
    justifyContent: 'center',
  },
  completedBtnText: {
    color: '#FFFFFF',
    fontFamily: typography.fontFamily.bold,
    fontSize: 14.5,
  },
});
