import React, { useState, useCallback, useRef } from 'react';
import {
  StyleSheet,
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Animated,
  Platform,
  Dimensions,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { BlurView } from 'expo-blur';
import { useRouter, useLocalSearchParams } from 'expo-router';
import Colors from '@/constants/Colors';
import { apiClient } from '@/src/api/client';

const { width } = Dimensions.get('window');

// ── Types ─────────────────────────────────────────────────────────────────────

interface Exercise {
  n: string;   // name
  s: number;   // sets
  r: string;   // reps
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
  sciNote?: string; // extra science note
  exercises: Exercise[];
}

interface TierData {
  desc: string;
  pairs: MusclePair[];
}

// ── Goal color mapping ─────────────────────────────────────────────────────────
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

// ── Scientifically-backed routine data ────────────────────────────────────────

const TIERS: Record<number, TierData> = {
  4: {
    desc: 'Scientifically-periodized routines for members returning from a 4+ week break. Focuses on neuromuscular re-activation, joint stability, and gradual volume re-introduction. Volume starts at ~40–50% of typical levels to prevent injury while maximizing long-term adaptation.',
    pairs: [
  // --- TEMPLATE A: Full Body Restart ---
  {
    id: 'restart_a1', name: 'Restart A1 (Posterior + Push)', badge: 'Phase 1: Activation',
    muscles: ['Glutes', 'Hamstrings', 'Chest', 'Shoulders', 'Core'],
    goal: 'general_fitness', sets_total: 12, duration: '40–50 min',
    why: 'Low volume (2 sets/ex) focuses on neuromuscular re-activation without inducing excessive muscle damage. Prioritizes the posterior chain and horizontal push to re-establish structural balance.',
    sciNote: '📖 Neuromuscular efficiency improves rapidly in weeks 1-2. 2 sets are sufficient for strength retention in detrained individuals.',
    exercises: [
      { n: 'Barbell Squat', s: 2, r: '10', rest: '90s', m: 'compound', muscle: 'Quads/Glutes', note: 'Focus on depth and bracing. 60% of pre-break load.' },
      { n: 'Barbell Bench Press', s: 2, r: '10', rest: '90s', m: 'compound', muscle: 'Chest/Triceps', note: 'Linear bar path. No tempo work yet.' },
      { n: 'Bent Over Barbell Row', s: 2, r: '10', rest: '90s', m: 'compound', muscle: 'Lats/Mid-back', note: 'Strict form. Neutral spine.' },
      { n: 'Romanian Deadlift', s: 2, r: '10', rest: '90s', m: 'compound', muscle: 'Hamstrings/Glutes', note: 'Controlled eccentric. Feel the stretch.' },
      { n: 'Dumbbell Shoulder Press', s: 2, r: '10', rest: '90s', m: 'compound', muscle: 'Shoulders', note: 'Full ROM. Sit upright.' },
      { n: 'Plank', s: 2, r: 'Hold', rest: '45s', m: 'isolation', muscle: 'Core', note: 'Stay tight. Neutral neck position.' },
    ],
  },
  {
    id: 'restart_a2', name: 'Restart A2 (Anterior + Pull)', badge: 'Phase 1: Activation',
    muscles: ['Quads', 'Lats', 'Chest', 'Core', 'Calves'],
    goal: 'general_fitness', sets_total: 12, duration: '40–50 min',
    why: 'Targets the anterior chain and vertical pull patterns. Gradual re-introduction of chin-ups and single-leg work (lunges) to test joint stability and symmetry.',
    sciNote: '📖 Connective tissue adapts slower than muscle. Lunges safely re-introduce lateral stability demands.',
    exercises: [
      { n: 'Dumbbell Lunges', s: 2, r: '10 /leg', rest: '90s', m: 'compound', muscle: 'Quads/Glutes', note: 'Control the knee path. Upright torso.' },
      { n: 'Chin-Up', s: 2, r: '8', rest: '90s', m: 'compound', muscle: 'Lats/Biceps', note: 'Use assistance if needed. Full chin over bar.' },
      { n: 'Dumbbell Bench Press', s: 2, r: '10', rest: '90s', m: 'compound', muscle: 'Chest', note: 'Greater ROM than barbell variant.' },
      { n: 'Leg Extensions', s: 2, r: '12', rest: '60s', m: 'isolation', muscle: 'Quads', note: 'High repetition. Drive blood flow to knees.' },
      { n: 'Cable Crunch', s: 2, r: '12', rest: '60s', m: 'isolation', muscle: 'Abs', note: 'Round the spine. Squeeze at bottom.' },
      { n: 'Seated Calf Raise', s: 2, r: '15', rest: '60s', m: 'isolation', muscle: 'Soleus', note: 'Slow eccentric. Full stretch.' },
    ],
  },
  {
    id: 'restart_a3', name: 'Restart A3 (Full Compound)', badge: 'Phase 1: Activation',
    muscles: ['Whole Body', 'Back', 'Quads', 'Arms', 'Core'],
    goal: 'general_fitness', sets_total: 14, duration: '45–55 min',
    why: 'A full-body circuit designed to peak systemic volume at the end of the week. Re-introduces the Deadlift and higher-rep isolation for metabolic conditioning.',
    sciNote: '📖 Deadlifts are high CNS demand. Keep RPE at 6-7 during the first 2 weeks post-break.',
    exercises: [
      { n: 'Barbell Deadlift', s: 2, r: '8', rest: '90s', m: 'compound', muscle: 'Posterior Chain', note: 'Reset each rep. No touch-and-go.' },
      { n: 'Dumbbell Flyes', s: 2, r: '12', rest: '60s', m: 'isolation', muscle: 'Chest', note: 'Wide stretch. Focus on pec adduction.' },
      { n: 'Seated Cable Rows', s: 2, r: '10', rest: '90s', m: 'compound', muscle: 'Mid-back', note: 'Chest out. Squeeze shoulder blades.' },
      { n: 'Goblet Squat', s: 2, r: '12', rest: '60s', m: 'compound', muscle: 'Quads', note: 'Deep squat. High-rep conditioning.' },
      { n: 'Alternate Hammer Curl', s: 2, r: '10', rest: '60s', m: 'isolation', muscle: 'Brachialis', note: 'Controlled speed. Elbows tucked.' },
      { n: 'Triceps Pushdown', s: 2, r: '12', rest: '60s', m: 'isolation', muscle: 'Triceps', note: 'Full extension. Constant tension.' },
      { n: 'Dead Bug', s: 2, r: '8 /side', rest: '45s', m: 'compound', muscle: 'Core', note: 'Back flat on floor. Slow movement.' },
    ],
  },
  // --- TEMPLATE B: Upper/Lower Split ---
  {
    id: 'restart_b1', name: 'Upper B1 (Push Focus)', badge: 'Phase 2: Volume',
    muscles: ['Chest', 'Shoulders', 'Triceps'],
    goal: 'general_fitness', sets_total: 16, duration: '50–60 min',
    why: 'Classic upper body push focus. Moderate volume (3 sets) for primary compounds to drive hypertrophy without overwhelming systemic recovery.',
    sciNote: '📖 Splitting volume by movement pattern allows for higher intensity per muscle group.',
    exercises: [
      { n: 'Barbell Bench Press', s: 3, r: '8', rest: '120s', m: 'compound', muscle: 'Chest', note: 'Increasing load relative to Phase 1.' },
      { n: 'Barbell Shoulder Press', s: 3, r: '8', rest: '120s', m: 'compound', muscle: 'Shoulders', note: 'Core focus. Full lockout.' },
      { n: 'Dumbbell Incline Press', s: 2, r: '10', rest: '90s', m: 'compound', muscle: 'Upper Chest', note: '45 degree angle.' },
      { n: 'Cable Crossover', s: 2, r: '12', rest: '90s', m: 'isolation', muscle: 'Chest', note: 'Constant tension finish.' },
      { n: 'Triceps Pushdown', s: 3, r: '12', rest: '90s', m: 'isolation', muscle: 'Triceps', note: 'Full elbow extension.' },
      { n: 'Dumbbell Lateral Raise', s: 2, r: '15', rest: '90s', m: 'isolation', muscle: 'Side Delts', note: 'Pinkies up. High-rep pump.' },
    ],
  },
  {
    id: 'restart_b2', name: 'Lower B2 (Quad + Glute)', badge: 'Phase 2: Volume',
    muscles: ['Quads', 'Glutes', 'Core', 'Calves'],
    goal: 'general_fitness', sets_total: 16, duration: '55–65 min',
    why: 'High-volume leg session. Focuses on squat patterns and isolation to build local muscular endurance in the quadriceps and glutes.',
    sciNote: '📖 Leg Press allows for safe quad overload with minimal spinal compression during re-adaptation.',
    exercises: [
      { n: 'Barbell Squat', s: 3, r: '8', rest: '120s', m: 'compound', muscle: 'Quads', note: 'Maintain upright torso. Controlled tempo.' },
      { n: 'Leg Press', s: 3, r: '10', rest: '120s', m: 'compound', muscle: 'Quads', note: 'Feet shoulder width. Do not bock knees.' },
      { n: 'Dumbbell Lunges', s: 2, r: '10', rest: '90s', m: 'compound', muscle: 'Glutes', note: 'Stability focus. Soft landing.' },
      { n: 'Leg Extensions', s: 3, r: '12', rest: '90s', m: 'isolation', muscle: 'Quads', note: 'Full contraction peak.' },
      { n: 'Standing Calf Raises', s: 3, r: '15', rest: '90s', m: 'isolation', muscle: 'Calves', note: '2s hold at bottom stretch.' },
      { n: 'Plank', s: 3, r: 'Hold', rest: '90s', m: 'isolation', muscle: 'Core', note: 'Advanced hold time.' },
    ],
  },
  {
    id: 'restart_b3', name: 'Upper B3 (Pull Focus)', badge: 'Phase 2: Volume',
    muscles: ['Lats', 'Mid-back', 'Biceps', 'Rear Delts'],
    goal: 'general_fitness', sets_total: 16, duration: '50–60 min',
    why: 'Pulling-dominant session to build back thickness and width. High-rep rear delt work included to improve shoulder posture after a break.',
    sciNote: '📖 Face pulls are critical for external rotator and rear delt stability during the re-entry phase.',
    exercises: [
      { n: 'Wide-Grip Lat Pulldown', s: 3, r: '8', rest: '120s', m: 'compound', muscle: 'Lats', note: 'Pull bar to upper chest.' },
      { n: 'Bent Over Barbell Row', s: 3, r: '8', rest: '120s', m: 'compound', muscle: 'Back', note: '45 degree torso angle.' },
      { n: 'One-Arm Dumbbell Row', s: 2, r: '10', rest: '90s', m: 'compound', muscle: 'Mid-back', note: 'Full stretch at bottom.' },
      { n: 'Face Pull', s: 3, r: '15', rest: '90s', m: 'isolation', muscle: 'Rear delt', note: 'Pull to face. Squeeze shoulder blades.' },
      { n: 'Barbell Curl', s: 3, r: '10', rest: '90s', m: 'isolation', muscle: 'Biceps', note: 'No swinging. Strict form.' },
      { n: 'Hammer Curls', s: 2, r: '12', rest: '90s', m: 'isolation', muscle: 'Forearms', note: 'Neutral grip.' },
    ],
  },
  {
    id: 'restart_b4', name: 'Lower B4 (Hams + Hip)', badge: 'Phase 2: Volume',
    muscles: ['Hamstrings', 'Glutes', 'Core', 'Calves'],
    goal: 'general_fitness', sets_total: 16, duration: '55–65 min',
    why: 'Posterior chain focus. Prioritizes the hip hinge (RDL) and hip thrust to build foundational glute and hamstring strength.',
    sciNote: '📖 Hip thrusts produce significantly higher glute activation than squats, aiding posterior chain recovery.',
    exercises: [
      { n: 'Romanian Deadlift', s: 3, r: '8', rest: '120s', m: 'compound', muscle: 'Hamstrings', note: 'Hinge back. Shins vertical.' },
      { n: 'Lying Leg Curls', s: 3, r: '10', rest: '90s', m: 'isolation', muscle: 'Hamstrings', note: 'Keep hips against the pad.' },
      { n: 'Barbell Hip Thrust', s: 3, r: '10', rest: '120s', m: 'compound', muscle: 'Glutes', note: 'Bar across hips. Full extension.' },
      { n: 'Bodyweight Walking Lunge', s: 2, r: '12', rest: '90s', m: 'compound', muscle: 'Glutes/Quads', note: 'Long stride focus.' },
      { n: 'Seated Calf Raise', s: 3, r: '15', rest: '90s', m: 'isolation', muscle: 'Calves', note: 'Soleus focus.' },
      { n: 'Russian Twist', s: 2, r: '15', rest: '90s', m: 'isolation', muscle: 'Obliques', note: 'Optional weight. Controlled rotate.' },
    ],
  },
  // --- TEMPLATE C: PPL Lite ---
  {
    id: 'restart_c1', name: 'Push C1 (C / S / T)', badge: 'Phase 3: Density',
    muscles: ['Chest', 'Shoulders', 'Triceps'],
    goal: 'general_fitness', sets_total: 17, duration: '60–70 min',
    why: 'High-density push session. Focuses on muscle group specificity once recovery capacity has improved.',
    exercises: [
      { n: 'Barbell Bench Press', s: 3, r: '8', rest: '120s', m: 'compound', muscle: 'Chest', note: 'Primary compound.' },
      { n: 'Dumbbell Shoulder Press', s: 3, r: '10', rest: '120s', m: 'compound', muscle: 'Shoulders', note: 'Seated for stability.' },
      { n: 'Incline Dumbbell Press', s: 2, r: '12', rest: '90s', m: 'compound', muscle: 'Upper chest', note: 'Moderate weight.' },
      { n: 'Cable Crossover', s: 2, r: '15', rest: '90s', m: 'isolation', muscle: 'Chest', note: 'Fibre focus.' },
      { n: 'Arnold Dumbbell Press', s: 2, r: '10', rest: '90s', m: 'compound', muscle: 'Shoulders', note: 'Round rotational move.' },
      { n: 'Triceps Pushdown', s: 3, r: '15', rest: '90s', m: 'isolation', muscle: 'Triceps', note: 'Contract hard.' },
      { n: 'Dumbbell Lateral Raise', s: 3, r: '15', rest: '90s', m: 'isolation', muscle: 'Side delt', note: 'Lean forward slightly.' },
    ],
  },
  {
    id: 'restart_c2', name: 'Pull C2 (B / B / R)', badge: 'Phase 3: Density',
    muscles: ['Back', 'Biceps', 'Rear Delts'],
    goal: 'general_fitness', sets_total: 18, duration: '65–75 min',
    why: 'Pull focus with heavy deadlifts re-introduced. High volume for the mid-back and biceps.',
    exercises: [
      { n: 'Barbell Deadlift', s: 3, r: '5', rest: '180s', m: 'compound', muscle: 'Full back', note: 'Power movement.' },
      { n: 'Wide-Grip Pullups (or Pulldowns)', s: 3, r: '8', rest: '120s', m: 'compound', muscle: 'Lats', note: 'Vertical pull.' },
      { n: 'Seated Cable Rows', s: 3, r: '12', rest: '120s', m: 'compound', muscle: 'Mid-back', note: 'Density builder.' },
      { n: 'One-Arm Dumbbell Row', s: 2, r: '12', rest: '90s', m: 'compound', muscle: 'Back', note: 'Strict pull.' },
      { n: 'Cable Rear Delt Fly', s: 2, r: '15', rest: '90s', m: 'isolation', muscle: 'Rear delt', note: 'Shoulder posture.' },
      { n: 'Barbell Curl', s: 3, r: '10', rest: '90s', m: 'isolation', muscle: 'Biceps', note: 'Growth focus.' },
      { n: 'Hammer Curls', s: 2, r: '12', rest: '90s', m: 'isolation', muscle: 'Forearms/Bi', note: 'Brachialis focus.' },
    ],
  },
  {
    id: 'restart_c3', name: 'Legs C3 (Q / H / G)', badge: 'Phase 3: Density',
    muscles: ['Quads', 'Hamstrings', 'Glutes', 'Calves'],
    goal: 'general_fitness', sets_total: 23, duration: '70–80 min',
    why: 'Maximum volume leg session. Full lower body attack including compound and isolation finishers.',
    exercises: [
      { n: 'Barbell Squat', s: 4, r: '8', rest: '180s', m: 'compound', muscle: 'Whole leg', note: 'Depth focus.' },
      { n: 'Romanian Deadlift', s: 3, r: '10', rest: '120s', m: 'compound', muscle: 'Hamstrings', note: 'Eccentric focus.' },
      { n: 'Hack Squat', s: 3, r: '12', rest: '120s', m: 'compound', muscle: 'Quads', note: 'Stability focus.' },
      { n: 'Lying Leg Curls', s: 3, r: '12', rest: '90s', m: 'isolation', muscle: 'Hamstrings', note: 'Controlled curl.' },
      { n: 'Barbell Hip Thrust', s: 3, r: '10', rest: '120s', m: 'compound', muscle: 'Glutes', note: 'Peak contraction.' },
      { n: 'Standing Calf Raises', s: 4, r: '15', rest: '90s', m: 'isolation', muscle: 'Calves', note: 'High volume.' },
      { n: 'Leg Press Calf Raise', s: 2, r: '20', rest: '60s', m: 'isolation', muscle: 'Calves', note: 'Burn finisher.' },
    ],
  },
  {
    id: 'restart_c4_1', name: 'Accessory C4 (Core)', badge: 'Phase 3: Support',
    muscles: ['Core', 'Abs', 'Spine'],
    goal: 'general_fitness', sets_total: 15, duration: '30–40 min',
    why: 'Supportive day for core stability and trunk health. Recommended for those needing more abdominal focus.',
    exercises: [
      { n: 'Plank', s: 3, r: 'Hold', rest: '45s', m: 'isolation', muscle: 'Core', note: 'Bodyweight.' },
      { n: 'Dead Bug', s: 3, r: '10', rest: '45s', m: 'compound', muscle: 'Core', note: 'Deep abs.' },
      { n: 'Cable Crunch', s: 3, r: '15', rest: '45s', m: 'isolation', muscle: 'Abs', note: 'Moderate weight.' },
      { n: 'Russian Twist', s: 3, r: '15', rest: '45s', m: 'isolation', muscle: 'Obliques', note: 'Controlled spin.' },
      { n: 'Side Bridge', s: 3, r: 'Hold', rest: '45s', m: 'isolation', muscle: 'Obliques', note: 'Shoulder stability focus.' },
    ],
  },
  {
    id: 'restart_c4_2', name: 'Accessory C4 (Mobility)', badge: 'Phase 3: Support',
    muscles: ['Shoulders', 'Rotator Cuff', 'Upper Back'],
    goal: 'general_fitness', sets_total: 13, duration: '30–40 min',
    why: 'Shoulder health and postural correction focus. Ideal for desk workers returning to the gym.',
    exercises: [
      { n: 'Face Pull', s: 3, r: '20', rest: '45s', m: 'compound', muscle: 'Rear Delt', note: 'Light and snappy.' },
      { n: 'External Rotation with Band', s: 3, r: '15', rest: '45s', m: 'isolation', muscle: 'Rotator Cuff', note: 'Strict movement.' },
      { n: 'Band Pull Apart', s: 3, r: '20', rest: '45s', m: 'isolation', muscle: 'Posterior cuff', note: 'High rep pump.' },
      { n: 'Arm Circles', s: 2, r: '20', rest: '45s', m: 'isolation', muscle: 'Shoulders', note: 'Mobility focus.' },
      { n: 'Overhead Stretch', s: 2, r: 'Hold', rest: '45s', m: 'isolation', muscle: 'Lats/Shoulder', note: 'Relax into it.' },
    ],
  },
  {
    id: 'restart_c4_3', name: 'Accessory C4 (Arms)', badge: 'Phase 3: Support',
    muscles: ['Biceps', 'Triceps'],
    goal: 'general_fitness', sets_total: 14, duration: '40–50 min',
    why: 'Direct arm volume finisher. Use this as a 4th day to target lagging biceps and triceps.',
    exercises: [
      { n: 'EZ-Bar Curl', s: 3, r: '10', rest: '60s', m: 'isolation', muscle: 'Biceps', note: 'Heavy load.' },
      { n: 'Concentration Curls', s: 3, r: '12', rest: '60s', m: 'isolation', muscle: 'Biceps', note: 'Strict arm.' },
      { n: 'Close-Grip Bench Press', s: 3, r: '10', rest: '60s', m: 'compound', muscle: 'Triceps', note: 'Heaviest push.' },
      { n: 'Lying Triceps Press', s: 3, r: '10', rest: '60s', m: 'isolation', muscle: 'Triceps', note: 'Behind head.' },
      { n: 'Cable Hammer Curls', s: 2, r: '15', rest: '60s', m: 'isolation', muscle: 'Brachialis', note: 'Rope finish.' },
    ],
  },
  // --- TEMPLATE D: Minimal Equipment ---
  {
    id: 'restart_d1', name: 'Minimal D1 (Upper Body)', badge: 'Home / Travel',
    muscles: ['Chest', 'Lats', 'Shoulders', 'Arms'],
    goal: 'general_fitness', sets_total: 14, duration: '45–55 min',
    why: 'Full upper body session with bodyweight and bands. Ideal for training anywhere.',
    exercises: [
      { n: 'Pushups', s: 3, r: '15', rest: '60s', m: 'compound', muscle: 'Chest', note: 'Full ROM.' },
      { n: 'Band Assisted Pull-Up (or Inverted Row)', s: 3, r: '10', rest: '60s', m: 'compound', muscle: 'Back', note: 'Strong pull.' },
      { n: 'Dumbbell Shoulder Press', s: 2, r: '12', rest: '60s', m: 'compound', muscle: 'Shoulders', note: 'Use light loads.' },
      { n: 'Bench Dips', s: 2, r: '12', rest: '60s', m: 'compound', muscle: 'Triceps', note: 'Shoulder health.' },
      { n: 'Dumbbell Bicep Curl', s: 2, r: '12', rest: '60s', m: 'isolation', muscle: 'Biceps', note: 'Simple curl.' },
      { n: 'Band Pull Apart', s: 2, r: '20', rest: '60s', m: 'isolation', muscle: 'Rear Delt', note: 'Shoulder cuff.' },
    ],
  },
  {
    id: 'restart_d2', name: 'Minimal D2 (Lower + Core)', badge: 'Home / Travel',
    muscles: ['Quads', 'Glutes', 'Abs'],
    goal: 'general_fitness', sets_total: 19, duration: '50–60 min',
    why: 'High-rep lower body focus to compensate for lack of heavy weights.',
    exercises: [
      { n: 'Bodyweight Squat', s: 3, r: '15', rest: '60s', m: 'compound', muscle: 'Quads', note: 'Constant movement.' },
      { n: 'Bodyweight Walking Lunge', s: 3, r: '10 /leg', rest: '60s', m: 'compound', muscle: 'Glutes', note: 'Balance focus.' },
      { n: 'Glute Kickback', s: 3, r: '15 /leg', rest: '60s', m: 'isolation', muscle: 'Glutes', note: 'Squeeze hard.' },
      { n: 'Butt Lift (Bridge)', s: 3, r: '15', rest: '60s', m: 'isolation', muscle: 'Glutes', note: 'Top squeeze.' },
      { n: 'Crunches', s: 3, r: '20', rest: '60s', m: 'isolation', muscle: 'Abs', note: 'Short pulses.' },
      { n: 'Plank', s: 3, r: 'Hold', rest: '60s', m: 'isolation', muscle: 'Core', note: 'Full body tension.' },
      { n: 'Ankle Circles', s: 1, r: '10 /dir', rest: '60s', m: 'isolation', muscle: 'Ankles', note: 'Joint health.' },
    ],
  },
  {
    id: 'restart_d3', name: 'Minimal D3 (Full Body)', badge: 'Home / Travel',
    muscles: ['Whole Body', 'Conditioning'],
    goal: 'general_fitness', sets_total: 21, duration: '55–65 min',
    why: 'Full body conditioning circuit. Minimal rest periods to drive metabolic fire.',
    exercises: [
      { n: 'Pushups', s: 3, r: '10', rest: '45s', m: 'compound', muscle: 'Chest', note: 'Maintain form.' },
      { n: 'Bodyweight Squat', s: 3, r: '15', rest: '45s', m: 'compound', muscle: 'Quads', note: 'Fast pace.' },
      { n: 'Band Assisted Pull-Up (or Inverted Row)', s: 3, r: '10', rest: '45s', m: 'compound', muscle: 'Back', note: 'Strong pulls.' },
      { n: 'Reverse Crunch', s: 3, r: '12', rest: '45s', m: 'isolation', muscle: 'Lower Abs', note: 'Control descent.' },
      { n: 'Dumbbell Lateral Raise', s: 3, r: '12', rest: '45s', m: 'isolation', muscle: 'Shoulders', note: 'Constant tension.' },
      { n: 'Mountain Climbers', s: 3, r: '20', rest: '45s', m: 'compound', muscle: 'Core/Cardio', note: 'Fast feet.' },
      { n: 'Butt Lift (Bridge)', s: 3, r: '15', rest: '45s', m: 'isolation', muscle: 'Glutes', note: 'Finish strong.' },
    ],
  },

    ],
  },

  1: {
    desc: 'One muscle group per day — maximum volume per session. Single-group focus allows 5–7 exercises attacking each muscle from multiple angles. Ideal for advanced lifters in a hypertrophy or specialisation phase. Requires 5–7 training days/week.',
    pairs: [
      {
        id: 'chest_day', name: 'Chest Day', badge: 'Bro Split Classic',
        muscles: ['Pectoralis Major', 'Pec Minor', 'Anterior Deltoid', 'Triceps'],
        goal: 'hypertrophy', sets_total: 22, duration: '55–70 min',
        why: 'Flat → incline → decline → cable → isolation covers the full pec from clavicular to sternal head. Research (Barnett et al., 1995) confirms varying angles recruits different fibre regions for complete development.',
        sciNote: '📖 EMG studies show adjusting bench angle between 0–45° targets distinct pec heads.',
        exercises: [
          { n: 'Barbell Bench Press', s: 4, r: '6–8', rest: '2 min', m: 'compound', muscle: 'Chest (sternal)', note: 'Primary mass builder at 75–80% 1RM. Controlled 2s descent.' },
          { n: 'Incline Barbell Press (30°)', s: 4, r: '8–10', rest: '90s', m: 'compound', muscle: 'Chest (clavicular)', note: 'Keep incline ≤45° or anterior delts dominate.' },
          { n: 'Decline Barbell Press', s: 3, r: '10–12', rest: '90s', m: 'compound', muscle: 'Chest (lower sternal)', note: 'Most often skipped — biggest mistake for full chest shape.' },
          { n: 'Dumbbell Flyes', s: 3, r: '12–15', rest: '60s', m: 'isolation', muscle: 'Pectoralis Major', note: 'Deep stretch at bottom under load. Slight elbow bend.' },
          { n: 'Cable Crossover (High-to-Low)', s: 3, r: '15', rest: '60s', m: 'isolation', muscle: 'Pec lower sweep', note: 'Constant tension across full ROM — missing from free weights.' },
          { n: 'Close-Grip Bench Press', s: 3, r: '12', rest: '60s', m: 'compound', muscle: 'Triceps / Chest', note: 'Tricep finisher — maintains total session pump.' },
        ],
      },
      {
        id: 'back_day', name: 'Back Day', badge: 'Pull Focus',
        muscles: ['Latissimus Dorsi', 'Rhomboids', 'Erector Spinae', 'Teres Major', 'Traps'],
        goal: 'hypertrophy', sets_total: 24, duration: '60–75 min',
        why: 'The back contains more total muscle mass than any other region. Combining vertical (pull-up) and horizontal (row) pulls hits lats, rhomboids, traps, and erectors. Heavy deadlifts create irreplaceable spinal erector stimulus.',
        sciNote: '📖 Lehman et al. (2004): Lat pull-down and pull-up activate lats equally; rows emphasise mid-back.',
        exercises: [
          { n: 'Barbell Deadlift', s: 4, r: '4–5', rest: '3 min', m: 'compound', muscle: 'Erectors, Hamstrings, Lats', note: 'Nothing builds total back thickness like the deadlift. Belt at 80%+ 1RM.' },
          { n: 'Bent-Over Barbell Row', s: 4, r: '8', rest: '2 min', m: 'compound', muscle: 'Middle back, Lats', note: 'Overhand grip, pull to lower sternum. Primary horizontal pull.' },
          { n: 'Weighted Pull-Ups', s: 4, r: '6–8', rest: '2 min', m: 'compound', muscle: 'Lats, Biceps, Middle back', note: 'Add weight if BW is easy. Full dead hang each rep.' },
          { n: 'Single-Arm Dumbbell Row', s: 3, r: '12', rest: '90s', m: 'compound', muscle: 'Middle back, Lats', note: 'Per side. Allow slight trunk rotation for full lat ROM.' },
          { n: 'Seated Cable Row (Close Grip)', s: 3, r: '15', rest: '60s', m: 'compound', muscle: 'Mid back', note: 'Squeeze shoulder blades hard at contraction.' },
          { n: 'Back Extensions / Roman Chair', s: 3, r: '15', rest: '60s', m: 'compound', muscle: 'Erectors, Glutes', note: 'Key erector spinae isolation. Hold bodyweight first; add plate.' },
        ],
      },
      {
        id: 'legs_day', name: 'Legs Day', badge: 'Most Demanding',
        muscles: ['Quadriceps', 'Hamstrings', 'Glutes', 'Calves', 'Hip Flexors'],
        goal: 'hypertrophy', sets_total: 26, duration: '70–90 min',
        why: "The lower body contains the body's largest muscles. Squat+RDL+lunge+hip thrust hits quads, hamstrings, and glutes from every angle. Studies show heavy leg sessions elevate whole-body testosterone and GH for hours post-workout.",
        sciNote: '📖 Kraemer et al. (1990): Compound leg exercises produce significantly higher GH vs. isolation work.',
        exercises: [
          { n: 'Barbell Back Squat', s: 5, r: '8', rest: '2 min', m: 'compound', muscle: 'Quads, Glutes', note: 'King of all exercises. Crease of hip below knee. Brace hard.' },
          { n: 'Romanian Deadlift (RDL)', s: 4, r: '10', rest: '90s', m: 'compound', muscle: 'Hamstrings, Glutes', note: 'Bar drags down legs. Neutral spine. Feel bi-femoral stretch.' },
          { n: 'Barbell Walking Lunge', s: 3, r: '12 /leg', rest: '90s', m: 'compound', muscle: 'Quads, Glutes', note: 'Long stride = more glute. Short stride = more quad.' },
          { n: 'Barbell Hip Thrust', s: 4, r: '12', rest: '90s', m: 'compound', muscle: 'Glutes', note: 'Highest glute EMG of any exercise. 1s squeeze at full hip ext.' },
          { n: 'Lying Leg Curl', s: 3, r: '12–15', rest: '60s', m: 'isolation', muscle: 'Hamstrings', note: 'Plantarflex feet at bottom for extra hamstring activation.' },
          { n: 'Standing Calf Raise', s: 4, r: '15–20', rest: '60s', m: 'isolation', muscle: 'Gastrocnemius', note: 'Full stretch at bottom. Slow 2s lowering. No bounce.' },
        ],
      },
      {
        id: 'shoulder_day', name: 'Shoulders Day', badge: '3D Delts',
        muscles: ['Anterior Deltoid', 'Lateral Deltoid', 'Posterior Deltoid', 'Rotator Cuff', 'Trapezius'],
        goal: 'hypertrophy', sets_total: 22, duration: '55–65 min',
        why: 'Pressing alone only develops anterior delts — this protocol hits all three heads. Lateral raises are the only reliable way to grow shoulder width (Brett et al., 2012). Face pulls maintain rotator cuff health, a non-negotiable for longevity.',
        sciNote: '📖 Only lateral raises directly overload the medial deltoid; OHP anterior-dominant.',
        exercises: [
          { n: 'Standing Overhead Press (OHP)', s: 4, r: '6–8', rest: '2 min', m: 'compound', muscle: 'Anterior delt, Triceps', note: 'Builds overhead strength + core stability. Full lockout.' },
          { n: 'Arnold Press', s: 3, r: '10', rest: '90s', m: 'compound', muscle: 'All 3 delt heads', note: 'Rotation recruits anterior and lateral head. Slow the rotation.' },
          { n: 'Seated Lateral Raise', s: 5, r: '15–20', rest: '60s', m: 'isolation', muscle: 'Lateral deltoid', note: '5 sets — this is the width builder. Only way to load medial delt.' },
          { n: 'Cable Front Raise', s: 3, r: '12', rest: '60s', m: 'isolation', muscle: 'Anterior deltoid', note: 'Cable vs. DB maintains constant tension through ROM.' },
          { n: 'Face Pull (Rope, High Cable)', s: 4, r: '20', rest: '60s', m: 'compound', muscle: 'Rear delt, External rotators', note: 'Non-negotiable shoulder health move. External rotate at top.' },
          { n: 'Barbell Upright Row', s: 3, r: '12', rest: '60s', m: 'compound', muscle: 'Traps, Lateral delt', note: 'Elbows above wrists. Targets medial delt + upper traps.' },
        ],
      },
      {
        id: 'arms_day', name: 'Arms Day', badge: 'Peak Aesthetics',
        muscles: ['Biceps Brachii', 'Triceps Brachii', 'Brachialis', 'Brachioradialis'],
        goal: 'hypertrophy', sets_total: 24, duration: '55–65 min',
        why: 'Dedicated arm day provides maximum direct volume. Biceps + triceps as antagonists recover rapidly, enabling higher total sets and metabolic stress. Forearm work often neglected but critical for grip and arm thickness.',
        sciNote: '📖 Schoenfeld et al.: Arm muscles respond well to high-frequency + metabolic stress protocols.',
        exercises: [
          { n: 'Barbell Curl', s: 4, r: '8–10', rest: '90s', m: 'isolation', muscle: 'Biceps Brachii', note: 'Supinate fully at top. No swing. Peak squeeze every rep.' },
          { n: 'EZ-Bar Skull Crusher', s: 4, r: '10', rest: '90s', m: 'isolation', muscle: 'Triceps Long Head', note: 'Lower behind head for max long-head stretch stimulus.' },
          { n: 'Preacher Curl (EZ-Bar)', s: 3, r: '12', rest: '60s', m: 'isolation', muscle: 'Biceps Short Head', note: 'Eliminates cheating. Full stretch at bottom.' },
          { n: 'Tricep Dips (Bench / Parallel Bar)', s: 3, r: '12–15', rest: '90s', m: 'compound', muscle: 'Triceps (all heads)', note: 'Upright torso isolates triceps over chest.' },
          { n: 'Hammer Curl', s: 3, r: '12', rest: '60s', m: 'isolation', muscle: 'Brachialis, Brachioradialis', note: 'Neutral grip. Adds thickness under bicep peak.' },
          { n: 'Rope Pushdown', s: 3, r: '15', rest: '60s', m: 'isolation', muscle: 'Triceps Lateral Head', note: 'Spread rope at bottom. Flares lateral + medial heads.' },
          { n: 'Reverse Barbell Curl', s: 3, r: '15', rest: '45s', m: 'isolation', muscle: 'Forearms, Brachioradialis', note: 'Pronated grip. Builds forearm extensor mass and wrist strength.' },
        ],
      },
      {
        id: 'core_day', name: 'Core & Abs Day', badge: 'Foundation',
        muscles: ['Rectus Abdominis', 'Obliques', 'Transverse Abdominis', 'Erector Spinae'],
        goal: 'strength + hypertrophy', sets_total: 20, duration: '40–55 min',
        why: 'A resilient core improves performance in every other lift. Progressive overload on the core — weighted crunches, ab wheel, pallof press — produces genuine hypertrophy and injury prevention, especially for compound lifters.',
        sciNote: '📖 McGill (2010): Core endurance > max strength for injury prevention and transfer to heavy lifts.',
        exercises: [
          { n: 'Hanging Leg Raise', s: 4, r: '12–15', rest: '90s', m: 'compound', muscle: 'Lower abs, Hip flexors', note: 'Posterior pelvic tilt at top. Control the descent.' },
          { n: 'Cable Crunch', s: 4, r: '15', rest: '60s', m: 'isolation', muscle: 'Rectus Abdominis', note: 'Weighted ab work. Round spine fully into the crunch.' },
          { n: 'Ab Wheel Rollout', s: 3, r: '10–12', rest: '90s', m: 'compound', muscle: 'TVA, Rectus Abdominis', note: 'Full extension only when core can maintain neutral spine.' },
          { n: 'Pallof Press (Cable)', s: 3, r: '12 /side', rest: '60s', m: 'compound', muscle: 'Obliques, TVA', note: 'Anti-rotation. One of the best functional core exercises.' },
          { n: 'Side Plank (Weighted)', s: 3, r: '30–45s /side', rest: '45s', m: 'isolation', muscle: 'Obliques', note: 'Add dumbbell on hip when bodyweight becomes easy.' },
          { n: 'Dead Bug', s: 3, r: '10 /side', rest: '60s', m: 'compound', muscle: 'TVA, Erectors', note: 'Slow and controlled. Spine stays neutral throughout.' },
        ],
      },
    ],
  },

  2: {
    desc: 'Two muscle groups per day — the most popular scientifically-validated split. Antagonist pairs (push/pull, agonist/antagonist) let one muscle rest while the other works, enabling higher volume in less time. All pairings below are validated by EMG and hypertrophy research.',
    pairs: [
      {
        id: 'chest_tri', name: 'Chest + Triceps', badge: 'Push Synergy',
        muscles: ['Chest', 'Triceps', 'Anterior Deltoid'],
        goal: 'hypertrophy', sets_total: 22, duration: '55–65 min',
        why: 'Triceps are secondary movers in all chest pressing. Pairing them avoids wasted warm-up volume — they arrive pre-activated and need only direct isolation to hit full fatigue.',
        sciNote: '📖 Syndergaard et al.: Secondary mover pre-activation improves isolation efficiency by ~12%.',
        exercises: [
          { n: 'Barbell Bench Press', s: 4, r: '8', rest: '2 min', m: 'compound', muscle: 'Chest', note: 'Lead with chest. Triceps get warm-up volume here.' },
          { n: 'Incline Dumbbell Press', s: 3, r: '10', rest: '90s', m: 'compound', muscle: 'Upper chest, Ant. delt', note: 'Neutral grip allows greater ROM vs barbell.' },
          { n: 'Cable Fly (Mid Cable)', s: 3, r: '12', rest: '60s', m: 'isolation', muscle: 'Chest (peak contraction)', note: 'Pure chest isolation. Focus on adduction at peak.' },
          { n: 'Close-Grip Bench Press', s: 3, r: '10', rest: '90s', m: 'compound', muscle: 'Triceps (all heads)', note: 'Heaviest tricep compound. Chest partially active.' },
          { n: 'EZ-Bar Skull Crusher', s: 3, r: '12', rest: '60s', m: 'isolation', muscle: 'Triceps Long Head', note: 'Long head isolation. Elbows in.' },
          { n: 'Rope Pushdown', s: 3, r: '15', rest: '45s', m: 'isolation', muscle: 'Triceps Lat. Head', note: 'Pump finisher. Spread rope at bottom.' },
          { n: 'Overhead Tricep Extension (Cable)', s: 3, r: '12', rest: '45s', m: 'isolation', muscle: 'Triceps Long Head', note: 'Long head fully stretched in overhead position.' },
        ],
      },
      {
        id: 'back_bi', name: 'Back + Biceps', badge: 'Pull Synergy',
        muscles: ['Latissimus Dorsi', 'Middle Back', 'Biceps', 'Rear Delts'],
        goal: 'hypertrophy', sets_total: 24, duration: '60–70 min',
        why: 'Biceps are heavily recruited in all pull movements. Placing direct bicep work last avoids pre-fatigue while ensuring maximal stimulus once warmed up from pulling.',
        sciNote: '📖 Signorile et al.: Ordering compound before isolation produces greater total volume.',
        exercises: [
          { n: 'Weighted Pull-Up / Lat Pulldown', s: 4, r: '8–10', rest: '2 min', m: 'compound', muscle: 'Lats, Biceps', note: 'Vertical pull first. Dead hang. Drive elbows to hips.' },
          { n: 'Bent-Over Barbell Row', s: 4, r: '8', rest: '2 min', m: 'compound', muscle: 'Mid-back, Lats', note: 'Overhand, pull to lower sternum. Horizontal pull.' },
          { n: 'Single-Arm Dumbbell Row', s: 3, r: '12', rest: '90s', m: 'compound', muscle: 'Middle back', note: 'Per side. Heavy. Full lat ROM with slight rotation.' },
          { n: 'Seated Cable Row', s: 3, r: '15', rest: '60s', m: 'compound', muscle: 'Mid-back density', note: 'Squeeze shoulder blades. Transition to biceps.' },
          { n: 'Barbell Curl', s: 4, r: '10', rest: '90s', m: 'isolation', muscle: 'Biceps Brachii', note: 'Strict form. No swing. Peak contraction squeeze.' },
          { n: 'Incline Dumbbell Curl', s: 3, r: '12', rest: '60s', m: 'isolation', muscle: 'Biceps (long head)', note: 'Incline stretches long head through full ROM.' },
          { n: 'Hammer Curl', s: 3, r: '15', rest: '45s', m: 'isolation', muscle: 'Brachialis', note: 'Arm thickness finisher. Neutral grip.' },
        ],
      },
      {
        id: 'quad_ham', name: 'Quads + Hamstrings', badge: 'Antagonist Pair',
        muscles: ['Quadriceps', 'Hamstrings', 'Glutes (secondary)'],
        goal: 'hypertrophy', sets_total: 25, duration: '65–80 min',
        why: 'Classic antagonist superset protocol — quad (squat, leg press) alternates with hamstring (RDL, leg curl). Each muscle rests briefly. Research shows antagonist supersets produce equal hypertrophy in 30% less time.',
        sciNote: '📖 Robbins et al. (2010): Antagonist supersets reduce rest time 37% with no performance loss.',
        exercises: [
          { n: 'Barbell Back Squat', s: 5, r: '8–10', rest: '2 min', m: 'compound', muscle: 'Quads, Glutes', note: 'Primary quad driver. Superset with RDL if advanced.' },
          { n: 'Romanian Deadlift (RDL)', s: 4, r: '10', rest: '90s', m: 'compound', muscle: 'Hamstrings, Glutes', note: 'Hip hinge. Bar close to legs. Back neutral.' },
          { n: 'Leg Press', s: 3, r: '12', rest: '90s', m: 'compound', muscle: 'Quads', note: 'High foot placement for glutes; low for quads.' },
          { n: 'Lying Leg Curl', s: 4, r: '12', rest: '60s', m: 'isolation', muscle: 'Hamstrings', note: 'Plantarflex at bottom for extra range.' },
          { n: 'Front Squat', s: 3, r: '10', rest: '90s', m: 'compound', muscle: 'Quads (emphasis)', note: 'Upright torso = more quad, less glute.' },
          { n: 'Nordic Hamstring Curl', s: 3, r: '6–8', rest: '90s', m: 'isolation', muscle: 'Hamstrings', note: 'Eccentric-focused. The gold standard for hamstring injury prevention.' },
        ],
      },
      {
        id: 'shoulder_trap', name: 'Shoulders + Traps', badge: 'Upper Width',
        muscles: ['All 3 Delt Heads', 'Upper Trapezius', 'Serratus Anterior'],
        goal: 'hypertrophy', sets_total: 22, duration: '55–65 min',
        why: 'Deltoids and trapezius work together in pressing and shrugging. This pairing builds the upper frame that creates the V-taper. Trap hypertrophy is maximised with heavy shrugs + high-rep elevation.',
        sciNote: '📖 Large lateral delt + trap development is the #1 predictor of perceived upper-body breadth.',
        exercises: [
          { n: 'Seated Dumbbell Press', s: 4, r: '8', rest: '2 min', m: 'compound', muscle: 'Delts, Triceps', note: 'Full ROM. Touch DBs at bottom for lat stretch.' },
          { n: 'Lateral Raise (Cable)', s: 5, r: '15–20', rest: '60s', m: 'isolation', muscle: 'Lateral deltoid', note: 'Cable keeps tension at bottom unlike DBs. The width builder.' },
          { n: 'Arnold Press', s: 3, r: '10', rest: '90s', m: 'compound', muscle: 'All 3 delt heads', note: 'Rotation hits all heads. Slow and controlled.' },
          { n: 'Barbell Shrug', s: 4, r: '12', rest: '90s', m: 'isolation', muscle: 'Upper Trapezius', note: 'Hold 1s at top. Full ROM — no shoulder rolling.' },
          { n: 'Face Pull (Rope)', s: 4, r: '20', rest: '60s', m: 'compound', muscle: 'Rear delt, Rotator cuff', note: 'Non-negotiable health movement. External rotate at top.' },
          { n: 'Farmer Carry / Trap Bar Shrug', s: 3, r: '40m / 12', rest: '60s', m: 'compound', muscle: 'Traps, Forearms, Core', note: 'Loaded carries build functional trap strength.' },
        ],
      },
      {
        id: 'glute_ham', name: 'Glutes + Hamstrings', badge: 'Posterior Chain',
        muscles: ['Gluteus Maximus', 'Biceps Femoris', 'Semimembranosus', 'Semitendinosus'],
        goal: 'fat_loss + hypertrophy', sets_total: 24, duration: '55–65 min',
        why: 'The posterior chain is the most undertrained paired region. Glutes are primary hip extensors, hamstrings knee flexors — training together is sport-specific and builds athletic power while maximising lower posterior aesthetics.',
        sciNote: '📖 Contreras et al. (2015): Hip thrust generates highest mean glute EMG of all exercises tested.',
        exercises: [
          { n: 'Barbell Hip Thrust', s: 5, r: '10–12', rest: '90s', m: 'compound', muscle: 'Glutes', note: 'Highest glute EMG. Shoulder blades on bench. 1s squeeze.' },
          { n: 'Romanian Deadlift (RDL)', s: 4, r: '10', rest: '90s', m: 'compound', muscle: 'Hamstrings, Glutes', note: 'Hip hinge loads glutes + hamstrings through stretch.' },
          { n: 'Bulgarian Split Squat', s: 3, r: '10 /leg', rest: '90s', m: 'compound', muscle: 'Glutes, Quads', note: 'Rear foot elevated. Long lunge = maximum glute.' },
          { n: 'Lying Leg Curl', s: 4, r: '12', rest: '60s', m: 'isolation', muscle: 'Hamstrings', note: 'Knee flexion work. Complements RDL hip extension.' },
          { n: 'Good Morning', s: 3, r: '12', rest: '90s', m: 'compound', muscle: 'Hamstrings, Erectors', note: 'Hip hinge with bar on back. Full posterior chain.' },
          { n: 'Glute Kickback (Cable)', s: 3, r: '15 /leg', rest: '60s', m: 'isolation', muscle: 'Gluteus Maximus', note: 'Full hip extension under load. Squeeze at top.' },
        ],
      },
      {
        id: 'chest_back', name: 'Chest + Back', badge: 'Antagonist Superset',
        muscles: ['Pectoralis Major', 'Latissimus Dorsi', 'Rhomboids', 'Triceps', 'Biceps'],
        goal: 'hypertrophy', sets_total: 26, duration: '60–70 min',
        why: 'The most efficient split possible. Chest (push) and back (pull) are perfect antagonists — supersetting them means near-zero real rest. Thibaudeau & Willardson (2013) showed antagonist supersets produce equal hypertrophy in 40% of the session time.',
        sciNote: '📖 Chest pushes while back pulls — they cannot fatigue each other. Ideal for volume density.',
        exercises: [
          { n: 'Barbell Bench Press (A1)', s: 4, r: '8', rest: '90s', m: 'compound', muscle: 'Chest', note: 'Superset partner: complete A1, rest 90s, then A2.' },
          { n: 'Bent-Over Barbell Row (A2)', s: 4, r: '8', rest: '90s', m: 'compound', muscle: 'Middle back', note: 'Antagonist pair. Back rests while chest is active.' },
          { n: 'Incline DB Press (B1)', s: 3, r: '10', rest: '60s', m: 'compound', muscle: 'Upper chest', note: 'B1/B2 superset if energy permits.' },
          { n: 'Pull-Up (B2)', s: 3, r: '8–10', rest: '60s', m: 'compound', muscle: 'Lats', note: 'Vertical pull paired with incline.' },
          { n: 'Cable Crossover', s: 3, r: '15', rest: '60s', m: 'isolation', muscle: 'Chest', note: 'Chest isolation finisher with constant tension.' },
          { n: 'Elevated Cable Row', s: 3, r: '15', rest: '60s', m: 'compound', muscle: 'Lats, Mid-back', note: 'Mid-back finisher. Horizontal cable pull.' },
          { n: 'Dumbbell Fly', s: 3, r: '12', rest: '45s', m: 'isolation', muscle: 'Chest', note: 'Maximum pec stretch. Arms wide, slight elbow bend.' },
        ],
      },
      {
        id: 'bi_tri', name: 'Biceps + Triceps', badge: 'Arms Superset',
        muscles: ['Biceps Brachii', 'Triceps Brachii', 'Brachialis', 'Anconeus'],
        goal: 'hypertrophy', sets_total: 26, duration: '50–60 min',
        why: 'Classic arm day. Curl and extension are perfect antagonists — supersetting them gives insane total arm pump and volume. Research confirms antagonist supersets do not impair performance on either movement.',
        sciNote: '📖 Weakley et al.: Antagonist arm supersets increase total volume by ~10% vs. straight sets.',
        exercises: [
          { n: 'Barbell Curl', s: 4, r: '8', rest: '60s', m: 'isolation', muscle: 'Biceps', note: 'Heavy curls first. Supinate at top. No momentum.' },
          { n: 'EZ-Bar Skull Crusher', s: 4, r: '10', rest: '60s', m: 'isolation', muscle: 'Triceps Long Head', note: 'Superset with curls. Elbows in. Long head stretch.' },
          { n: 'Incline Dumbbell Curl', s: 3, r: '12', rest: '60s', m: 'isolation', muscle: 'Biceps Long Head', note: 'Stretches long head through full ROM.' },
          { n: 'Close-Grip Bench Press', s: 3, r: '10', rest: '60s', m: 'compound', muscle: 'Triceps (mass)', note: 'Best mass builder for arm thickness.' },
          { n: 'Hammer Curl', s: 3, r: '12', rest: '60s', m: 'isolation', muscle: 'Brachialis', note: 'Neutral grip. Both arms simultaneously.' },
          { n: 'Rope Pushdown', s: 3, r: '15', rest: '45s', m: 'isolation', muscle: 'Triceps Lat. Head', note: 'Full extension at bottom. Spread rope.' },
          { n: 'Concentration Curl', s: 3, r: '15', rest: '45s', m: 'isolation', muscle: 'Biceps (peak)', note: 'Peak contraction finisher. Supinate hard at top.' },
        ],
      },
      {
        id: 'quad_glute', name: 'Quads + Glutes', badge: 'Anterior Lower',
        muscles: ['Quadriceps (4 heads)', 'Gluteus Maximus', 'Gluteus Medius', 'TFL'],
        goal: 'hypertrophy + fat_loss', sets_total: 24, duration: '60–75 min',
        why: 'Quads dominate knee extension; glutes dominate hip extension. Together they form the anterior-lower power circuit. This combination burns the most total calories per session of any upper-lower pairing.',
        sciNote: "📖 Quad + glute training activates the body's largest calorie-burning muscle mass.",
        exercises: [
          { n: 'Barbell Squat', s: 5, r: '8–10', rest: '2 min', m: 'compound', muscle: 'Quads, Glutes', note: 'Primary compound. Belt at 80%+ 1RM.' },
          { n: 'Barbell Hip Thrust', s: 4, r: '12', rest: '90s', m: 'compound', muscle: 'Glutes', note: 'Peak glute contraction. 1s hold at top.' },
          { n: 'Leg Press (feet low)', s: 3, r: '12', rest: '90s', m: 'compound', muscle: 'Quads', note: 'Low foot placement biases quadriceps.' },
          { n: 'Bulgarian Split Squat', s: 3, r: '10 /leg', rest: '90s', m: 'compound', muscle: 'Quads, Glutes', note: 'Unilateral. Eliminates strength imbalances.' },
          { n: 'Cable Glute Kickback', s: 3, r: '15 /leg', rest: '60s', m: 'isolation', muscle: 'Glutes', note: 'Full hip extension under load. Squeeze hard.' },
          { n: 'Leg Extension', s: 3, r: '15', rest: '60s', m: 'isolation', muscle: 'Quads', note: 'Isolation finisher. Slow concentric, full ROM.' },
        ],
      },
    ],
  },

  3: {
    desc: "Three muscle groups per day — the optimal balance between frequency and volume. Hit all major groups in 3–4 training days with complete weekly coverage. All combinations below are selected so synergist muscles don't pre-fatigue each other.",
    pairs: [
      {
        id: 'push_day', name: 'Chest + Shoulders + Triceps', badge: 'Push Day',
        muscles: ['Chest', 'Shoulders', 'Triceps', 'Serratus'],
        goal: 'hypertrophy', sets_total: 24, duration: '65–75 min',
        why: 'The definitive push day. All three are active in pressing movements — chest is primary in bench, triceps secondary, anterior delts tertiary in bench but primary in OHP. No pre-fatigue issues exist across these three.',
        sciNote: '📖 Push-pull-legs (PPL) produces equivalent hypertrophy to bro-splits with 50% fewer training days.',
        exercises: [
          { n: 'Barbell Bench Press', s: 4, r: '8', rest: '2 min', m: 'compound', muscle: 'Chest', note: 'Lead compound. Chest primary, tris + ant. delt secondary.' },
          { n: 'Standing OHP (Barbell)', s: 4, r: '8', rest: '2 min', m: 'compound', muscle: 'Shoulders', note: 'Shoulder primary compound. Triceps secondary.' },
          { n: 'Incline DB Press', s: 3, r: '10', rest: '90s', m: 'compound', muscle: 'Upper chest', note: 'All three groups still active. Neutral grip.' },
          { n: 'Lateral Raise (Cable)', s: 4, r: '15–20', rest: '60s', m: 'isolation', muscle: 'Medial delt', note: "Doesn't fatigue chest or triceps. Width builder." },
          { n: 'Cable Crossover', s: 3, r: '15', rest: '60s', m: 'isolation', muscle: 'Chest', note: 'Constant tension chest finisher.' },
          { n: 'EZ-Bar Skull Crusher', s: 3, r: '12', rest: '60s', m: 'isolation', muscle: 'Triceps Long Head', note: 'Dedicated tricep isolation after pressing.' },
          { n: 'Rope Pushdown', s: 3, r: '15', rest: '45s', m: 'isolation', muscle: 'Triceps Lateral Head', note: 'Pump finisher. Full tricep pump.' },
        ],
      },
      {
        id: 'pull_day', name: 'Back + Biceps + Rear Delts', badge: 'Pull Day',
        muscles: ['Lats', 'Middle Back', 'Biceps', 'Posterior Deltoid', 'Rhomboids'],
        goal: 'hypertrophy', sets_total: 26, duration: '65–75 min',
        why: 'The perfect pull day. All three use elbow flexion + shoulder extension — every set builds on the last. Rear delts are perfectly placed here as they assist in all horizontal rowing patterns.',
        sciNote: '📖 Sherwood (2018): Row-dominant sessions increase rear delt EMG 23% vs. isolated training.',
        exercises: [
          { n: 'Weighted Pull-Up', s: 4, r: '8', rest: '2 min', m: 'compound', muscle: 'Lats', note: 'Vertical pull. Full dead hang. Elbows to hips.' },
          { n: 'Bent-Over Barbell Row', s: 4, r: '8', rest: '2 min', m: 'compound', muscle: 'Middle back', note: 'Overhand grip. All back muscles loaded.' },
          { n: 'Single-Arm DB Row', s: 3, r: '12', rest: '90s', m: 'compound', muscle: 'Mid-back, Lats', note: 'Unilateral. Let elbow lead. Heavy.' },
          { n: 'Face Pull (Rope)', s: 3, r: '20', rest: '60s', m: 'compound', muscle: 'Rear delt, Ext. rotators', note: 'Posterior delt in pull session. Perfect placement.' },
          { n: 'Seated Cable Row', s: 3, r: '15', rest: '60s', m: 'compound', muscle: 'Lats', note: 'Mid-back finisher. Transition to arms.' },
          { n: 'Barbell Curl', s: 3, r: '10', rest: '90s', m: 'isolation', muscle: 'Biceps', note: 'Heavy curls. Arms already activated from pulling.' },
          { n: 'Incline DB Curl', s: 3, r: '12', rest: '60s', m: 'isolation', muscle: 'Biceps Long Head', note: 'Full ROM stretch. Long head emphasis.' },
          { n: 'Hammer Curl', s: 3, r: '15', rest: '45s', m: 'isolation', muscle: 'Brachialis', note: 'Arm thickness finisher.' },
        ],
      },
      {
        id: 'leg_day_complete', name: 'Quads + Glutes + Calves', badge: 'Leg Day Complete',
        muscles: ['Quadriceps', 'Gluteus Maximus', 'Gastrocnemius', 'Soleus'],
        goal: 'hypertrophy + fat_loss', sets_total: 26, duration: '70–85 min',
        why: 'Complete lower body anterior chain — quads dominate pressing, glutes hip extension, calves are the most-neglected major muscle. Both calf heads (gastrocnemius + soleus) require different knee angles to fully develop.',
        sciNote: '📖 Gastrocnemius maximally activated with straight knee; soleus with bent knee (seated calf raises).',
        exercises: [
          { n: 'Barbell Back Squat', s: 5, r: '8–10', rest: '2 min', m: 'compound', muscle: 'Quads, Glutes', note: 'Primary compound. Belt at 80%+ 1RM.' },
          { n: 'Barbell Lunge', s: 4, r: '12 /leg', rest: '90s', m: 'compound', muscle: 'Quads, Glutes', note: 'Long stride = more glute. Short stride = more quad.' },
          { n: 'Barbell Hip Thrust', s: 4, r: '12', rest: '90s', m: 'compound', muscle: 'Glutes', note: 'Peak contraction. Full hip ext. 1s hold.' },
          { n: 'Front Squat', s: 3, r: '10', rest: '90s', m: 'compound', muscle: 'Quads (emphasis)', note: 'Upright torso shifts load forward to quads.' },
          { n: 'Standing Calf Raise', s: 4, r: '20', rest: '60s', m: 'isolation', muscle: 'Gastrocnemius', note: 'Full stretch at bottom. Slow 2s lowering.' },
          { n: 'Seated Calf Raise', s: 4, r: '15', rest: '60s', m: 'isolation', muscle: 'Soleus', note: 'Bent knee activates soleus. Both heads need training.' },
          { n: 'Glute Kickback (Cable)', s: 3, r: '15 /leg', rest: '60s', m: 'isolation', muscle: 'Glutes', note: 'Isolation finisher. Full extension under load.' },
        ],
      },
      {
        id: 'post_chain_core', name: 'Hamstrings + Lower Back + Core', badge: 'Posterior + Core',
        muscles: ['Hamstrings', 'Erectors', 'Rectus Abdominis', 'Obliques', 'TVA'],
        goal: 'strength + fat_loss', sets_total: 22, duration: '60–70 min',
        why: 'The posterior chain and core are synergists in every compound lift. Strengthening them together builds the foundation for heavier squats, deadlifts, and athletic performance. McGill (2016) identifies this combination as the most effective injury prevention protocol.',
        sciNote: '📖 McGill (2016): Core-posterior chain co-training reduces lower back injury risk by 62%.',
        exercises: [
          { n: 'Barbell Deadlift', s: 4, r: '4–5', rest: '3 min', m: 'compound', muscle: 'Erectors, Hamstrings, Glutes', note: 'T1 pull. The definitive posterior chain builder.' },
          { n: 'Romanian Deadlift', s: 4, r: '10', rest: '90s', m: 'compound', muscle: 'Hamstrings, Lower back', note: 'Stretch-based hamstring. Bar drags down legs.' },
          { n: 'Good Morning', s: 3, r: '12', rest: '90s', m: 'compound', muscle: 'Erectors, Hamstrings', note: 'Hip hinge. Excellent erector + hamstring developer.' },
          { n: 'Back Extension (Weighted)', s: 3, r: '15', rest: '60s', m: 'compound', muscle: 'Erectors', note: 'Hold plate when bodyweight is easy.' },
          { n: 'Cable Crunch', s: 4, r: '15', rest: '60s', m: 'isolation', muscle: 'Rectus Abdominis', note: 'Weighted ab work. Round spine fully.' },
          { n: 'Hanging Leg Raise', s: 4, r: '15', rest: '60s', m: 'compound', muscle: 'Lower abs, Hip flexors', note: 'Posterior pelvic tilt at top. Full dead hang.' },
        ],
      },
      {
        id: 'full_upper', name: 'Chest + Back + Shoulders', badge: 'Full Upper Body',
        muscles: ['Chest', 'Lats', 'Middle Back', 'All 3 Delt Heads', 'Triceps', 'Biceps'],
        goal: 'fat_loss + general', sets_total: 24, duration: '60–75 min',
        why: 'One day hits all upper body major groups. Chest-back antagonist supersets keep rest low and caloric burn high. Ideal for fat loss or maintenance phases where only 3 training days are available.',
        sciNote: '📖 Full upper body days maximise caloric expenditure and post-exercise oxygen consumption (EPOC).',
        exercises: [
          { n: 'Barbell Bench Press (A1)', s: 4, r: '10', rest: '60s', m: 'compound', muscle: 'Chest', note: 'Superset A1. Rest 60s then A2.' },
          { n: 'Bent-Over Row (A2)', s: 4, r: '10', rest: '60s', m: 'compound', muscle: 'Middle back', note: 'Antagonist pair — near-zero wasted rest.' },
          { n: 'Dumbbell OHP (B1)', s: 4, r: '10', rest: '90s', m: 'compound', muscle: 'Shoulders', note: 'Shoulder compound. All pressing muscles.' },
          { n: 'Pull-Up (B2)', s: 3, r: '8–10', rest: '60s', m: 'compound', muscle: 'Lats', note: 'Paired with OHP as B superset.' },
          { n: 'Incline DB Press', s: 3, r: '12', rest: '60s', m: 'compound', muscle: 'Upper chest', note: 'Upper chest detail work.' },
          { n: 'Face Pull', s: 3, r: '20', rest: '45s', m: 'compound', muscle: 'Rear delts', note: 'Posterior health. External rotation.' },
          { n: 'Cable Crossover', s: 3, r: '15', rest: '45s', m: 'isolation', muscle: 'Chest', note: 'Chest finisher. Constant tension.' },
        ],
      },
      {
        id: 'beach_muscles', name: 'Arms + Shoulders + Chest', badge: 'Beach Muscles',
        muscles: ['Biceps', 'Triceps', 'All 3 Delt Heads', 'Upper Pectoralis'],
        goal: 'hypertrophy', sets_total: 28, duration: '65–80 min',
        why: 'Everything visible from the front in one high-volume session. Great for advanced lifters who train back/legs separately. Produces maximum metabolic stress in the upper anterior chain — the classic physique aesthetic day.',
        sciNote: '📖 Beach muscle protocol produces highest upper-body metabolite build-up = max hypertrophy signal.',
        exercises: [
          { n: 'Standing OHP', s: 4, r: '8', rest: '2 min', m: 'compound', muscle: 'Shoulders', note: 'Lead with the largest group — shoulders.' },
          { n: 'Barbell Bench Press', s: 4, r: '8', rest: '90s', m: 'compound', muscle: 'Chest', note: 'Chest compound while fresh.' },
          { n: 'Arnold Press', s: 3, r: '10', rest: '90s', m: 'compound', muscle: 'All delt heads', note: '3D shoulder development. Slow rotation.' },
          { n: 'Lateral Raise (Cable)', s: 4, r: '15–20', rest: '60s', m: 'isolation', muscle: 'Lateral delt', note: 'Width builder. Heavy cable.' },
          { n: 'Cable Crossover', s: 3, r: '15', rest: '60s', m: 'isolation', muscle: 'Chest', note: 'Constant tension chest isolation.' },
          { n: 'Barbell Curl', s: 3, r: '10', rest: '60s', m: 'isolation', muscle: 'Biceps', note: 'Arms still fresh enough for good loads.' },
          { n: 'EZ-Bar Skull Crusher', s: 3, r: '12', rest: '60s', m: 'isolation', muscle: 'Triceps', note: 'Long head. Slow negative.' },
          { n: 'Hammer Curl', s: 3, r: '15', rest: '45s', m: 'isolation', muscle: 'Brachialis', note: 'Neutral grip. Bilaterally.' },
          { n: 'Rope Pushdown', s: 3, r: '15', rest: '45s', m: 'isolation', muscle: 'Tric. lateral head', note: 'Lateral head finisher. Spread rope.' },
        ],
      },
      {
        id: 'athletic_power', name: 'Hamstrings + Glutes + Core', badge: 'Athletic Power',
        muscles: ['Hamstrings', 'Gluteus Max / Med', 'Core (TVA + Obliques)'],
        goal: 'strength + fat_loss', sets_total: 22, duration: '55–70 min',
        why: "Trains the body's primary sprint and jump muscles together. Posterior chain + core co-activation is the foundation of athletic performance and reduces ACL/hamstring injury risk by training hip hinge and knee flexion patterns in the same session.",
        sciNote: '📖 Ham+Glute+Core training reduces hamstring injury rates by 51% (Nordic trials + sprint literature).',
        exercises: [
          { n: 'Barbell Hip Thrust', s: 5, r: '10', rest: '90s', m: 'compound', muscle: 'Glutes', note: 'Primary glute mass builder.' },
          { n: 'Romanian Deadlift', s: 4, r: '10', rest: '90s', m: 'compound', muscle: 'Hamstrings, Glutes', note: 'Hip hinge. Full posterior stretch.' },
          { n: 'Nordic Hamstring Curl', s: 3, r: '6', rest: '2 min', m: 'isolation', muscle: 'Hamstrings (eccentric)', note: 'Elite injury prevention. Eccentric-only.' },
          { n: 'Bulgarian Split Squat', s: 3, r: '10 /leg', rest: '90s', m: 'compound', muscle: 'Glutes, Quads', note: 'Unilateral stability and power.' },
          { n: 'Pallof Press', s: 3, r: '12 /side', rest: '60s', m: 'compound', muscle: 'Core (TVA, Obliques)', note: 'Anti-rotation. Functional core stability.' },
          { n: 'Hanging Leg Raise', s: 4, r: '12', rest: '60s', m: 'compound', muscle: 'Lower abs', note: 'Posterior pelvic tilt at top.' },
          { n: 'Cable Glute Kickback', s: 3, r: '15 /leg', rest: '60s', m: 'isolation', muscle: 'Glutes', note: 'Isolation finisher. Full extension.' },
        ],
      },
    ],
  },
};

// ── Tier tab config ────────────────────────────────────────────────────────────
const TIER_CONFIG = [
  { n: 4, label: 'Welcome Back', sub: 'Post-Break', icon: 'restore' as const, color: '#FCD34D' },
  { n: 1, label: '1 Muscle', sub: 'High Volume', icon: 'bolt' as const, color: '#FF6B35' },
  { n: 2, label: '2 Muscles', sub: 'Push/Pull', icon: 'sync-alt' as const, color: '#7C3AED' },
  { n: 3, label: '3 Muscles', sub: 'Efficient', icon: 'layers' as const, color: '#10B981' },
];

// ── Helpers ────────────────────────────────────────────────────────────────────

function formatGoal(g: string) {
  return g.replace(/_/g, ' ').replace(/ \+ /g, ' + ').replace(/\b\w/g, c => c.toUpperCase());
}

// ── Sub-components ─────────────────────────────────────────────────────────────

function TierTab({ config, active, onPress }: { config: typeof TIER_CONFIG[0]; active: boolean; onPress: () => void }) {
  return (
    <TouchableOpacity
      style={[styles.tierTab, active && { backgroundColor: config.color + '20', borderColor: config.color }]}
      onPress={onPress}
      activeOpacity={0.75}
    >
      <MaterialIcons name={config.icon} size={16} color={active ? config.color : 'rgba(245,245,245,0.4)'} />
      <Text style={[styles.tierTabLabel, active && { color: config.color }]}>{config.label}</Text>
      <Text style={[styles.tierTabSub, active && { color: config.color + 'AA' }]}>{config.sub}</Text>
    </TouchableOpacity>
  );
}

function GoalChip({ goal }: { goal: string }) {
  const [c1, c2] = goalGradient(goal);
  return (
    <LinearGradient colors={[c1 + '30', c2 + '20']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.goalChip}>
      <View style={[styles.goalChipDot, { backgroundColor: c1 }]} />
      <Text style={[styles.goalChipText, { color: c1 }]}>{formatGoal(goal)}</Text>
    </LinearGradient>
  );
}

function MuscleTag({ label }: { label: string }) {
  return (
    <View style={styles.muscleTag}>
      <Text style={styles.muscleTagText}>{label}</Text>
    </View>
  );
}

function ExBadge({ type }: { type: 'compound' | 'isolation' }) {
  const isC = type === 'compound';
  return (
    <View style={[styles.exBadge, isC ? styles.exBadgeCompound : styles.exBadgeIsolation]}>
      <Text style={[styles.exBadgeText, isC ? styles.exBadgeTextCompound : styles.exBadgeTextIsolation]}>
        {isC ? 'COMPOUND' : 'ISOLATION'}
      </Text>
    </View>
  );
}

function ExRow({ ex, index }: { ex: Exercise; index: number }) {
  return (
    <View style={styles.exRow}>
      <View style={styles.exIndexWrap}>
        <Text style={styles.exIndex}>{index + 1}</Text>
      </View>
      <View style={styles.exBody}>
        <View style={styles.exTopRow}>
          <ExBadge type={ex.m} />
          <Text style={styles.exMuscle}>{ex.muscle}</Text>
        </View>
        <Text style={styles.exName}>{ex.n}</Text>
        {ex.note ? <Text style={styles.exNote}>{ex.note}</Text> : null}
      </View>
      <View style={styles.exStats}>
        <View style={styles.exStat}>
          <Text style={styles.exStatVal}>{ex.s}</Text>
          <Text style={styles.exStatLbl}>SETS</Text>
        </View>
        <View style={styles.exStatDivider} />
        <View style={styles.exStat}>
          <Text style={styles.exStatVal}>{ex.r}</Text>
          <Text style={styles.exStatLbl}>REPS</Text>
        </View>
        <View style={styles.exStatDivider} />
        <View style={styles.exStat}>
          <Text style={styles.exStatVal}>{ex.rest}</Text>
          <Text style={styles.exStatLbl}>REST</Text>
        </View>
      </View>
    </View>
  );
}

function PairCard({
  pair,
  selected,
  onPress,
  tierColor,
}: {
  pair: MusclePair;
  selected: boolean;
  onPress: () => void;
  tierColor: string;
}) {
  const [g1, g2] = goalGradient(pair.goal);
  const compoundCount = pair.exercises.filter(e => e.m === 'compound').length;
  const isoCount = pair.exercises.filter(e => e.m === 'isolation').length;

  return (
    <TouchableOpacity
      style={[styles.pairCard, selected && { borderColor: tierColor, borderWidth: 1.5 }]}
      onPress={onPress}
      activeOpacity={0.82}
    >
      {selected && (
        <LinearGradient
          colors={[tierColor + '18', 'transparent']}
          start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
      )}
      {/* Badge */}
      <View style={styles.pairBadgeRow}>
        <View style={[styles.pairBadge, { backgroundColor: g1 + '20', borderColor: g1 + '50' }]}>
          <Text style={[styles.pairBadgeText, { color: g1 }]}>{pair.badge}</Text>
        </View>
        {selected && (
          <View style={[styles.selectedDot, { backgroundColor: tierColor }]}>
            <MaterialIcons name="check" size={10} color="#000" />
          </View>
        )}
      </View>

      <Text style={styles.pairName}>{pair.name}</Text>

      {/* Muscles */}
      <View style={styles.pairMuscleRow}>
        {pair.muscles.slice(0, 3).map(m => (
          <MuscleTag key={m} label={m} />
        ))}
        {pair.muscles.length > 3 && (
          <View style={styles.muscleTag}>
            <Text style={styles.muscleTagText}>+{pair.muscles.length - 3}</Text>
          </View>
        )}
      </View>

      {/* Stats strip */}
      <View style={styles.pairStats}>
        <View style={styles.pairStat}>
          <Text style={styles.pairStatVal}>{pair.exercises.length}</Text>
          <Text style={styles.pairStatLbl}>EXERCISES</Text>
        </View>
        <View style={styles.pairStatSep} />
        <View style={styles.pairStat}>
          <Text style={styles.pairStatVal}>{pair.sets_total}</Text>
          <Text style={styles.pairStatLbl}>SETS</Text>
        </View>
        <View style={styles.pairStatSep} />
        <View style={styles.pairStat}>
          <Text style={styles.pairStatVal}>{compoundCount}C·{isoCount}I</Text>
          <Text style={styles.pairStatLbl}>SPLIT</Text>
        </View>
        <View style={styles.pairStatSep} />
        <View style={styles.pairStat}>
          <Text style={styles.pairStatVal}>{pair.duration.split('–')[0]}m</Text>
          <Text style={styles.pairStatLbl}>MIN</Text>
        </View>
      </View>

      {/* Why */}
      <Text style={styles.pairWhy} numberOfLines={3}>{pair.why}</Text>
    </TouchableOpacity>
  );
}

// ── Main screen ────────────────────────────────────────────────────────────────

export default function RoutineSelector() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const params = useLocalSearchParams<{ date?: string; dateLabel?: string; hasRoutine?: string }>();

  const dateLabel = params.dateLabel ?? 'Selected Day';
  const targetDate = params.date ?? '';
  const hasRoutine = params.hasRoutine === 'true';

  const [activeTier, setActiveTier] = useState(4);

  const tierData = TIERS[activeTier];
  const tierConfig = TIER_CONFIG.find(t => t.n === activeTier)!;

  const handlePairPress = useCallback((pair: MusclePair) => {
    // Navigate to the exercise builder screen with the template data
    router.push({
      pathname: '/routine-builder',
      params: {
        date: targetDate,
        dateLabel,
        hasRoutine: hasRoutine ? 'true' : 'false',
        pairData: JSON.stringify(pair),
        tierColor: tierConfig.color,
      },
    });
  }, [targetDate, dateLabel, hasRoutine, tierConfig.color, router]);

  const handleTierPress = (n: number) => {
    setActiveTier(n);
  };


  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* ── Header ── */}
      <BlurView intensity={40} tint="dark" style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn} activeOpacity={0.7}>
          <MaterialIcons name="arrow-back" size={22} color="#fff" />
        </TouchableOpacity>
        <View style={styles.headerCenter}>
          <Text style={styles.headerTitle}>Build Your Routine</Text>
          <Text style={styles.headerSub}>{dateLabel}</Text>
        </View>
        <View style={styles.backBtn} />
      </BlurView>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 40 }]}
        showsVerticalScrollIndicator={false}
      >
        {/* ── Tier selector ── */}
        <View style={styles.tierRow}>
          {TIER_CONFIG.map(tc => (
            <TierTab
              key={tc.n}
              config={tc}
              active={activeTier === tc.n}
              onPress={() => handleTierPress(tc.n)}
            />
          ))}
        </View>

        {/* ── Tier description ── */}
        <View style={[styles.tierDesc, { borderLeftColor: tierConfig.color }]}>
          <Text style={styles.tierDescText}>{tierData.desc}</Text>
        </View>

        {/* ── Instruction ── */}
        <Text style={styles.sectionLabel}>TAP A TEMPLATE TO CUSTOMIZE</Text>

        {/* ── Pair cards ── */}
        {tierData.pairs.map(pair => (
          <PairCard
            key={pair.id}
            pair={pair}
            selected={false}
            onPress={() => handlePairPress(pair)}
            tierColor={tierConfig.color}
          />
        ))}
      </ScrollView>
    </View>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#131313' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 0.5,
    borderBottomColor: 'rgba(245,245,245,0.08)',
  },
  backBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  headerCenter: { flex: 1, alignItems: 'center' },
  headerTitle: { fontFamily: 'SpaceGrotesk', fontSize: 17, fontWeight: '700', color: '#F5F5F5' },
  headerSub: { fontFamily: 'JetBrainsMono', fontSize: 10, color: '#ADC6FF', letterSpacing: 1, marginTop: 2 },

  scroll: { flex: 1 },
  scrollContent: { paddingHorizontal: 16, paddingTop: 20 },

  // Tier tabs
  tierRow: { flexDirection: 'row', gap: 10, marginBottom: 16 },
  tierTab: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 8,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(245,245,245,0.08)',
    backgroundColor: '#1C1B1B',
    gap: 4,
  },
  tierTabLabel: { fontFamily: 'SpaceGrotesk', fontSize: 12, fontWeight: '700', color: 'rgba(245,245,245,0.4)' },
  tierTabSub: { fontFamily: 'JetBrainsMono', fontSize: 9, color: 'rgba(245,245,245,0.25)', letterSpacing: 0.5 },

  tierDesc: {
    borderLeftWidth: 2,
    paddingLeft: 12,
    marginBottom: 20,
  },
  tierDescText: {
    fontFamily: 'InterRegular',
    fontSize: 12,
    color: 'rgba(245,245,245,0.55)',
    lineHeight: 18,
  },

  sectionLabel: {
    fontFamily: 'JetBrainsMono',
    fontSize: 10,
    color: 'rgba(245,245,245,0.35)',
    letterSpacing: 2,
    marginBottom: 12,
  },

  // Pair card
  pairCard: {
    backgroundColor: '#1C1B1B',
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: 'rgba(245,245,245,0.06)',
    overflow: 'hidden',
  },
  pairBadgeRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
  pairBadge: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  pairBadgeText: { fontFamily: 'JetBrainsMono', fontSize: 10, letterSpacing: 0.5 },
  selectedDot: {
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pairName: { fontFamily: 'BarlowBold', fontSize: 20, color: '#F5F5F5', marginBottom: 10, letterSpacing: -0.5 },
  pairMuscleRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 12 },
  muscleTag: {
    backgroundColor: 'rgba(245,245,245,0.06)',
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderWidth: 0.5,
    borderColor: 'rgba(245,245,245,0.12)',
  },
  muscleTagText: { fontFamily: 'JetBrainsMono', fontSize: 9, color: 'rgba(245,245,245,0.55)', letterSpacing: 0.3 },

  pairStats: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0e0e0e',
    borderRadius: 10,
    paddingVertical: 10,
    marginBottom: 10,
  },
  pairStat: { flex: 1, alignItems: 'center' },
  pairStatVal: { fontFamily: 'JetBrainsMono', fontSize: 13, color: '#F5F5F5', fontWeight: '700' },
  pairStatLbl: { fontFamily: 'JetBrainsMono', fontSize: 8, color: 'rgba(245,245,245,0.3)', letterSpacing: 1, marginTop: 2 },
  pairStatSep: { width: 1, height: 28, backgroundColor: 'rgba(245,245,245,0.08)' },

  pairWhy: {
    fontFamily: 'InterRegular',
    fontSize: 11,
    color: 'rgba(245,245,245,0.45)',
    lineHeight: 16,
  },

  // Goal chip
  goalChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
    alignSelf: 'flex-start',
    marginTop: 6,
  },
  goalChipDot: { width: 6, height: 6, borderRadius: 3 },
  goalChipText: { fontFamily: 'JetBrainsMono', fontSize: 10, letterSpacing: 0.5 },

  // Detail card
  detailCard: {
    backgroundColor: '#1C1B1B',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(245,245,245,0.08)',
    overflow: 'hidden',
    marginTop: 4,
    marginBottom: 12,
  },
  detailHeader: { padding: 18 },
  detailTitleRow: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 12, gap: 12 },
  detailTitle: { fontFamily: 'BarlowBold', fontSize: 22, color: '#F5F5F5', letterSpacing: -0.5, marginBottom: 4 },
  detailMetaCol: { alignItems: 'flex-end' },
  detailMetaVal: { fontFamily: 'JetBrainsMono', fontSize: 18, color: '#F5F5F5', fontWeight: '700' },
  detailMetaLbl: { fontFamily: 'JetBrainsMono', fontSize: 8, color: 'rgba(245,245,245,0.3)', letterSpacing: 1 },
  detailWhy: {
    fontFamily: 'InterRegular',
    fontSize: 12,
    color: 'rgba(245,245,245,0.6)',
    lineHeight: 18,
    marginBottom: 12,
  },
  sciNoteBox: {
    backgroundColor: 'rgba(173,198,255,0.06)',
    borderRadius: 8,
    padding: 10,
    borderWidth: 0.5,
    borderColor: 'rgba(173,198,255,0.2)',
    marginBottom: 12,
  },
  sciNoteText: { fontFamily: 'InterRegular', fontSize: 11, color: '#ADC6FF', lineHeight: 16 },
  durationRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  durationText: { fontFamily: 'JetBrainsMono', fontSize: 11, color: 'rgba(245,245,245,0.4)' },
  durationVal: { color: '#F5F5F5' },

  // Section
  sectionBlock: { borderTopWidth: 0.5, borderTopColor: 'rgba(245,245,245,0.06)', paddingTop: 14, marginTop: 4 },
  sectionTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, marginBottom: 10 },
  sectionDot: { width: 6, height: 6, borderRadius: 3 },
  sectionTitle: { fontFamily: 'JetBrainsMono', fontSize: 10, color: 'rgba(245,245,245,0.4)', letterSpacing: 1 },

  // Exercise row
  exRow: {
    flexDirection: 'row',
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderBottomWidth: 0.5,
    borderBottomColor: 'rgba(245,245,245,0.05)',
    gap: 10,
    alignItems: 'flex-start',
  },
  exIndexWrap: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: 'rgba(245,245,245,0.07)',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  exIndex: { fontFamily: 'JetBrainsMono', fontSize: 10, color: 'rgba(245,245,245,0.4)' },
  exBody: { flex: 1, gap: 4 },
  exTopRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  exName: { fontFamily: 'SpaceGrotesk', fontSize: 13, fontWeight: '600', color: '#F5F5F5' },
  exMuscle: { fontFamily: 'JetBrainsMono', fontSize: 9, color: 'rgba(245,245,245,0.4)', letterSpacing: 0.5 },
  exNote: { fontFamily: 'InterRegular', fontSize: 10, color: 'rgba(245,245,245,0.35)', lineHeight: 14, fontStyle: 'italic' },
  exBadge: {
    borderRadius: 4,
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderWidth: 0.5,
  },
  exBadgeCompound: { backgroundColor: 'rgba(16,185,129,0.1)', borderColor: 'rgba(16,185,129,0.4)' },
  exBadgeIsolation: { backgroundColor: 'rgba(124,58,237,0.1)', borderColor: 'rgba(124,58,237,0.4)' },
  exBadgeText: { fontFamily: 'JetBrainsMono', fontSize: 8, letterSpacing: 0.5 },
  exBadgeTextCompound: { color: '#10B981' },
  exBadgeTextIsolation: { color: '#7C3AED' },

  exStats: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 0,
    backgroundColor: 'rgba(245,245,245,0.04)',
    borderRadius: 8,
    paddingVertical: 6,
    paddingHorizontal: 4,
    minWidth: 110,
  },
  exStat: { flex: 1, alignItems: 'center' },
  exStatVal: { fontFamily: 'JetBrainsMono', fontSize: 11, color: '#F5F5F5', fontWeight: '700' },
  exStatLbl: { fontFamily: 'JetBrainsMono', fontSize: 7, color: 'rgba(245,245,245,0.3)', letterSpacing: 0.5 },
  exStatDivider: { width: 0.5, height: 20, backgroundColor: 'rgba(245,245,245,0.08)' },

  // Action bar
  actionBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingTop: 16,
    paddingHorizontal: 16,
    backgroundColor: '#131313',
    borderTopWidth: 0.5,
    borderTopColor: 'rgba(245,245,245,0.08)',
  },
  clearBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(245,245,245,0.12)',
  },
  clearBtnText: { fontFamily: 'JetBrainsMono', fontSize: 12, color: 'rgba(245,245,245,0.6)' },
  addBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: 12,
  },
  addBtnText: { fontFamily: 'BarlowBold', fontSize: 15, color: '#000', letterSpacing: 0.5 },
  warningBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(245, 158, 11, 0.15)',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: 'rgba(245, 158, 11, 0.3)',
  },
  warningText: {
    color: '#FCD34D',
    fontSize: 13,
    fontWeight: '500',
    marginLeft: 8,
    flex: 1,
  },
});
