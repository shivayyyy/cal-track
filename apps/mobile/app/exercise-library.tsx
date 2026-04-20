import React, { useState, useEffect } from 'react';
import { 
  StyleSheet, 
  View, 
  Text, 
  FlatList, 
  TouchableOpacity, 
  TextInput, 
  Dimensions,
  ActivityIndicator
} from 'react-native';
import { BlurView } from 'expo-blur';
import { MaterialIcons, FontAwesome5 } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Colors from '@/constants/Colors';
import { apiClient } from '@/src/api/client';

const { width } = Dimensions.get('window');

const MUSCLE_GROUPS = [
  { id: 'all', label: 'All', icon: 'list-ul' },
  { id: 'chest', label: 'Chest', icon: 'dumbbell' },
  { id: 'back', label: 'Back', icon: 'running' },
  { id: 'legs', label: 'Legs', icon: 'walking' },
  { id: 'shoulders', label: 'Shoulders', icon: 'user' },
  { id: 'arms', label: 'Arms', icon: 'bolt' },
  { id: 'core', label: 'Core', icon: 'fire' },
];

export default function ExerciseLibraryScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const theme = Colors.dark;

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedMuscle, setSelectedMuscle] = useState('all');
  const [exercises, setExercises] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    fetchExercises();
  }, [selectedMuscle]);

  const fetchExercises = async () => {
    try {
      setIsLoading(true);
      const params: any = { limit: 100 };
      if (selectedMuscle !== 'all') {
        params.muscle = selectedMuscle;
      }
      
      const res = await apiClient.get('/exercises', { params });
      setExercises(res.data.data || []);
    } catch (e) {
      console.error('Failed to fetch exercises:', e);
    } finally {
      setIsLoading(false);
    }
  };

  const filteredExercises = exercises.filter(ex => 
    ex.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const renderExerciseItem = ({ item }: { item: any }) => (
    <TouchableOpacity 
      style={styles.exerciseCard}
      onPress={() => router.push(`/exercise/${item.id}`)}
      activeOpacity={0.7}
    >
      <View style={styles.exerciseIconContainer}>
        <MaterialIcons name="fitness-center" size={24} color={theme.primary} />
      </View>
      <View style={styles.exerciseInfo}>
        <Text style={styles.exerciseName}>{item.name}</Text>
        <Text style={styles.exerciseTarget}>
          {item.musclesPrimary?.[0]?.toUpperCase() || 'PRIMARY MUSCLE'} • {item.equipmentRequired?.[0]?.toUpperCase() || 'EQUIPMENT'}
        </Text>
      </View>
      <MaterialIcons name="chevron-right" size={24} color="rgba(245, 245, 245, 0.2)" />
    </TouchableOpacity>
  );

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: insets.top + 16 }]}>
        <View style={styles.headerRow}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
            <MaterialIcons name="arrow-back" size={24} color="#F5F5F5" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>EXERCISE LIBRARY</Text>
        </View>

        {/* Search Bar */}
        <View style={styles.searchContainer}>
          <MaterialIcons name="search" size={20} color="rgba(245, 245, 245, 0.4)" />
          <TextInput
            style={styles.searchInput}
            placeholder="Search exercises..."
            placeholderTextColor="rgba(245, 245, 245, 0.4)"
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery('')}>
              <MaterialIcons name="close" size={20} color="rgba(245, 245, 245, 0.4)" />
            </TouchableOpacity>
          )}
        </View>

        {/* Muscle Filter */}
        <View style={styles.filterWrapper}>
          <FlatList
            data={MUSCLE_GROUPS}
            horizontal
            showsHorizontalScrollIndicator={false}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.filterList}
            renderItem={({ item }) => (
              <TouchableOpacity
                onPress={() => setSelectedMuscle(item.id)}
                style={[
                  styles.filterChip,
                  selectedMuscle === item.id && styles.filterChipActive
                ]}
              >
                <FontAwesome5 
                  name={item.icon} 
                  size={12} 
                  color={selectedMuscle === item.id ? '#002e6a' : 'rgba(245, 245, 245, 0.6)'} 
                />
                <Text style={[
                  styles.filterLabel,
                  selectedMuscle === item.id && styles.filterLabelActive
                ]}>
                  {item.label}
                </Text>
              </TouchableOpacity>
            )}
          />
        </View>
      </View>

      {/* Main List */}
      <View style={styles.listContainer}>
        {isLoading ? (
          <View style={styles.center}>
            <ActivityIndicator size="large" color={theme.primary} />
            <Text style={styles.loadingText}>Loading library...</Text>
          </View>
        ) : filteredExercises.length > 0 ? (
          <FlatList
            data={filteredExercises}
            keyExtractor={(item) => item.id}
            renderItem={renderExerciseItem}
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
          />
        ) : (
          <View style={styles.center}>
            <MaterialIcons name="search-off" size={64} color="rgba(245, 245, 245, 0.05)" />
            <Text style={styles.emptyText}>No exercises found</Text>
            <Text style={styles.emptySubText}>Try adjusting your filters or search term.</Text>
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0D0D0D',
  },
  header: {
    backgroundColor: '#131313',
    paddingHorizontal: 20,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(245, 245, 245, 0.05)',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 20,
  },
  backButton: {
    marginRight: 16,
  },
  headerTitle: {
    fontFamily: 'BarlowBold',
    fontSize: 24,
    color: '#F5F5F5',
    fontStyle: 'italic',
    letterSpacing: -0.5,
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1C1B1B',
    borderRadius: 12,
    paddingHorizontal: 16,
    height: 50,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: 'rgba(245, 245, 245, 0.05)',
  },
  searchInput: {
    flex: 1,
    marginLeft: 12,
    color: '#F5F5F5',
    fontFamily: 'InterRegular',
    fontSize: 16,
  },
  filterWrapper: {
    marginHorizontal: -20,
    marginBottom: 16,
  },
  filterList: {
    paddingHorizontal: 20,
    gap: 10,
  },
  filterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1C1B1B',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    gap: 8,
    borderWidth: 1,
    borderColor: 'rgba(245, 245, 245, 0.05)',
  },
  filterChipActive: {
    backgroundColor: '#ADC6FF',
    borderColor: '#ADC6FF',
  },
  filterLabel: {
    fontFamily: 'JetBrainsMono',
    fontSize: 12,
    color: 'rgba(245, 245, 245, 0.6)',
    letterSpacing: 0.5,
  },
  filterLabelActive: {
    color: '#002e6a',
    fontWeight: '700',
  },
  listContainer: {
    flex: 1,
  },
  listContent: {
    padding: 20,
    paddingBottom: 100,
  },
  exerciseCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1C1B1B',
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: 'rgba(245, 245, 245, 0.05)',
  },
  exerciseIconContainer: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: 'rgba(173, 198, 255, 0.05)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 16,
  },
  exerciseInfo: {
    flex: 1,
  },
  exerciseName: {
    fontFamily: 'BarlowBold',
    fontSize: 18,
    color: '#F5F5F5',
    marginBottom: 4,
  },
  exerciseTarget: {
    fontFamily: 'JetBrainsMono',
    fontSize: 10,
    color: 'rgba(245, 245, 245, 0.4)',
    letterSpacing: 1,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 40,
  },
  loadingText: {
    marginTop: 16,
    fontFamily: 'JetBrainsMono',
    color: 'rgba(245, 245, 245, 0.4)',
    fontSize: 12,
  },
  emptyText: {
    fontFamily: 'BarlowBold',
    fontSize: 20,
    color: '#F5F5F5',
    marginTop: 16,
    marginBottom: 8,
  },
  emptySubText: {
    fontFamily: 'InterRegular',
    fontSize: 14,
    color: 'rgba(245, 245, 245, 0.4)',
    textAlign: 'center',
    lineHeight: 20,
  },
});
