import React, { useState, useEffect, useRef } from 'react';
import {
  StyleSheet,
  View,
  Text,
  TouchableOpacity,
  TextInput,
  Dimensions,
  Alert,
  ActivityIndicator,
  Animated,
  Vibration,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { MaterialIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { apiClient } from '@/src/api/client';
import { LinearGradient } from 'expo-linear-gradient';
import { BlurView } from 'expo-blur';

const { width, height } = Dimensions.get('window');

// ── Types ──────────────────────────────────────────────────────────────────────

interface LoggedSet {
  id: string;
  weight: string;
  reps: string;
  isCompleted: boolean;
}

interface ExerciseSession {
  id: string;
  name: string;
  targetSets: number;
  targetReps: string;
  targetWeight: string;
  restSeconds: number;
  muscleGroup: string;
  formCues: string[];       // from instructions[]
  equipment: string[];
  sets: LoggedSet[];
}

type WorkoutPhase = 'loading' | 'exercise' | 'rest' | 'summary';

// ── Muscle group accent colors ─────────────────────────────────────────────────

const MUSCLE_ACCENT: Record<string, [string, string]> = {
  quadriceps:    ['#7C3AED', '#5B21B6'],
  hamstrings:    ['#7C3AED', '#5B21B6'],
  glutes:        ['#EC4899', '#BE185D'],
  chest:         ['#3B82F6', '#1D4ED8'],
  lats:          ['#6366F1', '#4338CA'],
  back:          ['#6366F1', '#4338CA'],
  shoulders:     ['#0EA5E9', '#0284C7'],
  biceps:        ['#14B8A6', '#0F766E'],
  triceps:       ['#10B981', '#059669'],
  calves:        ['#F59E0B', '#D97706'],
  core:          ['#EF4444', '#DC2626'],
  default:       ['#ADC6FF', '#7C9FE4'],
};

function muscleAccent(muscle: string): [string, string] {
  const key = Object.keys(MUSCLE_ACCENT).find(k =>
    muscle.toLowerCase().includes(k)
  );
  return MUSCLE_ACCENT[key ?? 'default'];
}

// ── Animated pulsing set dot ───────────────────────────────────────────────────

function SetDot({ state }: { state: 'pending' | 'active' | 'done' }) {
  const scale = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (state !== 'active') { scale.setValue(1); return; }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(scale, { toValue: 1.5, duration: 700, useNativeDriver: true }),
        Animated.timing(scale, { toValue: 1.0, duration: 700, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [state]);

  const bg =
    state === 'done'   ? '#10B981' :
    state === 'active' ? '#ADC6FF' :
                         'rgba(245,245,245,0.12)';

  return (
    <Animated.View
      style={{
        width: 10, height: 10, borderRadius: 5,
        backgroundColor: bg,
        transform: [{ scale: state === 'active' ? scale : 1 }],
      }}
    />
  );
}

// ── Countdown timer ring ───────────────────────────────────────────────────────

function RestRing({
  totalSeconds,
  remaining,
}: {
  totalSeconds: number;
  remaining: number;
}) {
  const timerColor =
    remaining < 5  ? '#F87171' :
    remaining < 10 ? '#FBBF24' :
                     '#10B981';
  const pct = remaining / Math.max(totalSeconds, 1);

  return (
    <View style={ring.wrap}>
      {/* Background track */}
      <View style={ring.track} />
      {/* Fill — fake with opacity + border trick */}
      <View style={[ring.fill, { borderColor: timerColor, opacity: 0.15 + pct * 0.85 }]} />
      {/* Center content */}
      <View style={ring.center}>
        <Text style={[ring.num, { color: timerColor }]}>{remaining}</Text>
        <Text style={ring.unit}>SECONDS</Text>
      </View>
    </View>
  );
}

const ring = StyleSheet.create({
  wrap: { width: 200, height: 200, alignItems: 'center', justifyContent: 'center' },
  track: {
    position: 'absolute', width: 200, height: 200, borderRadius: 100,
    borderWidth: 5, borderColor: 'rgba(245,245,245,0.07)',
  },
  fill: {
    position: 'absolute', width: 200, height: 200, borderRadius: 100,
    borderWidth: 5,
    borderRightColor: 'transparent',
    borderBottomColor: 'transparent',
  },
  center: { alignItems: 'center' },
  num: { fontFamily: 'BarlowBold', fontSize: 64, letterSpacing: -3, lineHeight: 68 },
  unit: { fontFamily: 'JetBrainsMono', fontSize: 9, color: 'rgba(245,245,245,0.35)', letterSpacing: 2, marginTop: 2 },
});

// ── Main screen ────────────────────────────────────────────────────────────────

export default function ActiveWorkoutScreen() {
  const { routineId, routineName, scheduledWorkoutId } = useLocalSearchParams<{ routineId: string; routineName: string; scheduledWorkoutId?: string }>();
  const insets = useSafeAreaInsets();
  const router  = useRouter();

  const [phase, setPhase] = useState<WorkoutPhase>('loading');
  const [exercises, setExercises] = useState<ExerciseSession[]>([]);
  const [exIdx, setExIdx] = useState(0);
  const [setIdx, setSetIdx] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [restLeft, setRestLeft] = useState(0);
  const [restTotal, setRestTotal] = useState(60);
  const [restAfterAction, setRestAfterAction] = useState<'next-set' | 'next-exercise'>('next-set');
  const [formCueIdx, setFormCueIdx] = useState(0);

  const workoutTimer = useRef<ReturnType<typeof setInterval> | null>(null);
  const restTimer    = useRef<ReturnType<typeof setInterval> | null>(null);
  const slideAnim    = useRef(new Animated.Value(0)).current;
  const fadeAnim     = useRef(new Animated.Value(1)).current;
  const sessionStart = useRef(new Date());

  useEffect(() => {
    fetchRoutine();
    workoutTimer.current = setInterval(() => setElapsed(e => e + 1), 1000);
    return () => {
      if (workoutTimer.current) clearInterval(workoutTimer.current);
      if (restTimer.current) clearInterval(restTimer.current);
    };
  }, []);

  // Cycle through form cues every 5 s during exercise
  useEffect(() => {
    const ex = exercises[exIdx];
    if (!ex || ex.formCues.length <= 1) return;
    const id = setInterval(() => setFormCueIdx(i => (i + 1) % ex.formCues.length), 5000);
    return () => clearInterval(id);
  }, [exIdx, exercises]);

  // ── Fetch routine ──────────────────────────────────────────────────────────────

  const fetchRoutine = async () => {
    try {
      const res = await apiClient.get(`/routines/${routineId}`);
      const data = res.data;

      console.log('[ActiveWorkout] raw exercises:', JSON.stringify(data.exercises?.slice(0, 1), null, 2));

      const mapped: ExerciseSession[] = (data.exercises || []).map((re: any, i: number) => {
        const exObj = re.exercise;   // enriched by getExercise() — may be null if UUID not found

        // Parse coachNote: may be 'name::Barbell Back Squat|Focus on progression...'
        const coachNote: string = re.coachNote || '';
        const hasEmbeddedName = coachNote.startsWith('name::');
        const embeddedName = hasEmbeddedName
          ? coachNote.slice(6).split('|')[0].trim()
          : '';
        const embeddedFormNote = hasEmbeddedName
          ? coachNote.slice(6).split('|').slice(1).join('|').trim()
          : coachNote;

        // Resolve display name: prefer real DB lookup, fall back to embedded name, then position
        const displayName = exObj?.name || embeddedName || `Exercise ${i + 1}`;

        // Form cues: use DB instructions if available, else the embedded note
        const formCues: string[] = exObj?.instructions?.length
          ? (exObj.instructions as string[]).slice(0, 5)
          : embeddedFormNote ? [embeddedFormNote] : [];

        return {
          id:           exObj?.id   || re.exerciseId || `ex-${i}`,
          name:         displayName,
          targetSets:   re.targetSets ?? 3,
          targetReps:   String(re.targetReps ?? '10'),
          targetWeight: re.targetWeightKg != null ? String(Number(re.targetWeightKg)) : '',
          restSeconds:  re.restSec   ?? re.restSeconds ?? 60,
          muscleGroup:  exObj?.musclesPrimary?.[0] ?? '',
          formCues,
          equipment:    exObj?.equipmentRequired || [],
          sets: Array.from({ length: re.targetSets ?? 3 }, (_, k) => ({
            id:          `${i}-${k}`,
            weight:      re.targetWeightKg != null ? String(Number(re.targetWeightKg)) : '',
            reps:        String(re.targetReps ?? ''),
            isCompleted: false,
          })),
        };
      });

      console.log('[ActiveWorkout] mapped[0]:', mapped[0]?.name, mapped[0]?.formCues?.length, 'cues');
      setExercises(mapped);
      setPhase('exercise');
    } catch (err) {
      console.error('[ActiveWorkout] fetchRoutine error:', err);
      Alert.alert('Error', 'Could not load routine.');
      router.back();
    }
  };

  // ── Helpers ────────────────────────────────────────────────────────────────────

  const fmtTime = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

  const ex = exercises[exIdx];
  const currentSet = ex?.sets[setIdx];
  const accent = muscleAccent(ex?.muscleGroup ?? '');

  const totalSets      = exercises.reduce((a, e) => a + e.sets.length, 0);
  const completedSets  = exercises.reduce((a, e) => a + e.sets.filter(s => s.isCompleted).length, 0);
  const overallProgress = totalSets > 0 ? completedSets / totalSets : 0;

  // ── Set mutation ───────────────────────────────────────────────────────────────

  const updateSet = (field: 'weight' | 'reps', value: string) => {
    setExercises(prev => prev.map((e, ei) =>
      ei !== exIdx ? e : {
        ...e,
        sets: e.sets.map((s, si) => si !== setIdx ? s : { ...s, [field]: value }),
      }
    ));
  };

  // ── Complete set ───────────────────────────────────────────────────────────────

  const completeSet = () => {
    // Mark done
    setExercises(prev => prev.map((e, ei) =>
      ei !== exIdx ? e : {
        ...e,
        sets: e.sets.map((s, si) => si !== setIdx ? s : { ...s, isCompleted: true }),
      }
    ));

    Vibration.vibrate(60);

    const isLastSet = setIdx === ex.sets.length - 1;
    const isLastEx  = exIdx  === exercises.length - 1;

    if (isLastSet && isLastEx) {
      setTimeout(() => setPhase('summary'), 500);
    } else if (isLastSet) {
      beginRest(ex.restSeconds, 'next-exercise');
    } else {
      beginRest(ex.restSeconds, 'next-set');
    }
  };

  // ── Rest countdown ─────────────────────────────────────────────────────────────

  const beginRest = (seconds: number, after: 'next-set' | 'next-exercise') => {
    setRestTotal(seconds);
    setRestLeft(seconds);
    setRestAfterAction(after);
    setPhase('rest');

    restTimer.current = setInterval(() => {
      setRestLeft(prev => {
        if (prev <= 1) {
          clearInterval(restTimer.current!);
          Vibration.vibrate([0, 80, 60, 80]);
          advanceAfterRest(after);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  };

  const skipRest = () => {
    clearInterval(restTimer.current!);
    advanceAfterRest(restAfterAction);
  };

  const addRestTime = (s: number) => {
    setRestLeft(r => r + s);
    setRestTotal(t => t + s);
  };

  const advanceAfterRest = (after: 'next-set' | 'next-exercise') => {
    if (after === 'next-set') {
      setSetIdx(i => i + 1);
      setPhase('exercise');
    } else {
      transitionExercise();
    }
  };

  const transitionExercise = () => {
    Animated.parallel([
      Animated.timing(fadeAnim, { toValue: 0, duration: 220, useNativeDriver: true }),
      Animated.timing(slideAnim, { toValue: -24, duration: 220, useNativeDriver: true }),
    ]).start(() => {
      setExIdx(i => i + 1);
      setSetIdx(0);
      setFormCueIdx(0);
      slideAnim.setValue(32);
      Animated.parallel([
        Animated.timing(fadeAnim, { toValue: 1, duration: 280, useNativeDriver: true }),
        Animated.timing(slideAnim, { toValue: 0, duration: 280, useNativeDriver: true }),
      ]).start(() => setPhase('exercise'));
    });
  };

  // ── Quit early ─────────────────────────────────────────────────────────────────

  const handleQuit = () => {
    Alert.alert('End Workout?', 'Your logged sets will be saved.', [
      { text: 'Keep Going', style: 'cancel' },
      { text: 'Finish Now', style: 'destructive', onPress: () => {
        clearInterval(restTimer.current!);
        setPhase('summary');
      }},
    ]);
  };

  // ── Save session ───────────────────────────────────────────────────────────────

  const saveSession = async () => {
    try {
      await apiClient.post('/sessions/sync', {
        routine_id:   routineId || null,
        scheduled_workout_id: scheduledWorkoutId || null,
        started_at:   sessionStart.current.toISOString(),
        completed_at: new Date().toISOString(),
        duration_sec: elapsed,
        exercises: exercises.map((e, idx) => ({
          exercise_id: e.id,
          position: idx + 1,
          sets: e.sets.filter(s => s.isCompleted).map((s, i) => ({
            set_number:      i + 1,
            weight_kg:       parseFloat(s.weight) || 0,
            reps_completed:  parseInt(s.reps) || 0,
            set_type:        'working',
          })),
        })).filter(e => e.sets.length > 0),
      });
    } catch (err) {
      console.warn('[ActiveWorkout] saveSession sync error:', err);
      // fallback handled or saved in local sqlite in future
    }

    router.replace('/(tabs)/plan');
  };

  // ══════════════════════════════════════════════════════════════════════════════
  // RENDER: LOADING
  // ══════════════════════════════════════════════════════════════════════════════

  if (phase === 'loading') {
    return (
      <View style={[g.screen, g.center]}>
        <ActivityIndicator size="large" color="#ADC6FF" />
        <Text style={g.loadingText}>Initialising Workout</Text>
      </View>
    );
  }

  // ══════════════════════════════════════════════════════════════════════════════
  // RENDER: SUMMARY
  // ══════════════════════════════════════════════════════════════════════════════

  if (phase === 'summary') {
    const totalVol = exercises.reduce((acc, e) =>
      acc + e.sets.filter(s => s.isCompleted).reduce((a, s) =>
        a + (parseFloat(s.weight) || 0) * (parseInt(s.reps) || 0), 0), 0
    );
    const doneSetsCount = exercises.reduce((a, e) => a + e.sets.filter(s => s.isCompleted).length, 0);
    const doneExCount   = exercises.filter(e => e.sets.some(s => s.isCompleted)).length;

    return (
      <View style={[g.screen, { paddingTop: insets.top }]}>
        <LinearGradient colors={['#070F07', '#0D0D0D', '#0D0D0D']} style={StyleSheet.absoluteFill} />

        <ScrollView
          contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: insets.bottom + 40 }}
          showsVerticalScrollIndicator={false}
        >
          {/* Header */}
          <View style={sum.header}>
            <View style={sum.badge}>
              <Text style={sum.badgeText}>SESSION COMPLETE</Text>
            </View>
            <Text style={sum.headline}>{routineName || 'Workout'}</Text>
            <Text style={sum.subline}>{new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}</Text>
          </View>

          {/* Stats row */}
          <View style={sum.statsRow}>
            <View style={[sum.statBox, { borderColor: 'rgba(173,198,255,0.15)' }]}>
              <Text style={sum.statNum}>{fmtTime(elapsed)}</Text>
              <Text style={sum.statLabel}>DURATION</Text>
            </View>
            <View style={[sum.statBox, { borderColor: 'rgba(16,185,129,0.2)' }]}>
              <Text style={[sum.statNum, { color: '#10B981' }]}>{doneSetsCount}</Text>
              <Text style={sum.statLabel}>SETS LOGGED</Text>
            </View>
            <View style={[sum.statBox, { borderColor: 'rgba(173,198,255,0.15)' }]}>
              <Text style={sum.statNum}>{Math.round(totalVol).toLocaleString()}</Text>
              <Text style={sum.statLabel}>VOL (kg)</Text>
            </View>
          </View>

          {/* Divider */}
          <View style={sum.divider}>
            <Text style={sum.dividerLabel}>EXERCISE BREAKDOWN</Text>
          </View>

          {/* Exercise breakdown */}
          {exercises.map((e, i) => {
            const done = e.sets.filter(s => s.isCompleted);
            const best = done.reduce((b, s) => {
              const vol = (parseFloat(s.weight) || 0) * (parseInt(s.reps) || 0);
              return vol > b ? vol : b;
            }, 0);
            const bestSet = done.find(s => (parseFloat(s.weight) || 0) * (parseInt(s.reps) || 0) === best);

            return (
              <View key={`${e.id}-${i}`} style={sum.exRow}>
                {/* Left accent */}
                <LinearGradient colors={muscleAccent(e.muscleGroup)} style={sum.exAccent} />
                <View style={{ flex: 1 }}>
                  <Text style={sum.exName}>{e.name}</Text>
                  {e.muscleGroup ? (
                    <Text style={sum.exMuscle}>{e.muscleGroup.toUpperCase()}</Text>
                  ) : null}
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={sum.exSets}>{done.length} / {e.targetSets} sets</Text>
                  {bestSet && (
                    <Text style={sum.exBest}>{bestSet.weight}kg × {bestSet.reps}</Text>
                  )}
                </View>
              </View>
            );
          })}

          {/* Save button */}
          <TouchableOpacity style={sum.saveBtn} onPress={saveSession} activeOpacity={0.88}>
            <LinearGradient
              colors={['#ADC6FF', '#7C9FE4']}
              start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
              style={sum.saveBtnInner}
            >
              <MaterialIcons name="check" size={18} color="#001A45" />
              <Text style={sum.saveBtnText}>SAVE SESSION</Text>
            </LinearGradient>
          </TouchableOpacity>
        </ScrollView>
      </View>
    );
  }

  // ══════════════════════════════════════════════════════════════════════════════
  // RENDER: REST
  // ══════════════════════════════════════════════════════════════════════════════

  if (phase === 'rest') {
    const nextEx = restAfterAction === 'next-exercise' ? exercises[exIdx + 1] : null;

    return (
      <View style={[g.screen, { paddingTop: insets.top }]}>
        <LinearGradient colors={['#07120D', '#0D0D0D']} style={StyleSheet.absoluteFill} />

        {/* Header bar */}
        <View style={g.topBar}>
          <TouchableOpacity onPress={handleQuit} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
            <MaterialIcons name="close" size={24} color="rgba(245,245,245,0.45)" />
          </TouchableOpacity>
          <View style={g.pill}>
            <MaterialIcons name="timer" size={14} color="#ADC6FF" />
            <Text style={g.pillText}>{fmtTime(elapsed)}</Text>
          </View>
        </View>

        <View style={rst.body}>
          {/* Label */}
          <Text style={rst.heading}>REST</Text>
          <Text style={rst.sub}>
            {restAfterAction === 'next-set'
              ? `Set ${setIdx + 2} of ${ex.sets.length} — ${ex.name}`
              : 'Prepare for next exercise'}
          </Text>

          {/* Ring */}
          <View style={{ marginVertical: 28 }}>
            <RestRing totalSeconds={restTotal} remaining={restLeft} />
          </View>

          {/* Next exercise preview */}
          {nextEx && (
            <View style={rst.nextCard}>
              <Text style={rst.nextLabel}>NEXT UP</Text>
              <Text style={rst.nextName}>{nextEx.name}</Text>
              {nextEx.muscleGroup ? (
                <Text style={rst.nextMuscle}>{nextEx.muscleGroup.toUpperCase()}</Text>
              ) : null}
              <View style={rst.nextMeta}>
                <Text style={rst.nextMetaText}>{nextEx.targetSets} sets</Text>
                <View style={rst.dot} />
                <Text style={rst.nextMetaText}>{nextEx.targetReps} reps</Text>
                {nextEx.equipment.length > 0 && (
                  <>
                    <View style={rst.dot} />
                    <Text style={rst.nextMetaText}>{nextEx.equipment[0]}</Text>
                  </>
                )}
              </View>
            </View>
          )}

          {/* Controls */}
          <View style={rst.controls}>
            <TouchableOpacity style={rst.addBtn} onPress={() => addRestTime(15)} activeOpacity={0.75}>
              <Text style={rst.addBtnText}>+ 15 s</Text>
            </TouchableOpacity>
            <TouchableOpacity style={rst.skipBtn} onPress={skipRest} activeOpacity={0.75}>
              <Text style={rst.skipBtnText}>SKIP REST</Text>
              <MaterialIcons name="arrow-forward" size={16} color="#ADC6FF" />
            </TouchableOpacity>
          </View>
        </View>
      </View>
    );
  }

  // ══════════════════════════════════════════════════════════════════════════════
  // RENDER: EXERCISE
  // ══════════════════════════════════════════════════════════════════════════════

  if (!ex) return null;

  const accentColors = muscleAccent(ex.muscleGroup);
  const doneSets     = ex.sets.filter(s => s.isCompleted);
  const formCue      = ex.formCues[formCueIdx] ?? null;

  return (
    <KeyboardAvoidingView
      style={[g.screen, { paddingTop: insets.top }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      {/* Dark gradient shifts with muscle group accent */}
      <LinearGradient
        colors={[accentColors[0] + '22', '#0D0D0D', '#0D0D0D']}
        style={StyleSheet.absoluteFill}
      />

      {/* ── TOP BAR ── */}
      <View style={g.topBar}>
        <TouchableOpacity onPress={handleQuit} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
          <MaterialIcons name="close" size={22} color="rgba(245,245,245,0.45)" />
        </TouchableOpacity>

        <View style={g.pill}>
          <MaterialIcons name="timer" size={13} color="#ADC6FF" />
          <Text style={g.pillText}>{fmtTime(elapsed)}</Text>
        </View>

        {/* Overall progress bar */}
        <View style={g.progressTrack}>
          <Animated.View
            style={[g.progressFill, { width: `${overallProgress * 100}%`, backgroundColor: accentColors[0] }]}
          />
        </View>
      </View>

      {/* ── EXERCISE COUNTER ── */}
      <View style={ex$ .counter}>
        <Text style={ex$ .counterText}>
          {exIdx + 1} / {exercises.length}
        </Text>
        {/* Mini exercise dots */}
        <View style={ex$ .dots}>
          {exercises.map((_, i) => (
            <View
              key={i}
              style={[
                ex$ .dot,
                i === exIdx && ex$ .dotActive,
                i < exIdx && ex$ .dotDone,
              ]}
            />
          ))}
        </View>
      </View>

      <ScrollView
        contentContainerStyle={{ paddingBottom: 8 }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* ── EXERCISE IDENTITY CARD ── */}
        <Animated.View style={{ opacity: fadeAnim, transform: [{ translateY: slideAnim }] }}>
          <View style={ex$ .card}>
            {/* Accent bar */}
            <LinearGradient
              colors={accentColors}
              start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
              style={ex$ .accentBar}
            />

            <View style={ex$ .cardInner}>
              {/* Muscle badge */}
              {ex.muscleGroup ? (
                <View style={[ex$ .muscleBadge, { borderColor: accentColors[0] + '60' }]}>
                  <Text style={[ex$ .muscleBadgeText, { color: accentColors[0] }]}>
                    {ex.muscleGroup.toUpperCase()}
                  </Text>
                </View>
              ) : null}

              {/* Name — the centrepiece */}
              <Text style={ex$ .exName}>{ex.name}</Text>

              {/* Equipment */}
              {ex.equipment.length > 0 && (
                <View style={ex$ .equipRow}>
                  <MaterialIcons name="fitness-center" size={13} color="rgba(245,245,245,0.35)" />
                  <Text style={ex$ .equipText}>{ex.equipment.join(', ')}</Text>
                </View>
              )}

              {/* Form cue ticker */}
              {formCue ? (
                <View style={ex$ .formCueBox}>
                  <View style={ex$ .formCueDot} />
                  <Text style={ex$ .formCueText} numberOfLines={3}>{formCue}</Text>
                </View>
              ) : null}

              {/* Set dots */}
              <View style={ex$ .setDotsRow}>
                {ex.sets.map((s, i) => (
                  <SetDot
                    key={s.id}
                    state={s.isCompleted ? 'done' : i === setIdx ? 'active' : 'pending'}
                  />
                ))}
                <Text style={ex$ .setStatus}>
                  {doneSets.length === ex.targetSets
                    ? 'ALL SETS DONE'
                    : `SET ${setIdx + 1} OF ${ex.targetSets}`}
                </Text>
              </View>

              {/* Targets row */}
              <View style={ex$ .targets}>
                <View style={ex$ .targetItem}>
                  <Text style={ex$ .targetVal}>{ex.targetReps}</Text>
                  <Text style={ex$ .targetLabel}>TARGET REPS</Text>
                </View>
                <View style={ex$ .targetDivider} />
                <View style={ex$ .targetItem}>
                  <Text style={ex$ .targetVal}>{ex.targetWeight || '—'}</Text>
                  <Text style={ex$ .targetLabel}>LAST KG</Text>
                </View>
                <View style={ex$ .targetDivider} />
                <View style={ex$ .targetItem}>
                  <Text style={ex$ .targetVal}>{ex.restSeconds}s</Text>
                  <Text style={ex$ .targetLabel}>REST</Text>
                </View>
              </View>
            </View>
          </View>
        </Animated.View>

        {/* ── SET INPUT CARD ── */}
        <View style={inp.card}>
          <Text style={inp.title}>LOG SET {setIdx + 1}</Text>

          <View style={inp.row}>
            {/* Weight */}
            <View style={inp.group}>
              <Text style={inp.label}>WEIGHT</Text>
              <TextInput
                style={[inp.field, currentSet?.isCompleted && inp.fieldDone]}
                keyboardType="numeric"
                placeholder="0"
                placeholderTextColor="rgba(245,245,245,0.18)"
                value={currentSet?.weight || ''}
                onChangeText={v => updateSet('weight', v)}
                editable={!currentSet?.isCompleted}
              />
              <Text style={inp.unit}>kg</Text>
            </View>

            <Text style={inp.times}>×</Text>

            {/* Reps */}
            <View style={inp.group}>
              <Text style={inp.label}>REPS</Text>
              <TextInput
                style={[inp.field, currentSet?.isCompleted && inp.fieldDone]}
                keyboardType="numeric"
                placeholder="0"
                placeholderTextColor="rgba(245,245,245,0.18)"
                value={currentSet?.reps || ''}
                onChangeText={v => updateSet('reps', v)}
                editable={!currentSet?.isCompleted}
              />
              <Text style={inp.unit}>reps</Text>
            </View>
          </View>

          {/* Completed-set log */}
          {doneSets.length > 0 && (
            <View style={inp.log}>
              {doneSets.map((ls, i) => (
                <View key={ls.id} style={inp.logRow}>
                  <MaterialIcons name="check-circle" size={13} color="#10B981" />
                  <Text style={inp.logText}>
                    Set {i + 1} — {ls.weight || '0'} kg × {ls.reps || '0'} reps
                  </Text>
                </View>
              ))}
            </View>
          )}
        </View>
      </ScrollView>

      {/* ── CTA BAR ── */}
      <View style={[cta.bar, { paddingBottom: insets.bottom + 12 }]}>
        {currentSet?.isCompleted ? (
          <View style={cta.restingMsg}>
            <MaterialIcons name="check-circle" size={18} color="#10B981" />
            <Text style={cta.restingText}>Set recorded — rest timer started</Text>
          </View>
        ) : (
          <TouchableOpacity style={cta.btn} onPress={completeSet} activeOpacity={0.85}>
            <LinearGradient
              colors={accentColors}
              start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
              style={cta.btnInner}
            >
              <MaterialIcons name="check" size={20} color="#fff" />
              <Text style={cta.btnText}>MARK SET {setIdx + 1} DONE</Text>
            </LinearGradient>
          </TouchableOpacity>
        )}
      </View>
    </KeyboardAvoidingView>
  );
}

// ── Global styles ──────────────────────────────────────────────────────────────

const g = StyleSheet.create({
  screen:      { flex: 1, backgroundColor: '#0D0D0D' },
  center:      { alignItems: 'center', justifyContent: 'center' },
  loadingText: { fontFamily: 'JetBrainsMono', fontSize: 12, color: 'rgba(245,245,245,0.35)', marginTop: 14, letterSpacing: 1.5 },
  topBar: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 20, paddingVertical: 12, gap: 12,
  },
  pill: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    backgroundColor: 'rgba(173,198,255,0.08)',
    paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20,
  },
  pillText: { fontFamily: 'JetBrainsMono', fontSize: 13, color: '#ADC6FF' },
  progressTrack: {
    flex: 1, height: 3, backgroundColor: 'rgba(245,245,245,0.07)', borderRadius: 2, overflow: 'hidden',
  },
  progressFill: { height: '100%', borderRadius: 2 },
});

// Exercise card
const ex$ = StyleSheet.create({
  counter: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 20, marginBottom: 12 },
  counterText: { fontFamily: 'JetBrainsMono', fontSize: 10, color: 'rgba(245,245,245,0.3)', letterSpacing: 2 },
  dots: { flexDirection: 'row', gap: 5, alignItems: 'center' },
  dot: { width: 5, height: 5, borderRadius: 3, backgroundColor: 'rgba(245,245,245,0.12)' },
  dotActive: { width: 14, backgroundColor: '#ADC6FF' },
  dotDone: { backgroundColor: '#10B981' },

  card: {
    marginHorizontal: 16, marginBottom: 14,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.035)',
    borderWidth: 0.5, borderColor: 'rgba(245,245,245,0.08)',
    overflow: 'hidden',
  },
  accentBar: { height: 3, width: '100%' },
  cardInner: { padding: 20 },

  muscleBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 10, paddingVertical: 4,
    borderRadius: 6, borderWidth: 0.5,
    backgroundColor: 'rgba(0,0,0,0.25)',
    marginBottom: 10,
  },
  muscleBadgeText: { fontFamily: 'JetBrainsMono', fontSize: 9, letterSpacing: 1.5 },

  exName: {
    fontFamily: 'BarlowBold', fontSize: 30, color: '#F5F5F5',
    letterSpacing: -0.8, lineHeight: 34, marginBottom: 8,
  },
  equipRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 14 },
  equipText: { fontFamily: 'JetBrainsMono', fontSize: 10, color: 'rgba(245,245,245,0.35)', letterSpacing: 0.5 },

  formCueBox: {
    flexDirection: 'row', alignItems: 'flex-start', gap: 10,
    backgroundColor: 'rgba(245,245,245,0.04)',
    borderRadius: 10, padding: 12,
    marginBottom: 16,
    borderWidth: 0.5, borderColor: 'rgba(245,245,245,0.06)',
  },
  formCueDot: {
    width: 6, height: 6, borderRadius: 3,
    backgroundColor: '#ADC6FF', marginTop: 5, flexShrink: 0,
  },
  formCueText: {
    fontFamily: 'InterRegular', fontSize: 13,
    color: 'rgba(245,245,245,0.55)', lineHeight: 19, flex: 1,
  },

  setDotsRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 16 },
  setStatus: { fontFamily: 'JetBrainsMono', fontSize: 9, color: 'rgba(245,245,245,0.35)', letterSpacing: 1.5, marginLeft: 4 },

  targets: {
    flexDirection: 'row',
    borderTopWidth: 0.5, borderTopColor: 'rgba(245,245,245,0.06)',
    paddingTop: 14,
  },
  targetItem: { flex: 1, alignItems: 'center' },
  targetVal: { fontFamily: 'BarlowBold', fontSize: 22, color: '#F5F5F5', letterSpacing: -0.5 },
  targetLabel: { fontFamily: 'JetBrainsMono', fontSize: 8, color: 'rgba(245,245,245,0.28)', letterSpacing: 1, marginTop: 3 },
  targetDivider: { width: 0.5, backgroundColor: 'rgba(245,245,245,0.06)', marginVertical: 4 },
});

// Set input
const inp = StyleSheet.create({
  card: {
    marginHorizontal: 16, marginBottom: 12,
    padding: 20, borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderWidth: 0.5, borderColor: 'rgba(245,245,245,0.06)',
  },
  title: { fontFamily: 'JetBrainsMono', fontSize: 10, color: '#ADC6FF', letterSpacing: 2, marginBottom: 18 },
  row: { flexDirection: 'row', alignItems: 'flex-end', gap: 12, marginBottom: 4 },
  group: { flex: 1, alignItems: 'center' },
  label: { fontFamily: 'JetBrainsMono', fontSize: 8, color: 'rgba(245,245,245,0.3)', letterSpacing: 1.5, marginBottom: 8 },
  field: {
    width: '100%', height: 80,
    backgroundColor: 'rgba(245,245,245,0.06)',
    borderRadius: 14, borderWidth: 0.5, borderColor: 'rgba(245,245,245,0.1)',
    color: '#F5F5F5', fontFamily: 'BarlowBold', fontSize: 40,
    textAlign: 'center',
  },
  fieldDone: {
    backgroundColor: 'rgba(16,185,129,0.07)',
    borderColor: 'rgba(16,185,129,0.2)',
    color: 'rgba(245,245,245,0.5)',
  },
  unit: { fontFamily: 'JetBrainsMono', fontSize: 9, color: 'rgba(245,245,245,0.3)', letterSpacing: 1, marginTop: 6 },
  times: { fontFamily: 'BarlowBold', fontSize: 26, color: 'rgba(245,245,245,0.25)', paddingBottom: 26 },

  log: { marginTop: 14, gap: 6, borderTopWidth: 0.5, borderTopColor: 'rgba(245,245,245,0.05)', paddingTop: 14 },
  logRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  logText: { fontFamily: 'JetBrainsMono', fontSize: 12, color: 'rgba(245,245,245,0.4)' },
});

// CTA bar
const cta = StyleSheet.create({
  bar: { paddingHorizontal: 16, paddingTop: 8 },
  btn: { borderRadius: 16, overflow: 'hidden' },
  btnInner: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 10, paddingVertical: 18,
  },
  btnText: { fontFamily: 'BarlowBold', fontSize: 15, color: '#fff', letterSpacing: 0.8 },
  restingMsg: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 10, paddingVertical: 18, borderRadius: 16,
    backgroundColor: 'rgba(16,185,129,0.07)',
    borderWidth: 0.5, borderColor: 'rgba(16,185,129,0.2)',
  },
  restingText: { fontFamily: 'JetBrainsMono', fontSize: 12, color: '#10B981', letterSpacing: 0.5 },
});

