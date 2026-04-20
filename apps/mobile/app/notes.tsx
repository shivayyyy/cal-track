import React, { useState, useEffect } from 'react';
import { 
  StyleSheet, 
  View, 
  Text, 
  FlatList, 
  ScrollView,
  TouchableOpacity, 
  TextInput,
  Dimensions,
  ActivityIndicator
} from 'react-native';
import { useRouter } from 'expo-router';
import { MaterialIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Colors from '@/constants/Colors';
import { apiClient } from '@/src/api/client';

const { width } = Dimensions.get('window');

const FILTER_OPTIONS = [
  { id: 'all', label: 'All Notes' },
  { id: 'session', label: 'Sessions' },
  { id: 'exercise', label: 'Exercises' },
  { id: 'pr', label: 'Milestones' },
];

export default function NotesScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const theme = Colors.dark;

  const [activeFilter, setActiveFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [notes, setNotes] = useState<any[]>([]);

  useEffect(() => {
    fetchNotes();
  }, [activeFilter]);

  const fetchNotes = async () => {
    try {
      setIsLoading(true);
      const params: any = { limit: 50 };
      if (activeFilter !== 'all') {
        params.level = activeFilter;
      }
      
      const res = await apiClient.get('/notes', { params });
      setNotes(res.data.data || []);
    } catch (e) {
      console.error('Failed to fetch notes:', e);
    } finally {
      setIsLoading(false);
    }
  };

  const filteredNotes = notes.filter(n => 
    n.body.toLowerCase().includes(searchQuery.toLowerCase()) ||
    n.title?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const renderNoteItem = ({ item }: { item: any }) => (
    <View style={styles.noteCard}>
      <View style={styles.noteHeader}>
        <View style={styles.typeTag}>
          <Text style={styles.typeTagText}>{String(item.noteLevel || 'NOTE').toUpperCase()}</Text>
        </View>
        <Text style={styles.noteDate}>{String(new Date(item.createdAt).toLocaleDateString())}</Text>
      </View>
      <Text style={styles.noteContent}>{String(item.body || '')}</Text>
      {item.relatedName && (
        <View style={styles.relatedRow}>
          <MaterialIcons name="link" size={14} color="rgba(245, 245, 245, 0.3)" />
          <Text style={styles.relatedText}>{String(item.relatedName).toUpperCase()}</Text>
        </View>
      )}
    </View>
  );

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: insets.top + 16 }]}>
        <View style={styles.headerRow}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
            <MaterialIcons name="arrow-back" size={24} color="#F5F5F5" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>NOTES HUB</Text>
        </View>

        {/* Search */}
        <View style={styles.searchContainer}>
          <MaterialIcons name="search" size={20} color="rgba(245, 245, 245, 0.4)" />
          <TextInput
            style={styles.searchInput}
            placeholder="Search your training notes..."
            placeholderTextColor="rgba(245, 245, 245, 0.4)"
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
        </View>

        {/* Filters */}
        <ScrollView 
          horizontal 
          showsHorizontalScrollIndicator={false} 
          contentContainerStyle={styles.filterList}
        >
          {FILTER_OPTIONS.map(opt => (
            <TouchableOpacity 
              key={opt.id}
              onPress={() => setActiveFilter(opt.id)}
              style={[styles.filterChip, activeFilter === opt.id && styles.filterChipActive]}
            >
              <Text style={[styles.filterLabel, activeFilter === opt.id && styles.filterLabelActive]}>
                {opt.label}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {/* List */}
      <View style={styles.content}>
        {isLoading ? (
          <View style={styles.center}>
            <ActivityIndicator size="large" color={theme.primary} />
          </View>
        ) : filteredNotes.length > 0 ? (
          <FlatList
            data={filteredNotes}
            keyExtractor={(item) => item.id}
            renderItem={renderNoteItem}
            contentContainerStyle={styles.listContent}
          />
        ) : (
          <View style={styles.center}>
            <MaterialIcons name="note-add" size={64} color="rgba(245, 245, 245, 0.05)" />
            <Text style={styles.emptyText}>No matches found</Text>
            <Text style={styles.emptySubText}>Try a different filter or search term.</Text>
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
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1C1B1B',
    borderRadius: 12,
    paddingHorizontal: 16,
    height: 50,
    marginBottom: 20,
  },
  searchInput: {
    flex: 1,
    marginLeft: 12,
    color: '#F5F5F5',
    fontFamily: 'InterRegular',
    fontSize: 16,
  },
  filterList: {
    paddingBottom: 16,
    gap: 12,
  },
  filterChip: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(245, 245, 245, 0.1)',
  },
  filterChipActive: {
    backgroundColor: '#ADC6FF',
    borderColor: '#ADC6FF',
  },
  filterLabel: {
    fontFamily: 'JetBrainsMono',
    fontSize: 12,
    color: 'rgba(245, 245, 245, 0.4)',
  },
  filterLabelActive: {
    color: '#002e6a',
    fontWeight: '700',
  },
  content: {
    flex: 1,
  },
  listContent: {
    padding: 20,
    paddingBottom: 100,
  },
  noteCard: {
    backgroundColor: '#1C1B1B',
    borderRadius: 16,
    padding: 20,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: 'rgba(245, 245, 245, 0.05)',
  },
  noteHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  typeTag: {
    backgroundColor: 'rgba(173, 198, 255, 0.1)',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
  },
  typeTagText: {
    fontFamily: 'JetBrainsMono',
    fontSize: 9,
    color: '#ADC6FF',
  },
  noteDate: {
    fontFamily: 'JetBrainsMono',
    fontSize: 10,
    color: 'rgba(245, 245, 245, 0.2)',
  },
  noteContent: {
    fontFamily: 'InterRegular',
    fontSize: 15,
    color: 'rgba(245, 245, 245, 0.8)',
    lineHeight: 22,
    marginBottom: 12,
  },
  relatedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  relatedText: {
    fontFamily: 'JetBrainsMono',
    fontSize: 10,
    color: 'rgba(245, 245, 245, 0.3)',
    letterSpacing: 1,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyText: {
    fontFamily: 'BarlowBold',
    fontSize: 20,
    color: '#F5F5F5',
    marginTop: 20,
  },
  emptySubText: {
    fontFamily: 'InterRegular',
    fontSize: 14,
    color: 'rgba(245, 245, 245, 0.3)',
    marginTop: 8,
  },
});
