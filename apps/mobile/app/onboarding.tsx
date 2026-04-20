import React, { useState } from 'react';
import { 
  StyleSheet, 
  View, 
  Text, 
  TextInput, 
  TouchableOpacity, 
  Dimensions, 
  KeyboardAvoidingView, 
  Platform,
  TouchableWithoutFeedback,
  Keyboard,
  ScrollView,
  StatusBar
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialIcons, FontAwesome5 } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import Colors from '@/constants/Colors';
import { apiClient } from '../src/api/client';
import { useAuthStore } from '../src/store/auth.store';

const { width, height } = Dimensions.get('window');

import { KineticGrid } from '../components/KineticGrid';

// Types & Config
type Goal = 'strength' | 'hypertrophy' | 'fat_loss' | 'general_fitness';
type Experience = 'beginner' | 'intermediate' | 'advanced';
type Sex = 'male' | 'female' | 'other' | 'prefer_not_to_say';
type Unit = 'metric' | 'imperial';

interface ObjectiveOption {
  id: Goal;
  label: string;
  description: string;
  icon: string;
  color: string;
}

const OBJECTIVES: ObjectiveOption[] = [
  { id: 'strength', label: 'PURE STRENGTH', description: 'Focus on heavy lifts & low rep power.', icon: 'dumbbell', color: '#00E5FF' },
  { id: 'hypertrophy', label: 'MUSCLE GROWTH', description: 'Maximize volume for size & aesthetic.', icon: 'fire', color: '#FF4D4D' },
  { id: 'fat_loss', label: 'FAT LOSS', description: 'Maintain muscle while leaning out.', icon: 'weight', color: '#FFA726' },
  { id: 'general_fitness', label: 'ATHLETICISM', description: 'General conditioning and longevity.', icon: 'heartbeat', color: '#4AE176' },
];

const EXPERIENCE_LEVELS = [
  { id: 'beginner', label: 'INITIATE', description: '0-12 months training.', stars: 1 },
  { id: 'intermediate', label: 'ADAPTIVE', description: '1-3 years training.', stars: 2 },
  { id: 'advanced', label: 'ELITE', description: '3+ years training.', stars: 3 },
];

const EQUIPMENT_OPTIONS = [
  { id: 'barbell', label: 'BARBELL', icon: 'dumbbell' },
  { id: 'dumbbell', label: 'DUMBBELL', icon: 'dumbbell' },
  { id: 'machines', label: 'MACHINES', icon: 'cog' },
  { id: 'cables', label: 'CABLES', icon: 'link' },
  { id: 'bodyweight', label: 'BODYWEIGHT', icon: 'user' },
];

const DIET_OPTIONS = [
  { id: 'standard', label: 'STANDARD' },
  { id: 'keto', label: 'KETO' },
  { id: 'vegan', label: 'VEGAN' },
  { id: 'vegetarian', label: 'VEGETARIAN' },
  { id: 'carnivore', label: 'CARNIVORE' },
];

const ACTIVITY_LEVELS = [
  { id: 'sedentary', label: 'SEDENTARY', desc: 'Desk job, little exercise' },
  { id: 'lightly_active', label: 'LIGHT', desc: 'Light exercise 1-3 days' },
  { id: 'moderately_active', label: 'MODERATE', desc: 'Exercise 3-5 days' },
  { id: 'very_active', label: 'VERY ACTIVE', desc: 'Hard exercise 6-7 days' },
  { id: 'extra_active', label: 'EXTREME', desc: 'Physical job / 2x training' },
];

