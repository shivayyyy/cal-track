import React, { useState } from 'react';
import {
  StyleSheet,
  View,
  Text,
  TextInput,
  ScrollView,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { useRouter } from 'expo-router';
import { MaterialIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Colors from '@/constants/Colors';
import { apiClient } from '@/src/api/client';
import ExercisePicker from '@/components/ExercisePicker';

const theme = Colors.dark;

// ─── Types ──────────────────────────────────────────────────────────────────

interface SetConfig {
  reps: string;
  weight: string;
}

interface ExerciseEntry {
  exerciseId: string;
  name: string;
  musclesPrimary?: string[];
  sets: string;
  reps: string;
  weightKg: string;
  restSec: string;
  isCustomized: boolean;
  setConfigs: SetConfig[];
}

// ─── Sub-components ──────────────────────────────────────────────────────────

const StepIndicator = ({ step, total }: { step: number; total: number }) => (
  <View style={styles.stepIndicator}>
    {Array.from({ length: total }).map((_, i) => (
      <View
        key={i}
        style={[
          styles.stepDot,
          i < step && styles.stepDotDone,
          i === step - 1 && styles.stepDotActive,
        ]}
      />
    ))}
  </View>
);

const ExerciseRow = ({
  item,
  index,
  total,
  onChange,
  onRemove,
  onMoveUp,
  onMoveDown,
  onToggleCustom,
  onSetConfigChange,
}: {
  item: ExerciseEntry;
  index: number;
  total: number;
  onChange: (idx: number, field: keyof ExerciseEntry, val: any) => void;
  onRemove: (idx: number) => void;
  onMoveUp: (idx: number) => void;
  onMoveDown: (idx: number) => void;
  onToggleCustom: (idx: number) => void;
  onSetConfigChange: (exIdx: number, setIdx: number, field: keyof SetConfig, val: string) => void;
}) => (
  <View style={styles.exerciseCard}>
    {/* Card header */}
    <View style={styles.exCardHeader}>
      <View style={styles.exIndexBadge}>
        <Text style={styles.exIndexText}>{String(index + 1)}</Text>
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.exName} numberOfLines={1}>{item.name.toUpperCase()}</Text>
        <Text style={styles.exMuscle}>
          {item.musclesPrimary?.[0]?.toUpperCase() || 'EXERCISE'}
        </Text>
      </View>
      {/* Action buttons */}
      <View style={styles.exActionLayout}>
        <View style={styles.reorderBtns}>
          <TouchableOpacity
            style={[styles.reorderBtn, index === 0 && styles.reorderBtnDisabled]}
            onPress={() => onMoveUp(index)}
            disabled={index === 0}
          >
            <MaterialIcons name="arrow-upward" size={16} color="rgba(245,245,245,0.8)" />
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.reorderBtn, index === total - 1 && styles.reorderBtnDisabled]}
            onPress={() => onMoveDown(index)}
            disabled={index === total - 1}
          >
            <MaterialIcons name="arrow-downward" size={16} color="rgba(245,245,245,0.8)" />
          </TouchableOpacity>
        </View>
        <View style={styles.exActionDivider} />
        <TouchableOpacity onPress={() => onRemove(index)} style={styles.removeBtn}>
          <MaterialIcons name="close" size={18} color="rgba(245,245,245,0.6)" />
        </TouchableOpacity>
      </View>
    </View>

    {/* Config row */}
    <View style={styles.exConfigRow}>
      <View style={styles.exConfigField}>
        <Text style={styles.configLabel}>SETS</Text>
        <TextInput
          style={styles.configInput}
          value={String(item.sets)}
          onChangeText={v => onChange(index, 'sets', v.replace(/[^0-9]/g, ''))}
          keyboardType="numeric"
          maxLength={2}
          selectTextOnFocus
        />
      </View>
      <View style={styles.exConfigSep} />
      <View style={styles.exConfigField}>
        <Text style={styles.configLabel}>REPS</Text>
        <TextInput
          style={styles.configInput}
          value={String(item.reps)}
          onChangeText={v => onChange(index, 'reps', v.replace(/[^0-9]/g, ''))}
          keyboardType="numeric"
          maxLength={3}
          selectTextOnFocus
          editable={!item.isCustomized}
        />
      </View>
      <View style={styles.exConfigSep} />
      <View style={styles.exConfigField}>
        <Text style={styles.configLabel}>WEIGHT (KG)</Text>
        <TextInput
          style={styles.configInput}
          value={String(item.weightKg)}
          onChangeText={v => onChange(index, 'weightKg', v.replace(/[^0-9.]/g, ''))}
          keyboardType="numeric"
          maxLength={5}
          selectTextOnFocus
          editable={!item.isCustomized}
        />
      </View>
      <View style={styles.exConfigSep} />
      <View style={styles.exConfigField}>
        <Text style={styles.configLabel}>REST (s)</Text>
        <TextInput
          style={styles.configInput}
          value={String(item.restSec)}
          onChangeText={v => onChange(index, 'restSec', v.replace(/[^0-9]/g, ''))}
          keyboardType="numeric"
          maxLength={4}
          selectTextOnFocus
        />
      </View>
    </View>

    {/* Customization Toggle */}
    <TouchableOpacity 
      style={styles.customToggle} 
      onPress={() => onToggleCustom(index)}
    >
      <MaterialIcons 
        name={item.isCustomized ? "tune" : "tune"} 
        size={14} 
        color={item.isCustomized ? theme.primary : "rgba(245,245,245,0.3)"} 
      />
      <Text style={[styles.customToggleText, item.isCustomized && { color: theme.primary }]}>
        {item.isCustomized ? 'CUSTOMIZED BY SET' : 'CUSTOMIZE PER SET'}
      </Text>
    </TouchableOpacity>

    {/* Per-Set Config List */}
    {item.isCustomized && (
      <View style={styles.setListContainer}>
        {item.setConfigs.map((set, sIdx) => (
          <View key={sIdx} style={styles.setListItem}>
            <Text style={styles.setListLabel}>SET {String(sIdx + 1)}</Text>
            <View style={styles.setListInputs}>
              <View style={styles.nestedInputGroup}>
                <Text style={styles.nestedLabel}>REPS</Text>
                <TextInput
                  style={styles.nestedInput}
                  value={String(set.reps)}
                  onChangeText={v => onSetConfigChange(index, sIdx, 'reps', v.replace(/[^0-9]/g, ''))}
                  keyboardType="numeric"
                  maxLength={3}
                />
              </View>
              <View style={styles.nestedInputGroup}>
                <Text style={styles.nestedLabel}>WEIGHT</Text>
                <TextInput
                  style={styles.nestedInput}
                  value={String(set.weight)}
                  onChangeText={v => onSetConfigChange(index, sIdx, 'weight', v.replace(/[^0-9.]/g, ''))}
                  keyboardType="numeric"
                  maxLength={5}
                />
              </View>
            </View>
          </View>
        ))}
      </View>
    )}
  </View>
);

