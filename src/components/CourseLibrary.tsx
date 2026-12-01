import React, { useState } from 'react';
import {
  View, Text, Pressable, ScrollView, Modal, Image, TextInput,
  StyleSheet, useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import bundle from '../content/content.json';
import { imageAssets } from '../content/imageAssets';
import { learningColors as colors, typography } from '../theme';
import { BookOpenIcon, ChevronRightIcon, CloseIcon } from './Icons';

type Picture = { path: string; alt: string };
type Stage = { title: string; explanation: string };
type Question = {
  id: string; prompt: string; mode: string; answer: string; hint?: string;
  image?: Picture; responseType: string; solutionSteps: string[];
  solutionStages?: Stage[];
  fields?: { id: string; value: number; unit: string; absoluteTolerance: number }[];
};
type Lesson = {
  id: string; title: string; whatItIs: string; whatItSolves: string;
  formulas: { expression: string }[];
  workedExample: { prompt: string; answer: string; image?: Picture; solutionStages: Stage[] };
  recallCards: { id: string; front: string; back: string }[];
  practiceSet: { id: string; questions: Question[] };
};
type Course = { id: string; title: string; kind: string; lessons: Lesson[] };
const courses = bundle.courses as Course[];
const accents = ['#816C9E', '#517B84', '#A37948', '#6F8773', '#A73D66', '#5A779D', '#AA695B'];

function Action({ children, onPress, secondary = false }: {
  children: string; onPress: () => void; secondary?: boolean;
}) {
  return <Pressable accessibilityRole="button" onPress={onPress}
    style={({ pressed }) => [styles.action, secondary && styles.secondary, pressed && { opacity: 0.75 }]}>
    <Text style={[styles.actionText, secondary && { color: colors.ink }]}>{children}</Text>
  </Pressable>;
}

function Diagram({ image }: { image?: Picture }) {
  if (!image) return null;
  const source = imageAssets[image.path as keyof typeof imageAssets];
  if (!source) return <Text style={styles.body}>{image.alt}</Text>;
  return <Image source={source} accessibilityLabel={image.alt} resizeMode="contain" style={styles.diagram} />;
}

function PracticeSession({ lesson, onBack }: { lesson: Lesson; onBack: () => void }) {
  const { width } = useWindowDimensions();
  const [index, setIndex] = useState(0);
  const [revealed, setRevealed] = useState(0);
  const [showHint, setShowHint] = useState(false);
  const [response, setResponse] = useState('');
  const [values, setValues] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState('');
  const [finished, setFinished] = useState(false);
  const questions = lesson.practiceSet.questions;
  const question = questions[index];
  const stages = question.solutionStages ?? question.solutionSteps.map((explanation, i) => ({
    title: 'Step ' + (i + 1), explanation,
  }));
  function next() {
    if (index + 1 === questions.length) { setFinished(true); return; }
    setIndex(index + 1); setRevealed(0); setShowHint(false);
    setResponse(''); setValues({}); setFeedback('');
  }
  function check() {
    const fields = question.fields;
    if (fields?.length) {
      const complete = fields.every(field => {
        const raw = values[field.id]?.trim();
        return !!raw && Number.isFinite(Number(raw));
      });
      if (!complete) { setFeedback('Enter a number for each reaction or moment.'); return; }
      const correct = fields.every(field => Math.abs(Number(values[field.id]) - field.value) <= field.absoluteTolerance);
      setFeedback(correct ? 'Correct. Review the reasoning or continue.' : 'Try again. Check the moment arm and balance the forces.');
      if (correct) setRevealed(stages.length);
    } else if (!response.trim()) {
      setFeedback('Write your answer or reasoning first, then compare it with the solution.');
    } else {
      setRevealed(1);
      setFeedback('Compare your reasoning with each step below.');
    }
  }
  if (finished) return <View style={styles.finish}>
    <Text style={styles.title}>Set complete</Text>
    <Text style={styles.body}>You reached the end of {lesson.title}. Revisit any steps you needed help with.</Text>
    <Action onPress={onBack}>Back to topics</Action>
  </View>;
  return <View style={styles.stack}>
    <View style={styles.sectionRow}>
      <Text style={styles.eyebrow}>QUESTION {index + 1} OF {questions.length}</Text>
      <Text style={styles.meta}>{question.mode === 'guided' ? 'Guided' : question.mode === 'independent' ? 'On your own' : 'Hints available'}</Text>
    </View>
    <View style={styles.track}><View style={[styles.fill, { width: ((index + 1) / questions.length * 100) + '%' }]} /></View>
    <View style={[styles.workspace, width >= 900 && styles.workspaceWide]}>
      <View style={[styles.problem, width >= 900 && { flex: 1.2 }]}>
        <Text style={styles.heading}>The problem</Text>
        <Text style={styles.body}>{question.prompt}</Text>
        <Diagram image={question.image} />
      </View>
      <View style={[styles.answerPanel, width >= 900 && { flex: 1 }]}>
        <Text style={styles.heading}>Your solution</Text>
        {question.fields?.length ? question.fields.map(field => <View key={field.id} style={styles.stackSmall}>
          <Text style={styles.body}>{field.id} ({field.unit})</Text>
          <TextInput accessibilityLabel={field.id + ' in ' + field.unit} style={styles.input}
            keyboardType="decimal-pad" placeholder="Enter a value" placeholderTextColor={colors.muted}
            value={values[field.id] ?? ''} onChangeText={value => setValues({ ...values, [field.id]: value })} />
        </View>) : <>
          <Text style={styles.meta}>Write the answer and explain your setup. You’ll check it against the worked solution.</Text>
          <TextInput accessibilityLabel="Your answer and reasoning" multiline style={[styles.input, styles.notes]}
            placeholder="Start with what you know…" placeholderTextColor={colors.muted}
            value={response} onChangeText={setResponse} />
        </>}
        {!!feedback && <Text accessibilityLiveRegion="polite" style={styles.feedback}>{feedback}</Text>}
        <Action onPress={check}>{question.fields?.length ? 'Check answer' : 'Compare solution'}</Action>
        {question.hint && <Action secondary onPress={() => setShowHint(!showHint)}>{showHint ? 'Hide hint' : 'I need a hint'}</Action>}
        {showHint && <Text style={styles.formula}>{question.hint}</Text>}
        <Action secondary onPress={() => setRevealed(Math.min(revealed + 1, stages.length))}>
          {revealed ? 'Reveal next step' : 'Show the first step'}
        </Action>
      </View>
    </View>
    {revealed > 0 && <View style={styles.solution}>
      <Text style={styles.heading}>Work through the solution</Text>
      {stages.slice(0, revealed).map((stage, i) => <View key={i} style={styles.solutionStep}>
        <Text style={styles.stepNumber}>{i + 1}</Text>
        <View style={{ flex: 1, gap: 6 }}>
          <Text style={styles.cardTitle}>{stage.title}</Text>
          <Text selectable style={styles.body}>{stage.explanation}</Text>
        </View>
      </View>)}
      {revealed >= stages.length && <>
        <Text selectable style={styles.formula}>{question.answer}</Text>
        <Action onPress={next}>{index + 1 === questions.length ? 'Finish set' : 'Next question'}</Action>
      </>}
    </View>}
  </View>;
}

function LessonReader({ lesson, onPractice }: { lesson: Lesson; onPractice: () => void }) {
  const [tab, setTab] = useState('Read');
  const [step, setStep] = useState(0);
  const [cardIndex, setCardIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const card = lesson.recallCards[cardIndex];
  return <View style={styles.reader}>
    <View style={styles.tabs}>{['Read', 'Worked example', 'Flashcards'].map(label =>
      <Pressable accessibilityRole="button" accessibilityState={{ selected: tab === label }}
        key={label} onPress={() => setTab(label)} style={[styles.tab, tab === label && styles.tabActive]}>
        <Text style={[styles.tabText, tab === label && { color: colors.roseText }]}>{label}</Text>
      </Pressable>)}</View>
    {tab === 'Read' && <View style={styles.stack}>
      <Text style={styles.lead}>{lesson.whatItSolves}</Text>
      <Diagram image={lesson.workedExample.image} />
      <Text style={styles.body}>{lesson.whatItIs}</Text>
      <Text style={styles.heading}>Relationships to remember</Text>
      {lesson.formulas.map((formula, i) => <Text selectable key={i} style={styles.formula}>{formula.expression}</Text>)}
      <Action onPress={() => setTab('Worked example')}>Work through an example</Action>
    </View>}
    {tab === 'Worked example' && <View style={styles.stack}>
      <Text style={styles.lead}>{lesson.workedExample.prompt}</Text>
      <Diagram image={lesson.workedExample.image} />
      {lesson.workedExample.solutionStages.slice(0, step).map((stage, i) =>
        <View key={i} style={styles.solutionStep}><Text style={styles.stepNumber}>{i + 1}</Text>
          <View style={{ flex: 1, gap: 6 }}><Text style={styles.cardTitle}>{stage.title}</Text><Text selectable style={styles.body}>{stage.explanation}</Text></View>
        </View>)}
      {step < lesson.workedExample.solutionStages.length ?
        <Action onPress={() => setStep(step + 1)}>Reveal next step</Action> :
        <Action onPress={onPractice}>Try the practice set</Action>}
    </View>}
    {tab === 'Flashcards' && <View style={styles.flashcard}>
      <Text style={styles.eyebrow}>CARD {cardIndex + 1} / {lesson.recallCards.length}</Text>
      <Text style={styles.flashPrompt}>{card.front}</Text>
      {flipped && <Text style={styles.body}>{card.back}</Text>}
      <Action onPress={() => {
        if (flipped) { setCardIndex((cardIndex + 1) % lesson.recallCards.length); setFlipped(false); }
        else setFlipped(true);
      }}>{flipped ? 'Next card' : 'Reveal answer'}</Action>
    </View>}
  </View>;
}

export function CourseLibrary({ mode, query = '' }: { mode: 'study' | 'practice'; query?: string }) {
  const { width } = useWindowDimensions();
  const [activeCourse, setActiveCourse] = useState<Course | null>(null);
  const [activeLesson, setActiveLesson] = useState<Lesson | null>(null);
  const [solving, setSolving] = useState(false);
  const filtered = courses.filter(course =>
    (course.title + ' ' + course.id).toLowerCase().includes(query.toLowerCase()) ||
    course.lessons.some(lesson => lesson.title.toLowerCase().includes(query.toLowerCase())));
  function close() { setActiveCourse(null); setActiveLesson(null); setSolving(false); }
  return <View style={styles.library}>
    <View style={styles.sectionRow}>
      <View style={styles.stackSmall}>
        <Text style={styles.heading}>{mode === 'study' ? 'Your course library' : 'Choose a practice set'}</Text>
        <Text style={styles.meta}>{mode === 'study' ? 'Concepts, examples, and recall cards in one place.' : 'Build your setup, then work through the calculations.'}</Text>
      </View>
      <Text style={styles.meta}>7 courses</Text>
    </View>
    <View style={styles.grid}>
      {filtered.map(course => {
        const accent = accents[courses.indexOf(course)];
        return <Pressable key={course.id} accessibilityRole="button" onPress={() => setActiveCourse(course)}
          style={({ hovered, pressed }: any) => [styles.course, {
            width: width > 1000 ? '31.8%' : width > 620 ? '48.3%' : '100%',
            borderColor: hovered ? accent : colors.pinkLine,
            opacity: pressed ? 0.8 : 1,
          }]}>
          <View style={styles.sectionRow}>
            <View style={[styles.courseIcon, { backgroundColor: accent + '16' }]}><BookOpenIcon size={23} color={accent} /></View>
            <Text style={[styles.eyebrow, { color: accent }]}>{course.id}</Text>
          </View>
          <Text style={styles.courseTitle}>{course.title}</Text>
          <View style={styles.sectionRow}>
            <Text style={styles.meta}>{course.lessons.length} {mode === 'study' ? 'lessons' : 'question sets'}</Text>
            <ChevronRightIcon size={18} color={accent} />
          </View>
        </Pressable>;
      })}
    </View>
    {filtered.length === 0 && <Text style={styles.meta}>No matching preloaded courses or topics.</Text>}
    <Modal visible={!!activeCourse} animationType="slide" onRequestClose={close}>
      <SafeAreaView style={styles.modal}>
        <View style={styles.modalHeader}>
          <View style={{ flex: 1, gap: 5 }}>
            <Text style={styles.eyebrow}>{activeCourse?.id} {activeLesson ? ' / ' + (solving ? 'PRACTICE' : 'STUDY') : ''}</Text>
            <Text style={styles.title}>{activeLesson?.title ?? activeCourse?.title}</Text>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel="Close course" onPress={close} style={styles.close}>
            <CloseIcon size={22} color={colors.ink} />
          </Pressable>
        </View>
        <ScrollView contentContainerStyle={styles.modalContent}>
          {activeLesson ? <>
            <Pressable accessibilityRole="button" onPress={() => { setActiveLesson(null); setSolving(false); }}>
              <Text style={styles.back}>← All topics</Text>
            </Pressable>
            {solving ? <PracticeSession key={activeLesson.id} lesson={activeLesson} onBack={() => { setActiveLesson(null); setSolving(false); }} /> :
              <LessonReader key={activeLesson.id} lesson={activeLesson} onPractice={() => setSolving(true)} />}
          </> : activeCourse?.lessons.map(lesson =>
            <Pressable key={lesson.id} accessibilityRole="button" onPress={() => { setActiveLesson(lesson); setSolving(mode === 'practice'); }} style={styles.lessonRow}>
              <View style={{ flex: 1, gap: 8 }}>
                <Text style={styles.cardTitle}>{lesson.title}</Text>
                <Text style={styles.meta}>{mode === 'study' ? lesson.whatItSolves : lesson.practiceSet.questions.length + ' activities · hints and worked solutions'}</Text>
              </View>
              <ChevronRightIcon color={colors.rose} size={20} />
            </Pressable>)}
        </ScrollView>
      </SafeAreaView>
    </Modal>
  </View>;
}

const styles = StyleSheet.create({
  library: { gap: 22, paddingVertical: 12 },
  sectionRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  stack: { gap: 24 },
  stackSmall: { gap: 8 },
  heading: { fontFamily: typography.fontFamily.bold, fontSize: 21, color: colors.ink },
  title: { fontFamily: typography.fontFamily.bold, fontSize: 26, lineHeight: 34, color: colors.ink },
  meta: { fontFamily: typography.fontFamily.regular, fontSize: 14, lineHeight: 21, color: colors.muted },
  eyebrow: { fontFamily: typography.fontFamily.bold, fontSize: 12, letterSpacing: 1, color: colors.roseText },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 16 },
  course: { backgroundColor: '#FFFFFF', borderWidth: 1, borderRadius: 16, padding: 22, gap: 20, minHeight: 190 },
  courseIcon: { padding: 12, borderRadius: 12 },
  courseTitle: { fontFamily: typography.fontFamily.bold, fontSize: 18, lineHeight: 25, color: colors.ink, flex: 1 },
  modal: { flex: 1, backgroundColor: colors.bg },
  modalHeader: { width: '100%', maxWidth: 1120, alignSelf: 'center', flexDirection: 'row', gap: 16, alignItems: 'center', padding: 24 },
  close: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 22, backgroundColor: '#FFFFFF' },
  modalContent: { width: '100%', maxWidth: 1120, alignSelf: 'center', padding: 24, gap: 18, paddingBottom: 64 },
  lessonRow: { flexDirection: 'row', gap: 20, alignItems: 'center', borderRadius: 14, padding: 24, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: colors.pinkLine },
  cardTitle: { fontFamily: typography.fontFamily.bold, color: colors.ink, fontSize: 17, lineHeight: 24 },
  back: { color: colors.roseText, fontSize: 15, paddingVertical: 12, fontFamily: typography.fontFamily.medium },
  reader: { width: '100%', maxWidth: 780, alignSelf: 'center', gap: 28 },
  tabs: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, borderBottomWidth: 1, borderBottomColor: colors.pinkLine, paddingBottom: 12 },
  tab: { paddingHorizontal: 16, paddingVertical: 12, borderRadius: 10 },
  tabActive: { backgroundColor: colors.pinkSoft },
  tabText: { fontSize: 15, color: colors.muted, fontFamily: typography.fontFamily.bold },
  lead: { fontFamily: typography.fontFamily.medium, color: colors.ink, fontSize: 21, lineHeight: 32 },
  body: { fontFamily: typography.fontFamily.regular, color: colors.ink, fontSize: 17, lineHeight: 28 },
  formula: { fontFamily: typography.fontFamily.monoRegular, color: colors.ink, fontSize: 16, lineHeight: 28, backgroundColor: '#EFEBE7', padding: 20, borderRadius: 12 },
  diagram: { width: '100%', aspectRatio: 1.65, borderRadius: 14, backgroundColor: '#FFF9FC' },
  action: { backgroundColor: colors.rose, borderRadius: 11, padding: 15, minHeight: 48, alignItems: 'center' },
  secondary: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: colors.pinkLine },
  actionText: { fontFamily: typography.fontFamily.bold, color: '#FFFFFF', fontSize: 15 },
  solutionStep: { flexDirection: 'row', gap: 16, paddingVertical: 18, borderBottomWidth: 1, borderBottomColor: colors.pinkLine },
  stepNumber: { fontFamily: typography.fontFamily.monoMedium, fontSize: 16, color: colors.rose, paddingTop: 2 },
  flashcard: { width: '100%', maxWidth: 660, alignSelf: 'center', padding: 30, gap: 30, borderRadius: 20, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: colors.pinkLine },
  flashPrompt: { fontFamily: typography.fontFamily.bold, fontSize: 25, lineHeight: 36, color: colors.ink },
  track: { height: 4, borderRadius: 2, backgroundColor: colors.pinkTrack },
  fill: { height: 4, backgroundColor: colors.rose, borderRadius: 2 },
  workspace: { gap: 24 },
  workspaceWide: { flexDirection: 'row', alignItems: 'flex-start' },
  problem: { gap: 22, padding: 24, borderRadius: 16, backgroundColor: '#FFFFFF' },
  answerPanel: { gap: 16, padding: 24, borderRadius: 16, borderWidth: 1, borderColor: colors.pinkLine, backgroundColor: '#FFFFFF' },
  input: { minHeight: 48, borderWidth: 1, borderColor: '#CFC5CA', borderRadius: 10, padding: 14, fontSize: 17, color: colors.ink, fontFamily: typography.fontFamily.regular },
  notes: { minHeight: 140, textAlignVertical: 'top' },
  feedback: { color: colors.roseText, fontSize: 15, lineHeight: 23 },
  solution: { width: '100%', maxWidth: 780, alignSelf: 'center', gap: 20, paddingTop: 20 },
  finish: { maxWidth: 680, alignSelf: 'center', gap: 24, paddingVertical: 60 },
});
