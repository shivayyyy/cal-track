import React, { useState, useEffect, useCallback } from 'react';
import {
  StyleSheet,
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Dimensions,
  Alert,
  ActivityIndicator,
  RefreshControl,
  TextInput,
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import Colors from '@/constants/Colors';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuthStore } from '@/src/store/auth.store';
import { apiClient } from '@/src/api/client';
import { ConsistencyLog } from '../../components/ConsistencyLog';

const { width } = Dimensions.get('window');
const theme = Colors.dark;

// ── Types ─────────────────────────────────────────────────────────────────────

interface UserProfile {
  id: string;
  displayName: string;
  email: string;
  avatarUrl?: string;
  createdAt: string;
  profile?: {
    primaryGoal: string;
    experienceLevel: string;
    bodyweightKg?: number;
  };
}

interface Stats {
  currentStreak: number;
  totalPRs: number;
  totalSessions: number;
  adherenceRate?: number;
  performanceTrend?: string;
}

interface Goal {
  id: string;
  goalType: string;
  targetValue: number;
  targetUnit: string;
  currentValue?: number;
  targetDate?: string;
  isAchieved: boolean;
  exercise?: { name: string } | null;
}

interface Achievement {
  id: string;
  achievementId: string;
  achievedAt: string;
  achievement: {
    name: string;
    description: string;
    icon: string;
    slug: string;
  };
}

// ── Sub-components ────────────────────────────────────────────────────────────

const StatBox = ({
  label, value, icon, color, borderColor,
}: {
  label: string; value: string | number; icon: any; color: string; borderColor: string;
}) => (
  <View style={[styles.statBox, { borderBottomColor: borderColor }]}>
    <View style={styles.statTop}>
      <Text style={styles.statHuge}>{String(value ?? 0)}</Text>
      <MaterialIcons name={icon} size={20} color={color} />
    </View>
    <Text style={styles.statLabel}>{label}</Text>
  </View>
);