// ─── Main Screen ─────────────────────────────────────────────────────────────

export default function CreateRoutineScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();

  // Step state
  const [step, setStep] = useState<1 | 2>(1);

  // Step 1 fields
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [tagsInput, setTagsInput] = useState('');
  const [nameError, setNameError] = useState('');

  // Step 2 fields
  const [exercises, setExercises] = useState<ExerciseEntry[]>([]);
  const [pickerVisible, setPickerVisible] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // ── Handlers ───────────────────────────────────────────────────────────────

  const handleNextStep = () => {
    if (!name.trim()) {
      setNameError('Routine name is required');
      return;
    }
    setNameError('');
    setStep(2);
  };

  const handleAddExercise = (exercise: { id: string; name: string; musclesPrimary?: string[] }) => {
    setExercises(prev => [
      ...prev,
      {
        exerciseId: exercise.id,
        name: exercise.name,
        musclesPrimary: exercise.musclesPrimary,
        sets: '3',
        reps: '8',
        weightKg: '0',
        restSec: '90',
        isCustomized: false,
        setConfigs: [
          { reps: '8', weight: '0' },
          { reps: '8', weight: '0' },
          { reps: '8', weight: '0' },
        ],
      },
    ]);
  };

  const handleExerciseChange = (idx: number, field: keyof ExerciseEntry, val: any) => {
    setExercises(prev => {
      const updated = [...prev];
      const ex = updated[idx];
      
      let nextSets = ex.sets;
      let nextReps = ex.reps;
      let nextWeight = ex.weightKg;
      let nextConfigs = [...ex.setConfigs];

      if (field === 'sets') {
        const numSets = parseInt(val, 10) || 0;
        nextSets = val;
        // Adjust configs array
        if (numSets > nextConfigs.length) {
          const toAdd = numSets - nextConfigs.length;
          for (let i = 0; i < toAdd; i++) {
            nextConfigs.push({ reps: nextReps, weight: nextWeight });
          }
        } else {
          nextConfigs = nextConfigs.slice(0, numSets);
        }
      } else if (field === 'reps') {
        nextReps = val;
        if (!ex.isCustomized) {
          nextConfigs = nextConfigs.map(c => ({ ...c, reps: val }));
        }
      } else if (field === 'weightKg') {
        nextWeight = val;
        if (!ex.isCustomized) {
          nextConfigs = nextConfigs.map(c => ({ ...c, weight: val }));
        }
      }

      updated[idx] = { 
        ...ex, 
        [field]: val,
        sets: nextSets,
        reps: nextReps,
        weightKg: nextWeight,
        setConfigs: nextConfigs 
      };
      return updated;
    });
  };

  const handleToggleCustom = (idx: number) => {
    setExercises(prev => {
      const updated = [...prev];
      updated[idx] = { ...updated[idx], isCustomized: !updated[idx].isCustomized };
      return updated;
    });
  };

  const handleSetConfigChange = (exIdx: number, setIdx: number, field: keyof SetConfig, val: string) => {
    setExercises(prev => {
      const updated = [...prev];
      const configs = [...updated[exIdx].setConfigs];
      configs[setIdx] = { ...configs[setIdx], [field]: val };
      updated[exIdx] = { ...updated[exIdx], setConfigs: configs };
      return updated;
    });
  };

  const handleRemoveExercise = (idx: number) => {
    setExercises(prev => prev.filter((_, i) => i !== idx));
  };

  const handleMoveUp = (idx: number) => {
    if (idx === 0) return;
    setExercises(prev => {
      const next = [...prev];
      [next[idx - 1], next[idx]] = [next[idx], next[idx - 1]];
      return next;
    });
  };

  const handleMoveDown = (idx: number) => {
    setExercises(prev => {
      if (idx >= prev.length - 1) return prev;
      const next = [...prev];
      [next[idx], next[idx + 1]] = [next[idx + 1], next[idx]];
      return next;
    });
  };

  const handleSave = async () => {
    if (exercises.length === 0) {
      Alert.alert('No Exercises', 'Add at least one exercise before saving.');
      return;
    }

    try {
      setIsSaving(true);

      // Step 1: Create routine shell
      const tags = tagsInput
        .split(',')
        .map(t => t.trim().toLowerCase())
        .filter(Boolean);

      const routineRes = await apiClient.post('/routines', {
        name: name.trim(),
        description: description.trim() || undefined,
        tags,
      });

      const routineId: string = routineRes.data.id;

      // Step 2: Add each exercise
      await Promise.all(
        exercises.map((ex, index) =>
          apiClient.post(`/routines/${routineId}/exercises`, {
            exerciseId: ex.exerciseId,
            position: index,
            targetSets: parseInt(ex.sets, 10) || 3,
            targetReps: parseInt(ex.reps, 10) || 8,
            targetWeightKg: parseFloat(ex.weightKg) || 0,
            restSec: parseInt(ex.restSec, 10) || 90,
            setConfigs: ex.isCustomized ? ex.setConfigs.map(c => ({
              reps: parseInt(c.reps, 10) || 0,
              weight: parseFloat(c.weight) || 0
            })) : null
          })
        )
      );

      router.back();
    } catch (err: any) {
      console.error('Failed to save routine:', err);
      Alert.alert('Error', err?.response?.data?.message || 'Failed to save routine. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  const selectedIds = exercises.map(e => e.exerciseId);

  // ── Render ─────────────────────────────────────────────────────────────────

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={[styles.container, { paddingTop: insets.top }]}>

        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.backBtn}
            onPress={() => (step === 2 ? setStep(1) : router.back())}
          >
            <MaterialIcons name="arrow-back" size={24} color="#F5F5F5" />
          </TouchableOpacity>
          <View style={{ flex: 1, alignItems: 'center' }}>
            <Text style={styles.headerTitle}>
              {step === 1 ? 'NEW ROUTINE' : 'ADD EXERCISES'}
            </Text>
            <StepIndicator step={step} total={2} />
          </View>
          {/* Placeholder to center the title */}
          <View style={{ width: 44 }} />
        </View>

        {/* ── STEP 1: Details ─────────────────────────────────────────────── */}
        {step === 1 && (
          <ScrollView
            style={styles.scrollView}
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <Text style={styles.sectionLabel}>ROUTINE DETAILS</Text>

            {/* Name */}
            <View style={[styles.inputGroup, nameError ? styles.inputGroupError : null]}>
              <Text style={styles.inputLabel}>NAME *</Text>
              <TextInput
                style={styles.textInput}
                placeholder="e.g. Push Day A"
                placeholderTextColor="rgba(245,245,245,0.2)"
                value={name}
                onChangeText={v => { setName(v); setNameError(''); }}
                autoCapitalize="words"
                returnKeyType="next"
                maxLength={60}
              />
              {nameError ? <Text style={styles.errorText}>{nameError}</Text> : null}
            </View>

            {/* Description */}
            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>DESCRIPTION (OPTIONAL)</Text>
              <TextInput
                style={[styles.textInput, styles.textArea]}
                placeholder="What's the focus of this routine?"
                placeholderTextColor="rgba(245,245,245,0.2)"
                value={description}
                onChangeText={setDescription}
                multiline
                numberOfLines={3}
                maxLength={200}
              />
            </View>

            {/* Tags */}
            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>TAGS (OPTIONAL, COMMA-SEPARATED)</Text>
              <TextInput
                style={styles.textInput}
                placeholder="push, upper body, hypertrophy"
                placeholderTextColor="rgba(245,245,245,0.2)"
                value={tagsInput}
                onChangeText={setTagsInput}
                autoCapitalize="none"
                returnKeyType="done"
              />
              {tagsInput.length > 0 && (
                <View style={styles.tagPreview}>
                  {tagsInput.split(',').filter(t => t.trim()).map((tag, i) => (
                    <View key={i} style={styles.tagChip}>
                      <Text style={styles.tagChipText}>{tag.trim().toLowerCase()}</Text>
                    </View>
                  ))}
                </View>
              )}
            </View>

            {/* Tips card */}
            <View style={styles.tipsCard}>
              <MaterialIcons name="lightbulb-outline" size={18} color={theme.tertiary} />
              <Text style={styles.tipsText}>
                Good naming keeps your routines organised. Try names like "Push A", "Legs Volume", or "Upper Body Pull".
              </Text>
            </View>
          </ScrollView>
        )}

        {/* ── STEP 2: Exercises ────────────────────────────────────────────── */}
        {step === 2 && (
          <ScrollView
            style={styles.scrollView}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {exercises.length === 0 ? (
              <View style={styles.emptyExercises}>
                <MaterialIcons name="fitness-center" size={56} color="rgba(245,245,245,0.05)" />
                <Text style={styles.emptyTitle}>No exercises yet</Text>
                <Text style={styles.emptySubtitle}>Tap "ADD EXERCISE" below to build your routine.</Text>
              </View>
            ) : (
              <View style={styles.exerciseList}>
                {exercises.map((ex, idx) => (
                  <ExerciseRow
                    key={`${ex.exerciseId}-${idx}`}
                    item={ex}
                    index={idx}
                    total={exercises.length}
                    onChange={handleExerciseChange}
                    onRemove={handleRemoveExercise}
                    onMoveUp={handleMoveUp}
                    onMoveDown={handleMoveDown}
                    onToggleCustom={handleToggleCustom}
                    onSetConfigChange={handleSetConfigChange}
                  />
                ))}
              </View>
            )}

            <TouchableOpacity
              style={styles.addExerciseBtn}
              onPress={() => setPickerVisible(true)}
              activeOpacity={0.7}
            >
              <MaterialIcons name="add" size={24} color={theme.primary} />
              <Text style={styles.addExerciseBtnText}>ADD EXERCISE</Text>
            </TouchableOpacity>

            {exercises.length > 0 && (
              <Text style={styles.countHint}>
                {String(exercises.length)} exercise{exercises.length !== 1 ? 's' : ''} · est. {String(exercises.reduce((s, e) => s + (parseInt(e.sets, 10) || 3), 0) * 2)} min
              </Text>
            )}
          </ScrollView>
        )}

        {/* ── Bottom Action Button ─────────────────────────────────────────── */}
        <View style={[styles.footer, { paddingBottom: insets.bottom + 16 }]}>
          {step === 1 ? (
            <TouchableOpacity
              style={styles.primaryBtn}
              activeOpacity={0.85}
              onPress={handleNextStep}
            >
              <LinearGradient
                colors={[theme.primary, theme.primaryContainer]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.primaryBtnGradient}
              >
                <Text style={styles.primaryBtnText}>NEXT — ADD EXERCISES</Text>
                <MaterialIcons name="arrow-forward" size={20} color="#002e6a" />
              </LinearGradient>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              style={[styles.primaryBtn, isSaving && { opacity: 0.6 }]}
              activeOpacity={0.85}
              onPress={handleSave}
              disabled={isSaving}
            >
              <LinearGradient
                colors={[theme.primary, theme.primaryContainer]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.primaryBtnGradient}
              >
                {isSaving ? (
                  <ActivityIndicator color="#002e6a" />
                ) : (
                  <>
                    <MaterialIcons name="check" size={20} color="#002e6a" />
                    <Text style={styles.primaryBtnText}>SAVE ROUTINE</Text>
                  </>
                )}
              </LinearGradient>
            </TouchableOpacity>
          )}
        </View>

        {/* Exercise Picker Modal */}
        <ExercisePicker
          visible={pickerVisible}
          onClose={() => setPickerVisible(false)}
          onSelect={handleAddExercise}
          selectedIds={selectedIds}
        />
      </View>
    </KeyboardAvoidingView>
  );
}

