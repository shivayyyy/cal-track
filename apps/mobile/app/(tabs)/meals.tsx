import React, { useState, useMemo, useEffect } from 'react';
import { apiClient } from '@/src/api/client';
import {
  StyleSheet,
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Modal,
  Platform,
  Dimensions,
  Animated
} from 'react-native';
import { MaterialIcons, FontAwesome5 } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, G } from 'react-native-svg';
import { Tabs } from 'expo-router';

// --- THEME & CONSTANTS ---
const THEME = {
  bg: '#131313',
  card: '#1C1B1B',
  cardActive: 'rgba(173, 198, 255, 0.05)',
  border: '#2A2A2A',
  accentBlue: '#ADC6FF',
  accentGreen: '#4AE176',
  accentOrange: '#FFB690',
  accentRed: '#FF4D4D',
  text: '#F5F5F5',
  textMuted: '#8c909f',
};

const SCREEN_WIDTH = Dimensions.get('window').width;

// --- UTILS & ALGORITHM ---
function calculateNutrition(data: any) {
  const w = parseFloat(data.weight) || 75;
  const h = parseFloat(data.height) || 175;
  const age = parseInt(data.age) || 25;
  
  // 1. BMR (Mifflin-St Jeor)
  let bmr = (10 * w) + (6.25 * h) - (5 * age);
  bmr += data.sex === 'Male' ? 5 : -161;

  // 2. TDEE
  const multipliers: any = {
    'Sedentary': 1.2,
    'Lightly active': 1.375,
    'Moderately active': 1.55,
    'Very active': 1.725
  };
  const tdee = bmr * (multipliers[data.activity] || 1.375);

  // 3. Goal Target
  let target = tdee;
  let pMult = 1.8;
  
  if (data.goal === 'Lose Fat') {
    target = tdee - 400;
    pMult = 2.2;
  } else if (data.goal === 'Build Muscle') {
    target = tdee + 250;
    pMult = 2.0;
  } else if (data.goal === 'Body Recomp') {
    pMult = 2.2;
  }

  // 4. Macros
  const proteinG = Math.round(w * pMult);
  const proteinCals = proteinG * 4;
  
  const fatCals = target * 0.25;
  const fatG = Math.round(fatCals / 9);
  
  const carbCals = target - proteinCals - fatCals;
  const carbsG = Math.max(0, Math.round(carbCals / 4));

  // 5. Water
  const baseWater = w * 35;
  const trainingAdd = (data.trainingDays * 500) / 7;
  const waterL = ((baseWater + trainingAdd) / 1000).toFixed(1);

  return {
    bmr: Math.round(bmr),
    tdee: Math.round(tdee),
    targetKcal: Math.round(target),
    restKcal: Math.round(target * 0.85),
    macros: {
      p: proteinG,
      c: carbsG,
      f: fatG,
      pPct: Math.round((proteinCals / target) * 100),
      cPct: Math.round((carbCals / target) * 100),
      fPct: Math.round((fatCals / target) * 100),
    },
    waterL: parseFloat(waterL)
  };
}

// --- COMPONENTS ---

const Header = ({ title, subtitle, showBack, onBack }: any) => {
  const insets = useSafeAreaInsets();
  return (
    <View style={{ paddingTop: insets.top + 16, paddingHorizontal: 24, paddingBottom: 16 }}>
      {showBack && (
        <TouchableOpacity style={{ marginBottom: 16 }} onPress={onBack}>
          <MaterialIcons name="arrow-back" size={24} color={THEME.text} />
        </TouchableOpacity>
      )}
      {subtitle && <Text style={styles.headerSubtitle}>{subtitle}</Text>}
      <Text style={styles.headerTitle}>{title}</Text>
    </View>
  );
};

const ProgressBar = ({ current, total }: { current: number, total: number }) => (
  <View style={styles.progressBarBg}>
    <View style={[styles.progressBarFill, { width: `${(current / total) * 100}%` }]} />
  </View>
);

const RingChart = ({ consumed, target, size = 180, strokeWidth = 14 }: any) => {
  const r = (size - strokeWidth) / 2;
  const cx = size / 2;
  const cy = size / 2;
  const circumference = 2 * Math.PI * r;
  
  const pct = Math.min(consumed / target, 1);
  const strokeDashoffset = circumference - (pct * circumference);
  const isOver = consumed > target;

  return (
    <View style={{ width: size, height: size, alignSelf: 'center', marginVertical: 32 }}>
      <Svg width={size} height={size}>
        <G rotation="-90" origin={`${cx}, ${cy}`}>
          <Circle cx={cx} cy={cy} r={r} stroke={THEME.border} strokeWidth={strokeWidth} fill="transparent" />
          <Circle 
            cx={cx} cy={cy} r={r} 
            stroke={isOver ? THEME.accentRed : THEME.accentBlue} 
            strokeWidth={strokeWidth} 
            strokeDasharray={circumference} 
            strokeDashoffset={strokeDashoffset} 
            strokeLinecap="round" 
            fill="transparent" 
          />
        </G>
      </Svg>
      <View style={[StyleSheet.absoluteFill, { justifyContent: 'center', alignItems: 'center' }]}>
        <Text style={styles.ringValue}>{consumed.toLocaleString()}</Text>
        <Text style={styles.ringNote}>of {target.toLocaleString()} kcal</Text>
        <Text style={[styles.ringSub, { color: isOver ? THEME.accentRed : THEME.accentGreen }]}>
          {isOver ? `${(consumed - target).toLocaleString()} over` : `${(target - consumed).toLocaleString()} remaining`}
        </Text>
      </View>
    </View>
  );
}

