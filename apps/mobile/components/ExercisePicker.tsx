import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  View,
  Text,
  TextInput,
  FlatList,
  ScrollView,
  TouchableOpacity,
  Modal,
  ActivityIndicator,
  Dimensions,
  Platform,
  StatusBar,
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Colors from '@/constants/Colors';
import { apiClient } from '@/src/api/client';

const { height: SCREEN_HEIGHT } = Dimensions.get('window');

const MUSCLE_GROUPS = [
  { id: 'all', label: 'All' },
  { id: 'chest', label: 'Chest' },
  { id: 'back', label: 'Back' },
  { id: 'legs', label: 'Legs' },
  { id: 'shoulders', label: 'Shoulders' },
  { id: 'arms', label: 'Arms' },
  { id: 'core', label: 'Core' },
];

interface Exercise {
  id: string;
  name: string;
  musclesPrimary?: string[];
  equipmentRequired?: string[];
  movementPattern?: string;
}

interface ExercisePickerProps {
  visible: boolean;
  onClose: () => void;
  onSelect: (exercise: Exercise) => void;
  selectedIds?: string[];
}

export default function ExercisePicker({
  visible,
  onClose,
  onSelect,
  selectedIds = [],
}: ExercisePickerProps) {
  const insets = useSafeAreaInsets();
  const theme = Colors.dark;

  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [selectedMuscle, setSelectedMuscle] = useState('all');
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  // Debounce search
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(searchQuery), 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Fetch when visible / filters change
  useEffect(() => {
    if (visible) {
      fetchExercises();
    }
  }, [visible, selectedMuscle, debouncedQuery]);

  const fetchExercises = async () => {
    try {
      setIsLoading(true);
      const params: Record<string, string> = { limit: '60' };
      if (selectedMuscle !== 'all') params.muscle = selectedMuscle;
      if (debouncedQuery.length >= 2) params.q = debouncedQuery;
      const res = await apiClient.get('/exercises', { params });
      setExercises(res.data.data || []);
    } catch (e) {
      console.error('ExercisePicker: fetch failed', e);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSelect = (exercise: Exercise) => {
    onSelect(exercise);
    handleClose();
  };

  const handleClose = () => {
    setSearchQuery('');
    setDebouncedQuery('');
    setSelectedMuscle('all');
    onClose();
  };

  const renderExercise = ({ item }: { item: Exercise }) => {
    const isAdded = selectedIds.includes(item.id);
    return (
      <TouchableOpacity
        style={[styles.exerciseRow, isAdded && styles.exerciseRowAdded]}
        onPress={() => !isAdded && handleSelect(item)}
        activeOpacity={isAdded ? 1 : 0.7}
      >
        <View style={styles.exerciseIcon}>
          <MaterialIcons
            name="fitness-center"
            size={20}
            color={isAdded ? theme.secondary : theme.primary}
          />
        </View>
        <View style={styles.exerciseInfo}>
          <Text style={styles.exerciseName} numberOfLines={1}>
            {item.name || ''}
          </Text>
          <Text style={styles.exerciseMeta}>
            {String(item.musclesPrimary?.[0] || 'MUSCLE').toUpperCase()} •{' '}
            {String(item.equipmentRequired?.[0] || 'EQUIPMENT').toUpperCase()}
          </Text>
        </View>
        {isAdded ? (
          <View style={styles.addedBadge}>
            <MaterialIcons name="check" size={16} color={theme.secondary} />
            <Text style={styles.addedText}>ADDED</Text>
          </View>
        ) : (
          <MaterialIcons
            name="add-circle-outline"
            size={24}
            color="rgba(245,245,245,0.3)"
          />
        )}
      </TouchableOpacity>
    );
  };

  if (!visible) return null;

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={false}
      onRequestClose={handleClose}
    >
      <View
        style={[
          styles.container,
          { paddingTop: insets.top || (Platform.OS === 'android' ? StatusBar.currentHeight ?? 0 : 0) },
        ]}
      >
        {/* Handle bar */}
        <View style={styles.handle} />

        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.title}>ADD EXERCISE</Text>
          <TouchableOpacity onPress={handleClose} style={styles.closeBtn}>
            <MaterialIcons name="close" size={24} color="rgba(245,245,245,0.6)" />
          </TouchableOpacity>
        </View>

        {/* Search bar */}
        <View style={styles.searchContainer}>
          <MaterialIcons name="search" size={20} color="rgba(245,245,245,0.4)" />
          <TextInput
            style={styles.searchInput}
            placeholder="Search exercises..."
            placeholderTextColor="rgba(245,245,245,0.3)"
            value={searchQuery}
            onChangeText={setSearchQuery}
            autoCapitalize="none"
            returnKeyType="search"
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery('')}>
              <MaterialIcons name="close" size={18} color="rgba(245,245,245,0.4)" />
            </TouchableOpacity>
          )}
        </View>

        {/* Muscle filter — ScrollView to avoid nested VirtualizedList warning */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterList}
          style={styles.filterScrollView}
        >
          {MUSCLE_GROUPS.map((item) => (
            <TouchableOpacity
              key={item.id}
              onPress={() => setSelectedMuscle(item.id)}
              style={[
                styles.filterChip,
                selectedMuscle === item.id && styles.filterChipActive,
              ]}
            >
              <Text
                style={[
                  styles.filterLabel,
                  selectedMuscle === item.id && styles.filterLabelActive,
                ]}
              >
                {item.label}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* Divider */}
        <View style={styles.divider} />

        {/* Exercise list */}
        {isLoading ? (
          <View style={styles.center}>
            <ActivityIndicator size="large" color={theme.primary} />
            <Text style={styles.loadingText}>Loading exercises...</Text>
          </View>
        ) : exercises.length === 0 ? (
          <View style={styles.center}>
            <MaterialIcons
              name="search-off"
              size={56}
              color="rgba(245,245,245,0.06)"
            />
            <Text style={styles.emptyText}>No exercises found</Text>
            <Text style={styles.emptySubText}>
              Try a different search term or filter.
            </Text>
          </View>
        ) : (
          <FlatList
            data={exercises}
            keyExtractor={(item) => item.id}
            renderItem={renderExercise}
            contentContainerStyle={[
              styles.listContent,
              { paddingBottom: insets.bottom + 24 },
            ]}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          />
        )}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#1A1A1A',
  },
  handle: {
    width: 40,
    height: 4,
    backgroundColor: 'rgba(245,245,245,0.12)',
    borderRadius: 2,
    alignSelf: 'center',
    marginTop: 10,
    marginBottom: 4,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(245,245,245,0.05)',
  },
  title: {
    fontFamily: 'BarlowBold',
    fontSize: 22,
    color: '#F5F5F5',
    fontStyle: 'italic',
    letterSpacing: -0.5,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(245,245,245,0.06)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#131313',
    borderRadius: 12,
    marginHorizontal: 20,
    marginTop: 16,
    marginBottom: 12,
    paddingHorizontal: 14,
    height: 48,
    borderWidth: 1,
    borderColor: 'rgba(245,245,245,0.06)',
  },
  searchInput: {
    flex: 1,
    marginLeft: 10,
    color: '#F5F5F5',
    fontFamily: 'InterRegular',
    fontSize: 15,
  },
  filterScrollView: {
    flexGrow: 0,
    flexShrink: 0,
  },
  filterList: {
    paddingHorizontal: 20,
    paddingBottom: 12,
    gap: 8,
  },
  filterChip: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(245,245,245,0.1)',
    backgroundColor: '#131313',
  },
  filterChipActive: {
    backgroundColor: '#ADC6FF',
    borderColor: '#ADC6FF',
  },
  filterLabel: {
    fontFamily: 'JetBrainsMono',
    fontSize: 11,
    color: 'rgba(245,245,245,0.5)',
    letterSpacing: 0.5,
  },
  filterLabelActive: {
    color: '#002e6a',
    fontWeight: '700',
  },
  divider: {
    height: 1,
    backgroundColor: 'rgba(245,245,245,0.05)',
    marginBottom: 8,
  },
  listContent: {
    paddingHorizontal: 16,
    paddingTop: 8,
    gap: 8,
  },
  exerciseRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#131313',
    borderRadius: 12,
    padding: 14,
    gap: 14,
    borderWidth: 1,
    borderColor: 'rgba(245,245,245,0.05)',
    marginBottom: 8,
  },
  exerciseRowAdded: {
    borderColor: 'rgba(100,200,120,0.2)',
    backgroundColor: 'rgba(100,200,120,0.04)',
  },
  exerciseIcon: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: 'rgba(173,198,255,0.06)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  exerciseInfo: {
    flex: 1,
  },
  exerciseName: {
    fontFamily: 'BarlowBold',
    fontSize: 16,
    color: '#F5F5F5',
    marginBottom: 2,
  },
  exerciseMeta: {
    fontFamily: 'JetBrainsMono',
    fontSize: 9,
    color: 'rgba(245,245,245,0.35)',
    letterSpacing: 0.8,
  },
  addedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(100,200,120,0.1)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  addedText: {
    fontFamily: 'JetBrainsMono',
    fontSize: 9,
    color: '#4AE176',
    letterSpacing: 0.5,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    paddingHorizontal: 40,
  },
  loadingText: {
    fontFamily: 'JetBrainsMono',
    fontSize: 11,
    color: 'rgba(245,245,245,0.3)',
    letterSpacing: 1,
  },
  emptyText: {
    fontFamily: 'BarlowBold',
    fontSize: 20,
    color: 'rgba(245,245,245,0.4)',
    fontStyle: 'italic',
  },
  emptySubText: {
    fontFamily: 'InterRegular',
    fontSize: 13,
    color: 'rgba(245,245,245,0.25)',
    textAlign: 'center',
    lineHeight: 20,
  },
});