// ─── Styles ──────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0D0D0D',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(245,245,245,0.05)',
  },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#1C1B1B',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontFamily: 'BarlowBold',
    fontSize: 20,
    color: '#F5F5F5',
    fontStyle: 'italic',
    letterSpacing: -0.5,
    marginBottom: 6,
  },
  stepIndicator: {
    flexDirection: 'row',
    gap: 6,
  },
  stepDot: {
    width: 20,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(245,245,245,0.1)',
  },
  stepDotActive: {
    backgroundColor: Colors.dark.primary,
  },
  stepDotDone: {
    backgroundColor: Colors.dark.secondary,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 24,
    paddingBottom: 32,
  },

  // ── Step 1 ─────────────────────────────────────────────────────────────
  sectionLabel: {
    fontFamily: 'JetBrainsMono',
    fontSize: 11,
    color: Colors.dark.primary,
    letterSpacing: 2,
    marginBottom: 24,
  },
  inputGroup: {
    marginBottom: 24,
  },
  inputGroupError: {
    // highlighted state handled via error text
  },
  inputLabel: {
    fontFamily: 'JetBrainsMono',
    fontSize: 9,
    color: 'rgba(245,245,245,0.4)',
    letterSpacing: 1.5,
    marginBottom: 8,
  },
  textInput: {
    backgroundColor: '#1C1B1B',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(245,245,245,0.07)',
    paddingHorizontal: 16,
    paddingVertical: 14,
    color: '#F5F5F5',
    fontFamily: 'InterRegular',
    fontSize: 16,
  },
  textArea: {
    minHeight: 90,
    textAlignVertical: 'top',
  },
  errorText: {
    fontFamily: 'JetBrainsMono',
    fontSize: 10,
    color: '#FF6B6B',
    marginTop: 6,
    letterSpacing: 0.5,
  },
  tagPreview: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 10,
  },
  tagChip: {
    backgroundColor: 'rgba(173,198,255,0.1)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'rgba(173,198,255,0.2)',
  },
  tagChipText: {
    fontFamily: 'JetBrainsMono',
    fontSize: 10,
    color: Colors.dark.primary,
    letterSpacing: 0.5,
  },
  tipsCard: {
    flexDirection: 'row',
    gap: 12,
    backgroundColor: 'rgba(74,225,118,0.05)',
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(74,225,118,0.1)',
    alignItems: 'flex-start',
    marginTop: 8,
  },
  tipsText: {
    flex: 1,
    fontFamily: 'InterRegular',
    fontSize: 13,
    color: 'rgba(245,245,245,0.5)',
    lineHeight: 20,
  },

  // ── Step 2 ─────────────────────────────────────────────────────────────
  emptyExercises: {
    alignItems: 'center',
    paddingVertical: 60,
    gap: 12,
  },
  emptyTitle: {
    fontFamily: 'BarlowBold',
    fontSize: 22,
    color: 'rgba(245,245,245,0.4)',
    fontStyle: 'italic',
  },
  emptySubtitle: {
    fontFamily: 'InterRegular',
    fontSize: 14,
    color: 'rgba(245,245,245,0.25)',
    textAlign: 'center',
    lineHeight: 20,
  },
  exerciseList: {
    marginBottom: 20,
  },
  exerciseCard: {
    backgroundColor: '#1C1B1B',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(245,245,245,0.05)',
    marginBottom: 12,
  },
  exCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 16,
  },
  exIndexBadge: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: 'rgba(173,198,255,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  exIndexText: {
    fontFamily: 'BarlowBold',
    fontSize: 16,
    color: Colors.dark.primary,
  },
  exName: {
    fontFamily: 'BarlowBold',
    fontSize: 16,
    color: '#F5F5F5',
    letterSpacing: -0.3,
  },
  exMuscle: {
    fontFamily: 'JetBrainsMono',
    fontSize: 9,
    color: 'rgba(245,245,245,0.35)',
    letterSpacing: 1,
    marginTop: 2,
  },
  removeBtn: {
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
  reorderBtns: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  reorderBtn: {
    padding: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  reorderBtnDisabled: {
    opacity: 0.3,
  },
  exConfigRow: {
    flexDirection: 'row',
    backgroundColor: '#131313',
    borderRadius: 10,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(245,245,245,0.05)',
  },
  exConfigField: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 12,
  },
  exConfigSep: {
    width: 1,
    backgroundColor: 'rgba(245,245,245,0.06)',
  },
  configLabel: {
    fontFamily: 'JetBrainsMono',
    fontSize: 8,
    color: 'rgba(245,245,245,0.3)',
    letterSpacing: 1,
    marginBottom: 4,
  },
  configInput: {
    fontFamily: 'BarlowBold',
    fontSize: 22,
    color: '#F5F5F5',
    textAlign: 'center',
    width: 50,
  },
  addExerciseBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: 'rgba(173,198,255,0.2)',
    borderRadius: 14,
    paddingVertical: 20,
    marginTop: 4,
  },
  addExerciseBtnText: {
    fontFamily: 'JetBrainsMono',
    fontSize: 12,
    color: Colors.dark.primary,
    letterSpacing: 2,
  },
  countHint: {
    fontFamily: 'JetBrainsMono',
    fontSize: 10,
    color: 'rgba(245,245,245,0.25)',
    textAlign: 'center',
    marginTop: 16,
    letterSpacing: 0.5,
  },

  // ── Footer ─────────────────────────────────────────────────────────────
  footer: {
    paddingHorizontal: 24,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: 'rgba(245,245,245,0.05)',
    backgroundColor: '#0D0D0D',
  },
  primaryBtn: {
    borderRadius: 14,
    overflow: 'hidden',
  },
  primaryBtnGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 18,
    gap: 10,
  },
  primaryBtnText: {
    fontFamily: 'BarlowBold',
    fontSize: 17,
    color: '#002e6a',
    letterSpacing: 1,
  },

  // ── Per-Set Styles ─────────────────────────────────────────────────────
  customToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 12,
    paddingHorizontal: 4,
  },
  customToggleText: {
    fontFamily: 'JetBrainsMono',
    fontSize: 10,
    color: 'rgba(245,245,245,0.3)',
    letterSpacing: 0.5,
  },
  setListContainer: {
    marginTop: 16,
    backgroundColor: '#131313',
    borderRadius: 12,
    padding: 12,
    gap: 12,
    borderWidth: 1,
    borderColor: 'rgba(245,245,245,0.03)',
  },
  setListItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  setListLabel: {
    fontFamily: 'JetBrainsMono',
    fontSize: 10,
    color: 'rgba(245,245,245,0.4)',
    width: 60,
  },
  setListInputs: {
    flex: 1,
    flexDirection: 'row',
    gap: 16,
  },
  nestedInputGroup: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1C1B1B',
    borderRadius: 8,
    paddingHorizontal: 8,
    height: 36,
  },
  nestedLabel: {
    fontFamily: 'JetBrainsMono',
    fontSize: 8,
    color: 'rgba(245,245,245,0.2)',
    marginRight: 8,
  },
  nestedInput: {
    flex: 1,
    fontFamily: 'BarlowBold',
    fontSize: 16,
    color: '#F5F5F5',
    padding: 0,
  },
});
