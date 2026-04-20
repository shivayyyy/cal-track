import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { 
  StyleSheet, 
  View, 
  Text, 
  ScrollView, 
  TouchableOpacity, 
  Dimensions,
  ActivityIndicator,
  Alert
} from 'react-native';
import { BlurView } from 'expo-blur';
import { MaterialIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter, useFocusEffect } from 'expo-router';
import Colors from '@/constants/Colors';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { apiClient } from '@/src/api/client';
import { startOfWeek, addDays, subDays, format, isSameDay, startOfToday, isToday, isBefore, isAfter } from 'date-fns';

const { width } = Dimensions.get('window');

const SteppedProgressBar = ({ progress }: { progress: number }) => {
  const steps = 10;
  return (
    <View style={styles.progressBarWrapper}>
      <View style={styles.progressBarBg}>
        <LinearGradient
          colors={[Colors.dark.primary, Colors.dark.primaryContainer]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[styles.progressBarFill, { width: `${progress}%` }]}
        />
        <View style={styles.stepsOverlay}>
          {[...Array(steps)].map((_, i) => (
            <View key={i} style={styles.stepDivider} />
          ))}
        </View>
      </View>
    </View>
  );
};

const DayRow = ({ id, day, date, title, subtitle, status, isPlanned, isToday, isPast, onStart, onSchedule }: { 
  id?: string,
  day: string, 
  date: string, 
  title: string, 
  subtitle: string, 
  status?: 'completed' | 'rest' | 'unscheduled' | 'future' | 'planned',
  isPlanned?: boolean,
  isToday?: boolean,
  isPast?: boolean,
  onStart?: () => void,
  onSchedule?: () => void,
}) => {
  const isRest = status === 'rest';
  const isUnscheduled = status === 'unscheduled';
  const isFuture = status === 'future';
  const isCurrentPlanned = status === 'planned';
  const isDone = status === 'completed';
  const theme = Colors.dark;

  const hasRoutine = isPlanned || isUnscheduled || isFuture || isCurrentPlanned;

  if (isDone) {
    return (
      <View style={styles.dayRowDone}>
        {/* Left accent stripe — flush against the card edge */}
        <LinearGradient
          colors={['#00C6A2', '#0077B6']}
          start={{ x: 0, y: 0 }}
          end={{ x: 0, y: 1 }}
          style={styles.doneStripe}
        />

        {/* Inner content with proper padding */}
        <View style={styles.doneInner}>
          {/* Date column */}
          <View style={styles.dayCol}>
            <View style={styles.doneDateCircle}>
              <MaterialIcons name="check" size={14} color="#00C6A2" />
            </View>
            <Text style={styles.doneDayText}>{day}</Text>
          </View>

          {/* Info */}
          <View style={styles.dayInfo}>
            <Text style={styles.doneTitleText} numberOfLines={1}>{title}</Text>
            <Text style={styles.doneSubtitleText}>{subtitle}</Text>
          </View>

          {/* Right badge */}
          <View style={styles.doneBadge}>
            <MaterialIcons name="bolt" size={13} color="#00C6A2" />
            <Text style={styles.doneBadgeText}>DONE</Text>
          </View>
        </View>
      </View>
    );
  }

  return (
    <View
      style={[
        styles.dayRow, 
        isPlanned && styles.dayRowPlanned,
        (isRest || isUnscheduled) && styles.dayRowDim,
      ]}
    >
      <View style={styles.dayCol}>
        <View style={[
          styles.dateCircle,
          isToday && styles.dateCircleToday,
          isPlanned && !isToday && styles.dateCirclePlanned
        ]}>
          <Text style={[
            styles.dateText, 
            isPlanned && { color: theme.primary },
            isToday && { color: '#002e6a', fontWeight: 'bold' }
          ]}>{date}</Text>
        </View>
        <Text style={[styles.dayText, isPlanned && { color: theme.primary }]}>{day}</Text>
      </View>
      
      <View style={styles.dayInfo}>
        <View style={styles.dayHeaderRow}>
          <Text style={[
            styles.dayTitle, 
            (isRest || isUnscheduled) && { color: 'rgba(245, 245, 245, 0.4)', fontStyle: 'italic' }
          ]}>
            {title}
          </Text>
          {isPlanned && (
            <View style={styles.plannedBadge}>
              <Text style={styles.plannedBadgeText}>PLANNED</Text>
            </View>
          )}
          {isRest && !isPast && onSchedule && (
            <TouchableOpacity onPress={onSchedule} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
              <MaterialIcons name="add-circle" size={24} color="rgba(245, 245, 245, 0.4)" />
            </TouchableOpacity>
          )}
          {hasRoutine && status !== 'completed' && !isPast && onSchedule && (
            <TouchableOpacity onPress={onSchedule} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
              <MaterialIcons name="edit" size={20} color="rgba(245, 245, 245, 0.4)" />
            </TouchableOpacity>
          )}
        </View>
        <Text style={[styles.daySubtitle, (isRest || isUnscheduled) && { opacity: 0.3 }]}>
          {subtitle}
        </Text>
      </View>

      {isPlanned && status !== 'future' && (
        <TouchableOpacity activeOpacity={0.8} onPress={onStart}>
          <LinearGradient
            colors={[theme.primary, theme.primaryContainer]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.startButton}
          >
            <Text style={styles.startButtonText}>START</Text>
          </LinearGradient>
        </TouchableOpacity>
      )}

      {status === 'future' && (
        <View style={styles.lockedBadge}>
          <MaterialIcons name="lock" size={18} color="#F5F5F5" />
        </View>
      )}
    </View>
  );
};

