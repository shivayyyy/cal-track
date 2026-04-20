import React from 'react';
import {
  StyleSheet,
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Dimensions,
  ActivityIndicator,
  RefreshControl,
  TextInput,
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import Colors from '@/constants/Colors';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuthStore } from '@/src/store/auth.store';
import { apiClient } from '@/src/api/client';
import { ConsistencyLog } from '../../components/ConsistencyLog';
import { isToday, isAfter, parseISO, format } from 'date-fns';

const { width } = Dimensions.get('window');

// ── Sub-components ────────────────────────────────────────────────────────────

const StatCard = ({ label, value, unit, color, icon }: { label: string; value: string; unit?: string; color: string; icon?: any }) => (
  <View style={styles.statCard}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginBottom: 4 }}>
      {icon && <MaterialIcons name={icon} size={12} color={color} />}
      <Text style={[styles.statLabel, { marginBottom: 0 }]}>{label}</Text>
    </View>
    <View style={styles.statValueContainer}>
      <Text style={[styles.statValue, { color }]}>{value}</Text>
      {unit && <Text style={styles.statUnit}>{unit}</Text>}
    </View>
  </View>
);

interface Activity {
  id: string;
  icon: any;
  title: string;
  date: string;
  subtitle: string;
  color: string;
}

const ActivityCard = ({ icon, title, date, subtitle, color }: Activity) => (
  <TouchableOpacity activeOpacity={0.7} style={styles.activityCard}>
    <View style={[styles.activityIconContainer, { backgroundColor: '#0e0e0e' }]}>
      <MaterialIcons name={icon} size={24} color={color} />
    </View>
    <View style={styles.activityInfo}>
      <View style={styles.activityHeader}>
        <Text style={styles.activityTitle} numberOfLines={1}>{title}</Text>
        <Text style={styles.activityDate}>{date}</Text>
      </View>
      <Text style={styles.activitySubtitle} numberOfLines={1}>{subtitle}</Text>
    </View>
  </TouchableOpacity>
);

// ── Helpers ───────────────────────────────────────────────────────────────────

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