// Rest screen
const rst = StyleSheet.create({
  body: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24 },
  heading: { fontFamily: 'BarlowBold', fontSize: 12, color: 'rgba(245,245,245,0.35)', letterSpacing: 4, marginBottom: 4 },
  sub: { fontFamily: 'InterRegular', fontSize: 14, color: 'rgba(245,245,245,0.5)', textAlign: 'center' },
  nextCard: {
    width: '100%', backgroundColor: 'rgba(255,255,255,0.04)',
    borderRadius: 18, padding: 18, marginTop: 10,
    borderWidth: 0.5, borderColor: 'rgba(245,245,245,0.08)',
    alignItems: 'center',
  },
  nextLabel: { fontFamily: 'JetBrainsMono', fontSize: 8, color: 'rgba(245,245,245,0.3)', letterSpacing: 2, marginBottom: 6 },
  nextName: { fontFamily: 'BarlowBold', fontSize: 22, color: '#F5F5F5', textAlign: 'center', letterSpacing: -0.4 },
  nextMuscle: { fontFamily: 'JetBrainsMono', fontSize: 9, color: 'rgba(173,198,255,0.55)', marginTop: 4, letterSpacing: 1.5 },
  nextMeta: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10 },
  nextMetaText: { fontFamily: 'JetBrainsMono', fontSize: 11, color: 'rgba(245,245,245,0.4)' },
  dot: { width: 3, height: 3, borderRadius: 1.5, backgroundColor: 'rgba(245,245,245,0.2)' },
  controls: { flexDirection: 'row', gap: 12, marginTop: 28, alignItems: 'center' },
  addBtn: {
    paddingHorizontal: 22, paddingVertical: 14, borderRadius: 12,
    backgroundColor: 'rgba(245,245,245,0.05)',
    borderWidth: 0.5, borderColor: 'rgba(245,245,245,0.1)',
  },
  addBtnText: { fontFamily: 'BarlowBold', fontSize: 16, color: 'rgba(245,245,245,0.55)' },
  skipBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    paddingHorizontal: 24, paddingVertical: 14, borderRadius: 12,
    backgroundColor: 'rgba(173,198,255,0.08)',
    borderWidth: 0.5, borderColor: 'rgba(173,198,255,0.2)',
  },
  skipBtnText: { fontFamily: 'BarlowBold', fontSize: 14, color: '#ADC6FF' },
});