export default function PlanScreen() {
  const insets = useSafeAreaInsets();
  const theme = Colors.dark;
  const router = useRouter();

  const [isLoading, setIsLoading] = useState(true);
  const [weekPlan, setWeekPlan] = useState<any[]>([]);
  const [enrollment, setEnrollment] = useState<any>(null);
  
  // Track the start of the currently viewed week (default: this week, starting Monday)
  const [currentWeekStart, setCurrentWeekStart] = useState<Date>(() => {
    return startOfWeek(new Date(), { weekStartsOn: 1 });
  });

  useFocusEffect(
    useCallback(() => {
      loadPlan(currentWeekStart);
    }, [currentWeekStart])
  );

  const loadPlan = async (weekStart: Date) => {
    try {
      setIsLoading(true);
      // Format week start as YYYY-MM-DD for the API
      const dateStr = format(weekStart, 'yyyy-MM-dd');
      
      const [planRes, enrollmentRes] = await Promise.all([
        apiClient.get('/plan/week', { params: { date: dateStr } }),
        apiClient.get('/programs/enrollment').catch(() => ({ data: null }))
      ]);
      
      setWeekPlan(planRes.data?.data || []);
      if (enrollmentRes.data) {
        setEnrollment(enrollmentRes.data);
      }
    } catch (e) {
      console.warn('Failed to load plan mapping:', e);
    } finally {
      setIsLoading(false);
    }
  };

  const calculateProgress = () => {
    if (!enrollment || typeof enrollment.actualProgress !== 'number') return 0;
    return enrollment.actualProgress;
  };

  const handlePrevWeek = () => setCurrentWeekStart(prev => subDays(prev, 7));
  const handleNextWeek = () => setCurrentWeekStart(prev => addDays(prev, 7));

  const getNavTitle = () => {
    const todayWeek = startOfWeek(new Date(), { weekStartsOn: 1 });
    if (isSameDay(currentWeekStart, todayWeek)) {
      return 'Current Week';
    }
    return `Week of ${format(currentWeekStart, 'MMM d')}`;
  };

  const renderScheduleContent = () => {
    // Generate exactly 7 chronological days starting from currentWeekStart
    const calendarDays = Array.from({ length: 7 }).map((_, i) => addDays(currentWeekStart, i));

    return calendarDays.map((dateObj, idx) => {
      const day = format(dateObj, 'EEE').toUpperCase();
      const date = format(dateObj, 'dd');
      
      // Attempt to find a workout matched exactly to this calendar day
      const dayData = weekPlan.find(item => isSameDay(new Date(item.scheduledDate), dateObj));

      let status: 'completed' | 'rest' | 'unscheduled' | 'future' | 'planned' = 'rest';
      let title = "Rest Day";
      const recoveryPhrases = ["Active Recovery", "Muscles grow when you rest", "Time to recharge", "Recovery is key", "Growth happens today", "Breathe and relax", "Fuel your body"];
      let subtitle = recoveryPhrases[idx % recoveryPhrases.length];
      let isPlanned = false;
      let routineId: string | undefined = undefined;
      let routineName: string | undefined = undefined;

      if (dayData) {
        if (dayData.isRestDay) {
          status = 'rest';
          title = "Rest Day — Recovery";
          subtitle = "Active Recovery";
        } else if (dayData.routine) {
          title = dayData.routine.name;
          subtitle = `${dayData.routine.exercises?.length || 0} exercises • ${dayData.estimatedDurationMin || dayData.routine.targetDurationMin || '--'}m`;
          routineId = dayData.routine.id;
          routineName = dayData.routine.name;
          
          if (dayData.status === 'completed' || dayData.isCompleted) {
            status = 'completed';
          } else {
            if (isBefore(dateObj, startOfToday())) {
              status = 'unscheduled';
              title = `Missed — ${dayData.routine.name}`;
              isPlanned = false;
            } else if (isAfter(dateObj, startOfToday())) {
              status = 'future';
              isPlanned = true;
              subtitle = `Planned for ${format(dateObj, 'MMM d, yyyy')}`;
            } else {
              status = 'planned';
              isPlanned = true;
            }
          }
        }
      }

      // Highlight the active day if looking at the current week
      const isTodayHighlight = isToday(dateObj);

      return (
        <DayRow 
          key={dateObj.toISOString()}
          date={date}
          day={day}
          title={title}
          subtitle={subtitle}
          status={status}
          isPlanned={isPlanned}
          isToday={isTodayHighlight}
          isPast={isBefore(dateObj, startOfToday())}
          onStart={() => {
            if (routineId) {
              router.push({
                pathname: '/active-workout',
                params: { routineId, routineName, scheduledWorkoutId: dayData?.id }
              });
            }
          }}
          onSchedule={() => {
            const hasExisting = !!dayData?.routine;

            const navigate = () => {
              router.push({
                pathname: '/routine-selector',
                params: {
                  date: format(dateObj, 'yyyy-MM-dd'),
                  dateLabel: `${day} ${format(dateObj, 'MMM d')}`,
                  hasRoutine: hasExisting ? 'true' : 'false'
                },
              });
            };

            if (hasExisting && status !== 'completed') {
              Alert.alert(
                'Replace Routine',
                `You already have "${dayData.routine.name}" scheduled for this day.\n\nAre you sure you want to replace it?`,
                [
                  { text: 'Cancel', style: 'cancel' },
                  { text: 'Replace', style: 'destructive', onPress: navigate }
                ]
              );
            } else {
              navigate();
            }
          }}
        />
      );
    });
  };

  return (
    <View style={styles.container}>
      <ScrollView 
        style={styles.scrollView}
        contentContainerStyle={[styles.scrollContent, { paddingTop: insets.top + 24, paddingBottom: 120 }]}
        showsVerticalScrollIndicator={false}
      >
        {isLoading ? (
          <View style={styles.loaderContainer}>
            <ActivityIndicator size="large" color={theme.primary} />
            <Text style={styles.loaderText}>Mapping Schedule...</Text>
          </View>
        ) : (
          <>
            {/* Hero Section: Current Program */}
            <View style={styles.heroCard}>
              <View style={styles.heroIconBg}>
                <MaterialIcons name="fitness-center" size={96} color="rgba(245, 245, 245, 0.05)" />
              </View>
              <View style={styles.heroContent}>
                <View style={styles.heroHeaderRow}>
                  <View style={{ flex: 1, marginRight: 16 }}>
                    <Text style={styles.programLabel}>CURRENT PROGRAM</Text>
                    <Text style={styles.programName}>{enrollment?.program?.name || 'FREESTYLE EXPLORER'.toUpperCase()}</Text>
                  </View>
                  <View style={styles.weekContainer}>
                    <Text style={styles.weekValue}>WEEK {String(enrollment?.currentWeek || 0)}</Text>
                    <Text style={styles.weekTotal}>OF {String(enrollment?.program?.durationWeeks || '--')}</Text>
                  </View>
                </View>

                <View style={styles.progressSection}>
                  <View style={styles.progressLabels}>
                    <Text style={styles.progressLabel}>PROGRAM COMPLETION</Text>
                    <Text style={styles.progressPercent}>{String(calculateProgress())}%</Text>
                  </View>
                  <SteppedProgressBar progress={calculateProgress()} />
                </View>
              </View>
            </View>

            {/* Weekly Navigation */}
            <View style={styles.weeklyNav}>
              <TouchableOpacity style={styles.navButton} onPress={handlePrevWeek}>
                <MaterialIcons name="chevron-left" size={24} color="rgba(245, 245, 245, 0.6)" />
              </TouchableOpacity>
              <View style={styles.navTitleContainer}>
                <Text style={styles.navTitle}>{getNavTitle()}</Text>
                {weekPlan.length > 0 && (
                  <Text style={styles.navSubtitle}>{enrollment?.program?.name.toUpperCase() || 'TRAINING PHASE'}</Text>
                )}
              </View>
              <TouchableOpacity style={styles.navButton} onPress={handleNextWeek}>
                <MaterialIcons name="chevron-right" size={24} color="rgba(245, 245, 245, 0.6)" />
              </TouchableOpacity>
            </View>

            {/* Daily Schedule */}
            <View style={styles.scheduleList}>
              {renderScheduleContent()}
            </View>
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#131313',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
  },
  heroCard: {
    backgroundColor: '#2A2A2A',
    borderRadius: 16,
    padding: 24,
    position: 'relative',
    overflow: 'hidden',
    marginBottom: 40,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 20 },
    shadowOpacity: 0.4,
    shadowRadius: 40,
    elevation: 10,
  },
  heroIconBg: {
    position: 'absolute',
    top: -10,
    right: -10,
    opacity: 0.1,
  },
  heroContent: {
    zIndex: 10,
  },
  heroHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 24,
  },
  programLabel: {
    fontFamily: 'JetBrainsMono',
    fontSize: 10,
    color: '#ADC6FF',
    letterSpacing: 2,
    marginBottom: 8,
  },
  programName: {
    fontFamily: 'BarlowBold',
    fontSize: 28,
    color: '#F5F5F5',
    fontStyle: 'italic',
    letterSpacing: -1,
    lineHeight: 32,
    flexShrink: 1,
  },
  weekContainer: {
    alignItems: 'flex-end',
  },
  weekValue: {
    fontFamily: 'JetBrainsMono',
    fontSize: 24,
    color: '#F5F5F5',
  },
  weekTotal: {
    fontFamily: 'JetBrainsMono',
    fontSize: 10,
    color: 'rgba(245, 245, 245, 0.4)',
  },
  progressSection: {
    gap: 12,
  },
  progressLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  progressLabel: {
    fontFamily: 'JetBrainsMono',
    fontSize: 9,
    color: 'rgba(245, 245, 245, 0.6)',
    letterSpacing: 1,
  },
  progressPercent: {
    fontFamily: 'JetBrainsMono',
    fontSize: 10,
    color: '#F5F5F5',
  },
  progressBarWrapper: {
    height: 16,
  },
  progressBarBg: {
    height: '100%',
    backgroundColor: '#0e0e0e',
    borderRadius: 4,
    overflow: 'hidden',
    position: 'relative',
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 4,
  },
  stepsOverlay: {
    ...StyleSheet.absoluteFillObject,
    flexDirection: 'row',
    justifyContent: 'space-around',
    opacity: 0.2,
  },
  stepDivider: {
    width: 2,
    height: '100%',
    backgroundColor: '#131313',
  },
  weeklyNav: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 32,
    paddingHorizontal: 8,
  },
  navButton: {
    width: 48,
    height: 48,
    backgroundColor: '#1C1B1B',
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navTitleContainer: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: 12,
  },
  navTitle: {
    fontFamily: 'BarlowBold',
    fontSize: 22,
    color: '#F5F5F5',
    letterSpacing: 0,
    textAlign: 'center',
  },
  navSubtitle: {
    fontFamily: 'JetBrainsMono',
    fontSize: 10,
    color: '#ADC6FF',
    letterSpacing: 2,
    marginTop: 4,
    textAlign: 'center',
  },
  scheduleList: {
    gap: 16,
  },
  dayRow: {
    backgroundColor: '#1C1B1B',
    padding: 16,
    borderRadius: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  dayRowPlanned: {
    backgroundColor: 'rgba(173, 198, 255, 0.05)',
    borderWidth: 1,
    borderColor: 'rgba(173, 198, 255, 0.2)',
  },
  dayRowDim: {
    opacity: 0.6,
    backgroundColor: 'rgba(14, 14, 14, 0.5)',
    borderWidth: 1,
    borderColor: 'rgba(245, 245, 245, 0.05)',
  },
  /* ── Completed day row ─────────────────────────────── */
  dayRowDone: {
    backgroundColor: '#0d1f1c',
    borderRadius: 16,
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 80,          // same visual weight as regular dayRow with padding:16
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(0, 198, 162, 0.25)',
  },
  doneInner: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 16,
    paddingRight: 14,       // breathing room on right
    paddingLeft: 10,        // small gap between stripe and content
  },
  doneStripe: {
    width: 4,
    alignSelf: 'stretch',
    borderRadius: 0,
  },
  doneDateCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: '#00C6A2',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  doneDayText: {
    fontFamily: 'BarlowBold',
    fontSize: 24,
    color: '#00C6A2',
  },
  doneTitleText: {
    fontFamily: 'SpaceGrotesk',
    fontSize: 16,
    fontWeight: '700',
    color: '#F5F5F5',
    marginBottom: 3,
  },
  doneSubtitleText: {
    fontFamily: 'JetBrainsMono',
    fontSize: 10,
    color: 'rgba(0, 198, 162, 0.7)',
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  doneBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: 'rgba(0, 198, 162, 0.12)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(0, 198, 162, 0.3)',
    marginRight: 14,
  },
  doneBadgeText: {
    fontFamily: 'BarlowBold',
    fontSize: 11,
    color: '#00C6A2',
    letterSpacing: 1.5,
  },
  dayCol: {
    alignItems: 'center',
    minWidth: 50,
  },
  dateCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  dateCircleToday: {
    backgroundColor: '#ADC6FF', // theme.primary
  },
  dateCirclePlanned: {
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#ADC6FF', // theme.primary
  },
  dateText: {
    fontFamily: 'JetBrainsMono',
    fontSize: 12,
    color: 'rgba(245, 245, 245, 0.4)',
  },
  dayText: {
    fontFamily: 'BarlowBold',
    fontSize: 24,
    color: '#F5F5F5',
  },
  dayInfo: {
    flex: 1,
  },
  dayHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 4,
  },
  dayTitle: {
    fontFamily: 'SpaceGrotesk',
    fontSize: 18,
    fontWeight: '700',
    color: '#F5F5F5',
    flex: 1,
  },
  daySubtitle: {
    fontFamily: 'InterRegular',
    fontSize: 12,
    color: 'rgba(245, 245, 245, 0.6)',
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  plannedBadge: {
    backgroundColor: 'rgba(173, 198, 255, 0.2)',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
  },
  plannedBadgeText: {
    fontFamily: 'JetBrainsMono',
    fontSize: 9,
    color: '#ADC6FF',
  },
  startButton: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 8,
  },
  startButtonText: {
    fontFamily: 'JetBrainsMono',
    fontSize: 12,
    fontWeight: '700',
    color: '#002e6a',
    letterSpacing: 1,
  },
  lockedBadge: {
    backgroundColor: '#131313',
    padding: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(245, 245, 245, 0.1)',
  },
  iconButton: {
    padding: 4,
  },
  loaderContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 120,
  },
  loaderText: {
    marginTop: 16,
    fontFamily: 'JetBrainsMono',
    color: 'rgba(245, 245, 245, 0.4)',
    letterSpacing: 1,
    fontSize: 12,
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
    backgroundColor: 'rgba(28, 27, 27, 0.5)',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(245, 245, 245, 0.05)',
    paddingHorizontal: 32,
  },
  emptyText: {
    fontFamily: 'BarlowBold',
    fontSize: 18,
    color: '#F5F5F5',
    marginBottom: 8,
  },
  emptySubText: {
    fontFamily: 'InterRegular',
    fontSize: 14,
    color: 'rgba(245, 245, 245, 0.4)',
    textAlign: 'center',
    lineHeight: 20,
  }
});