export default function OnboardingScreen() {
  const router = useRouter();
  const { setHasProfile } = useAuthStore();
  const [step, setStep] = useState(1);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Consolidated Form State
  const [formData, setFormData] = useState({
    primaryGoal: 'hypertrophy' as Goal,
    experienceLevel: 'beginner' as Experience,
    biologicalSex: 'male' as Sex,
    unitSystem: 'metric' as Unit,
    bodyweightKg: '',
    heightCm: '',
    dobYear: '',
    dobMonth: '',
    dobDay: '',
    daysPerWeek: '4',
    sessionDurationTarget: '60',
    restTimerDefaultSec: '90',
    equipmentAccess: [] as string[],
    injuries: '',
    avoidMovements: '',
    dietType: 'standard',
    activityLevel: 'moderately_active',
    mealFrequency: '3',
  });

  const updateField = (field: string, value: any) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const toggleEquipment = (id: string) => {
    setFormData(prev => ({
      ...prev,
      equipmentAccess: prev.equipmentAccess.includes(id)
        ? prev.equipmentAccess.filter(e => e !== id)
        : [...prev.equipmentAccess, id]
    }));
  };

  const validateStep = () => {
    if (step === 2) {
      if (!formData.bodyweightKg || !formData.heightCm || !formData.dobYear || !formData.dobMonth || !formData.dobDay) {
        setError('Biological metrics are required for baseline.');
        return false;
      }
    }
    setError(null);
    return true;
  };

  const nextStep = () => {
    if (validateStep()) {
      setStep(prev => Math.min(prev + 1, 5));
    }
  };

  const prevStep = () => {
    setStep(prev => Math.max(prev - 1, 1));
  };

  const handleSubmit = async () => {
    try {
      setIsLoading(true);
      setError(null);
      
      const dob = `${formData.dobYear}-${formData.dobMonth.padStart(2, '0')}-${formData.dobDay.padStart(2, '0')}T00:00:00Z`;
      
      await apiClient.patch('/user/me/profile', {
        primaryGoal: formData.primaryGoal,
        experienceLevel: formData.experienceLevel,
        biologicalSex: formData.biologicalSex,
        unitSystem: formData.unitSystem,
        bodyweightKg: parseFloat(formData.bodyweightKg),
        heightCm: parseFloat(formData.heightCm),
        dateOfBirth: dob,
        daysPerWeek: parseInt(formData.daysPerWeek),
        sessionDurationTarget: parseInt(formData.sessionDurationTarget),
        restTimerDefaultSec: parseInt(formData.restTimerDefaultSec),
        equipmentAccess: formData.equipmentAccess,
        injuries: formData.injuries ? formData.injuries.split(',').map(s => s.trim()) : [],
        avoidMovements: formData.avoidMovements ? formData.avoidMovements.split(',').map(s => s.trim()) : [],
      });
      
      await apiClient.patch('/meal/settings', {
        activityLevel: formData.activityLevel,
        dietType: formData.dietType,
        mealFrequency: parseInt(formData.mealFrequency),
      });
      
      setHasProfile(true);
      router.replace('/(tabs)');
    } catch (e: any) {
      setError(e.response?.data?.error?.message || 'Failed to finalize biological calibration.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
      <View style={styles.container}>
        <StatusBar barStyle="light-content" />
        <KineticGrid />
        
        <KeyboardAvoidingView 
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.keyboardView}
        >
          <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
            <View style={styles.content}>
              {/* Step Header */}
              <View style={styles.header}>
                <View style={styles.stepIndicator}>
                  {[1, 2, 3, 4, 5].map((s) => (
                    <React.Fragment key={s}>
                      <View style={[styles.stepDot, step >= s && styles.stepDotActive]} />
                      {s < 5 && <View style={[styles.stepLine, step > s && styles.stepLineActive, { width: 20 }]} />}
                    </React.Fragment>
                  ))}
                </View>
                <Text style={styles.title}>FORGE PROFILE</Text>
                <Text style={styles.subtitle}>
                  STEP {step}: {
                    step === 1 ? 'OBJECTIVE' : 
                    step === 2 ? 'BIOLOGY' : 
                    step === 3 ? 'LOGISTICS' : 
                    step === 4 ? 'ENVIRONMENT' : 'NUTRITION'
                  }
                </Text>
              </View>

              {/* Step Content */}
              <View style={styles.formContainer}>
                {step === 1 && (
                  <>
                    <Text style={styles.sectionTitle}>PRIMARY OBJECTIVE</Text>
                    <View style={styles.objectivesList}>
                      {OBJECTIVES.map((obj) => (
                        <TouchableOpacity 
                          key={obj.id}
                          activeOpacity={0.7}
                          style={[styles.objectiveCard, formData.primaryGoal === obj.id && { borderColor: obj.color, backgroundColor: 'rgba(0,0,0,0.4)' }]}
                          onPress={() => updateField('primaryGoal', obj.id)}
                        >
                          <View style={[styles.iconBox, { backgroundColor: formData.primaryGoal === obj.id ? obj.color : 'rgba(140, 144, 159, 0.05)' }]}>
                            <FontAwesome5 name={obj.icon} size={18} color={formData.primaryGoal === obj.id ? '#000' : obj.color} />
                          </View>
                          <View style={styles.cardTextContent}>
                            <Text style={[styles.objLabel, formData.primaryGoal === obj.id && { color: obj.color }]}>{obj.label}</Text>
                            <Text style={styles.objDesc}>{obj.description}</Text>
                          </View>
                        </TouchableOpacity>
                      ))}
                    </View>

                    <Text style={[styles.sectionTitle, { marginTop: 32 }]}>EXPERIENCE LEVEL</Text>
                    <View style={styles.experienceList}>
                      {EXPERIENCE_LEVELS.map((lvl) => (
                        <TouchableOpacity 
                          key={lvl.id}
                          style={[styles.experienceCard, formData.experienceLevel === lvl.id && styles.experienceCardActive]}
                          onPress={() => updateField('experienceLevel', lvl.id)}
                        >
                          <View style={styles.expHeader}>
                            <Text style={[styles.expLabel, formData.experienceLevel === lvl.id && styles.expLabelActive]}>{lvl.label}</Text>
                            <View style={styles.starsRow}>
                              {[...Array(3)].map((_, i) => (
                                <MaterialIcons key={i} name="star" size={12} color={i < lvl.stars ? '#ADC6FF' : '#424754'} />
                              ))}
                            </View>
                          </View>
                          <Text style={styles.expDesc}>{lvl.description}</Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  </>
                )}

                {step === 2 && (
                  <>
                    <View style={styles.row}>
                      <View style={[styles.inputGroup, { flex: 1, marginRight: 12 }]}>
                        <Text style={styles.label}>WEIGHT (KG)</Text>
                        <TextInput
                          style={styles.input}
                          keyboardType="numeric"
                          placeholder="00.0"
                          placeholderTextColor="#424754"
                          value={formData.bodyweightKg}
                          onChangeText={v => updateField('bodyweightKg', v)}
                        />
                      </View>
                      <View style={[styles.inputGroup, { flex: 1 }]}>
                        <Text style={styles.label}>HEIGHT (CM)</Text>
                        <TextInput
                          style={styles.input}
                          keyboardType="numeric"
                          placeholder="000"
                          placeholderTextColor="#424754"
                          value={formData.heightCm}
                          onChangeText={v => updateField('heightCm', v)}
                        />
                      </View>
                    </View>

                    <Text style={[styles.sectionTitle, { marginTop: 24 }]}>BIOLOGICAL SEX</Text>
                    <View style={styles.sexContainer}>
                      {(['male', 'female', 'other'] as Sex[]).map((s) => (
                        <TouchableOpacity 
                          key={s}
                          style={[styles.sexOption, formData.biologicalSex === s && styles.sexOptionActive]}
                          onPress={() => updateField('biologicalSex', s)}
                        >
                          <Text style={[styles.sexText, formData.biologicalSex === s && styles.sexTextActive]}>{s.toUpperCase()}</Text>
                        </TouchableOpacity>
                      ))}
                    </View>

                    <Text style={[styles.sectionTitle, { marginTop: 32 }]}>DATE OF BIRTH</Text>
                    <View style={styles.dobGrid}>
                      <View style={[styles.inputGroup, { flex: 2, marginRight: 8 }]}>
                        <Text style={styles.label}>YEAR</Text>
                        <TextInput
                          style={styles.input}
                          keyboardType="numeric"
                          maxLength={4}
                          placeholder="YYYY"
                          placeholderTextColor="#424754"
                          value={formData.dobYear}
                          onChangeText={v => updateField('dobYear', v)}
                        />
                      </View>
                      <View style={[styles.inputGroup, { flex: 1, marginRight: 8 }]}>
                        <Text style={styles.label}>MM</Text>
                        <TextInput
                          style={styles.input}
                          keyboardType="numeric"
                          maxLength={2}
                          placeholder="01"
                          placeholderTextColor="#424754"
                          value={formData.dobMonth}
                          onChangeText={v => updateField('dobMonth', v)}
                        />
                      </View>
                      <View style={[styles.inputGroup, { flex: 1 }]}>
                        <Text style={styles.label}>DD</Text>
                        <TextInput
                          style={styles.input}
                          keyboardType="numeric"
                          maxLength={2}
                          placeholder="01"
                          placeholderTextColor="#424754"
                          value={formData.dobDay}
                          onChangeText={v => updateField('dobDay', v)}
                        />
                      </View>
                    </View>
                  </>
                )}

                {step === 3 && (
                  <>
                    <View style={styles.inputGroup}>
                      <Text style={styles.label}>TRAINING DAYS / WEEK</Text>
                      <View style={styles.daysRow}>
                        {[2, 3, 4, 5, 6].map(d => (
                          <TouchableOpacity 
                            key={d}
                            style={[styles.dayCircle, formData.daysPerWeek === String(d) && styles.dayCircleActive]}
                            onPress={() => updateField('daysPerWeek', String(d))}
                          >
                            <Text style={[styles.dayText, formData.daysPerWeek === String(d) && styles.dayTextActive]}>{d}</Text>
                          </TouchableOpacity>
                        ))}
                      </View>
                    </View>

                    <View style={[styles.inputGroup, { marginTop: 24 }]}>
                      <Text style={styles.label}>TARGET DURATION (MINS)</Text>
                      <TextInput
                        style={styles.input}
                        keyboardType="numeric"
                        placeholder="60"
                        placeholderTextColor="#424754"
                        value={formData.sessionDurationTarget}
                        onChangeText={v => updateField('sessionDurationTarget', v)}
                      />
                    </View>

                    <View style={styles.row}>
                      <View style={[styles.inputGroup, { flex: 1, marginRight: 12 }]}>
                        <Text style={styles.label}>REST TIMER (SEC)</Text>
                        <TextInput
                          style={styles.input}
                          keyboardType="numeric"
                          placeholder="90"
                          placeholderTextColor="#424754"
                          value={formData.restTimerDefaultSec}
                          onChangeText={v => updateField('restTimerDefaultSec', v)}
                        />
                      </View>
                      <View style={[styles.inputGroup, { flex: 1 }]}>
                        <Text style={styles.label}>UNIT SYSTEM</Text>
                        <View style={styles.unitToggle}>
                          {(['metric', 'imperial'] as Unit[]).map(u => (
                            <TouchableOpacity 
                              key={u}
                              style={[styles.unitBtn, formData.unitSystem === u && styles.unitBtnActive]}
                              onPress={() => updateField('unitSystem', u)}
                            >
                              <Text style={[styles.unitText, formData.unitSystem === u && styles.unitTextActive]}>{u[0].toUpperCase()}</Text>
                            </TouchableOpacity>
                          ))}
                        </View>
                      </View>
                    </View>
                  </>
                )}

                {step === 4 && (
                  <>
                    <Text style={styles.sectionTitle}>EQUIPMENT ACCESS</Text>
                    <View style={styles.equipmentGrid}>
                      {EQUIPMENT_OPTIONS.map(eq => (
                        <TouchableOpacity 
                          key={eq.id}
                          style={[styles.equipmentChip, formData.equipmentAccess.includes(eq.id) && styles.equipmentChipActive]}
                          onPress={() => toggleEquipment(eq.id)}
                        >
                          <FontAwesome5 name={eq.icon} size={14} color={formData.equipmentAccess.includes(eq.id) ? '#ADC6FF' : '#8c909f'} />
                          <Text style={[styles.equipmentText, formData.equipmentAccess.includes(eq.id) && styles.equipmentTextActive]}>{eq.label}</Text>
                        </TouchableOpacity>
                      ))}
                    </View>

                    <View style={[styles.inputGroup, { marginTop: 32 }]}>
                      <Text style={styles.label}>INJURIES (COMMA SEPARATED)</Text>
                      <TextInput
                        style={styles.input}
                        placeholder="e.g. Lower back pain, Rotator cuff"
                        placeholderTextColor="#424754"
                        multiline
                        value={formData.injuries}
                        onChangeText={v => updateField('injuries', v)}
                      />
                    </View>

                    <View style={[styles.inputGroup, { marginTop: 16 }]}>
                      <Text style={styles.label}>AVOID MOVEMENTS</Text>
                      <TextInput
                        style={styles.input}
                        placeholder="e.g. Back squats, Burpees"
                        placeholderTextColor="#424754"
                        multiline
                        value={formData.avoidMovements}
                        onChangeText={v => updateField('avoidMovements', v)}
                      />
                    </View>
                  </>
                )}

                {step === 5 && (
                  <>
                    <Text style={styles.sectionTitle}>BASE ACTIVITY LEVEL</Text>
                    <View style={styles.objectivesList}>
                      {ACTIVITY_LEVELS.map(lvl => (
                        <TouchableOpacity
                          key={lvl.id}
                          style={[styles.objectiveCard, formData.activityLevel === lvl.id && { borderColor: '#ADC6FF', backgroundColor: 'rgba(173, 198, 255, 0.05)' }]}
                          onPress={() => updateField('activityLevel', lvl.id)}
                        >
                          <View style={styles.cardTextContent}>
                            <Text style={[styles.objLabel, formData.activityLevel === lvl.id && { color: '#ADC6FF' }]}>{lvl.label}</Text>
                            <Text style={styles.objDesc}>{lvl.desc}</Text>
                          </View>
                        </TouchableOpacity>
                      ))}
                    </View>

                    <Text style={[styles.sectionTitle, { marginTop: 32 }]}>DIET TYPE</Text>
                    <View style={styles.equipmentGrid}>
                      {DIET_OPTIONS.map(diet => (
                        <TouchableOpacity
                          key={diet.id}
                          style={[styles.equipmentChip, formData.dietType === diet.id && styles.equipmentChipActive]}
                          onPress={() => updateField('dietType', diet.id)}
                        >
                          <Text style={[styles.equipmentText, formData.dietType === diet.id && styles.equipmentTextActive]}>{diet.label}</Text>
                        </TouchableOpacity>
                      ))}
                    </View>

                    <View style={[styles.inputGroup, { marginTop: 32 }]}>
                      <Text style={styles.label}>MEALS PER DAY</Text>
                      <View style={styles.daysRow}>
                        {[2, 3, 4, 5, 6].map(m => (
                          <TouchableOpacity
                            key={m}
                            style={[styles.dayCircle, formData.mealFrequency === String(m) && styles.dayCircleActive]}
                            onPress={() => updateField('mealFrequency', String(m))}
                          >
                            <Text style={[styles.dayText, formData.mealFrequency === String(m) && styles.dayTextActive]}>{m}</Text>
                          </TouchableOpacity>
                        ))}
                      </View>
                    </View>
                  </>
                )}
              </View>

              {error && <Text style={styles.errorText}>{error}</Text>}

              {/* Navigation Buttons */}
              <View style={styles.footer}>
                {step > 1 && (
                  <TouchableOpacity style={styles.backBtn} onPress={prevStep}>
                    <MaterialIcons name="chevron-left" size={28} color="#8c909f" />
                  </TouchableOpacity>
                )}
                
                <TouchableOpacity 
                  style={[styles.primaryBtn, step === 1 && { flex: 1 }]} 
                  onPress={step === 5 ? handleSubmit : nextStep}
                  disabled={isLoading}
                >
                  <LinearGradient
                    colors={[Colors.dark.primary, Colors.dark.primaryContainer]}
                    style={styles.btnGradient}
                  >
                    <Text style={styles.btnText}>{isLoading ? 'SYNCING...' : step === 5 ? 'FINALIZE' : 'NEXT PHASE'}</Text>
                    <MaterialIcons name={step === 5 ? 'check' : 'chevron-right'} size={24} color="#002e6a" />
                  </LinearGradient>
                </TouchableOpacity>
              </View>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </View>
    </TouchableWithoutFeedback>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0D0D0D' },
  keyboardView: { flex: 1 },
  scrollContent: { flexGrow: 1 },
  content: { padding: 24, paddingTop: 60, paddingBottom: 40 },
  header: { alignItems: 'center', marginBottom: 32 },
  stepIndicator: { flexDirection: 'row', alignItems: 'center', marginBottom: 20 },
  stepDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: '#1C1B1B', borderWidth: 1, borderColor: '#424754' },
  stepDotActive: { backgroundColor: '#ADC6FF', borderColor: '#ADC6FF' },
  stepLine: { width: 30, height: 1, backgroundColor: '#1C1B1B' },
  stepLineActive: { backgroundColor: '#ADC6FF' },
  title: { fontFamily: 'BarlowBold', fontSize: 40, color: '#F5F5F5', fontStyle: 'italic', letterSpacing: -1 },
  subtitle: { fontFamily: 'JetBrainsMono', fontSize: 10, color: '#FFB690', letterSpacing: 2, marginTop: 4 },
  formContainer: { width: '100%', minHeight: 400 },
  sectionTitle: { fontFamily: 'JetBrainsMono', fontSize: 11, color: '#8c909f', letterSpacing: 2, marginBottom: 16 },
  objectivesList: { gap: 10 },
  objectiveCard: { flexDirection: 'row', alignItems: 'center', padding: 14, borderRadius: 16, backgroundColor: '#1C1B1B', borderWidth: 1, borderColor: 'rgba(66, 71, 84, 0.2)' },
  iconBox: { width: 40, height: 40, borderRadius: 10, alignItems: 'center', justifyContent: 'center', marginRight: 16 },
  cardTextContent: { flex: 1 },
  objLabel: { fontFamily: 'BarlowBold', fontSize: 16, color: '#F5F5F5', letterSpacing: 1 },
  objDesc: { fontFamily: 'InterRegular', fontSize: 11, color: '#8c909f' },
  experienceList: { gap: 8 },
  experienceCard: { padding: 14, borderRadius: 12, backgroundColor: '#1C1B1B', borderWidth: 1, borderColor: 'rgba(66, 71, 84, 0.2)' },
  experienceCardActive: { borderColor: '#ADC6FF', backgroundColor: 'rgba(173, 198, 255, 0.05)' },
  expHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 },
  expLabel: { fontFamily: 'JetBrainsMono', fontSize: 13, color: '#8c909f' },
  expLabelActive: { color: '#ADC6FF' },
  starsRow: { flexDirection: 'row', gap: 2 },
  expDesc: { fontFamily: 'InterRegular', fontSize: 11, color: '#6e717d' },
  row: { flexDirection: 'row' },
  inputGroup: { gap: 8, marginBottom: 16 },
  label: { fontFamily: 'JetBrainsMono', fontSize: 10, color: '#8c909f', letterSpacing: 1, marginLeft: 4 },
  input: { backgroundColor: '#1C1B1B', borderRadius: 12, padding: 16, color: '#F5F5F5', fontFamily: 'JetBrainsMono', fontSize: 16, borderWidth: 1, borderColor: 'rgba(66, 71, 84, 0.2)' },
  sexContainer: { flexDirection: 'row', gap: 8 },
  sexOption: { flex: 1, padding: 14, borderRadius: 10, backgroundColor: '#1C1B1B', alignItems: 'center', borderWidth: 1, borderColor: 'rgba(66, 71, 84, 0.2)' },
  sexOptionActive: { borderColor: '#ADC6FF', backgroundColor: 'rgba(173, 198, 255, 0.05)' },
  sexText: { fontFamily: 'JetBrainsMono', fontSize: 12, color: '#8c909f' },
  sexTextActive: { color: '#ADC6FF' },
  dobGrid: { flexDirection: 'row' },
  daysRow: { flexDirection: 'row', justifyContent: 'space-between' },
  dayCircle: { width: 48, height: 48, borderRadius: 24, backgroundColor: '#1C1B1B', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(66, 71, 84, 0.2)' },
  dayCircleActive: { backgroundColor: '#ADC6FF', borderColor: '#ADC6FF' },
  dayText: { fontFamily: 'BarlowBold', fontSize: 18, color: '#8c909f' },
  dayTextActive: { color: '#002e6a' },
  unitToggle: { flexDirection: 'row', backgroundColor: '#1C1B1B', borderRadius: 12, padding: 4 },
  unitBtn: { flex: 1, padding: 12, borderRadius: 8, alignItems: 'center' },
  unitBtnActive: { backgroundColor: '#ADC6FF' },
  unitText: { fontFamily: 'BarlowBold', fontSize: 16, color: '#8c909f' },
  unitTextActive: { color: '#002e6a' },
  equipmentGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  equipmentChip: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, paddingHorizontal: 16, borderRadius: 20, backgroundColor: '#1C1B1B', gap: 8, borderWidth: 1, borderColor: 'rgba(66, 71, 84, 0.2)' },
  equipmentChipActive: { borderColor: '#ADC6FF', backgroundColor: 'rgba(173, 198, 255, 0.05)' },
  equipmentText: { fontFamily: 'JetBrainsMono', fontSize: 10, color: '#8c909f' },
  equipmentTextActive: { color: '#ADC6FF' },
  errorText: { color: '#FF4D4D', fontFamily: 'InterRegular', fontSize: 12, textAlign: 'center', marginTop: 10 },
  footer: { flexDirection: 'row', marginTop: 40, gap: 12, alignItems: 'center' },
  backBtn: { width: 56, height: 56, borderRadius: 16, backgroundColor: '#1C1B1B', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(66, 71, 84, 0.2)' },
  primaryBtn: { flex: 1, borderRadius: 16, overflow: 'hidden' },
  btnGradient: { flexDirection: 'row', paddingVertical: 18, alignItems: 'center', justifyContent: 'center', gap: 10 },
  btnText: { fontFamily: 'BarlowBold', color: '#002e6a', fontSize: 18, letterSpacing: 1 }
});
