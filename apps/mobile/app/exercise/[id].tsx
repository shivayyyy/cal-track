import React, { useState, useEffect } from 'react';
import { 
  StyleSheet, 
  View, 
  Text, 
  ScrollView, 
  TouchableOpacity, 
  Image,
  Dimensions,
  ActivityIndicator
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { MaterialIcons, FontAwesome5 } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Colors from '@/constants/Colors';
import { apiClient } from '@/src/api/client';
import { LinearGradient } from 'expo-linear-gradient';

const { width } = Dimensions.get('window');

export default function ExerciseDetailScreen() {
  const { id } = useLocalSearchParams();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const theme = Colors.dark;

  const [isLoading, setIsLoading] = useState(true);
  const [exercise, setExercise] = useState<any>(null);
  const [history, setHistory] = useState<any[]>([]);

  useEffect(() => {
    fetchDetail();
  }, [id]);

  const fetchDetail = async () => {
    try {
      setIsLoading(true);
      const [exRes, histRes] = await Promise.all([
        apiClient.get(`/exercises/${id}`),
        apiClient.get(`/exercises/${id}/history`, { params: { limit: 5 } })
      ]);
      setExercise(exRes.data);
      setHistory(histRes.data.data || []);
    } catch (e) {
      console.error('Failed to fetch exercise detail:', e);
    } finally {
      setIsLoading(false);
    }
  };

  if (isLoading) {
    return (
      <View style={[styles.container, styles.center]}>
        <ActivityIndicator size="large" color={theme.primary} />
      </View>
    );
  }

  if (!exercise) {
    return (
      <View style={[styles.container, styles.center]}>
        <Text style={styles.errorText}>Exercise not found</Text>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Text style={styles.backButtonText}>GO BACK</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 60 }}>
        {/* Top Image / Placeholder */}
        <View style={styles.imageContainer}>
          <LinearGradient
            colors={['transparent', 'rgba(13, 13, 13, 0.8)', '#0D0D0D']}
            style={styles.gradient}
          />
          <View style={styles.placeholderIcon}>
            <MaterialIcons name="fitness-center" size={120} color="rgba(173, 198, 255, 0.05)" />
          </View>
          
          <TouchableOpacity 
            style={[styles.backIcon, { top: insets.top + 16 }]}
            onPress={() => router.back()}
          >
            <MaterialIcons name="arrow-back" size={24} color="#F5F5F5" />
          </TouchableOpacity>
        </View>

        {/* Content */}
        <View style={styles.headerContent}>
          <Text style={styles.exerciseName}>{exercise.name.toUpperCase()}</Text>
          <View style={styles.tagRow}>
            {exercise.musclesPrimary?.map((m: string) => (
              <View key={m} style={[styles.tag, { backgroundColor: 'rgba(173, 198, 255, 0.1)' }]}>
                <Text style={[styles.tagText, { color: theme.primary }]}>{m.toUpperCase()}</Text>
              </View>
            ))}
            <View style={[styles.tag, { backgroundColor: 'rgba(245, 245, 245, 0.05)' }]}>
              <Text style={styles.tagText}>{exercise.equipmentRequired?.[0]?.toUpperCase() || 'NO EQUIPMENT'}</Text>
            </View>
          </View>
        </View>

        <View style={styles.detailsContainer}>
          {/* Instructions */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>INSTRUCTIONS</Text>
            {exercise.instructions && exercise.instructions.length > 0 ? (
              exercise.instructions.map((step: string, index: number) => (
                <View key={index} style={styles.stepRow}>
                  <Text style={styles.stepNumber}>{index + 1}</Text>
                  <Text style={styles.stepText}>{step}</Text>
                </View>
              ))
            ) : (
              <Text style={styles.placeholderText}>No instructions available.</Text>
            )}
          </View>

          {/* Muscle Detail */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>TARGETED MUSCLES</Text>
            <View style={styles.muscleDetailGrid}>
              <View style={styles.muscleCol}>
                <Text style={styles.muscleLabel}>PRIMARY</Text>
                <Text style={styles.muscleValue}>{exercise.musclesPrimary?.join(', ') || 'None'}</Text>
              </View>
              <View style={styles.muscleCol}>
                <Text style={styles.muscleLabel}>SECONDARY</Text>
                <Text style={styles.muscleValue}>{exercise.musclesSecondary?.join(', ') || 'None'}</Text>
              </View>
            </View>
          </View>

          {/* History */}
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>PERSONAL HISTORY</Text>
              <MaterialIcons name="history" size={20} color="rgba(245, 245, 245, 0.2)" />
            </View>
            {history.length > 0 ? (
              history.map((record: any, index: number) => (
                <View key={record.id} style={styles.historyRow}>
                  <View>
                    <Text style={styles.recordDate}>{new Date(record.achievedAt).toLocaleDateString()}</Text>
                    <Text style={styles.recordSubText}>{record.reps} REPS</Text>
                  </View>
                  <Text style={styles.recordWeight}>{record.weightKg}kg</Text>
                </View>
              ))
            ) : (
              <View style={styles.emptyHistory}>
                <Text style={styles.placeholderText}>No history yet. Start a session to track progress.</Text>
              </View>
            )}
          </View>
        </View>
      </ScrollView>

      {/* Start Button Overlay */}
      <View style={[styles.footer, { paddingBottom: insets.bottom + 16 }]}>
        <TouchableOpacity style={styles.primaryButton}>
          <LinearGradient
            colors={[theme.primary, theme.primaryContainer]}
            style={styles.btnGradient}
          >
            <Text style={styles.btnText}>LOG EXERCISE</Text>
            <MaterialIcons name="add" size={24} color="#002e6a" />
          </LinearGradient>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0D0D0D',
  },
  center: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  imageContainer: {
    width: '100%',
    height: 300,
    backgroundColor: '#131313',
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  gradient: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 150,
  },
  backIcon: {
    position: 'absolute',
    left: 20,
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(0,0,0,0.5)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  placeholderIcon: {
    opacity: 0.5,
  },
  headerContent: {
    paddingHorizontal: 24,
    marginTop: -40,
  },
  exerciseName: {
    fontFamily: 'BarlowBold',
    fontSize: 36,
    color: '#F5F5F5',
    fontStyle: 'italic',
    letterSpacing: -1,
    lineHeight: 40,
    marginBottom: 16,
  },
  tagRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  tag: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
  },
  tagText: {
    fontFamily: 'JetBrainsMono',
    fontSize: 10,
    color: 'rgba(245, 245, 245, 0.6)',
    letterSpacing: 1,
  },
  detailsContainer: {
    padding: 24,
    gap: 40,
  },
  section: {
    gap: 16,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sectionTitle: {
    fontFamily: 'JetBrainsMono',
    fontSize: 12,
    color: '#8c909f',
    letterSpacing: 2,
  },
  stepRow: {
    flexDirection: 'row',
    gap: 16,
  },
  stepNumber: {
    fontFamily: 'BarlowBold',
    fontSize: 24,
    color: 'rgba(173, 198, 255, 0.2)',
    lineHeight: 28,
  },
  stepText: {
    flex: 1,
    fontFamily: 'InterRegular',
    fontSize: 15,
    color: 'rgba(245, 245, 245, 0.8)',
    lineHeight: 22,
  },
  placeholderText: {
    fontFamily: 'InterRegular',
    fontSize: 14,
    color: 'rgba(245, 245, 245, 0.3)',
    fontStyle: 'italic',
  },
  muscleDetailGrid: {
    flexDirection: 'row',
    gap: 20,
    backgroundColor: '#1C1B1B',
    padding: 20,
    borderRadius: 16,
  },
  muscleCol: {
    flex: 1,
    gap: 4,
  },
  muscleLabel: {
    fontFamily: 'JetBrainsMono',
    fontSize: 9,
    color: 'rgba(245, 245, 245, 0.4)',
    letterSpacing: 1,
  },
  muscleValue: {
    fontFamily: 'InterBold',
    fontSize: 14,
    color: '#F5F5F5',
  },
  historyRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#1C1B1B',
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(245, 245, 245, 0.05)',
  },
  recordDate: {
    fontFamily: 'JetBrainsMono',
    fontSize: 12,
    color: '#F5F5F5',
  },
  recordSubText: {
    fontFamily: 'JetBrainsMono',
    fontSize: 10,
    color: 'rgba(245, 245, 245, 0.4)',
    marginTop: 2,
  },
  recordWeight: {
    fontFamily: 'BarlowBold',
    fontSize: 24,
    color: '#ADC6FF',
  },
  emptyHistory: {
    padding: 24,
    borderRadius: 16,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: 'rgba(245, 245, 245, 0.1)',
    alignItems: 'center',
  },
  footer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 24,
    backgroundColor: 'rgba(13, 13, 13, 0.8)',
  },
  primaryButton: {
    borderRadius: 16,
    overflow: 'hidden',
  },
  btnGradient: {
    flexDirection: 'row',
    paddingVertical: 18,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  btnText: {
    fontFamily: 'BarlowBold',
    color: '#002e6a',
    fontSize: 18,
    letterSpacing: 1,
  },
  errorText: {
    fontFamily: 'BarlowBold',
    fontSize: 20,
    color: '#FF4D4D',
    marginBottom: 20,
  },
  backButton: {
    backgroundColor: '#1C1B1B',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 12,
  },
  backButtonText: {
    fontFamily: 'JetBrainsMono',
    fontSize: 14,
    color: '#F5F5F5',
    letterSpacing: 2,
  },
});