const GoalCard = ({ goal }: { goal: Goal }) => {
  const progress = goal.currentValue != null && goal.targetValue > 0
    ? Math.min(Math.round((Number(goal.currentValue) / Number(goal.targetValue)) * 100), 100)
    : 0;

  const title = goal.exercise?.name
    ? `${goal.exercise.name} — ${goal.targetValue}${goal.targetUnit}`
    : `${goal.goalType.replace(/_/g, ' ')} — ${goal.targetValue}${goal.targetUnit}`;

  const phaseLabel = goal.goalType.includes('lift') ? 'STRENGTH GOAL'
    : goal.goalType.includes('body') ? 'BODY GOAL'
    : goal.goalType.includes('streak') ? 'CONSISTENCY GOAL'
    : 'FITNESS GOAL';

  const color = goal.isAchieved ? '#4AE176' : theme.primary;

  return (
    <View style={styles.goalCard}>
      <View style={styles.goalHeader}>
        <View style={{ flex: 1 }}>
          <Text style={styles.phaseText}>{phaseLabel}</Text>
          <Text style={styles.goalTitle} numberOfLines={1}>{title}</Text>
        </View>
        <View style={styles.progressPercentContainer}>
          {goal.isAchieved
            ? <MaterialIcons name="check-circle" size={28} color="#4AE176" />
            : <>
                <Text style={styles.progressPercentText}>{progress}</Text>
                <Text style={styles.percentSymbol}>%</Text>
              </>
          }
        </View>
      </View>
      {!goal.isAchieved && (
        <View style={styles.progressBarBg}>
          <View style={[styles.progressBarFill, { width: `${progress}%`, backgroundColor: color }]} />
        </View>
      )}
      {goal.targetDate && (
        <Text style={styles.goalDeadline}>
          Target: {new Date(goal.targetDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
        </Text>
      )}
    </View>
  );
};

const ACHIEVEMENT_ICON_MAP: Record<string, any> = {
  first_session: 'fitness-center',
  streak_7: 'whatshot',
  streak_30: 'local-fire-department',
  pr_10: 'emoji-events',
  sessions_50: 'workspace-premium',
  sessions_100: 'military-tech',
  default: 'star',
};

const AchievementBadge = ({ achievement }: { achievement: Achievement }) => {
  const iconName = ACHIEVEMENT_ICON_MAP[achievement.achievement.slug] ?? ACHIEVEMENT_ICON_MAP.default;
  return (
    <TouchableOpacity
      activeOpacity={0.8}
      style={[styles.badgeContainer, { borderColor: `${theme.secondary}33` }]}
    >
      <MaterialIcons name={iconName} size={28} color={theme.secondary} />
      <Text style={styles.badgeLabel} numberOfLines={1}>{achievement.achievement.name}</Text>
    </TouchableOpacity>
  );
};

const EmptyBadge = () => (
  <View style={[styles.badgeContainer, styles.badgeLocked]}>
    <MaterialIcons name="lock" size={28} color="rgba(156, 163, 175, 0.3)" />
    <Text style={styles.badgeLabel}>Locked</Text>
  </View>
);

// ── Main Screen ───────────────────────────────────────────────────────────────

export default function ProfileScreen() {
  const insets = useSafeAreaInsets();
  const { logout } = useAuthStore();

  const [isLoading, setIsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [stats, setStats] = useState<Stats | null>(null);
  const [heatmapData, setHeatmapData] = useState<{ date: string; level: number }[]>([]);
  const [goals, setGoals] = useState<Goal[]>([]);
  const [achievements, setAchievements] = useState<Achievement[]>([]);

  const loadData = useCallback(async () => {
    try {
      const [userRes, statsRes, heatmapRes, goalsRes, achievementsRes] = await Promise.allSettled([
        apiClient.get('/user/me'),
        apiClient.get('/user/me/stats'),
        apiClient.get('/progress/heatmap'),
        apiClient.get('/goals'),
        apiClient.get('/achievements/earned'),
      ]);

      if (userRes.status === 'fulfilled') {
        setUserProfile(userRes.value.data);
      }
      if (statsRes.status === 'fulfilled') {
        setStats(statsRes.value.data);
      }
      if (heatmapRes.status === 'fulfilled') {
        const raw = heatmapRes.value.data?.data ?? heatmapRes.value.data ?? [];
        setHeatmapData(raw);
      }
      if (goalsRes.status === 'fulfilled') {
        setGoals(goalsRes.value.data?.data ?? []);
      }
      if (achievementsRes.status === 'fulfilled') {
        setAchievements(achievementsRes.value.data?.data ?? []);
      }
    } catch (e) {
      console.warn('Profile load error:', e);
    } finally {
      setIsLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const onRefresh = () => {
    setRefreshing(true);
    loadData();
  };

  const handleLogout = () => {
    Alert.alert(
      'Sign Out',
      'Are you sure you want to exit the Forge?',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Sign Out', style: 'destructive', onPress: () => logout() },
      ]
    );
  };
  

  const experienceLabel = (lvl?: string) => {
    if (!lvl) return 'IRON FORGE';
    return lvl === 'advanced' ? 'ELITE' : lvl === 'intermediate' ? 'FORGE' : 'RECRUIT';
  };

  const badgeColor = (lvl?: string) => {
    if (!lvl) return '#4AE176';
    return lvl === 'advanced' ? '#FFC46B' : lvl === 'intermediate' ? '#ADC6FF' : '#4AE176';
  };

  const memberSince = userProfile?.createdAt
    ? new Date(userProfile.createdAt).toLocaleDateString('en-US', { month: 'long', year: 'numeric' }).toUpperCase()
    : '—';

  // Show placeholder badges when <4 achievements
  const badgePlaceholders = Math.max(0, 4 - achievements.length);

  return (
    <View style={styles.container}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={[styles.scrollContent, { paddingTop: insets.top + 24, paddingBottom: 120 }]}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={theme.primary} />}
      >
        {isLoading ? (
          <View style={styles.loaderContainer}>
            <ActivityIndicator size="large" color={theme.primary} />
            <Text style={styles.loaderText}>LOADING PROFILE...</Text>
          </View>
        ) : (
          <>
            {/* ── Profile Header ─────────────────────────────────────── */}
            <View style={styles.profileHeader}>
              {/* Avatar circle with initials */}
              <View style={styles.avatarWrapper}>
                <LinearGradient
                  colors={[theme.primary, theme.primaryContainer]}
                  style={styles.avatar}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                >
                  <Text style={styles.avatarInitials}>
                    {userProfile?.displayName?.charAt(0)?.toUpperCase() ?? '?'}
                  </Text>
                </LinearGradient>
                <View style={[styles.eliteBadge, { backgroundColor: badgeColor(userProfile?.profile?.experienceLevel) }]}>
                  <Text style={styles.eliteBadgeText}>
                    {experienceLabel(userProfile?.profile?.experienceLevel)}
                  </Text>
                </View>
              </View>

              <Text style={styles.profileName}>
                {userProfile?.displayName ?? 'Athlete'}
              </Text>
              <Text style={styles.memberSince}>MEMBER SINCE {memberSince}</Text>
              {userProfile?.profile?.primaryGoal && (
                <View style={styles.goalChip}>
                  <MaterialIcons name="track-changes" size={12} color={theme.tertiary} />
                  <Text style={styles.goalChipText}>
                    {userProfile.profile.primaryGoal.replace(/_/g, ' ').toUpperCase()}
                  </Text>
                </View>
              )}
            </View>

            {/* ── Stats Row ──────────────────────────────────────────── */}
            <View style={styles.statsRow}>
              <StatBox
                label="DAY STREAK"
                value={stats?.currentStreak ?? 0}
                icon="whatshot"
                color={theme.tertiary}
                borderColor={theme.tertiary}
              />
              <StatBox
                label="LIFETIME PRs"
                value={stats?.totalPRs ?? 0}
                icon="emoji-events"
                color={theme.secondary}
                borderColor={theme.secondary}
              />
              <StatBox
                label="WORKOUTS"
                value={stats?.totalSessions ?? 0}
                icon="fitness-center"
                color={theme.primary}
                borderColor={theme.primary}
              />
            </View>

            {/* ── Consistency Log ────────────────────────────────────── */}
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>CONSISTENCY LOG</Text>
            </View>
            <ConsistencyLog data={heatmapData} />

            {/* ── My Goals ───────────────────────────────────────────── */}
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>MY GOALS</Text>
            </View>
            {goals.length === 0 ? (
              <View style={styles.emptyCard}>
                <MaterialIcons name="track-changes" size={32} color="#424754" />
                <Text style={styles.emptyText}>No goals set yet.{'\n'}Add a goal to start tracking.</Text>
              </View>
            ) : (
              <View style={styles.goalsContainer}>
                {goals.map((g) => <GoalCard key={g.id} goal={g} />)}
              </View>
            )}

            {/* ── Achievements ───────────────────────────────────────── */}
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>ACHIEVEMENTS</Text>
              {achievements.length > 0 && (
                <Text style={styles.achievementCount}>{achievements.length} UNLOCKED</Text>
              )}
            </View>
            {achievements.length === 0 ? (
              <View style={styles.emptyCard}>
                <MaterialIcons name="emoji-events" size={32} color="#424754" />
                <Text style={styles.emptyText}>No achievements yet.{'\n'}Complete workouts to earn them!</Text>
              </View>
            ) : (
              <View style={styles.achievementsGrid}>
                {achievements.slice(0, 4).map((a) => (
                  <AchievementBadge key={a.id} achievement={a} />
                ))}
                {Array.from({ length: badgePlaceholders }).map((_, i) => (
                  <EmptyBadge key={`empty-${i}`} />
                ))}
              </View>
            )}

            {/* ── Performance Summary ────────────────────────────────── */}
            {stats?.performanceTrend && (
              <>
                <View style={styles.sectionHeader}>
                  <Text style={styles.sectionTitle}>PERFORMANCE</Text>
                </View>
                <View style={styles.performanceCard}>
                  <View style={styles.performanceRow}>
                    <MaterialIcons
                      name={stats.performanceTrend === 'improving' ? 'trending-up' : stats.performanceTrend === 'declining' ? 'trending-down' : 'trending-flat'}
                      size={24}
                      color={stats.performanceTrend === 'improving' ? '#4AE176' : stats.performanceTrend === 'declining' ? '#FF4D4D' : theme.primary}
                    />
                    <View>
                      <Text style={styles.performanceLabel}>CURRENT TREND</Text>
                      <Text style={[styles.performanceValue, {
                        color: stats.performanceTrend === 'improving' ? '#4AE176'
                          : stats.performanceTrend === 'declining' ? '#FF4D4D'
                          : theme.primary,
                      }]}>
                        {stats.performanceTrend.toUpperCase()}
                      </Text>
                    </View>
                    {stats.adherenceRate != null && (
                      <View style={styles.adherencePill}>
                        <Text style={styles.adherenceText}>{Math.round(Number(stats.adherenceRate) * 100)}% ADH</Text>
                      </View>
                    )}
                  </View>
                </View>

                <View style={styles.adhInfoCard}>
                  <MaterialIcons name="info-outline" size={16} color="#ADC6FF" />
                  <Text style={styles.adhInfoText}>
                    ADH tracks consistency: % of scheduled workouts completed in the last 28 days.
                  </Text>
                </View>
              </>
            )}

            {/* ── Logout ─────────────────────────────────────────────── */}
            <TouchableOpacity style={styles.logoutButton} activeOpacity={0.7} onPress={handleLogout}>
              <MaterialIcons name="logout" size={20} color="#FF4D4D" />
              <Text style={styles.logoutButtonText}>SIGN OUT</Text>
            </TouchableOpacity>
          </>
        )}
      </ScrollView>
    </View>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#131313' },
  scrollView: { flex: 1 },
  scrollContent: { paddingHorizontal: 24 },

  loaderContainer: { alignItems: 'center', justifyContent: 'center', paddingVertical: 64 },
  loaderText: { marginTop: 16, fontFamily: 'JetBrainsMono', color: '#8c909f', letterSpacing: 2, fontSize: 11 },

  // Profile Header
  profileHeader: { alignItems: 'center', marginBottom: 40 },
  avatarWrapper: { position: 'relative', marginBottom: 16 },
  avatar: {
    width: 120, height: 120, borderRadius: 60,
    alignItems: 'center', justifyContent: 'center',
  },
  avatarInitials: { fontFamily: 'BarlowBold', fontSize: 52, color: '#002e6a' },
  eliteBadge: {
    position: 'absolute', bottom: -4, right: -12,
    paddingHorizontal: 10, paddingVertical: 4, borderRadius: 4,
  },
  eliteBadgeText: {
    fontFamily: 'JetBrainsMono', fontSize: 10, fontWeight: '700',
    color: '#003915', letterSpacing: -0.5,
  },
  profileName: {
    fontFamily: 'BarlowBold', fontSize: 40, color: '#e5e2e1',
    fontStyle: 'italic', letterSpacing: -1, lineHeight: 42,
  },
  memberSince: { fontFamily: 'JetBrainsMono', fontSize: 11, color: '#8c909f', letterSpacing: 2, marginTop: 4 },
  goalChip: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    marginTop: 12, backgroundColor: 'rgba(255,198,107,0.08)',
    borderWidth: 1, borderColor: 'rgba(255,198,107,0.2)',
    paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20,
  },
  goalChipText: { fontFamily: 'JetBrainsMono', fontSize: 10, color: theme.tertiary, letterSpacing: 1 },

  // Stats
  statsRow: { flexDirection: 'row', gap: 12, marginBottom: 40 },
  statBox: {
    flex: 1, backgroundColor: '#2A2A2A', padding: 20,
    borderRadius: 12, alignItems: 'center', justifyContent: 'center', borderBottomWidth: 4,
  },
  statTop: { flexDirection: 'row', alignItems: 'center', gap: 4, marginBottom: 8 },
  statHuge: { fontFamily: 'BarlowBold', fontSize: 36, color: '#F5F5F5', lineHeight: 36 },
  statLabel: { fontFamily: 'JetBrainsMono', fontSize: 9, color: '#8c909f', letterSpacing: -0.5, textAlign: 'center' },

  // Section headers
  sectionHeader: {
    flexDirection: 'row', justifyContent: 'space-between',
    alignItems: 'flex-end', marginBottom: 20, paddingHorizontal: 4,
  },
  sectionTitle: { fontFamily: 'BarlowBold', fontSize: 24, color: '#F5F5F5', fontStyle: 'italic' },
  achievementCount: { fontFamily: 'JetBrainsMono', fontSize: 10, color: '#ADC6FF', letterSpacing: 1 },

  // Goals
  goalsContainer: { gap: 16, marginBottom: 40 },
  goalCard: { backgroundColor: '#1C1B1B', padding: 24, borderRadius: 12, gap: 12 },
  goalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' },
  phaseText: { fontFamily: 'JetBrainsMono', fontSize: 10, color: '#8c909f', letterSpacing: 1, marginBottom: 4 },
  goalTitle: { fontFamily: 'BarlowBold', fontSize: 18, color: '#F5F5F5' },
  progressPercentContainer: { flexDirection: 'row', alignItems: 'baseline', gap: 2 },
  progressPercentText: { fontFamily: 'BarlowBold', fontSize: 22, color: '#F5F5F5' },
  percentSymbol: { fontFamily: 'JetBrainsMono', fontSize: 12, color: '#8c909f' },
  progressBarBg: { height: 8, backgroundColor: '#0e0e0e', borderRadius: 4, overflow: 'hidden' },
  progressBarFill: { height: '100%', borderRadius: 4 },
  goalDeadline: { fontFamily: 'JetBrainsMono', fontSize: 10, color: '#8c909f' },

  // Achievements
  achievementsGrid: {
    flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginBottom: 40,
  },
  badgeContainer: {
    width: (width - 48 - 36) / 4,
    aspectRatio: 0.85,
    borderRadius: 12, backgroundColor: '#2A2A2A',
    alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, gap: 6, padding: 8,
  },
  badgeLocked: { borderColor: 'rgba(66, 71, 84, 0.1)', opacity: 0.3 },
  badgeLabel: { fontFamily: 'JetBrainsMono', fontSize: 8, color: '#8c909f', textAlign: 'center' },

  // Performance
  performanceCard: { backgroundColor: '#1C1B1B', borderRadius: 12, padding: 20, marginBottom: 40 },
  performanceRow: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  performanceLabel: { fontFamily: 'JetBrainsMono', fontSize: 9, color: '#8c909f', letterSpacing: 1 },
  performanceValue: { fontFamily: 'BarlowBold', fontSize: 20, letterSpacing: 1 },
  adherencePill: {
    marginLeft: 'auto', backgroundColor: 'rgba(173,198,255,0.05)',
    borderWidth: 1, borderColor: 'rgba(173,198,255,0.2)',
    borderRadius: 20, paddingHorizontal: 10, paddingVertical: 4,
  },
  adherenceText: { fontFamily: 'JetBrainsMono', fontSize: 10, color: '#ADC6FF' },

  // Empty states
  emptyCard: {
    backgroundColor: '#1C1B1B', borderRadius: 12, padding: 32,
    alignItems: 'center', gap: 12, marginBottom: 40,
  },
  emptyText: { fontFamily: 'InterRegular', fontSize: 13, color: '#8c909f', textAlign: 'center', lineHeight: 20 },

  // Logout
  logoutButton: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    marginTop: 8, paddingVertical: 16, borderRadius: 12,
    borderWidth: 1, borderColor: 'rgba(255, 77, 77, 0.2)', gap: 8,
  },
  logoutButtonText: { fontFamily: 'BarlowBold', fontSize: 14, color: '#FF4D4D', letterSpacing: 2 },

  adhInfoText: { fontFamily: 'InterRegular', fontSize: 12, color: '#ADC6FF', flex: 1, lineHeight: 16 },

  // ADH Info Styles
  adhInfoCard: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    backgroundColor: 'rgba(173,198,255,0.05)', borderRadius: 12, padding: 12, marginBottom: 40,
  },
});
