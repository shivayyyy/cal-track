import React, { useState, useCallback, useEffect, useRef } from 'react';
import {
  StyleSheet,
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  TextInput,
  Platform,
  KeyboardAvoidingView,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { format, addDays, isSameDay } from 'date-fns';
import { useRouter } from 'expo-router';
import Colors from '@/constants/Colors';
import { apiClient } from '@/src/api/client';
import { useAuthStore } from '@/src/store/auth.store';

// ── Types ─────────────────────────────────────────────────────────────────────
interface Program {
  id: string;
  name: string;
  description: string;
  suitableForGoals: string[];
  suitableForLevels: string[];
  daysPerWeek: number;
  splitType?: string;
  routines?: Routine[];
}

interface Routine {
  id: string;
  name: string;
  description?: string;
  exercises?: RoutineExercise[];
}

interface RoutineExercise {
  id: string;
  exerciseId: string;
  targetSets: number;
  targetReps?: number;
  targetWeightKg?: number;
  restSec: number;
  exercise?: { name: string; musclesPrimary?: string[] };
}

// Editable version of RoutineExercise for customisation
interface EditableExercise {
  key: string; // unique stable key for DraggableFlatList
  id: string;
  exerciseId: string;
  name: string;
  muscle: string;
  sets: string;
  reps: string;
  weightKg: string;
  restSec: string;
}

// ── Goal Config ───────────────────────────────────────────────────────────────
const GOALS: {
  key: string;
  label: string;
  icon: keyof typeof MaterialIcons.glyphMap;
  description: string;
  gradient: [string, string];
  accent: string;
}[] = [
  {
    key: 'strength',
    label: 'Strength',
    icon: 'fitness-center',
    description: 'Build raw power with low reps and heavy weights',
    gradient: ['#FF6B35', '#FF4500'],
    accent: '#FF6B35',
  },
  {
    key: 'hypertrophy',
    label: 'Hypertrophy',
    icon: 'accessibility-new',
    description: 'Maximize muscle size with moderate reps and volume',
    gradient: ['#7C3AED', '#5B21B6'],
    accent: '#7C3AED',
  },
  {
    key: 'fat_loss',
    label: 'Fat Loss',
    icon: 'local-fire-department',
    description: 'High-density circuits for maximum calorie burn',
    gradient: ['#10B981', '#059669'],
    accent: '#10B981',
  },
  {
    key: 'general_fitness',
    label: 'General Fitness',
    icon: 'directions-run',
    description: 'Balanced training for overall health and performance',
    gradient: ['#3B82F6', '#1D4ED8'],
    accent: '#3B82F6',
  },
];

const LEVEL_LABELS: Record<string, string> = {
  beginner: 'Beginner',
  intermediate: 'Intermediate',
  advanced: 'Advanced',
};

// Format an exerciseId (e.g. "Barbell_Bench_Press_-_Medium_Grip") into display name
function formatExerciseId(id: string): string {
  return id.replace(/_/g, ' ').replace(/-\s*-\s*/g, '— ');
}

function resolveExerciseName(ex: RoutineExercise): string {
  if (ex.exercise?.name) return ex.exercise.name;
  return formatExerciseId(ex.exerciseId);
}

function toEditable(ex: RoutineExercise, idx: number): EditableExercise {
  return {
    key: `${ex.id ?? ex.exerciseId}-${idx}`,
    id: ex.id,
    exerciseId: ex.exerciseId,
    name: resolveExerciseName(ex),
    muscle: (ex.exercise?.musclesPrimary ?? []).slice(0, 2).join(', '),
    sets: String(ex.targetSets ?? 3),
    reps: String(ex.targetReps ?? 8),
    weightKg: String(ex.targetWeightKg ?? 0),
    restSec: String(ex.restSec ?? 90),
  };
}

// ── Sub-Components ────────────────────────────────────────────────────────────

function GoalCard({
  goal,
  onPress,
}: {
  goal: (typeof GOALS)[0];
  onPress: () => void;
}) {
  return (
    <TouchableOpacity activeOpacity={0.85} onPress={onPress} style={styles.goalCardWrapper}>
      <LinearGradient
        colors={goal.gradient}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.goalCard}
      >
        <View style={styles.goalIconContainer}>
          <MaterialIcons name={goal.icon} size={36} color="#fff" />
        </View>
        <Text style={styles.goalLabel}>{goal.label}</Text>
        <Text style={styles.goalDesc}>{goal.description}</Text>
        <View style={styles.goalArrow}>
          <MaterialIcons name="arrow-forward" size={18} color="rgba(255,255,255,0.8)" />
        </View>
      </LinearGradient>
    </TouchableOpacity>
  );
}

function ProgramCard({
  program,
  accent,
  onPress,
}: {
  program: Program;
  accent: string;
  onPress: () => void;
}) {
  const levelLabels = (program.suitableForLevels ?? [])
    .map((l) => LEVEL_LABELS[l] ?? l)
    .join(' / ');

  return (
    <TouchableOpacity activeOpacity={0.85} onPress={onPress} style={styles.programCard}>
      <View style={[styles.programAccent, { backgroundColor: accent }]} />
      <View style={styles.programContent}>
        <Text style={styles.programName}>{String(program.name)}</Text>
        <Text style={styles.programDesc} numberOfLines={2}>
          {String(program.description ?? '')}
        </Text>
        <View style={styles.programMeta}>
          <View style={styles.metaBadge}>
            <MaterialIcons name="date-range" size={12} color={accent} />
            <Text style={[styles.metaBadgeText, { color: accent }]}>
              {String(program.daysPerWeek ?? 0)}×/week
            </Text>
          </View>
          <View style={styles.metaBadge}>
            <MaterialIcons name="person" size={12} color={accent} />
            <Text style={[styles.metaBadgeText, { color: accent }]}>{levelLabels}</Text>
          </View>
        </View>
      </View>
      <MaterialIcons name="chevron-right" size={24} color="rgba(255,255,255,0.3)" />
    </TouchableOpacity>
  );
}