const MacroBar = ({ label, consumed, target, color }: any) => (
  <View style={{ marginBottom: 12 }}>
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
      <Text style={styles.macroLabel}>{label}  {consumed}/{target}g</Text>
    </View>
    <View style={[styles.macroBarBg, { height: 6 }]}>
      <View style={[styles.macroBarFill, { width: `${Math.min((consumed / target) * 100, 100)}%`, backgroundColor: color, height: 6 }]} />
    </View>
  </View>
);

// --- LOCK SWITCH ---
const IS_LOCKED = true;

// --- MAIN SCREEN ---
export default function MealsScreen() {
  const insets = useSafeAreaInsets();

  // Navigation State
  const [viewState, setViewState] = useState<'selector' | 'wizard' | 'summary' | 'dashboard'>('selector');
  const [wizardStep, setWizardStep] = useState(1);
  const [isLoading, setIsLoading] = useState(true);

  // Backend Data State
  const [dashboardData, setDashboardData] = useState<any>(null);

  // Setup Data State
  const [setupData, setSetupData] = useState({
    sex: 'Male',
    age: '28',
    height: '175',
    weight: '78',
    goal: 'Lose Fat',
    activity: 'Lightly active',
    trainingDays: 4,
    diet: []
  });

  // Derived Plan State
  const plan = useMemo(() => calculateNutrition(setupData), [setupData]);

  // Modal State
  const [logFoodVisible, setLogFoodVisible] = useState(false);
  const [selectedSlot, setSelectedSlot] = useState<any>(null);

  if (IS_LOCKED) {
    return (
      <View style={[styles.container, { justifyContent: 'center', alignItems: 'center', padding: 40 }]}>
        <View style={styles.lockIconContainer}>
          <MaterialIcons name="lock" size={48} color={THEME.accentBlue} />
        </View>
        <Text style={styles.lockTitle}>NUTRITION ENGINE</Text>
        <View style={styles.lockBadge}>
          <Text style={styles.lockBadgeText}>COMING SOON</Text>
        </View>
        <Text style={styles.lockDesc}>
          The personal nutrition and meal planning engine is currently in development. Open for select users in future protocol updates.
        </Text>
        <View style={styles.lockDivider} />
        <Text style={styles.lockFooter}>STAY HUNGRY. STAY DISCIPLINED.</Text>
      </View>
    );
  }

  // --- ACTIONS ---

  const fetchDashboard = async () => {
    try {
      setIsLoading(true);
      const res = await apiClient.get('/meal/dashboard');
      if (res.data && res.data.needsSetup) {
        setViewState('selector');
      } else if (res.data) {
        setDashboardData(res.data);
        setViewState('dashboard');
      }
    } catch (e) {
      console.error(e);
      setViewState('selector');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboard();
  }, []);

  const handleFinishSetup = async () => {
    try {
      await apiClient.patch('/meal/profile', {
        goal: setupData.goal,
        dietPreference: JSON.stringify(setupData.diet),
        sex: setupData.sex,
        age: setupData.age,
        heightCm: setupData.height,
        weightKg: setupData.weight,
        activityLevel: setupData.activity,
        trainingDaysPerWeek: setupData.trainingDays,
        bmrKcal: plan.bmr,
        tdeeKcal: plan.tdee,
        targetKcalTraining: plan.targetKcal,
        targetKcalRest: plan.restKcal,
        proteinG: plan.macros.p,
        carbsG: plan.macros.c,
        fatG: plan.macros.f,
        waterMl: plan.waterL * 1000
      });
      fetchDashboard();
    } catch (e) {
      console.error(e);
    }
  };

  const handleWaterIncrement = async (ml: number) => {
    if (!dashboardData) return;
    try {
      // Optimistic up
      setDashboardData({ ...dashboardData, waterMl: (dashboardData.waterMl || 0) + ml });
      await apiClient.post('/progress/body', { waterMl: ml });
    } catch (e) {
      console.error(e);
      fetchDashboard();
    }
  };

  const handleLogFood = async (food: any) => {
    if (!selectedSlot) return;
    try {
      await apiClient.post('/meal/log', {
        mealSlot: selectedSlot.slotName,
        foodName: food.name,
        amountG: food.amountG,
        kcal: food.kcal,
        proteinG: food.p,
        carbsG: food.c,
        fatG: food.f
      });
      setLogFoodVisible(false);
      fetchDashboard();
    } catch (e) {
      console.error(e);
    }
  };

  // --- RENDERERS ---

  const updateSetup = (key: string, value: any) => setSetupData(prev => ({ ...prev, [key]: value }));

  const nextStep = () => {
    if (wizardStep < 8) setWizardStep(wizardStep + 1);
    else setViewState('summary');
  };

  const currentStepTitle = [
    '', 'ABOUT YOU', 'ABOUT YOU', 'YOUR BODY', 'YOUR BODY', 
    'YOUR GOAL', 'YOUR LIFESTYLE', 'YOUR TRAINING', 'YOUR DIET'
  ][wizardStep];

  if (isLoading) {
    return <View style={[styles.container, { justifyContent: 'center', alignItems: 'center' }]} />;
  }

  if (viewState === 'selector') {
    return (
      <View style={styles.container}>
        <Tabs.Screen options={{ tabBarStyle: { display: 'none' } }} />
        <Header 
          title="HOW DO YOU WANT TO BUILD YOUR NUTRITION PLAN?" 
          subtitle="SETUP METHOD" 
        />
        <ScrollView style={{ paddingHorizontal: 24, flex: 1 }}>
          <TouchableOpacity style={styles.methodCard} onPress={() => { /* Mock AI Flow */ }}>
            <Text style={styles.methodTitle}>✦ AI PLAN</Text>
            <Text style={styles.methodDesc}>
              Chat with the nutrition AI. Tell it your goals, food preferences, and allergies in natural language. It builds a personalised plan for you.
            </Text>
            <Text style={styles.methodDesc}>Best for: people who want full customisation and don't mind a few questions.</Text>
            <Text style={styles.methodBtn}>Start AI Plan →</Text>
          </TouchableOpacity>

          <TouchableOpacity style={[styles.methodCard, { marginTop: 16 }]} onPress={() => setViewState('wizard')}>
            <Text style={styles.methodTitle}>⚙ QUICK SETUP</Text>
            <Text style={styles.methodDesc}>
              Answer 8 structured questions. Our algorithm calculates your TDEE, macros, and water goal instantly. No AI needed.
            </Text>
            <Text style={styles.methodDesc}>Best for: people who want fast setup with proven scientific formulas.</Text>
            <Text style={styles.methodBtn}>Quick Setup →</Text>
          </TouchableOpacity>

          <Text style={{ color: THEME.textMuted, fontFamily: 'Barlow', textAlign: 'center', marginTop: 32 }}>
            You can switch methods later in Settings.
          </Text>
        </ScrollView>
      </View>
    );
  }

  if (viewState === 'wizard') {
    return (
      <View style={styles.container}>
        <Tabs.Screen options={{ tabBarStyle: { display: 'none' } }} />
        <View style={{ paddingTop: insets.top }}>
          <ProgressBar current={wizardStep} total={8} />
          <Header 
            title={
              wizardStep === 1 ? "What is your biological sex?" :
              wizardStep === 2 ? "What is your age?" :
              wizardStep === 3 ? "How tall are you?" :
              wizardStep === 4 ? "What is your current weight?" :
              wizardStep === 5 ? "What is your primary goal right now?" :
              wizardStep === 6 ? "Outside of the gym, how active are you daily?" :
              wizardStep === 7 ? "How many days per week do you plan to train?" :
              "Any dietary preferences?"
            } 
            subtitle={`${currentStepTitle}   ${wizardStep} of 8`}
            showBack={true}
            onBack={() => wizardStep === 1 ? setViewState('selector') : setWizardStep(wizardStep - 1)}
          />
        </View>

        <ScrollView style={{ paddingHorizontal: 24, flex: 1 }}>
          {/* STEP 1: SEX */}
          {wizardStep === 1 && (
            <View style={{ flexDirection: 'row', gap: 16 }}>
              {['Male', 'Female'].map(s => (
                <TouchableOpacity 
                  key={s} 
                  style={[styles.wizCard, setupData.sex === s && styles.wizCardActive]} 
                  onPress={() => updateSetup('sex', s)}
                >
                  <Text style={[styles.wizCardTitle, setupData.sex === s && { color: THEME.accentBlue }]}>{s}</Text>
                </TouchableOpacity>
              ))}
            </View>
          )}

          {/* STEP 2: AGE */}
          {wizardStep === 2 && (
            <View>
              <TextInput 
                style={styles.inputLarge} 
                value={setupData.age} 
                onChangeText={v => updateSetup('age', v)} 
                keyboardType="numeric" 
                maxLength={3}
              />
              <Text style={styles.helperText}>Used for BMR calculation.</Text>
            </View>
          )}

          {/* STEP 3: HEIGHT */}
          {wizardStep === 3 && (
            <View>
              <View style={styles.inputContainer}>
                <TextInput 
                  style={styles.inputLarge} 
                  value={setupData.height} 
                  onChangeText={v => updateSetup('height', v)} 
                  keyboardType="numeric" 
                  maxLength={3}
                />
                <Text style={styles.inputLabelInside}>cm</Text>
              </View>
            </View>
          )}

          {/* STEP 4: WEIGHT */}
          {wizardStep === 4 && (
            <View>
              <View style={styles.inputContainer}>
                <TextInput 
                  style={styles.inputLarge} 
                  value={setupData.weight} 
                  onChangeText={v => updateSetup('weight', v)} 
                  keyboardType="numeric" 
                  maxLength={5}
                />
                <Text style={styles.inputLabelInside}>kg</Text>
              </View>
              <Text style={styles.helperText}>💡 Use your weight from this morning if possible.</Text>
            </View>
          )}

          {/* STEP 5: GOAL */}
          {wizardStep === 5 && (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 12 }}>
              {[
                { id: 'Lose Fat', icon: '🔥', detail: '-400 kcal/day' },
                { id: 'Build Muscle', icon: '💪', detail: '+250 kcal/day' },
                { id: 'Maintain', icon: '⚖️', detail: '±0 kcal' },
                { id: 'Body Recomp', icon: '⚡', detail: 'TDEE only, high protein' }
              ].map(g => (
                <TouchableOpacity 
                  key={g.id} 
                  style={[styles.wizCard, { width: '48%' }, setupData.goal === g.id && styles.wizCardActive]}
                  onPress={() => updateSetup('goal', g.id)}
                >
                  <Text style={{ fontSize: 24, marginBottom: 8 }}>{g.icon}</Text>
                  <Text style={[styles.wizCardTitle, setupData.goal === g.id && { color: THEME.accentBlue }]}>{g.id}</Text>
                  <Text style={styles.wizCardDesc}>{g.detail}</Text>
                </TouchableOpacity>
              ))}
            </View>
          )}

          {/* STEP 6: ACTIVITY */}
          {wizardStep === 6 && (
            <View style={{ gap: 12 }}>
               {[
                { id: 'Sedentary', desc: 'Desk job, drive to work, minimal walking (×1.2)' },
                { id: 'Lightly active', desc: 'Light daily walking, standing job part-time (×1.375)' },
                { id: 'Moderately active', desc: 'On feet most of the day, some manual work (×1.55)' },
                { id: 'Very active', desc: 'Physical job, on feet all day, manual labour (×1.725)' }
              ].map(a => (
                <TouchableOpacity 
                  key={a.id} 
                  style={[styles.wizRowCard, setupData.activity === a.id && styles.wizCardActive]}
                  onPress={() => updateSetup('activity', a.id)}
                >
                  <View style={[styles.radioCircle, setupData.activity === a.id && styles.radioCircleActive]}>
                    {setupData.activity === a.id && <View style={styles.radioDot} />}
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.wizCardTitle, setupData.activity === a.id && { color: THEME.accentBlue }]}>{a.id}</Text>
                    <Text style={styles.wizCardDesc}>{a.desc}</Text>
                  </View>
                </TouchableOpacity>
              ))}
              <Text style={[styles.helperText, { marginTop: 16 }]}>💡 This does NOT include your gym workouts. Those are added automatically.</Text>
            </View>
          )}

          {/* STEP 7: TRAINING DAYS */}
          {wizardStep === 7 && (
            <View>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 12 }}>
                {[2,3,4,5,6,7].map(d => (
                  <TouchableOpacity 
                    key={d} 
                    style={[styles.wizCard, { width: '30%', paddingVertical: 24 }, setupData.trainingDays === d && styles.wizCardActive]}
                    onPress={() => updateSetup('trainingDays', d)}
                  >
                    <Text style={[styles.wizCardTitle, { fontSize: 24, textAlign: 'center' }, setupData.trainingDays === d && { color: THEME.accentBlue }]}>{d}</Text>
                  </TouchableOpacity>
                ))}
              </View>
              <Text style={styles.helperText}>On rest days your calorie target adjusts down by ~15%.</Text>
            </View>
          )}

          {/* STEP 8: DIET */}
          {wizardStep === 8 && (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 12 }}>
               {[
                { id: 'No restriction', icon: '🥩' },
                { id: 'Vegetarian', icon: '🌱' },
                { id: 'Vegan', icon: '🌿' },
                { id: 'Pescatarian', icon: '🐟' },
                { id: 'Carnivore', icon: '🫘' },
                { id: 'Gluten-free', icon: '🌾' }
              ].map(d => {
                const isSelected = setupData.diet.includes(d.id as never);
                return (
                <TouchableOpacity 
                  key={d.id} 
                  style={[styles.wizCard, { width: '48%' }, isSelected && styles.wizCardActive]}
                  onPress={() => {
                    if (d.id === 'No restriction') updateSetup('diet', []);
                    else {
                      let newDiet = Array.isArray(setupData.diet) ? [...setupData.diet] : [];
                      if (isSelected) newDiet = newDiet.filter(x => x !== d.id);
                      else newDiet = [...newDiet.filter(x => x !== 'No restriction'), d.id];
                      updateSetup('diet', newDiet);
                    }
                  }}
                >
                  <Text style={{ fontSize: 24, marginBottom: 8 }}>{d.icon}</Text>
                  <Text style={[styles.wizCardTitle, isSelected && { color: THEME.accentBlue }]}>{d.id}</Text>
                </TouchableOpacity>
              )})}
            </View>
          )}

        </ScrollView>
        <TouchableOpacity style={styles.primaryBtn} onPress={nextStep}>
          <Text style={styles.primaryBtnText}>{wizardStep === 8 ? 'FINISH SETUP' : 'CONTINUE →'}</Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (viewState === 'summary') {
    return (
      <View style={styles.container}>
        <Tabs.Screen options={{ tabBarStyle: { display: 'none' } }} />
        <Header title="YOUR NUTRITION PLAN" subtitle="CALCULATED FROM YOUR ANSWERS" />
        <ScrollView style={{ paddingHorizontal: 24 }}>
          
          <View style={{ flexDirection: 'row', gap: 16, marginBottom: 32 }}>
            <View style={styles.statsCardLg}>
              <Text style={styles.statsValue}>{plan.targetKcal}</Text>
              <Text style={styles.wizCardDesc}>kcal training</Text>
            </View>
            <View style={styles.statsCardLg}>
              <Text style={styles.statsValue}>{plan.restKcal}</Text>
              <Text style={styles.wizCardDesc}>kcal rest day</Text>
            </View>
          </View>

          <Text style={styles.sectionHeader}>DAILY MACROS (TRAINING DAY)</Text>
          <View style={styles.summaryBox}>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Protein</Text>
              <Text style={styles.summaryStat}>{plan.macros.p}g</Text>
              <Text style={styles.summaryPct}>{plan.macros.pPct}%</Text>
              <View style={[styles.miniBar, { backgroundColor: THEME.accentBlue, width: `${plan.macros.pPct}%`}]} />
            </View>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Carbs</Text>
              <Text style={styles.summaryStat}>{plan.macros.c}g</Text>
              <Text style={styles.summaryPct}>{plan.macros.cPct}%</Text>
              <View style={[styles.miniBar, { backgroundColor: THEME.accentOrange, width: `${plan.macros.cPct}%`}]} />
            </View>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Fat</Text>
              <Text style={styles.summaryStat}>{plan.macros.f}g</Text>
              <Text style={styles.summaryPct}>{plan.macros.fPct}%</Text>
              <View style={[styles.miniBar, { backgroundColor: '#FFA726', width: `${plan.macros.fPct}%`}]} />
            </View>
          </View>

          <Text style={[styles.sectionHeader, { marginTop: 24 }]}>WATER GOAL</Text>
          <Text style={{ fontFamily: 'Barlow', fontSize: 18, color: THEME.text }}>{plan.waterL} litres / day</Text>

          <Text style={[styles.sectionHeader, { marginTop: 24 }]}>WEEKLY GOAL</Text>
          <Text style={{ fontFamily: 'Barlow', fontSize: 18, color: THEME.text }}>
            {setupData.goal === 'Lose Fat' ? 'Lose ~0.38 kg/week' : 
             setupData.goal === 'Build Muscle' ? 'Gain ~0.25 kg/week' : 'Maintain current weight'}
          </Text>

          <Text style={styles.creditText}>Based on: Mifflin-St Jeor BMR + Harris-Benedict activity factor</Text>

        </ScrollView>
        <View style={{ padding: 24 }}>
          <TouchableOpacity style={styles.primaryBtn} onPress={handleFinishSetup}>
            <Text style={styles.primaryBtnText}>Looks good — Let's go! →</Text>
          </TouchableOpacity>
          <TouchableOpacity style={{ marginTop: 16 }} onPress={() => { setViewState('wizard'); setWizardStep(1); }}>
            <Text style={[styles.primaryBtnText, { color: THEME.textMuted }]}>Adjust these numbers</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  // --- DASHBOARD (SCREEN M1) ---
  const dKcal = dashboardData?.consumed?.kcal || 0;
  const dP = dashboardData?.consumed?.protein || 0;
  const dC = dashboardData?.consumed?.carbs || 0;
  const dF = dashboardData?.consumed?.fat || 0;
  const dWater = dashboardData?.waterMl || 0;
  const dTargetKcal = dashboardData?.profile?.targetKcalTraining || plan.targetKcal;
  const dTargetP = dashboardData?.profile?.proteinG || plan.macros.p;
  const dTargetC = dashboardData?.profile?.carbsG || plan.macros.c;
  const dTargetF = dashboardData?.profile?.fatG || plan.macros.f;
  const dTargetW = dashboardData?.profile?.waterMl || (plan.waterL * 1000);
  const slots = dashboardData?.plan?.slots || [];

  return (
    <View style={styles.container}>
      <Header title={new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })} subtitle="NUTRITION" />
      <ScrollView style={{ paddingHorizontal: 24, flex: 1 }}>
        <View style={styles.cardSection}>
          <Text style={styles.sectionHeader}>CALORIES TODAY</Text>
          
          <RingChart consumed={dKcal} target={dTargetKcal} />

          <View style={{ marginTop: 16 }}>
            <MacroBar label="PRO" consumed={dP} target={dTargetP} color={THEME.accentBlue} />
            <MacroBar label="CARB" consumed={dC} target={dTargetC} color={THEME.accentOrange} />
            <MacroBar label="FAT" consumed={dF} target={dTargetF} color="#FFA726" />
          </View>
        </View>

        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 32, marginBottom: 12 }}>
          <Text style={styles.sectionHeader}>WATER</Text>
          <Text style={styles.sectionHeader}>{(dWater/1000).toFixed(1)} / {(dTargetW/1000).toFixed(1)} L</Text>
        </View>
        <View style={styles.cardSection}>
          <View style={styles.waterTrackerBg}>
             <View style={[styles.waterTrackerFill, { width: `${Math.min((dWater / dTargetW) * 100, 100)}%` }]} />
          </View>
          <View style={{ flexDirection: 'row', gap: 12, marginTop: 16 }}>
            <TouchableOpacity style={styles.pillBtn} onPress={() => handleWaterIncrement(250)}>
              <Text style={styles.pillBtnText}>+250ml</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.pillBtn} onPress={() => handleWaterIncrement(500)}>
              <Text style={styles.pillBtnText}>+500ml</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.pillBtn}>
              <Text style={styles.pillBtnText}>+Custom</Text>
            </TouchableOpacity>
          </View>
        </View>

        <Text style={[styles.sectionHeader, { marginTop: 32, marginBottom: 16 }]}>MEALS TODAY</Text>

        {slots.map((s: any) => {
          // Calculate consumed for slot if we mapped logs to slots (for now just 0 placeholders or check foodLogs)
          const slotLogs = (dashboardData?.foodLogs || []).filter((l: any) => l.mealSlot === s.slotName);
          const slotConsumedKcal = slotLogs.reduce((acc: number, l: any) => acc + Number(l.kcal || 0), 0);
          
          return (
            <View key={s.id} style={styles.mealSlot}>
              <View style={{ flex: 1 }}>
                <Text style={styles.mealSlotTitle}>{s.slotName}</Text>
                {slotLogs.length > 0 ? (
                  <Text style={styles.mealSlotDesc}>{slotLogs.map((l:any)=>l.foodName).join(', ')}</Text>
                ) : (
                  <Text style={[styles.mealSlotDesc, { fontStyle: 'italic', color: THEME.border }]}>Not logged yet</Text>
                )}
                <View style={[styles.mealSlotBarBg, { marginTop: 8 }]}>
                  <View style={[styles.mealSlotBarFill, { width: `${Math.min((slotConsumedKcal / s.targetKcal) * 100, 100)}%` }]} />
                </View>
              </View>
              <View style={{ alignItems: 'flex-end', marginLeft: 16 }}>
                <Text style={styles.mealSlotKcal}>{slotConsumedKcal} / {s.targetKcal} kcal</Text>
                <TouchableOpacity style={styles.addFoodBtn} onPress={() => { setSelectedSlot(s); setLogFoodVisible(true); }}>
                  <MaterialIcons name="add" size={20} color="#0D0D0D" />
                </TouchableOpacity>
              </View>
            </View>
          );
        })}

        <TouchableOpacity style={{ paddingVertical: 24 }}>
          <Text style={{ color: THEME.accentBlue, fontFamily: 'Barlow', fontSize: 16 }}>+ Add meal slot</Text>
        </TouchableOpacity>

      </ScrollView>

      {/* MODALS */}
      <Modal visible={logFoodVisible} animationType="slide" transparent={true}>
        <View style={styles.modalOverlay}>
          <View style={styles.bottomSheet}>
            <View style={styles.sheetHandle} />
            <Text style={styles.sheetTitle}>LOG FOOD — {selectedSlot?.slotName || ''}</Text>
            
            <View style={styles.searchBar}>
              <MaterialIcons name="search" size={20} color={THEME.textMuted} />
              <TextInput 
                style={styles.searchInput} 
                placeholder="Search food or brand..." 
                placeholderTextColor={THEME.textMuted}
              />
            </View>

            <Text style={[styles.sectionHeader, { marginTop: 24, marginBottom: 12 }]}>RECENT</Text>
            
            <View style={styles.foodRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.foodRowTitle}>Greek yoghurt (0%) • 250g</Text>
                <Text style={styles.foodRowSub}>138 kcal • P:23g C:9g F:0g</Text>
              </View>
              <TouchableOpacity 
                style={styles.iconCircle} 
                onPress={() => handleLogFood({ name: 'Greek yoghurt (0%)', amountG: 250, kcal: 138, p: 23, c: 9, f: 0 })}
              >
                <MaterialIcons name="add" size={24} color="#0D0D0D" />
              </TouchableOpacity>
            </View>
            <View style={styles.foodRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.foodRowTitle}>Chicken breast (grilled) • 150g</Text>
                <Text style={styles.foodRowSub}>248 kcal • P:46g C:0g F:5g</Text>
              </View>
              <TouchableOpacity 
                style={styles.iconCircle} 
                onPress={() => handleLogFood({ name: 'Chicken breast (grilled)', amountG: 150, kcal: 248, p: 46, c: 0, f: 5 })}
              >
                <MaterialIcons name="add" size={24} color="#0D0D0D" />
              </TouchableOpacity>
            </View>

            <TouchableOpacity style={{ marginTop: 24 }}>
              <Text style={{ color: THEME.accentBlue, fontFamily: 'Barlow' }}>+ Create custom food</Text>
            </TouchableOpacity>

            <TouchableOpacity style={[styles.primaryBtn, { marginTop: 'auto' }]} onPress={() => setLogFoodVisible(false)}>
              <Text style={styles.primaryBtnText}>CLOSE</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

    </View>
  );
}