// Summary
const sum = StyleSheet.create({
  header: { paddingTop: 32, paddingBottom: 28, alignItems: 'center' },
  badge: {
    backgroundColor: 'rgba(16,185,129,0.12)',
    paddingHorizontal: 14, paddingVertical: 5,
    borderRadius: 6, borderWidth: 0.5, borderColor: 'rgba(16,185,129,0.3)',
    marginBottom: 16,
  },
  badgeText: { fontFamily: 'JetBrainsMono', fontSize: 9, color: '#10B981', letterSpacing: 2 },
  headline: { fontFamily: 'BarlowBold', fontSize: 34, color: '#F5F5F5', letterSpacing: -1, textAlign: 'center', lineHeight: 38 },
  subline: { fontFamily: 'InterRegular', fontSize: 13, color: 'rgba(245,245,245,0.35)', marginTop: 6 },

  statsRow: { flexDirection: 'row', gap: 10, marginBottom: 28 },
  statBox: {
    flex: 1, backgroundColor: 'rgba(255,255,255,0.04)',
    borderRadius: 16, padding: 16, alignItems: 'center',
    borderWidth: 0.5,
  },
  statNum: { fontFamily: 'BarlowBold', fontSize: 26, color: '#F5F5F5', letterSpacing: -0.5 },
  statLabel: { fontFamily: 'JetBrainsMono', fontSize: 8, color: 'rgba(245,245,245,0.28)', letterSpacing: 1.5, marginTop: 4 },

  divider: { borderBottomWidth: 0.5, borderBottomColor: 'rgba(245,245,245,0.06)', paddingBottom: 10, marginBottom: 16 },
  dividerLabel: { fontFamily: 'JetBrainsMono', fontSize: 9, color: 'rgba(245,245,245,0.3)', letterSpacing: 2 },

  exRow: {
    flexDirection: 'row', alignItems: 'center',
    paddingVertical: 14, gap: 14,
    borderBottomWidth: 0.5, borderBottomColor: 'rgba(245,245,245,0.04)',
  },
  exAccent: { width: 3, height: 38, borderRadius: 2 },
  exName: { fontFamily: 'BarlowBold', fontSize: 16, color: '#F5F5F5', letterSpacing: -0.2 },
  exMuscle: { fontFamily: 'JetBrainsMono', fontSize: 9, color: 'rgba(245,245,245,0.3)', letterSpacing: 1, marginTop: 3 },
  exSets: { fontFamily: 'JetBrainsMono', fontSize: 12, color: 'rgba(245,245,245,0.45)' },
  exBest: { fontFamily: 'JetBrainsMono', fontSize: 12, color: '#ADC6FF', marginTop: 3 },

  saveBtn: { marginTop: 36, borderRadius: 16, overflow: 'hidden' },
  saveBtnInner: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 10, paddingVertical: 18,
  },
  saveBtnText: { fontFamily: 'BarlowBold', fontSize: 15, color: '#001A45', letterSpacing: 0.8 },
});
