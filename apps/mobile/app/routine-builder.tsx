import React, { useState, useCallback, useEffect, useRef } from 'react';
import {
  StyleSheet,
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Animated,
  Platform,
  Dimensions,
  Alert,
  ActivityIndicator,
  Modal,
  KeyboardAvoidingView,
  FlatList,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { BlurView } from 'expo-blur';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { apiClient } from '@/src/api/client';

const { width, height } = Dimensions.get('window');

// ── Types ──────────────────────────────────────────────────────────────────────

interface Exercise {
  n: string;
  s: number;
  r: string;
  rest: string;
  m: 'compound' | 'isolation';
  muscle: string;
  note: string;
}

interface MusclePair {
  id: string;
  name: string;
  badge: string;
  muscles: string[];
  goal: string;
  why: string;
  sets_total: number;
  duration: string;
  sciNote?: string;
  exercises: Exercise[];
}

// ── DB Exercise → local Exercise converter ─────────────────────────────────────

interface DbExercise {
  id: string;
  name: string;
  musclesPrimary: string[];
  movementPattern?: string;
  equipmentRequired?: string[];
  description?: string;
}

function dbExToLocal(db: DbExercise, currentEx: Exercise): Exercise {
  const compoundPatterns = ['squat', 'hinge', 'push', 'pull', 'carry', 'lunge', 'press', 'row', 'deadlift'];
  const isCompound = db.movementPattern
    ? compoundPatterns.some(p => db.movementPattern!.toLowerCase().includes(p))
    : currentEx.m === 'compound';

  return {
    n: db.name,
    s: currentEx.s,
    r: currentEx.r,
    rest: currentEx.rest,
    m: isCompound ? 'compound' : 'isolation',
    muscle: db.musclesPrimary?.[0] ?? currentEx.muscle,
    note: db.description ?? '',
  };
}

// ── Replace Exercise Modal (API-powered) ───────────────────────────────────────

function ReplaceModal({
  visible,
  exercise,
  onReplace,
  onClose,
}: {
  visible: boolean;
  exercise: Exercise | null;
  onReplace: (replacement: Exercise) => void;
  onClose: () => void;
}) {
  const insets = useSafeAreaInsets();
  const [searchQuery, setSearchQuery] = useState('');
  const [results, setResults] = useState<DbExercise[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Unified load/search effect
  useEffect(() => {
    if (!visible || !exercise) return;

    const query = searchQuery.trim();

    const fetchExercises = async () => {
      setLoading(true);
      setError(null);
      try {
        let res;
        if (query) {
          // User is searching
          res = await apiClient.get('/exercises/search', { params: { q: query } });
        } else {
          // Initial pre-load by muscle
          const muscle = exercise.muscle.split(',')[0].trim().toLowerCase();
          res = await apiClient.get('/exercises', { params: { muscle, limit: '30' } });
        }

        const data = res.data?.data ?? res.data ?? [];
        setResults(Array.isArray(data) ? data : []);

        if (query && (!data || data.length === 0)) {
          setError('No results found for "' + query + '"');
        }
      } catch (err: any) {
        console.error('Swap Error:', err);
        setError('Could not reach server. Check your connection.');
      } finally {
        setLoading(false);
      }
    };

    if (debounceRef.current) clearTimeout(debounceRef.current);

    if (query) {
      debounceRef.current = setTimeout(fetchExercises, 400);
    } else {
      fetchExercises();
    }

    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [searchQuery, visible, exercise?.muscle]);

  if (!exercise) return null;

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={replaceStyles.overlay}>
        <BlurView intensity={30} tint="dark" style={StyleSheet.absoluteFill} />
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={replaceStyles.sheet}>
          {/* Handle */}
          <View style={replaceStyles.handle} />

          {/* Header */}
          <View style={replaceStyles.header}>
            <View style={{ flex: 1 }}>
              <Text style={replaceStyles.title}>Replace Exercise</Text>
              <Text style={replaceStyles.sub} numberOfLines={1}>
                Swapping: <Text style={{ color: '#ADC6FF' }}>{exercise.n}</Text>
              </Text>
            </View>
            <TouchableOpacity onPress={onClose} style={replaceStyles.closeBtn}>
              <MaterialIcons name="close" size={22} color="rgba(245,245,245,0.7)" />
            </TouchableOpacity>
          </View>

          {/* Search bar */}
          <View style={replaceStyles.searchBar}>
            <MaterialIcons name="search" size={18} color="rgba(245,245,245,0.4)" />
            <TextInput
              style={replaceStyles.searchInput}
              placeholder="Search any exercise..."
              placeholderTextColor="rgba(245,245,245,0.3)"
              value={searchQuery}
              onChangeText={setSearchQuery}
              autoCorrect={false}
            />
            {loading ? (
              <ActivityIndicator size="small" color="rgba(245,245,245,0.4)" />
            ) : searchQuery.length > 0 ? (
              <TouchableOpacity onPress={() => setSearchQuery('')}>
                <MaterialIcons name="close" size={16} color="rgba(245,245,245,0.3)" />
              </TouchableOpacity>
            ) : null}
          </View>

          {/* Context hint */}
          {!searchQuery && (
            <Text style={replaceStyles.contextHint}>
              Showing: <Text style={{ color: '#ADC6FF' }}>{exercise.muscle.split(',')[0].trim()}</Text> exercises
            </Text>
          )}

          {/* Error */}
          {error && !loading && (
            <View style={replaceStyles.errorBox}>
              <MaterialIcons name="wifi-off" size={16} color="#F87171" />
              <Text style={replaceStyles.errorText}>{error}</Text>
            </View>
          )}

          {/* Results */}
          <FlatList
            data={results}
            keyExtractor={(item) => item.id}
            style={{ flex: 1 }}
            contentContainerStyle={{ paddingBottom: insets.bottom + 20, paddingHorizontal: 16 }}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            ListEmptyComponent={
              !loading ? (
                <View style={replaceStyles.emptyState}>
                  <MaterialIcons name="fitness-center" size={32} color="rgba(245,245,245,0.2)" />
                  <Text style={replaceStyles.emptyText}>
                    {searchQuery ? 'No results. Try another keyword.' : 'No exercises found for this muscle group.'}
                  </Text>
                </View>
              ) : null
            }
            renderItem={({ item }) => {
              const converted = dbExToLocal(item, exercise);
              return (
                <TouchableOpacity
                  style={replaceStyles.altCard}
                  onPress={() => {
                    onReplace(converted);
                    onClose();
                  }}
                  activeOpacity={0.75}
                >
                  <LinearGradient
                    colors={converted.m === 'compound' ? ['#10B98115', 'transparent'] : ['#7C3AED15', 'transparent']}
                    style={StyleSheet.absoluteFill}
                  />
                  <View style={replaceStyles.altTopRow}>
                    <View style={[replaceStyles.altBadge, converted.m === 'compound' ? replaceStyles.altBadgeC : replaceStyles.altBadgeI]}>
                      <Text style={[replaceStyles.altBadgeText, converted.m === 'compound' ? replaceStyles.altBadgeTextC : replaceStyles.altBadgeTextI]}>
                        {converted.m === 'compound' ? 'COMPOUND' : 'ISOLATION'}
                      </Text>
                    </View>
                    <Text style={replaceStyles.altMuscle}>{converted.muscle}</Text>
                    <MaterialIcons name="swap-horiz" size={18} color="rgba(245,245,245,0.3)" />
                  </View>
                  <Text style={replaceStyles.altName}>{item.name}</Text>
                  {item.description ? (
                    <Text style={replaceStyles.altNote} numberOfLines={2}>{item.description}</Text>
                  ) : null}
                  {item.equipmentRequired && item.equipmentRequired.length > 0 && (
                    <View style={replaceStyles.altEquipRow}>
                      <MaterialIcons name="fitness-center" size={11} color="rgba(245,245,245,0.3)" />
                      <Text style={replaceStyles.altEquipText}>{item.equipmentRequired.join(', ')}</Text>
                    </View>
                  )}
                  <View style={replaceStyles.altStats}>
                    <Text style={replaceStyles.altStat}>{exercise.s} sets</Text>
                    <View style={replaceStyles.altStatDot} />
                    <Text style={replaceStyles.altStat}>{exercise.r} reps</Text>
                    <View style={replaceStyles.altStatDot} />
                    <Text style={replaceStyles.altStat}>{exercise.rest} rest</Text>
                    <View style={replaceStyles.altStatDot} />
                    <Text style={[replaceStyles.altStat, { color: 'rgba(173,198,255,0.55)' }]}>inherited</Text>
                  </View>
                </TouchableOpacity>
              );
            }}
          />
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}
const GOAL_COLORS: Record<string, [string, string]> = {
  hypertrophy:              ['#7C3AED', '#5B21B6'],
  strength:                 ['#FF6B35', '#FF4500'],
  'fat_loss + hypertrophy': ['#10B981', '#059669'],
  'hypertrophy + fat_loss': ['#10B981', '#059669'],
  'strength + fat_loss':    ['#F59E0B', '#D97706'],
  'fat_loss + general':     ['#06B6D4', '#0284C7'],
  'strength + hypertrophy': ['#EC4899', '#BE185D'],
  general:                  ['#64748B', '#475569'],
};
function goalGradient(goal: string): [string, string] {
  return GOAL_COLORS[goal] ?? ['#ADC6FF', '#7C9FE4'];
}


// ── Exercise Row (editable) ────────────────────────────────────────────────────

function BuilderExRow({
  ex,
  index,
  total,
  onRemove,
  onReplace,
}: {
  ex: Exercise;
  index: number;
  total: number;
  onRemove: () => void;
  onReplace: () => void;
}) {
  const isCompound = ex.m === 'compound';
  const accentColor = isCompound ? '#10B981' : '#7C3AED';

  return (
    <View style={builderStyles.exCard}>
      <LinearGradient
        colors={[accentColor + '12', 'transparent']}
        start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      {/* Left accent bar */}
      <View style={[builderStyles.exAccent, { backgroundColor: accentColor }]} />

      <View style={builderStyles.exContent}>
        {/* Top row */}
        <View style={builderStyles.exTopRow}>
          <View style={[builderStyles.exBadge, isCompound ? builderStyles.exBadgeC : builderStyles.exBadgeI]}>
            <Text style={[builderStyles.exBadgeText, isCompound ? builderStyles.exBadgeTextC : builderStyles.exBadgeTextI]}>
              {isCompound ? 'COMPOUND' : 'ISOLATION'}
            </Text>
          </View>
          <Text style={builderStyles.exMuscle}>{ex.muscle}</Text>
          <View style={{ flex: 1 }} />
          <Text style={builderStyles.exIndex}>{index + 1}/{total}</Text>
        </View>

        {/* Name */}
        <Text style={builderStyles.exName}>{ex.n}</Text>

        {/* Note */}
        {ex.note ? (
          <Text style={builderStyles.exNote} numberOfLines={2}>{ex.note}</Text>
        ) : null}

        {/* Stats */}
        <View style={builderStyles.exStatsRow}>
          <View style={builderStyles.exStat}>
            <Text style={builderStyles.exStatVal}>{ex.s}</Text>
            <Text style={builderStyles.exStatLbl}>SETS</Text>
          </View>
          <View style={builderStyles.exStatDivider} />
          <View style={builderStyles.exStat}>
            <Text style={builderStyles.exStatVal}>{ex.r}</Text>
            <Text style={builderStyles.exStatLbl}>REPS</Text>
          </View>
          <View style={builderStyles.exStatDivider} />
          <View style={builderStyles.exStat}>
            <Text style={builderStyles.exStatVal}>{ex.rest}</Text>
            <Text style={builderStyles.exStatLbl}>REST</Text>
          </View>
        </View>
      </View>

      {/* Actions column */}
      <View style={builderStyles.exActions}>
        <TouchableOpacity
          style={builderStyles.replaceBtn}
          onPress={onReplace}
          activeOpacity={0.7}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <MaterialIcons name="swap-horiz" size={18} color="#ADC6FF" />
          <Text style={builderStyles.replaceBtnText}>Swap</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={builderStyles.removeBtn}
          onPress={onRemove}
          activeOpacity={0.7}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <MaterialIcons name="delete-outline" size={18} color="#F87171" />
          <Text style={builderStyles.removeBtnText}>Remove</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

// ── Main Screen ────────────────────────────────────────────────────────────────

export default function RoutineBuilder() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const params = useLocalSearchParams<{
    date?: string;
    dateLabel?: string;
    hasRoutine?: string;
    pairData?: string;
    tierColor?: string;
  }>();

  const targetDate = params.date ?? '';
  const dateLabel = params.dateLabel ?? 'Selected Day';
  const hasRoutine = params.hasRoutine === 'true';
  const tierColor = params.tierColor ?? '#ADC6FF';

  // Parse the muscle pair template
  const pair: MusclePair | null = (() => {
    try {
      return params.pairData ? JSON.parse(params.pairData) : null;
    } catch {
      return null;
    }
  })();

  const [exercises, setExercises] = useState<Exercise[]>(pair?.exercises ?? []);
  const [saving, setSaving] = useState(false);
  const [replaceTarget, setReplaceTarget] = useState<{ index: number; exercise: Exercise } | null>(null);

  if (!pair) {
    return (
      <View style={{ flex: 1, backgroundColor: '#131313', justifyContent: 'center', alignItems: 'center' }}>
        <MaterialIcons name="error-outline" size={48} color="rgba(245,245,245,0.3)" />
        <Text style={{ color: 'rgba(245,245,245,0.4)', marginTop: 12 }}>No template data found.</Text>
        <TouchableOpacity onPress={() => router.back()} style={{ marginTop: 20, padding: 12 }}>
          <Text style={{ color: '#ADC6FF' }}>Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const [g1] = goalGradient(pair.goal);
  const totalSets = exercises.reduce((sum, ex) => sum + ex.s, 0);
  const compoundCount = exercises.filter(e => e.m === 'compound').length;
  const isoCount = exercises.filter(e => e.m === 'isolation').length;

  const handleRemove = useCallback((index: number) => {
    Alert.alert(
      'Remove Exercise',
      `Remove "${exercises[index].n}" from this routine?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: () => setExercises(prev => prev.filter((_, i) => i !== index)),
        },
      ]
    );
  }, [exercises]);

  const handleReplace = useCallback((index: number) => {
    setReplaceTarget({ index, exercise: exercises[index] });
  }, [exercises]);

  const handleReplaceConfirm = useCallback((replacement: Exercise) => {
    if (replaceTarget === null) return;
    setExercises(prev => {
      const updated = [...prev];
      updated[replaceTarget.index] = replacement;
      return updated;
    });
    setReplaceTarget(null);
  }, [replaceTarget]);

  const handleSave = async () => {
    if (exercises.length === 0) {
      Alert.alert('No Exercises', 'Please add at least one exercise before saving.');
      return;
    }

    setSaving(true);
    try {
      await apiClient.post('/plan/day-routine', {
        date: targetDate,
        templateId: pair.id,
        templateName: pair.name,
        overwrite: hasRoutine,
        exercises: exercises.map(e => ({
          name: e.n,
          muscle: e.muscle,
          sets: e.s,
          reps: e.r,
          rest: e.rest,
          type: e.m,
        })),
      });

      Alert.alert(
        '✅ Routine Scheduled!',
        `"${pair.name}" has been added to ${dateLabel} with ${exercises.length} exercises.`,
        [{ text: 'Back to Plan', onPress: () => router.dismissAll() }]
      );
    } catch (err: any) {
      const isConflict = err?.response?.status === 409;
      Alert.alert(
        isConflict ? 'Schedule Conflict' : 'Could not Save',
        isConflict
          ? 'There is already a workout on this day. Go back and use the Replace option.'
          : 'Could not connect to the server. Make sure your API is running.',
        [{ text: 'OK' }]
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={[builderStyles.container, { paddingTop: insets.top }]}>
      {/* ── Header ── */}
      <BlurView intensity={40} tint="dark" style={builderStyles.header}>
        <TouchableOpacity onPress={() => router.back()} style={builderStyles.backBtn} activeOpacity={0.7}>
          <MaterialIcons name="arrow-back" size={22} color="#fff" />
        </TouchableOpacity>
        <View style={builderStyles.headerCenter}>
          <Text style={builderStyles.headerTitle}>{pair.name}</Text>
          <Text style={builderStyles.headerSub}>{dateLabel}</Text>
        </View>
        <View style={builderStyles.backBtn} />
      </BlurView>

      {/* ── Summary banner ── */}
      <LinearGradient
        colors={[g1 + '20', 'transparent']}
        style={builderStyles.summaryBanner}
      >
        <View style={builderStyles.summaryItem}>
          <Text style={[builderStyles.summaryVal, { color: g1 }]}>{exercises.length}</Text>
          <Text style={builderStyles.summaryLbl}>EXERCISES</Text>
        </View>
        <View style={builderStyles.summaryDivider} />
        <View style={builderStyles.summaryItem}>
          <Text style={[builderStyles.summaryVal, { color: g1 }]}>{totalSets}</Text>
          <Text style={builderStyles.summaryLbl}>TOTAL SETS</Text>
        </View>
        <View style={builderStyles.summaryDivider} />
        <View style={builderStyles.summaryItem}>
          <Text style={[builderStyles.summaryVal, { color: '#10B981' }]}>{compoundCount}C</Text>
          <Text style={builderStyles.summaryLbl}>COMPOUND</Text>
        </View>
        <View style={builderStyles.summaryDivider} />
        <View style={builderStyles.summaryItem}>
          <Text style={[builderStyles.summaryVal, { color: '#7C3AED' }]}>{isoCount}I</Text>
          <Text style={builderStyles.summaryLbl}>ISOLATION</Text>
        </View>
      </LinearGradient>

      {/* ── Science note ── */}
      {pair.sciNote && (
        <View style={builderStyles.sciBox}>
          <MaterialIcons name="science" size={14} color="#F59E0B" />
          <Text style={builderStyles.sciText} numberOfLines={2}>{pair.sciNote}</Text>
        </View>
      )}

      {/* ── Replace modal ── */}
      <ReplaceModal
        visible={replaceTarget !== null}
        exercise={replaceTarget?.exercise ?? null}
        onReplace={handleReplaceConfirm}
        onClose={() => setReplaceTarget(null)}
      />

      {/* ── Exercise list ── */}
      <ScrollView
        style={builderStyles.scroll}
        contentContainerStyle={{ paddingBottom: insets.bottom + 140, paddingTop: 12 }}
        showsVerticalScrollIndicator={false}
      >
        {/* Section labels */}
        {exercises.length === 0 ? (
          <View style={builderStyles.emptyState}>
            <MaterialIcons name="fitness-center" size={48} color="rgba(245,245,245,0.15)" />
            <Text style={builderStyles.emptyTitle}>No Exercises Left</Text>
            <Text style={builderStyles.emptyText}>All exercises were removed. Go back and pick a different template.</Text>
          </View>
        ) : (
          <>
            {/* Compound section */}
            {exercises.filter(e => e.m === 'compound').length > 0 && (
              <View style={builderStyles.sectionHeader}>
                <View style={[builderStyles.sectionDot, { backgroundColor: '#10B981' }]} />
                <Text style={builderStyles.sectionTitle}>
                  Compound Movements ({exercises.filter(e => e.m === 'compound').length})
                </Text>
              </View>
            )}
            {exercises.map((ex, i) => ex.m === 'compound' ? (
              <BuilderExRow
                key={ex.n + i}
                ex={ex}
                index={i}
                total={exercises.length}
                onRemove={() => handleRemove(i)}
                onReplace={() => handleReplace(i)}
              />
            ) : null)}

            {/* Isolation section */}
            {exercises.filter(e => e.m === 'isolation').length > 0 && (
              <View style={[builderStyles.sectionHeader, { marginTop: 20 }]}>
                <View style={[builderStyles.sectionDot, { backgroundColor: '#7C3AED' }]} />
                <Text style={builderStyles.sectionTitle}>
                  Isolation Exercises ({exercises.filter(e => e.m === 'isolation').length})
                </Text>
              </View>
            )}
            {exercises.map((ex, i) => ex.m === 'isolation' ? (
              <BuilderExRow
                key={ex.n + i}
                ex={ex}
                index={i}
                total={exercises.length}
                onRemove={() => handleRemove(i)}
                onReplace={() => handleReplace(i)}
              />
            ) : null)}
          </>
        )}
      </ScrollView>

      {/* ── Bottom bar ── */}
      <View style={[builderStyles.bottomBar, { paddingBottom: insets.bottom + 16 }]}>
        {hasRoutine && (
          <View style={builderStyles.warningRow}>
            <MaterialIcons name="warning" size={14} color="#F59E0B" />
            <Text style={builderStyles.warningText}>This will replace your existing routine for this day.</Text>
          </View>
        )}
        <View style={builderStyles.bottomBtns}>
          <TouchableOpacity
            style={builderStyles.backToTemplatesBtn}
            onPress={() => router.back()}
            activeOpacity={0.7}
          >
            <MaterialIcons name="arrow-back" size={16} color="rgba(245,245,245,0.6)" />
            <Text style={builderStyles.backToTemplatesText}>Templates</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              builderStyles.saveBtn,
              { backgroundColor: tierColor },
              exercises.length === 0 && { opacity: 0.5 }
            ]}
            onPress={handleSave}
            disabled={saving || exercises.length === 0}
            activeOpacity={0.85}
          >
            {saving ? (
              <ActivityIndicator size="small" color="#000" />
            ) : (
              <>
                <MaterialIcons name="calendar-today" size={18} color="#000" />
                <Text style={builderStyles.saveBtnText}>
                  {hasRoutine ? 'Replace Routine' : `Add to ${dateLabel}`}
                </Text>
              </>
            )}
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}

// ── Replace Modal Styles ───────────────────────────────────────────────────────

const replaceStyles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheet: {
    flex: 1,
    backgroundColor: '#1A1A1A',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: height * 0.85,
    minHeight: height * 0.5,
    borderTopWidth: 1,
    borderColor: 'rgba(245,245,245,0.1)',
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(245,245,245,0.2)',
    alignSelf: 'center',
    marginTop: 12,
    marginBottom: 4,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 0.5,
    borderBottomColor: 'rgba(245,245,245,0.08)',
  },
  title: {
    fontFamily: 'BarlowBold',
    fontSize: 20,
    color: '#F5F5F5',
    letterSpacing: -0.3,
  },
  sub: {
    fontFamily: 'InterRegular',
    fontSize: 13,
    color: 'rgba(245,245,245,0.5)',
    marginTop: 2,
  },
  closeBtn: {
    padding: 6,
    borderRadius: 20,
    backgroundColor: 'rgba(245,245,245,0.08)',
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(245,245,245,0.06)',
    borderRadius: 12,
    marginHorizontal: 16,
    marginVertical: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 8,
    borderWidth: 0.5,
    borderColor: 'rgba(245,245,245,0.1)',
  },
  searchInput: {
    flex: 1,
    fontFamily: 'InterRegular',
    fontSize: 14,
    color: '#F5F5F5',
  },
  contextHint: { fontFamily: 'InterRegular', fontSize: 13, color: 'rgba(245,245,245,0.4)', textAlign: 'center', marginVertical: 8 },
  errorBox: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: '#F8717115', padding: 10, marginHorizontal: 16, borderRadius: 8, gap: 8, marginBottom: 12 },
  errorText: { fontFamily: 'InterRegular', fontSize: 13, color: '#F87171' },
  altCard: {
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
    borderWidth: 0.5,
    borderColor: 'rgba(245,245,245,0.08)',
    overflow: 'hidden',
  },
  altTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 6,
  },
  altBadge: {
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 0.5,
  },
  altBadgeC: { backgroundColor: '#10B98115', borderColor: '#10B98140' },
  altBadgeI: { backgroundColor: '#7C3AED15', borderColor: '#7C3AED40' },
  altBadgeText: { fontFamily: 'JetBrainsMono', fontSize: 9, letterSpacing: 0.5 },
  altBadgeTextC: { color: '#10B981' },
  altBadgeTextI: { color: '#7C3AED' },
  altMuscle: { fontFamily: 'InterRegular', fontSize: 11, color: 'rgba(245,245,245,0.45)', flex: 1 },
  altName: { fontFamily: 'BarlowBold', fontSize: 16, color: '#F5F5F5', letterSpacing: -0.2, marginBottom: 4 },
  altNote: { fontFamily: 'InterRegular', fontSize: 12, color: 'rgba(245,245,245,0.4)', lineHeight: 17, marginBottom: 8 },
  altEquipRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginBottom: 8 },
  altEquipText: { fontFamily: 'InterRegular', fontSize: 11, color: 'rgba(245,245,245,0.4)' },
  altStats: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  altStat: { fontFamily: 'JetBrainsMono', fontSize: 11, color: 'rgba(245,245,245,0.5)' },
  altStatDot: { width: 3, height: 3, borderRadius: 1.5, backgroundColor: 'rgba(245,245,245,0.2)' },
  emptyState: { alignItems: 'center', paddingVertical: 40, gap: 12 },
  emptyText: { fontFamily: 'InterRegular', fontSize: 14, color: 'rgba(245,245,245,0.35)', textAlign: 'center' },
});

// ── Main Screen Styles ─────────────────────────────────────────────────────────

const builderStyles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#131313' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 0.5,
    borderBottomColor: 'rgba(245,245,245,0.08)',
  },
  backBtn: { width: 36, height: 36, justifyContent: 'center', alignItems: 'center', borderRadius: 18 },
  headerCenter: { flex: 1, alignItems: 'center' },
  headerTitle: { fontFamily: 'BarlowBold', fontSize: 20, color: '#F5F5F5', letterSpacing: -0.3 },
  headerSub: { fontFamily: 'InterRegular', fontSize: 12, color: 'rgba(245,245,245,0.45)', marginTop: 1 },

  summaryBanner: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: 0.5,
    borderBottomColor: 'rgba(245,245,245,0.06)',
  },
  summaryItem: { flex: 1, alignItems: 'center' },
  summaryVal: { fontFamily: 'BarlowBold', fontSize: 22, letterSpacing: -0.5 },
  summaryLbl: { fontFamily: 'JetBrainsMono', fontSize: 9, color: 'rgba(245,245,245,0.35)', marginTop: 2, letterSpacing: 0.5 },
  summaryDivider: { width: 0.5, backgroundColor: 'rgba(245,245,245,0.08)', marginVertical: 4 },

  sciBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    marginHorizontal: 16,
    marginTop: 12,
    backgroundColor: 'rgba(245, 158, 11, 0.08)',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderWidth: 0.5,
    borderColor: 'rgba(245, 158, 11, 0.25)',
  },
  sciText: { fontFamily: 'InterRegular', fontSize: 12, color: 'rgba(245,245,245,0.55)', flex: 1, lineHeight: 17 },

  scroll: { flex: 1, paddingHorizontal: 14 },

  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 10,
    paddingHorizontal: 4,
  },
  sectionDot: { width: 8, height: 8, borderRadius: 4 },
  sectionTitle: { fontFamily: 'BarlowBold', fontSize: 14, color: 'rgba(245,245,245,0.6)', letterSpacing: 0.5 },

  exCard: {
    flexDirection: 'row',
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderRadius: 16,
    marginBottom: 12,
    borderWidth: 0.5,
    borderColor: 'rgba(245,245,245,0.08)',
    overflow: 'hidden',
    minHeight: 130,
  },
  exAccent: { width: 3, borderRadius: 3 },
  exContent: { flex: 1, padding: 14, gap: 6 },
  exTopRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  exBadge: { paddingHorizontal: 7, paddingVertical: 3, borderRadius: 6, borderWidth: 0.5 },
  exBadgeC: { backgroundColor: '#10B98115', borderColor: '#10B98140' },
  exBadgeI: { backgroundColor: '#7C3AED15', borderColor: '#7C3AED40' },
  exBadgeText: { fontFamily: 'JetBrainsMono', fontSize: 9, letterSpacing: 0.5 },
  exBadgeTextC: { color: '#10B981' },
  exBadgeTextI: { color: '#7C3AED' },
  exMuscle: { fontFamily: 'InterRegular', fontSize: 11, color: 'rgba(245,245,245,0.4)', flex: 1 },
  exIndex: { fontFamily: 'JetBrainsMono', fontSize: 10, color: 'rgba(245,245,245,0.25)' },
  exName: { fontFamily: 'BarlowBold', fontSize: 16, color: '#F5F5F5', letterSpacing: -0.2 },
  exNote: { fontFamily: 'InterRegular', fontSize: 12, color: 'rgba(245,245,245,0.38)', lineHeight: 17 },
  exStatsRow: { flexDirection: 'row', alignItems: 'center', gap: 0, marginTop: 4 },
  exStat: { flex: 1, alignItems: 'center' },
  exStatVal: { fontFamily: 'BarlowBold', fontSize: 15, color: '#F5F5F5' },
  exStatLbl: { fontFamily: 'JetBrainsMono', fontSize: 8, color: 'rgba(245,245,245,0.3)', letterSpacing: 0.5, marginTop: 1 },
  exStatDivider: { width: 0.5, height: 24, backgroundColor: 'rgba(245,245,245,0.08)' },

  exActions: {
    flexDirection: 'column',
    justifyContent: 'center',
    padding: 10,
    gap: 8,
    borderLeftWidth: 0.5,
    borderLeftColor: 'rgba(245,245,245,0.06)',
  },
  replaceBtn: {
    alignItems: 'center',
    gap: 3,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 10,
    backgroundColor: 'rgba(173, 198, 255, 0.08)',
    borderWidth: 0.5,
    borderColor: 'rgba(173, 198, 255, 0.2)',
  },
  replaceBtnText: { fontFamily: 'JetBrainsMono', fontSize: 9, color: '#ADC6FF', letterSpacing: 0.3 },
  removeBtn: {
    alignItems: 'center',
    gap: 3,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 10,
    backgroundColor: 'rgba(248, 113, 113, 0.08)',
    borderWidth: 0.5,
    borderColor: 'rgba(248, 113, 113, 0.2)',
  },
  removeBtnText: { fontFamily: 'JetBrainsMono', fontSize: 9, color: '#F87171', letterSpacing: 0.3 },

  emptyState: {
    alignItems: 'center',
    paddingVertical: 60,
    gap: 14,
  },
  emptyTitle: { fontFamily: 'BarlowBold', fontSize: 20, color: 'rgba(245,245,245,0.3)' },
  emptyText: { fontFamily: 'InterRegular', fontSize: 14, color: 'rgba(245,245,245,0.2)', textAlign: 'center', paddingHorizontal: 40 },

  bottomBar: {
    backgroundColor: '#131313',
    borderTopWidth: 0.5,
    borderTopColor: 'rgba(245,245,245,0.08)',
    paddingTop: 12,
    paddingHorizontal: 16,
  },
  warningRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 10,
    backgroundColor: 'rgba(245, 158, 11, 0.1)',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 0.5,
    borderColor: 'rgba(245, 158, 11, 0.25)',
  },
  warningText: { fontFamily: 'InterRegular', fontSize: 12, color: '#FCD34D', flex: 1 },
  bottomBtns: { flexDirection: 'row', gap: 10 },
  backToTemplatesBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(245,245,245,0.12)',
    backgroundColor: 'rgba(245,245,245,0.04)',
  },
  backToTemplatesText: { fontFamily: 'JetBrainsMono', fontSize: 11, color: 'rgba(245,245,245,0.5)' },
  saveBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: 14,
  },
  saveBtnText: { fontFamily: 'BarlowBold', fontSize: 15, color: '#000', letterSpacing: 0.3 },
});