// Numeric stepper with label
function Stepper({
  label,
  value,
  onChange,
  step = 1,
  min = 0,
  suffix,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  step?: number;
  min?: number;
  suffix?: string;
}) {
  const num = parseFloat(value) || 0;
  return (
    <View style={styles.stepperCol}>
      <Text style={styles.stepperLabel}>{label}</Text>
      <View style={styles.stepperRow}>
        <TouchableOpacity
          style={styles.stepperBtn}
          onPress={() => onChange(String(Math.max(min, num - step)))}
        >
          <MaterialIcons name="remove" size={14} color="rgba(255,255,255,0.7)" />
        </TouchableOpacity>
        <TextInput
          style={styles.stepperInput}
          value={value}
          onChangeText={onChange}
          keyboardType="numeric"
          selectTextOnFocus
          maxLength={5}
        />
        <TouchableOpacity
          style={styles.stepperBtn}
          onPress={() => onChange(String(num + step))}
        >
          <MaterialIcons name="add" size={14} color="rgba(255,255,255,0.7)" />
        </TouchableOpacity>
      </View>
      {suffix ? <Text style={styles.stepperSuffix}>{suffix}</Text> : null}
    </View>
  );
}

function EditableExRow({
  item,
  index,
  total,
  accent,
  onChange,
  onRemove,
  onMoveUp,
  onMoveDown,
}: {
  item: EditableExercise;
  index: number;
  total: number;
  accent: string;
  onChange: (idx: number, field: keyof EditableExercise, val: string) => void;
  onRemove: (idx: number) => void;
  onMoveUp: (idx: number) => void;
  onMoveDown: (idx: number) => void;
}) {
  return (
    <View style={styles.exCard}>
      {/* Card header */}
      <View style={styles.exCardHeader}>
        <View style={[styles.exIndexBadge, { backgroundColor: accent + '25' }]}>
          <Text style={[styles.exIndexText, { color: accent }]}>{String(index + 1)}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.exName} numberOfLines={1}>
            {item.name.toUpperCase()}
          </Text>
          {item.muscle ? (
            <Text style={styles.exMuscle}>{item.muscle.toUpperCase()}</Text>
          ) : null}
        </View>
        {/* Action buttons */}
        <View style={styles.exActionLayout}>
          <View style={styles.exReorderBtns}>
            <TouchableOpacity
              style={[styles.exReorderBtn, index === 0 && styles.exReorderBtnDisabled]}
              onPress={() => onMoveUp(index)}
              disabled={index === 0}
            >
              <MaterialIcons name="arrow-upward" size={16} color="rgba(255,255,255,0.8)" />
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.exReorderBtn, index === total - 1 && styles.exReorderBtnDisabled]}
              onPress={() => onMoveDown(index)}
              disabled={index === total - 1}
            >
              <MaterialIcons name="arrow-downward" size={16} color="rgba(255,255,255,0.8)" />
            </TouchableOpacity>
          </View>
          <View style={styles.exActionDivider} />
          <TouchableOpacity onPress={() => onRemove(index)} style={styles.exRemoveBtn}>
            <MaterialIcons name="close" size={18} color="rgba(255,255,255,0.6)" />
          </TouchableOpacity>
        </View>
      </View>

      {/* Config grid: SETS / REPS / WEIGHT / REST */}
      <View style={styles.exConfigRow}>
        <Stepper label="SETS" value={item.sets} min={1} onChange={(v) => onChange(index, 'sets', v)} />
        <View style={styles.exConfigDivider} />
        <Stepper label="REPS" value={item.reps} min={1} onChange={(v) => onChange(index, 'reps', v)} />
        <View style={styles.exConfigDivider} />
        <Stepper label="WEIGHT" value={item.weightKg} step={2.5} suffix="kg" onChange={(v) => onChange(index, 'weightKg', v)} />
        <View style={styles.exConfigDivider} />
        <Stepper label="REST" value={item.restSec} step={15} suffix="s" onChange={(v) => onChange(index, 'restSec', v)} />
      </View>
    </View>
  );
}