function formatRelativeDate(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const days = Math.floor(diff / 86400000);
  if (days === 0) return 'Today';
  if (days === 1) return 'Yesterday';
  if (days < 7) return `${days}d ago`;
  return new Date(dateStr).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function formatSessionDate(dateStr: string): string {
  // scheduledDate comes as a date-only string e.g. "2025-04-16"
  // Parse it as local midnight to avoid timezone shifts
  const parts = dateStr.slice(0, 10).split('-').map(Number);
  const d = new Date(parts[0], parts[1] - 1, parts[2]);
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const tomorrow = new Date(today); tomorrow.setDate(today.getDate() + 1);

  if (d.getTime() === today.getTime()) return 'Today';
  if (d.getTime() === tomorrow.getTime()) return 'Tomorrow';

  return d.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' });
}

// ── Dashboard ─────────────────────────────────────────────────────────────────

interface DashboardStats {
  totalSessions: number;
  totalPRs: number;
  currentStreak: number;
  adherenceRate: number | null;
  performanceTrend: string;
}

interface RecentSession {
  id: string;
  startedAt: string;
  durationSec?: number;
  totalVolumeKg?: number;
  routine?: { name: string };
}

export default function DashboardScreen() {
  const insets = useSafeAreaInsets();
  const theme = Colors.dark;
  const router = useRouter();
  const { displayName } = useAuthStore();

  const [stats, setStats] = React.useState<DashboardStats | null>(null);
  const [recentSessions, setRecentSessions] = React.useState<RecentSession[]>([]);
  const [heatmapData, setHeatmapData] = React.useState<{ date: string; level: number }[]>([]);
  const [nextSession, setNextSession] = React.useState<any>(null);
  const [isLoading, setIsLoading] = React.useState(true);
  const [refreshing, setRefreshing] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const fetchData = async () => {
    try {
      setError(null);
      const [statsRes, sessionsRes, nextSessionRes, heatmapRes] = await Promise.all([
        apiClient.get('/user/me/stats'),
        apiClient.get('/sessions?limit=3&completed=true'),
        apiClient.get('/plan/next').catch(() => ({ data: null })),
        apiClient.get('/progress/heatmap').catch(() => ({ data: { data: [] } })),
      ]);
      setStats(statsRes.data);
      setRecentSessions(sessionsRes.data?.data ?? sessionsRes.data ?? []);
      setNextSession(nextSessionRes.data);
      setHeatmapData(heatmapRes.data?.data ?? []);
    } catch (e: any) {
      console.error('Dashboard fetch error:', e);
      setError('Failed to load your data. Pull down to retry.');
    } finally {
      setIsLoading(false);
      setRefreshing(false);
    }
  };

  React.useEffect(() => {
    fetchData();
  }, []);

  const onRefresh = () => {
    setRefreshing(true);
    fetchData();
  };

  const trendIcon = () => {
    if (stats?.performanceTrend === 'improving') return 'trending-up';
    if (stats?.performanceTrend === 'declining') return 'trending-down';
    return 'trending-flat';
  };

  const buildActivities = (): Activity[] => {
    if (!recentSessions.length) return [];
    return recentSessions.map((s, i) => ({
      id: s.id,
      icon: i === 0 ? 'fitness-center' : 'history',
      title: s.routine?.name ?? `Workout Session`,
      date: formatRelativeDate(s.startedAt),
      subtitle: [
        s.durationSec ? `${Math.floor(s.durationSec / 60)} mins` : null,
        s.totalVolumeKg ? `${Math.round(s.totalVolumeKg).toLocaleString()}kg volume` : null,
      ].filter(Boolean).join(' • ') || 'Session completed',
      color: i === 0 ? theme.tertiary : theme.primary,
    }));
  };

  // ── Render ──────────────────────────────────────────────
  const isFutureWorkout = nextSession && !isToday(parseISO(nextSession.scheduledDate)) && isAfter(parseISO(nextSession.scheduledDate), new Date());
  const formattedLockDate = nextSession ? format(parseISO(nextSession.scheduledDate), 'MMM d') : '';

  return (
    <View style={styles.container}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={[styles.scrollContent, { paddingTop: insets.top + 24, paddingBottom: 120 }]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={theme.primary}
          />
        }
      >
        {/* Welcome Header */}
        <View style={styles.welcomeSection}>
          <Text style={styles.sessionStart}>SESSION START</Text>
          <Text style={styles.welcomeTitle}>
            {getGreeting()},{'\n'}{displayName ?? 'Athlete'}
          </Text>
        </View>

        {/* Stats Row */}
        {isLoading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="small" color={theme.primary} />
            <Text style={styles.loadingText}>CALIBRATING...</Text>
          </View>
        ) : error ? (
          <TouchableOpacity style={styles.errorCard} onPress={fetchData}>
            <MaterialIcons name="refresh" size={20} color="#FF4D4D" />
            <Text style={styles.errorText}>{error}</Text>
          </TouchableOpacity>
        ) : (
          <>
            <View style={styles.statsRow}>
              <StatCard
                label="STREAK"
                value={String(stats?.currentStreak ?? 0)}
                color="#FFB690"
                icon="local-fire-department"
              />
              <StatCard
                label="SESSIONS"
                value={String(stats?.totalSessions ?? 0)}
                color={theme.primary}
              />
              <StatCard
                label="TOTAL PRs"
                value={String(stats?.totalPRs ?? 0)}
                color={theme.tertiary}
              />
            </View>

            {/* Performance Trend Card */}
            {stats && (
              <View style={styles.trendCard}>
                <MaterialIcons name={trendIcon()} size={22} color={stats.performanceTrend === 'improving' ? '#4AE176' : stats.performanceTrend === 'declining' ? '#FF4D4D' : theme.primary} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.trendLabel}>PERFORMANCE TREND</Text>
                  <Text style={[styles.trendValue, { color: stats.performanceTrend === 'improving' ? '#4AE176' : stats.performanceTrend === 'declining' ? '#FF4D4D' : theme.primary }]}>
                    {stats.performanceTrend?.toUpperCase() ?? 'STABLE'}
                  </Text>
                </View>
                {stats.adherenceRate != null && (
                  <View style={styles.adherencePill}>
                    <Text style={styles.adherenceText}>{Math.round(stats.adherenceRate * 100)}% ADH</Text>
                  </View>
                )}
              </View>
            )}

            <View style={styles.adhInfoCard}>
              <MaterialIcons name="info-outline" size={16} color="#ADC6FF" />
              <Text style={styles.adhInfoText}>
                ADH tracks consistency: % of scheduled workouts completed in the last 28 days.
              </Text>
            </View>

            {/* Consistency Log */}
            <ConsistencyLog data={heatmapData} />
          </>
        )}

        {/* Next Workout Card */}
        {nextSession ? (
          <View style={styles.workoutCard}>
            <View style={styles.workoutIndicator} />
            <View style={styles.workoutContent}>
              <View style={styles.workoutHeader}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.nextSessionLabel}>NEXT SESSION</Text>
                  <Text style={styles.workoutTitle} numberOfLines={1}>
                    {nextSession.routine?.name || 'CUSTOM WORKOUT'}
                  </Text>
                  <Text style={styles.sessionDateLabel}>
                    {formatSessionDate(nextSession.scheduledDate)}
                    {nextSession.routine?.exercises?.length
                      ? `  ·  ${nextSession.routine.exercises.length} exercises`
                      : ''}
                  </Text>
                </View>
                <MaterialIcons name="fitness-center" size={24} color={theme.primaryContainer} />
              </View>
              <TouchableOpacity
                activeOpacity={isFutureWorkout ? 1 : 0.8}
                onPress={() => {
                  if (!isFutureWorkout) {
                    router.push({ pathname: '/active-workout', params: { routineId: nextSession.routineId, scheduledId: nextSession.id } });
                  }
                }}
              >
                <LinearGradient
                  colors={isFutureWorkout ? ['#1C1B1B', '#131313'] : [theme.primary, theme.primaryContainer]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={[styles.startButton, isFutureWorkout && { borderWidth: 1, borderColor: 'rgba(173,198,255,0.1)' }]}
                >
                  <Text style={[styles.startButtonText, isFutureWorkout && { color: '#8c909f' }]}>
                    {isFutureWorkout ? `STARTS ON ${formattedLockDate.toUpperCase()}` : 'START WORKOUT'}
                  </Text>
                  <MaterialIcons 
                    name={isFutureWorkout ? "lock" : "play-arrow"} 
                    size={24} 
                    color={isFutureWorkout ? '#8c909f' : theme.onPrimary} 
                  />
                </LinearGradient>
              </TouchableOpacity>
            </View>
          </View>
        ) : (
          <View style={styles.workoutCard}>
            <View style={[styles.workoutIndicator, { backgroundColor: '#424754' }]} />
            <View style={styles.workoutContent}>
              <View style={styles.workoutHeader}>
                <View>
                  <Text style={styles.nextSessionLabel}>NEXT SESSION</Text>
                  <Text style={styles.workoutTitle}>REST DAY</Text>
                  <Text style={styles.sessionDateLabel}>No upcoming sessions planned</Text>
                </View>
                <MaterialIcons name="bed" size={24} color={theme.tertiary} />
              </View>
              <TouchableOpacity activeOpacity={0.8} onPress={() => router.push('/plan')}>
                <LinearGradient colors={['#2A2A2A', '#1C1B1B']} style={styles.startButton}>
                  <Text style={[styles.startButtonText, { color: '#8c909f' }]}>VIEW PLAN</Text>
                  <MaterialIcons name="arrow-forward" size={24} color="#8c909f" />
                </LinearGradient>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* Recent Activity */}
        {!isLoading && !error && (
          <>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>RECENT ACTIVITY</Text>
            </View>
            <View style={styles.activityList}>
              {buildActivities().length > 0 ? (
                buildActivities().map(a => <ActivityCard key={a.id} {...a} />)
              ) : (
                <View style={styles.emptyCard}>
                  <MaterialIcons name="fitness-center" size={32} color="#424754" />
                  <Text style={styles.emptyText}>No sessions yet.{'\n'}Start your first workout!</Text>
                </View>
              )}
            </View>
          </>
        )}
      </ScrollView>

      {/* Quick Note Modal/Input could go here, but for now we'll just remove the FAB as requested */}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#131313' },
  scrollView: { flex: 1 },
  scrollContent: { paddingHorizontal: 24 },
  welcomeSection: { marginBottom: 32 },
  sessionStart: {
    fontFamily: 'JetBrainsMono', fontSize: 10, color: '#FFB690',
    letterSpacing: 2, marginBottom: 4,
  },
  welcomeTitle: {
    fontFamily: 'SpaceGrotesk', fontSize: 36, fontWeight: '900',
    color: '#F5F5F5', letterSpacing: -1,
  },
  loadingContainer: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 10, paddingVertical: 32,
  },
  loadingText: {
    fontFamily: 'JetBrainsMono', fontSize: 10, color: '#8c909f', letterSpacing: 2,
  },
  errorCard: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: 'rgba(255,77,77,0.05)', borderWidth: 1,
    borderColor: 'rgba(255,77,77,0.2)', borderRadius: 12,
    padding: 16, marginBottom: 32,
  },
  errorText: { fontFamily: 'InterRegular', fontSize: 12, color: '#FF4D4D', flex: 1 },
  statsRow: { flexDirection: 'row', gap: 12, marginBottom: 16 },
  statCard: {
    flex: 1, backgroundColor: '#1C1B1B', padding: 16,
    borderRadius: 16, alignItems: 'center', justifyContent: 'center',
  },
  statLabel: {
    fontFamily: 'JetBrainsMono', fontSize: 9, color: '#8c909f', letterSpacing: 1, marginBottom: 4,
  },
  statValueContainer: { flexDirection: 'row', alignItems: 'baseline', gap: 2 },
  statValue: { fontFamily: 'JetBrainsMono', fontSize: 24, fontWeight: '700' },
  statUnit: { fontFamily: 'JetBrainsMono', fontSize: 10, color: '#8c909f' },
  trendCard: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    backgroundColor: '#1C1B1B', borderRadius: 12, padding: 14, marginBottom: 32,
  },
  trendLabel: { fontFamily: 'JetBrainsMono', fontSize: 9, color: '#8c909f', letterSpacing: 1 },
  trendValue: { fontFamily: 'BarlowBold', fontSize: 18, letterSpacing: 1 },
  adherencePill: {
    backgroundColor: 'rgba(173,198,255,0.05)', borderWidth: 1,
    borderColor: 'rgba(173,198,255,0.2)', borderRadius: 20,
    paddingHorizontal: 10, paddingVertical: 4,
  },
  adherenceText: { fontFamily: 'JetBrainsMono', fontSize: 10, color: '#ADC6FF' },
  workoutCard: {
    backgroundColor: '#2A2A2A', borderRadius: 16, overflow: 'hidden',
    marginBottom: 40, position: 'relative',
    shadowColor: '#000', shadowOffset: { width: 0, height: 20 },
    shadowOpacity: 0.4, shadowRadius: 40, elevation: 10,
  },
  workoutIndicator: { position: 'absolute', left: 0, top: 0, bottom: 0, width: 6, backgroundColor: '#ADC6FF' },
  workoutContent: { padding: 24 },
  workoutHeader: {
    flexDirection: 'row', justifyContent: 'space-between',
    alignItems: 'flex-start', marginBottom: 24,
  },
  nextSessionLabel: {
    fontFamily: 'JetBrainsMono', fontSize: 10, color: '#8c909f', letterSpacing: 2, marginBottom: 4,
  },
  sessionDateLabel: {
    fontFamily: 'JetBrainsMono', fontSize: 10, color: '#8c909f', marginTop: 4, letterSpacing: 0.5,
  },
  workoutTitle: { fontFamily: 'BarlowBold', fontSize: 32, color: '#F5F5F5', letterSpacing: -1 },
  startButton: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    paddingVertical: 16, borderRadius: 12, gap: 8,
  },
  startButtonText: { fontFamily: 'BarlowBold', fontSize: 18, color: '#002e6a', letterSpacing: 1 },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  sectionTitle: {
    fontFamily: 'SpaceGrotesk', fontSize: 14, fontWeight: '700',
    color: '#8c909f', letterSpacing: 2,
  },
  activityList: { gap: 12 },
  activityCard: {
    backgroundColor: '#2A2A2A', padding: 16, borderRadius: 16,
    flexDirection: 'row', gap: 16, alignItems: 'center',
  },
  activityIconContainer: { width: 48, height: 48, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  activityInfo: { flex: 1 },
  activityHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  activityTitle: { fontFamily: 'InterBold', fontSize: 14, color: '#F5F5F5', flex: 1, marginRight: 8 },
  activityDate: { fontFamily: 'JetBrainsMono', fontSize: 10, color: '#8c909f' },
  activitySubtitle: { fontFamily: 'InterRegular', fontSize: 12, color: '#8c909f', marginTop: 4 },
  emptyCard: {
    backgroundColor: '#1C1B1B', borderRadius: 12, padding: 32,
    alignItems: 'center', gap: 12,
  },
  emptyText: {
    fontFamily: 'InterRegular', fontSize: 13, color: '#8c909f',
    textAlign: 'center', lineHeight: 20,
  },
  fab: {
    position: 'absolute', right: 24, width: 56, height: 56,
    borderRadius: 28, zIndex: 60,
    shadowColor: '#000', shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.5, shadowRadius: 20, elevation: 8,
  },
  fabGradient: { flex: 1, borderRadius: 28, alignItems: 'center', justifyContent: 'center' },
  // ADH Info Styles
  adhInfoCard: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    backgroundColor: 'rgba(173,198,255,0.05)', borderRadius: 12, padding: 12, marginBottom: 24,
  },
  adhInfoText: { fontFamily: 'InterRegular', fontSize: 12, color: '#ADC6FF', flex: 1, lineHeight: 16 },
});