// --- STYLES ---

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: THEME.bg },
  headerSubtitle: { fontFamily: 'JetBrainsMono', fontSize: 10, color: THEME.textMuted, letterSpacing: 2, marginBottom: 4, textTransform: 'uppercase' },
  headerTitle: { fontFamily: 'SpaceGrotesk', fontWeight: '900', letterSpacing: -1, fontSize: 32, color: THEME.text, textTransform: 'uppercase' },
  
  progressBarBg: { height: 4, backgroundColor: THEME.border, width: '100%' },
  progressBarFill: { height: 4, backgroundColor: THEME.accentBlue },

  sectionHeader: { fontFamily: 'SpaceGrotesk', fontWeight: '700', fontSize: 18, color: THEME.textMuted, letterSpacing: 1, textTransform: 'uppercase' },
  
  cardSection: { backgroundColor: THEME.card, borderRadius: 16, padding: 24, borderWidth: 1, borderColor: THEME.border },
  
  // Method Selector
  methodCard: { backgroundColor: THEME.card, borderRadius: 16, padding: 24, borderWidth: 1, borderColor: THEME.border },
  methodTitle: { fontFamily: 'SpaceGrotesk', fontWeight: '700', fontSize: 24, color: THEME.text, marginBottom: 12 },
  methodDesc: { fontFamily: 'InterRegular', fontSize: 14, color: THEME.textMuted, lineHeight: 20, marginBottom: 12 },
  methodBtn: { fontFamily: 'JetBrainsMono', fontSize: 14, color: THEME.accentBlue, marginTop: 8 },

  // Wizard Elements
  wizCard: { backgroundColor: THEME.card, padding: 16, borderRadius: 12, borderWidth: 2, borderColor: THEME.border, alignItems: 'center' },
  wizCardActive: { borderColor: THEME.accentBlue, backgroundColor: THEME.cardActive },
  wizCardTitle: { fontFamily: 'InterBold', fontSize: 16, color: THEME.text, textAlign: 'center' },
  wizCardDesc: { fontFamily: 'InterRegular', fontSize: 13, color: THEME.textMuted, textAlign: 'center', marginTop: 4 },
  
  wizRowCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: THEME.card, padding: 16, borderRadius: 12, borderWidth: 2, borderColor: THEME.border },
  radioCircle: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: THEME.border, marginRight: 16, justifyContent: 'center', alignItems: 'center' },
  radioCircleActive: { borderColor: THEME.accentBlue },
  radioDot: { width: 12, height: 12, borderRadius: 6, backgroundColor: THEME.accentBlue },

  inputContainer: { flexDirection: 'row', alignItems: 'center' },
  inputLarge: { backgroundColor: THEME.card, color: THEME.text, fontFamily: 'JetBrainsMono', fontSize: 32, paddingVertical: 16, paddingHorizontal: 24, borderRadius: 12, borderWidth: 1, borderColor: THEME.border, minWidth: 120, textAlign: 'center' },
  inputLabelInside: { fontFamily: 'InterBold', fontSize: 20, color: THEME.textMuted, marginLeft: 16 },
  
  helperText: { fontFamily: 'InterRegular', fontSize: 14, color: THEME.textMuted, marginTop: 16 },

  primaryBtn: { backgroundColor: THEME.accentBlue, paddingVertical: 16, borderRadius: 12, alignItems: 'center', marginTop: 24, marginHorizontal: 24, marginBottom: 32 },
  primaryBtnText: { fontFamily: 'InterBold', fontSize: 16, color: '#002e6a', letterSpacing: 1 },

  // Summary
  statsCardLg: { flex: 1, backgroundColor: THEME.card, padding: 24, borderRadius: 16, borderWidth: 1, borderColor: THEME.border, alignItems: 'center' },
  statsValue: { fontFamily: 'JetBrainsMono', fontSize: 32, color: THEME.text, marginBottom: 8 },
  summaryBox: { backgroundColor: THEME.card, borderRadius: 16, padding: 16, borderWidth: 1, borderColor: THEME.border, marginTop: 12 },
  summaryRow: { flexDirection: 'row', alignItems: 'center', marginVertical: 8 },
  summaryLabel: { fontFamily: 'InterBold', fontSize: 14, color: THEME.text, width: 80 },
  summaryStat: { fontFamily: 'JetBrainsMono', fontSize: 16, color: THEME.text, width: 60, textAlign: 'right' },
  summaryPct: { fontFamily: 'JetBrainsMono', fontSize: 14, color: THEME.textMuted, width: 50, textAlign: 'right' },
  miniBar: { height: 4, borderRadius: 2, marginLeft: 16 },
  creditText: { fontFamily: 'InterRegular', fontSize: 12, color: THEME.textMuted, marginTop: 40, textAlign: 'center', fontStyle: 'italic' },

  // Dashboard Ring
  ringValue: { fontFamily: 'SpaceGrotesk', fontWeight: '900', letterSpacing: -1, fontSize: 40, color: THEME.text, marginTop: -8 },
  ringNote: { fontFamily: 'InterRegular', fontSize: 13, color: THEME.textMuted },
  ringSub: { fontFamily: 'InterBold', fontSize: 14, marginTop: 4 },

  macroLabel: { fontFamily: 'JetBrainsMono', fontSize: 11, color: THEME.textMuted },
  macroBarBg: { backgroundColor: THEME.border, borderRadius: 3, overflow: 'hidden' },
  macroBarFill: { borderRadius: 3 },

  // Dashboard Water
  waterTrackerBg: { backgroundColor: THEME.border, height: 10, borderRadius: 5, overflow: 'hidden' },
  waterTrackerFill: { backgroundColor: THEME.accentBlue, height: 10, borderRadius: 5 },
  pillBtn: { backgroundColor: THEME.card, borderWidth: 1, borderColor: THEME.border, paddingVertical: 8, paddingHorizontal: 16, borderRadius: 20 },
  pillBtnText: { fontFamily: 'JetBrainsMono', fontSize: 12, color: THEME.text },

  // Meal Slots
  mealSlot: { backgroundColor: THEME.card, borderRadius: 16, padding: 16, borderWidth: 1, borderColor: THEME.border, flexDirection: 'row', marginBottom: 12 },
  mealSlotTitle: { fontFamily: 'InterBold', fontSize: 16, color: THEME.text, marginBottom: 4 },
  mealSlotDesc: { fontFamily: 'InterRegular', fontSize: 13, color: THEME.textMuted },
  mealSlotBarBg: { height: 4, backgroundColor: THEME.border, borderRadius: 2 },
  mealSlotBarFill: { height: 4, backgroundColor: THEME.accentBlue, borderRadius: 2 },
  mealSlotKcal: { fontFamily: 'JetBrainsMono', fontSize: 12, color: THEME.text, marginBottom: 8 },
  addFoodBtn: { width: 28, height: 28, borderRadius: 14, backgroundColor: THEME.accentBlue, justifyContent: 'center', alignItems: 'center' },

  // Modal
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', justifyContent: 'flex-end' },
  bottomSheet: { backgroundColor: '#131313', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, height: '80%' },
  sheetHandle: { width: 40, height: 4, backgroundColor: THEME.border, borderRadius: 2, alignSelf: 'center', marginBottom: 24 },
  sheetTitle: { fontFamily: 'SpaceGrotesk', fontWeight: '900', letterSpacing: -1, fontSize: 24, color: THEME.text, marginBottom: 16 },
  searchBar: { flexDirection: 'row', alignItems: 'center', backgroundColor: THEME.card, paddingHorizontal: 16, height: 48, borderRadius: 12, borderWidth: 1, borderColor: THEME.border },
  searchInput: { flex: 1, marginLeft: 12, color: THEME.text, fontFamily: 'InterRegular', fontSize: 16 },
  
  foodRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: THEME.border },
  foodRowTitle: { fontFamily: 'InterBold', fontSize: 15, color: THEME.text, marginBottom: 4 },
  foodRowSub: { fontFamily: 'JetBrainsMono', fontSize: 12, color: THEME.textMuted },
  iconCircle: { width: 32, height: 32, borderRadius: 16, backgroundColor: THEME.accentBlue, justifyContent: 'center', alignItems: 'center' },

  // Lock Screen Styles
  lockIconContainer: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: 'rgba(173, 198, 255, 0.05)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 24,
    borderWidth: 1,
    borderColor: 'rgba(173, 198, 255, 0.1)',
  },
  lockTitle: {
    fontFamily: 'SpaceGrotesk',
    fontWeight: '900',
    fontSize: 28,
    color: THEME.text,
    letterSpacing: -1,
    marginBottom: 12,
    textAlign: 'center',
  },
  lockBadge: {
    backgroundColor: THEME.accentBlue,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 4,
    marginBottom: 20,
  },
  lockBadgeText: {
    fontFamily: 'JetBrainsMono',
    fontSize: 10,
    color: '#0D0D0D',
    fontWeight: '700',
  },
  lockDesc: {
    fontFamily: 'InterRegular',
    fontSize: 15,
    color: THEME.textMuted,
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: 32,
  },
  lockDivider: {
    width: 40,
    height: 1,
    backgroundColor: THEME.border,
    marginBottom: 24,
  },
  lockFooter: {
    fontFamily: 'JetBrainsMono',
    fontSize: 10,
    color: THEME.accentOrange,
    letterSpacing: 2,
    opacity: 0.6,
  }
});