const RoutinePanel = React.memo(function RoutinePanel({
  routine,
  accent,
  cloning,
  enrolling,
  onUse,
  onUpdate,
}: {
  routine: Routine;
  accent: string;
  cloning: string | null;
  enrolling: boolean;
  onUse: (routine: Routine, exercises: EditableExercise[]) => void;
  onUpdate: (id: string, name: string, exercises: EditableExercise[]) => void;
}) {
  const [expanded, setExpanded] = useState(true);
  const [customName, setCustomName] = useState(routine.name);
  const [isEditing, setIsEditing] = useState(false);
  const inputRef = useRef<TextInput>(null);
  const [exercises, setExercises] = useState<EditableExercise[]>(() =>
    (routine.exercises ?? []).map((e, i) => toEditable(e, i))
  );

  const startEditing = () => {
    setIsEditing(true);
    setTimeout(() => inputRef.current?.focus(), 50);
  };

  // Sync state to parent whenever local state changes
  useEffect(() => {
    onUpdate(routine.id, customName, exercises);
  }, [customName, exercises, onUpdate, routine.id]);

  const handleChange = useCallback(
    (idx: number, field: keyof EditableExercise, val: string) => {
      setExercises((prev) => {
        const next = [...prev];
        next[idx] = { ...next[idx], [field]: val };
        return next;
      });
    },
    []
  );

  const handleRemove = useCallback((idx: number) => {
    setExercises((prev) => prev.filter((_, i) => i !== idx));
  }, []);

  const handleMoveUp = useCallback((idx: number) => {
    if (idx === 0) return;
    setExercises((prev) => {
      const next = [...prev];
      [next[idx - 1], next[idx]] = [next[idx], next[idx - 1]];
      return next;
    });
  }, []);

  const handleMoveDown = useCallback((idx: number) => {
    setExercises((prev) => {
      if (idx >= prev.length - 1) return prev;
      const next = [...prev];
      [next[idx], next[idx + 1]] = [next[idx + 1], next[idx]];
      return next;
    });
  }, []);

  const isCloning = cloning === routine.id;

  return (
    <View style={styles.routinePanel}>
      {/* Routine header: tap chevron to expand, tap pencil to edit name */}
      <View style={styles.routinePanelHeader}>
        <View style={[styles.routineAccentBar, { backgroundColor: accent }]} />
        <View style={{ flex: 1 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <TextInput
              ref={inputRef}
              style={[styles.routinePanelNameInput, { flex: 1 }]}
              value={customName}
              onChangeText={setCustomName}
              editable={isEditing}
              onBlur={() => setIsEditing(false)}
              onSubmitEditing={() => setIsEditing(false)}
              placeholder="Day name..."
              placeholderTextColor="rgba(255,255,255,0.2)"
            />
            <TouchableOpacity
              onPress={startEditing}
              style={{ padding: 6 }}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <MaterialIcons
                name="edit"
                size={13}
                color={isEditing ? accent : 'rgba(255,255,255,0.35)'}
              />
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => setExpanded((v) => !v)}
              style={{ padding: 6 }}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <MaterialIcons
                name={expanded ? 'keyboard-arrow-up' : 'keyboard-arrow-down'}
                size={22}
                color="rgba(255,255,255,0.4)"
              />
            </TouchableOpacity>
          </View>
          <Text style={[styles.routinePanelCount, { color: accent }]}>
            {exercises.length} exercise{exercises.length !== 1 ? 's' : ''}
          </Text>
        </View>
      </View>

      {expanded && (
        <View style={styles.routinePanelBody}>
          {/* Hint */}
          <View style={styles.dragHint}>
            <MaterialIcons name="info-outline" size={12} color="rgba(255,255,255,0.3)" />
            <Text style={styles.dragHintText}>
              Use ↑↓ to reorder exercises · Edit sets, reps & weight below
            </Text>
          </View>

          {exercises.length === 0 ? (
            <Text style={styles.noExercises}>No exercises in this routine</Text>
          ) : (
            <View>
              {exercises.map((item, idx) => (
                <EditableExRow
                  key={item.key}
                  item={item}
                  index={idx}
                  total={exercises.length}
                  accent={accent}
                  onChange={handleChange}
                  onRemove={handleRemove}
                  onMoveUp={handleMoveUp}
                  onMoveDown={handleMoveDown}
                />
              ))}
            </View>
          )}

          {/* Use this routine CTA */}
          <TouchableOpacity
            style={[styles.useRoutineBtn, { borderColor: accent }]}
            activeOpacity={0.8}
            disabled={isCloning || enrolling}
            onPress={() => onUse(routine, exercises)}
          >
            {isCloning ? (
              <ActivityIndicator size="small" color={accent} />
            ) : (
              <>
                <MaterialIcons name="add-circle-outline" size={16} color={accent} />
                <Text style={[styles.useRoutineBtnText, { color: accent }]}>
                  Add to My Library
                </Text>
              </>
            )}
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
});

// ── Helpers
function getNextMonday(): Date {
  const d = new Date();
  const day = d.getDay(); // 0=Sun, 1=Mon … 6=Sat
  const daysUntilMonday = day === 0 ? 1 : 8 - day; // always get NEXT Monday
  d.setDate(d.getDate() + daysUntilMonday);
  d.setHours(0, 0, 0, 0);
  return d;
}

// ── Main Screen ───────────────────────────────────────────────────────────────

type ViewState = 'goals' | 'programs' | 'preview';

export default function TemplatePicker() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const theme = Colors.dark;

  const [view, setView] = useState<ViewState>('goals');
  const [selectedGoal, setSelectedGoal] = useState<(typeof GOALS)[0] | null>(null);
  const [programs, setPrograms] = useState<Program[]>([]);
  const [selectedProgram, setSelectedProgram] = useState<Program | null>(null);
  const [loadingPrograms, setLoadingPrograms] = useState(false);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [cloning, setCloning] = useState<string | null>(null);
  const [enrolling, setEnrolling] = useState<boolean>(false);

  // Customization state
  const [customPlanName, setCustomPlanName] = useState('');
  const [isEditingPlan, setIsEditingPlan] = useState(false);
  const planInputRef = useRef<TextInput>(null);
  const [overrides, setOverrides] = useState<Record<string, { name: string; exercises: EditableExercise[] }>>({});
  
  const startEditingPlan = () => {
    setIsEditingPlan(true);
    setTimeout(() => planInputRef.current?.focus(), 50);
  };
  
  // Date & enrollment state
  const [startDate, setStartDate] = useState<Date>(getNextMonday);
  const [showPickerModal, setShowPickerModal] = useState(false);
  const [forceReplace, setForceReplace] = useState(false);
  const [activePlanName, setActivePlanName] = useState<string | null>(null);
  const [showWarningCard, setShowWarningCard] = useState(false);

  const fetchPrograms = useCallback(async (goal: string) => {
    setLoadingPrograms(true);
    try {
      const res = await apiClient.get(`/programs?goal=${goal}`);
      setPrograms(res.data.data ?? []);
    } catch {
      setPrograms([]);
    } finally {
      setLoadingPrograms(false);
    }
  }, []);

  const fetchProgramDetail = useCallback(async (programId: string) => {
    setLoadingPreview(true);
    try {
      const res = await apiClient.get(`/programs/${programId}`);
      const data = res.data.data ?? res.data;
      setSelectedProgram(data);
      setCustomPlanName(data.name);
    } catch (error) {
      console.warn('Failed to fetch program detail', error);
    } finally {
      setLoadingPreview(false);
    }
  }, []);

  const handleGoalSelect = (goal: (typeof GOALS)[0]) => {
    setSelectedGoal(goal);
    setView('programs');
    fetchPrograms(goal.key);
  };

  const handleProgramSelect = (program: Program) => {
    setSelectedProgram(program);
    setView('preview');
    fetchProgramDetail(program.id);
  };

  const handleUseRoutine = async (routine: Routine, exercises: EditableExercise[]) => {
    if (cloning) return;
    setCloning(routine.id);
    try {
      // Find the specific overrides for THIS routine from our master state
      const routineState = overrides[routine.id];
      
      await apiClient.post(`/routines/${routine.id}/duplicate`, {
        customName: routineState?.name,
        customExercises: exercises.map(ex => ({
          id: ex.id,
          sets: ex.sets,
          reps: ex.reps,
          weightKg: ex.weightKg,
          restSec: ex.restSec
        }))
      });

      Alert.alert(
        '✅ Routine Added!',
        `"${routineState?.name || routine.name}" has been added to your routines.`,
        [
          { text: 'Go to My Routines', onPress: () => router.back(), style: 'default' },
          { text: 'Add More', style: 'cancel' },
        ]
      );
    } catch {
      Alert.alert('Error', 'Failed to add routine. Please try again.');
    } finally {
      setCloning(null);
    }
  };

  // Called when user taps 'Enroll & Generate Schedule'
  const handleEnrollPress = async () => {
    if (!selectedProgram) return;

    const checkEnrollment = async (): Promise<{ hasActive: boolean; name?: string }> => {
      try {
        const res = await apiClient.get('/programs/enrollment');
        const active = res.data;
        if (active && active.isActive) {
          return { hasActive: true, name: active.program?.name ?? 'your current plan' };
        }
        return { hasActive: false };
      } catch (err: any) {
        const status = err?.response?.status;
        if (status === 404 || !err?.response) {
          // 404 = no enrollment exists, network = let user try anyway
          return { hasActive: false };
        }
        // 401 / 500 — wait briefly for token refresh then retry once
        await new Promise(r => setTimeout(r, 800));
        try {
          const res = await apiClient.get('/programs/enrollment');
          const active = res.data;
          if (active && active.isActive) {
            return { hasActive: true, name: active.program?.name ?? 'your current plan' };
          }
          return { hasActive: false };
        } catch {
          return { hasActive: false };
        }
      }
    };

    const result = await checkEnrollment();
    if (result.hasActive) {
      setActivePlanName(result.name ?? 'your current plan');
      setShowWarningCard(true);
    } else {
      setForceReplace(false);
      setShowPickerModal(true);
    }
  };

  // Called when user confirms the date and taps 'Activate'
  const handleEnroll = async () => {
    if (!selectedProgram) return;
    try {
      setEnrolling(true);

      // Only include routines that have actual customizations
      const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      const routineOverrides = Object.entries(overrides)
        .filter(([id]) => uuidRegex.test(id))
        .map(([id, data]) => ({
          id,
          customName: data.name || undefined,
          exercises: data.exercises
            .filter(ex => uuidRegex.test(ex.id))
            .map(ex => ({
              id: ex.id,
              targetSets: parseInt(ex.sets, 10) || undefined,
              targetReps: parseInt(ex.reps, 10) || undefined,
              targetWeightKg: parseFloat(ex.weightKg) || undefined,
              restSec: parseInt(ex.restSec, 10) || undefined,
            }))
        }));

      const payload: Record<string, any> = {
        startedAt: format(startDate, 'yyyy-MM-dd'),
        forceReplace,
      };

      // Only add customizations if they differ from defaults
      if (customPlanName && customPlanName !== selectedProgram.name) {
        payload.customProgramName = customPlanName;
      }
      if (routineOverrides.length > 0) {
        payload.overrides = { routines: routineOverrides };
      }

      console.log('[Enroll] payload:', JSON.stringify(payload, null, 2));

      // Use a 60s timeout for enrollment - cloning + scheduling is heavy
      await apiClient.post(`/programs/${selectedProgram.id}/enroll`, payload, {
        timeout: 60000,
      });
      setShowPickerModal(false);

      Alert.alert(
        '🎉 Plan Activated!',
        `"${customPlanName || selectedProgram.name}" starts ${format(startDate, 'EEEE, MMM d')}. Your schedule is being generated.`,
        [{ text: 'View Schedule', onPress: () => router.replace('/(tabs)/plan') }]
      );
    } catch (error: any) {
      console.error('[Enroll] error:', error?.response?.status, JSON.stringify(error?.response?.data));
      let msg = 'Failed to activate plan. Please try again.';
      if (!error?.response) {
        msg = 'Cannot reach the server. Make sure your API is running and you are on the same network.';
      } else {
        msg = error?.response?.data?.message
          ?? error?.response?.data?.error
          ?? msg;
      }
      Alert.alert('Enrollment Error', msg);
    } finally {
      setEnrolling(false);
    }
  };

  const handleRoutineUpdate = useCallback((id: string, name: string, exercises: EditableExercise[]) => {
    setOverrides(prev => ({
      ...prev,
      [id]: { name, exercises }
    }));
  }, []);

  const handleBack = () => {
    if (view === 'preview') {
      setView('programs');
      setSelectedProgram(null);
    } else if (view === 'programs') {
      setView('goals');
      setSelectedGoal(null);
      setPrograms([]);
    } else {
      router.back();
    }
  };

  const accent = selectedGoal?.accent ?? theme.primary;

  // ── Render ─────────────────────────────────────────────────────────────────

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={[styles.container, { paddingTop: insets.top }]}>
        {/* Header */}
        <BlurView intensity={15} tint="dark" style={styles.header}>
          <TouchableOpacity onPress={handleBack} style={styles.backBtn} activeOpacity={0.7}>
            <MaterialIcons name="arrow-back" size={22} color="#fff" />
          </TouchableOpacity>
          {/* Header title - changes based on view */}
          <View style={{ flex: 1, minWidth: 0 }}>
            {view === 'goals' && (
              <>
                <Text style={styles.headerTitle}>Workout Templates</Text>
                <Text style={styles.headerSubtitle}>Choose your training goal</Text>
              </>
            )}
            {view === 'programs' && (
              <>
                <Text style={styles.headerTitle} numberOfLines={1}>
                  {String(selectedGoal?.label ?? '')} Programs
                </Text>
                <Text style={styles.headerSubtitle}>
                  {String(programs.length)} program{programs.length !== 1 ? 's' : ''} available
                </Text>
              </>
            )}
            {view === 'preview' && (
              <View style={{ flexDirection: 'row', alignItems: 'center', minWidth: 0 }}>
                <TextInput
                  ref={planInputRef}
                  style={styles.headerTitleInput}
                  value={customPlanName}
                  onChangeText={setCustomPlanName}
                  editable={isEditingPlan}
                  onBlur={() => setIsEditingPlan(false)}
                  onSubmitEditing={() => setIsEditingPlan(false)}
                  placeholder={selectedProgram?.name ?? 'Plan Name'}
                  placeholderTextColor="rgba(255,255,255,0.45)"
                  numberOfLines={1}
                />
                <TouchableOpacity
                  onPress={startEditingPlan}
                  style={{ padding: 6, marginLeft: 4 }}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <MaterialIcons
                    name="edit"
                    size={15}
                    color={isEditingPlan ? accent : 'rgba(255,255,255,0.4)'}
                  />
                </TouchableOpacity>
              </View>
            )}
          </View>
        </BlurView>

        {/* Breadcrumb */}
        <View style={styles.breadcrumb}>
          {['Goal', 'Program', 'Routines'].map((step, i) => {
            const stepIndex = view === 'goals' ? 0 : view === 'programs' ? 1 : 2;
            const isActive = stepIndex === i;
            const isPast = stepIndex > i;
            return (
              <React.Fragment key={step}>
                <View style={styles.breadcrumbItem}>
                  <View
                    style={[
                      styles.breadcrumbDot,
                      {
                        backgroundColor: isPast
                          ? accent
                          : isActive
                          ? accent
                          : 'rgba(255,255,255,0.2)',
                      },
                    ]}
                  >
                    {isPast ? (
                      <MaterialIcons name="check" size={10} color="#000" />
                    ) : (
                      <Text style={[styles.breadcrumbNum, { color: isActive ? '#000' : '#555' }]}>
                        {String(i + 1)}
                      </Text>
                    )}
                  </View>
                  <Text
                    style={[
                      styles.breadcrumbLabel,
                      { color: isActive || isPast ? '#fff' : '#555' },
                    ]}
                  >
                    {step}
                  </Text>
                </View>
                {i < 2 && (
                  <View
                    style={[
                      styles.breadcrumbLine,
                      { backgroundColor: isPast ? accent : 'rgba(255,255,255,0.15)' },
                    ]}
                  />
                )}
              </React.Fragment>
            );
          })}
        </View>

        {/* Content */}
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          removeClippedSubviews={true}
          decelerationRate="normal"
          overScrollMode="never"
        >
          {/* Goals View */}
          {view === 'goals' && (
            <View>
              <Text style={styles.sectionLabel}>SELECT YOUR GOAL</Text>
              <View style={styles.goalGrid}>
                {GOALS.map((g) => (
                  <GoalCard key={g.key} goal={g} onPress={() => handleGoalSelect(g)} />
                ))}
              </View>
              <View style={styles.tipBox}>
                <MaterialIcons name="lightbulb" size={16} color={theme.primary} />
                <Text style={styles.tipText}>
                  Templates are based on Iron Log's scientific programming. After selecting, you can
                  customize exercises, set weights, and reorder them before adding.
                </Text>
              </View>
            </View>
          )}

          {/* Programs View */}
          {view === 'programs' && (
            <View>
              {loadingPrograms ? (
                <View style={styles.centered}>
                  <ActivityIndicator color={accent} size="large" />
                  <Text style={styles.loadingText}>Loading programs...</Text>
                </View>
              ) : programs.length === 0 ? (
                <View style={styles.centered}>
                  <MaterialIcons name="inbox" size={48} color="#333" />
                  <Text style={styles.emptyText}>No programs found</Text>
                </View>
              ) : (
                <>
                  <Text style={styles.sectionLabel}>
                    {String(selectedGoal?.label ?? '').toUpperCase()} PROGRAMS
                  </Text>
                  {programs.map((p) => (
                    <ProgramCard
                      key={p.id}
                      program={p}
                      accent={accent}
                      onPress={() => handleProgramSelect(p)}
                    />
                  ))}
                </>
              )}
            </View>
          )}

          {/* Preview View */}
          {view === 'preview' && (
            <View>
              {loadingPreview && !selectedProgram?.routines ? (
                <View style={styles.centered}>
                  <ActivityIndicator color={accent} size="large" />
                  <Text style={styles.loadingText}>Loading program details...</Text>
                </View>
              ) : (
                <>
                  {/* Program Info */}
                  <View style={styles.previewInfo}>
                    <Text style={styles.previewDesc}>
                      {String(selectedProgram?.description ?? '')}
                    </Text>
                    <View style={styles.previewBadges}>
                      <View style={[styles.previewBadge, { borderColor: accent }]}>
                        <MaterialIcons name="date-range" size={13} color={accent} />
                        <Text style={[styles.previewBadgeText, { color: accent }]}>
                          {String(selectedProgram?.daysPerWeek ?? '')} days/week
                        </Text>
                      </View>
                      {(selectedProgram?.suitableForLevels ?? []).map((l) => (
                        <View key={l} style={[styles.previewBadge, { borderColor: accent }]}>
                          <MaterialIcons name="person" size={13} color={accent} />
                          <Text style={[styles.previewBadgeText, { color: accent }]}>
                            {String(LEVEL_LABELS[l] ?? l)}
                          </Text>
                        </View>
                      ))}
                    </View>
                  </View>

                  {/* Routine Panels */}
                  <Text style={styles.sectionLabel}>WORKOUT DAYS</Text>

                  {(selectedProgram?.routines ?? []).length === 0 && !loadingPreview && (
                    <Text style={styles.emptyText}>No routines in this program</Text>
                  )}

                  {/* Render routines for the selected program */}
                  {(selectedProgram?.routines ?? []).map((routine) => (
                    <RoutinePanel
                      key={routine.id}
                      routine={routine}
                      accent={accent}
                      cloning={cloning}
                      enrolling={enrolling}
                      onUse={handleUseRoutine}
                      onUpdate={handleRoutineUpdate}
                    />
                  ))}

                  {/* Enroll CTA */}
                  {(selectedProgram?.routines ?? []).length > 0 && (
                    <View style={{ gap: 12, marginTop: 16 }}>
                      <TouchableOpacity
                        style={[styles.enrollBtn, { borderColor: accent }]}
                        activeOpacity={0.85}
                        disabled={enrolling}
                        onPress={handleEnrollPress}
                      >
                        <LinearGradient
                          colors={selectedGoal?.gradient ?? ['#7C3AED', '#5B21B6']}
                          start={{ x: 0, y: 0 }}
                          end={{ x: 1, y: 0 }}
                          style={styles.enrollGradient}
                        >
                          {enrolling ? (
                            <ActivityIndicator size="small" color="#fff" />
                          ) : (
                            <>
                              <MaterialIcons name="event-available" size={20} color="#fff" />
                              <Text style={styles.enrollText}>Enroll & Generate Schedule</Text>
                            </>
                          )}
                        </LinearGradient>
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={styles.libraryBtn}
                        activeOpacity={0.85}
                        onPress={() => {
                          Alert.alert(
                            'Add All Routines',
                            `Add all ${String(selectedProgram?.routines?.length ?? 0)} routines to your library?`,
                            [
                              { text: 'Cancel', style: 'cancel' },
                              { text: 'Add All', onPress: async () => {
                                setEnrolling(true);
                                try {
                                  // Simplified logic to add several routines
                                  for (const r of selectedProgram?.routines ?? []) {
                                    handleUseRoutine(r, overrides[r.id]?.exercises || []);
                                  }
                                } finally {
                                  setEnrolling(false);
                                }
                              }}
                            ]
                          );
                        }}
                      >
                        <MaterialIcons name="library-add" size={18} color="rgba(255,255,255,0.6)" />
                        <Text style={styles.libraryBtnText}>Just Add to Library</Text>
                      </TouchableOpacity>
                    </View>
                  )}

                  <View style={{ height: 40 }} />
                </>
              )}
            </View>
          )}
        </ScrollView>

        {/* ── Active Plan Warning Card ── */}
        {showWarningCard && (
          <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
            <TouchableOpacity
              style={styles.modalOverlay}
              activeOpacity={1}
              onPress={() => setShowWarningCard(false)}
            />
            <View style={styles.pickerModalContent}>
              <View style={styles.warningIconRow}>
                <View style={[styles.warningIconBg, { borderColor: '#FF6B35' }]}>
                  <MaterialIcons name="warning-amber" size={28} color="#FF6B35" />
                </View>
              </View>
              <Text style={styles.warningTitle}>Active Plan Detected</Text>
              <Text style={styles.warningBody}>
                You're currently enrolled in{' '}
                <Text style={{ color: '#FF6B35', fontFamily: 'SpaceGrotesk' }}>
                  "{activePlanName}"
                </Text>
                .{'\n\n'}Starting a new plan will cancel your progress on the current one. This cannot be undone.
              </Text>
              <View style={styles.warningActions}>
                <TouchableOpacity
                  style={styles.warningKeepBtn}
                  activeOpacity={0.8}
                  onPress={() => setShowWarningCard(false)}
                >
                  <Text style={styles.warningKeepText}>Keep Current Plan</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.warningReplaceBtn, { backgroundColor: '#FF6B35' }]}
                  activeOpacity={0.8}
                  onPress={() => {
                    setShowWarningCard(false);
                    setForceReplace(true);
                    setShowPickerModal(true);
                  }}
                >
                  <MaterialIcons name="swap-horiz" size={16} color="#000" />
                  <Text style={styles.warningReplaceText}>Replace & Choose Date</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        )}

        {/* ── Start Date Picker Modal ── */}
        {showPickerModal && (
          <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
            <TouchableOpacity
              style={styles.modalOverlay}
              activeOpacity={1}
              onPress={() => setShowPickerModal(false)}
            />
            <View style={styles.pickerModalContent}>
              {/* Header */}
              <View style={styles.pickerHeader}>
                <View>
                  <Text style={styles.pickerTitle}>Choose Start Date</Text>
                  <Text style={styles.pickerSubtitle}>
                    {forceReplace ? 'Your current plan will be cancelled.' : 'When does this plan begin?'}
                  </Text>
                </View>
                <TouchableOpacity onPress={() => setShowPickerModal(false)}>
                  <MaterialIcons name="close" size={22} color="rgba(255,255,255,0.4)" />
                </TouchableOpacity>
              </View>

              {/* Day Picker: next 14 days */}
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.dateList}
              >
                {Array.from({ length: 14 }, (_, i) => addDays(getNextMonday(), i - (getNextMonday().getDay() === 1 ? 0 : 0))).map((date, i) => {
                  const isSelected = isSameDay(date, startDate);
                  const isMonday = date.getDay() === 1;
                  return (
                    <TouchableOpacity
                      key={i}
                      style={[
                        styles.dateItem,
                        isSelected && { borderColor: accent, backgroundColor: accent + '15' },
                        isMonday && !isSelected && { borderColor: 'rgba(255,255,255,0.2)' },
                      ]}
                      onPress={() => setStartDate(date)}
                    >
                      {isMonday && (
                        <Text style={[styles.dateTag, isSelected && { color: accent }]}>MON</Text>
                      )}
                      <Text style={[styles.dateDay, isSelected && { color: accent }]}>
                        {format(date, 'EEE')}
                      </Text>
                      <Text style={[styles.dateNum, isSelected && { color: accent }]}>
                        {format(date, 'd')}
                      </Text>
                      <Text style={styles.dateMonth}>{format(date, 'MMM')}</Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>

              {/* Confirm Button */}
              <TouchableOpacity
                style={[
                  styles.confirmBtn,
                  { backgroundColor: accent },
                  enrolling && { opacity: 0.7 },
                ]}
                activeOpacity={0.85}
                onPress={handleEnroll}
                disabled={enrolling}
              >
                {enrolling ? (
                  <ActivityIndicator color="#000" />
                ) : (
                  <Text style={styles.confirmBtnText}>
                    {forceReplace ? '⚡ ACTIVATE & REPLACE PLAN' : '⚡ ACTIVATE PLAN'} · {format(startDate, 'EEE, MMM d')}
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        )}

      </View>
    </KeyboardAvoidingView>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
  // ── Header
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.08)',
    gap: 12,
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(255,255,255,0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontFamily: 'SpaceGrotesk',
    fontSize: 18,
    color: '#fff',
    letterSpacing: 0.3,
  },
  headerSubtitle: {
    fontFamily: 'Lexend',
    fontSize: 12,
    color: 'rgba(255,255,255,0.45)',
    marginTop: 2,
  },
  // ── Breadcrumb
  breadcrumb: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 12,
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.06)',
  },
  breadcrumbItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  breadcrumbDot: {
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  breadcrumbNum: {
    fontSize: 10,
    fontFamily: 'InterBold',
  },
  breadcrumbLabel: {
    fontSize: 12,
    fontFamily: 'Lexend',
  },
  breadcrumbLine: {
    flex: 1,
    height: 1,
    marginHorizontal: 8,
  },
  // ── Scroll
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 48,
  },
  sectionLabel: {
    fontFamily: 'BarlowBold',
    fontSize: 11,
    color: 'rgba(255,255,255,0.35)',
    letterSpacing: 2,
    marginBottom: 12,
    marginTop: 8,
  },
  // ── Goals
  goalGrid: {
    gap: 12,
  },
  goalCardWrapper: {
    borderRadius: 16,
    overflow: 'hidden',
  },
  goalCard: {
    padding: 20,
    borderRadius: 16,
    minHeight: 130,
    justifyContent: 'space-between',
  },
  goalIconContainer: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: 'rgba(255,255,255,0.15)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  goalLabel: {
    fontFamily: 'SpaceGrotesk',
    fontSize: 22,
    color: '#fff',
    letterSpacing: 0.5,
  },
  goalDesc: {
    fontFamily: 'Lexend',
    fontSize: 13,
    color: 'rgba(255,255,255,0.75)',
    marginTop: 4,
  },
  goalArrow: {
    position: 'absolute',
    top: 16,
    right: 16,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tipBox: {
    flexDirection: 'row',
    gap: 10,
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderRadius: 12,
    padding: 14,
    marginTop: 20,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  tipText: {
    flex: 1,
    fontFamily: 'Lexend',
    fontSize: 12,
    color: 'rgba(255,255,255,0.5)',
    lineHeight: 18,
  },
  // ── Programs
  programCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderRadius: 14,
    marginBottom: 10,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.07)',
  },
  programAccent: {
    width: 4,
    alignSelf: 'stretch',
    borderTopLeftRadius: 14,
    borderBottomLeftRadius: 14,
  },
  programContent: {
    flex: 1,
    padding: 14,
  },
  programName: {
    fontFamily: 'SpaceGrotesk',
    fontSize: 14,
    color: '#fff',
    marginBottom: 4,
  },
  programDesc: {
    fontFamily: 'Lexend',
    fontSize: 12,
    color: 'rgba(255,255,255,0.5)',
    lineHeight: 17,
    marginBottom: 8,
  },
  programMeta: {
    flexDirection: 'row',
    gap: 8,
    flexWrap: 'wrap',
  },
  metaBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255,255,255,0.05)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 20,
  },
  metaBadgeText: {
    fontFamily: 'InterBold',
    fontSize: 10,
  },
  // ── Preview
  previewInfo: {
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.07)',
  },
  previewDesc: {
    fontFamily: 'Lexend',
    fontSize: 13,
    color: 'rgba(255,255,255,0.65)',
    lineHeight: 20,
    marginBottom: 12,
  },
  previewBadges: {
    flexDirection: 'row',
    gap: 8,
    flexWrap: 'wrap',
  },
  previewBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
    borderWidth: 1,
  },
  previewBadgeText: {
    fontFamily: 'InterBold',
    fontSize: 11,
  },
  // ── Routine Panel
  routinePanel: {
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderRadius: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    overflow: 'hidden',
  },
  routinePanelHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
  },
  routineAccentBar: {
    width: 3,
    height: 40,
    borderRadius: 3,
    marginRight: 12,
  },
  routinePanelName: {
    fontFamily: 'SpaceGrotesk',
    fontSize: 15,
    color: '#fff',
    letterSpacing: 0.2,
  },
  routinePanelSub: {
    fontFamily: 'Lexend',
    fontSize: 11,
    color: 'rgba(255,255,255,0.4)',
    marginTop: 2,
  },
  routinePanelCount: {
    fontFamily: 'InterBold',
    fontSize: 10,
    marginTop: 4,
    letterSpacing: 0.5,
  },
  routinePanelBody: {
    paddingHorizontal: 12,
    paddingBottom: 14,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.06)',
  },
  dragHint: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 10,
  },
  dragHintText: {
    fontFamily: 'Lexend',
    fontSize: 10,
    color: 'rgba(255,255,255,0.3)',
  },
  noExercises: {
    fontFamily: 'Lexend',
    fontSize: 12,
    color: 'rgba(255,255,255,0.3)',
    textAlign: 'center',
    paddingVertical: 16,
  },
  // Use routine button
  useRoutineBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    marginTop: 12,
    backgroundColor: 'rgba(255,255,255,0.03)',
  },
  useRoutineBtnText: {
    fontFamily: 'InterBold',
    fontSize: 12,
    letterSpacing: 0.5,
  },
  // ── Editable Exercise Card
  exCard: {
    backgroundColor: '#141414',
    borderRadius: 14,
    padding: 12,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.07)',
  },
  exCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  exIndexBadge: {
    width: 28,
    height: 28,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  exIndexText: {
    fontFamily: 'BarlowBold',
    fontSize: 14,
  },
  exName: {
    fontFamily: 'BarlowBold',
    fontSize: 13,
    color: '#F5F5F5',
    letterSpacing: 0.2,
  },
  exMuscle: {
    fontFamily: 'JetBrainsMono',
    fontSize: 8,
    color: 'rgba(255,255,255,0.3)',
    letterSpacing: 1,
    marginTop: 2,
  },
  exRemoveBtn: {
    padding: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  exActionLayout: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderRadius: 8,
    paddingHorizontal: 4,
  },
  exActionDivider: {
    width: 1,
    height: 14,
    backgroundColor: 'rgba(255,255,255,0.1)',
    marginHorizontal: 4,
  },
  exReorderBtns: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  exReorderBtn: {
    padding: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  exReorderBtnDisabled: {
    opacity: 0.3,
  },
  // Config row
  exConfigRow: {
    flexDirection: 'row',
    backgroundColor: '#0a0a0a',
    borderRadius: 10,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
  },
  exConfigDivider: {
    width: 1,
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  // Stepper
  stepperCol: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 2,
  },
  stepperLabel: {
    fontFamily: 'JetBrainsMono',
    fontSize: 7,
    color: 'rgba(255,255,255,0.3)',
    letterSpacing: 1,
    marginBottom: 6,
  },
  stepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  stepperBtn: {
    width: 20,
    height: 20,
    borderRadius: 5,
    backgroundColor: 'rgba(255,255,255,0.06)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperInput: {
    fontFamily: 'BarlowBold',
    fontSize: 18,
    color: '#F5F5F5',
    textAlign: 'center',
    width: 36,
    padding: 0,
  },
  stepperSuffix: {
    fontFamily: 'JetBrainsMono',
    fontSize: 7,
    color: 'rgba(255,255,255,0.25)',
    marginTop: 4,
    letterSpacing: 0.5,
  },
  // ── Enroll button
  enrollBtn: {
    borderRadius: 14,
    overflow: 'hidden',
    borderWidth: 1,
  },
  enrollGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 17,
    gap: 10,
  },
  enrollText: {
    fontFamily: 'SpaceGrotesk',
    fontSize: 15,
    color: '#fff',
    letterSpacing: 0.5,
  },
  // Library button
  libraryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  libraryBtnText: {
    fontFamily: 'SpaceGrotesk',
    fontSize: 14,
    color: 'rgba(255,255,255,0.7)',
  },
  // ── Utility
  centered: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
    gap: 12,
  },
  loadingText: {
    fontFamily: 'Lexend',
    fontSize: 13,
    color: 'rgba(255,255,255,0.4)',
  },
  emptyText: {
    fontFamily: 'Lexend',
    fontSize: 14,
    color: 'rgba(255,255,255,0.3)',
    textAlign: 'center',
  },
  // ── Enrollment UI
  headerTitleInput: {
    fontFamily: 'BarlowBold',
    fontSize: 20,
    color: '#fff',
    padding: 0,
    flex: 1,
    minWidth: 0,
  },
  routinePanelNameInput: {
    fontFamily: 'SpaceGrotesk',
    fontSize: 14,
    color: '#fff',
    padding: 0,
    letterSpacing: 0.2,
  },
  modalOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.8)',
  },
  pickerModalContent: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: '#111',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 24,
    paddingBottom: Platform.OS === 'ios' ? 44 : 24,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.08)',
  },
  pickerHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  pickerTitle: {
    fontFamily: 'BarlowBold',
    fontSize: 18,
    color: '#fff',
  },
  pickerSubtitle: {
    fontFamily: 'Lexend',
    fontSize: 12,
    color: 'rgba(255,255,255,0.45)',
    marginTop: 4,
    marginBottom: 20,
  },
  dateList: {
    flexDirection: 'row',
    gap: 10,
    paddingBottom: 4,
    marginBottom: 24,
  },
  dateItem: {
    width: 62,
    paddingVertical: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    minHeight: 88,
  },
  dateTag: {
    fontFamily: 'BarlowBold',
    fontSize: 8,
    color: 'rgba(255,255,255,0.5)',
    letterSpacing: 1,
    marginBottom: 2,
  },
  dateDay: {
    fontFamily: 'JetBrainsMono',
    fontSize: 10,
    color: 'rgba(255,255,255,0.4)',
  },
  dateNum: {
    fontFamily: 'BarlowBold',
    fontSize: 22,
    color: '#fff',
  },
  dateMonth: {
    fontFamily: 'Lexend',
    fontSize: 9,
    color: 'rgba(255,255,255,0.2)',
  },
  confirmBtn: {
    paddingVertical: 17,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmBtnText: {
    fontFamily: 'BarlowBold',
    fontSize: 13,
    color: '#000',
    letterSpacing: 1,
  },
  // ── Warning Card
  warningIconRow: {
    alignItems: 'center',
    marginBottom: 20,
  },
  warningIconBg: {
    width: 64,
    height: 64,
    borderRadius: 32,
    borderWidth: 1.5,
    backgroundColor: 'rgba(255,107,53,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  warningTitle: {
    fontFamily: 'BarlowBold',
    fontSize: 22,
    color: '#fff',
    textAlign: 'center',
    marginBottom: 14,
    letterSpacing: 0.3,
  },
  warningBody: {
    fontFamily: 'Lexend',
    fontSize: 14,
    color: 'rgba(255,255,255,0.6)',
    lineHeight: 22,
    textAlign: 'center',
    marginBottom: 28,
  },
  warningActions: {
    gap: 10,
  },
  warningKeepBtn: {
    paddingVertical: 16,
    borderRadius: 14,
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.07)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  warningKeepText: {
    fontFamily: 'SpaceGrotesk',
    fontSize: 14,
    color: 'rgba(255,255,255,0.7)',
  },
  warningReplaceBtn: {
    paddingVertical: 16,
    borderRadius: 14,
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8,
  },
  warningReplaceText: {
    fontFamily: 'BarlowBold',
    fontSize: 14,
    color: '#000',
    letterSpacing: 0.5,
  },
});

