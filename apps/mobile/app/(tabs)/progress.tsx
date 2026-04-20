import React, { useState, useEffect } from 'react';
import { 
  StyleSheet, 
  View, 
  Text, 
  ScrollView, 
  TouchableOpacity, 
  Dimensions,
  ActivityIndicator,
  Modal,
  TextInput,
  KeyboardAvoidingView,
  Platform
} from 'react-native';
import { BlurView } from 'expo-blur';
import { MaterialIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Path, Defs, LinearGradient as SvgGradient, Stop, Circle } from 'react-native-svg';
import Colors from '@/constants/Colors';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { apiClient } from '@/src/api/client';

const LineChart = ({ dataList, width, height, themeColor, labels }: { dataList: number[], width: number, height: number, themeColor: string, labels: string[] }) => {
  if (!dataList || dataList.length < 2) {
    return (
      <View style={{height, width, justifyContent: 'center', alignItems: 'center', backgroundColor: '#1A1A1A', borderRadius: 8}}>
        <Text style={{color: '#8c909f', fontFamily: 'JetBrainsMono', fontSize: 12}}>Not enough data to chart</Text>
      </View>
    );
  }
  
  const minX = 0;
  const maxX = dataList.length - 1;
  const minY = Math.min(...dataList);
  const maxY = Math.max(...dataList);
  const padding = 10;
  
  const scaleX = (val: number) => padding + (maxX === 0 ? width/2 : (val / maxX) * (width - padding * 2));
  const scaleY = (val: number) => height - padding - (maxY === minY ? (height/2) : ((val - minY) / (maxY - minY)) * (height - padding * 2));
  
  let d = '';
  dataList.forEach((val, i) => {
      const x = scaleX(i);
      const y = scaleY(val);
      if (i === 0) d += `M ${x} ${y}`;
      else d += ` L ${x} ${y}`;
  });

  const fillD = d + ` L ${scaleX(maxX)} ${height} L ${scaleX(0)} ${height} Z`;
  const latestX = scaleX(maxX);
  const latestY = scaleY(dataList[maxX]);

  return (
    <View style={{ height: height + 30, width, position: 'relative' }}>
      <Svg height={height} width={width} style={{marginTop: 8}}>
        <Defs>
          <SvgGradient id="chartGrad" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={themeColor} stopOpacity="0.3" />
            <Stop offset="1" stopColor={themeColor} stopOpacity="0" />
          </SvgGradient>
        </Defs>
        <Path d={fillD} fill="url(#chartGrad)" />
        <Path d={d} fill="none" stroke={themeColor} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        <Circle cx={latestX} cy={latestY} r="4" fill={themeColor} />
        <Circle cx={latestX} cy={latestY} r="10" fill={themeColor} fillOpacity="0.2" />
      </Svg>
      {labels.length > 0 && (
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 8, marginTop: 8 }}>
          {labels.map((lbl, idx) => (
            <Text key={idx} style={{ fontFamily: 'JetBrainsMono', fontSize: 10, color: '#8c909f', opacity: 0.4 }}>{lbl}</Text>
          ))}
        </View>
      )}
    </View>
  );
};

const { width } = Dimensions.get('window');

const PRItem = ({ icon, title, date, value, trend, color }: { 
  icon: any, 
  title: string, 
  date: string, 
  value: string, 
  trend: 'up' | 'steady' | 'down',
  color: string 
}) => (
  <TouchableOpacity activeOpacity={0.7} style={styles.prItem}>
    <View style={styles.prItemLeft}>
      <View style={[styles.prIconContainer, { backgroundColor: '#0e0e0e' }]}>
        <MaterialIcons name={icon} size={24} color={color} />
      </View>
      <View>
        <Text style={styles.prTitle}>{title}</Text>
        <Text style={styles.prDate}>{date}</Text>
      </View>
    </View>
    <View style={styles.prValueContainer}>
      <Text style={styles.prValueText}>{value}</Text>
      <Text style={styles.prUnit}>KG</Text>
      <MaterialIcons 
        name={trend === 'up' ? "north-east" : trend === 'steady' ? "horizontal-rule" : "south-east"} 
        size={14} 
        color={trend === 'up' ? Colors.dark.secondary : 'rgba(140, 144, 159, 0.4)'} 
        style={styles.trendIcon}
      />
    </View>
  </TouchableOpacity>
);

const TimeRangeSelector = ({ activeRange, onSelect }: { activeRange: string, onSelect: (r: string) => void }) => (
  <View style={styles.timeRangeContainer}>
    {['1M', '3M', '6M', '1Y', 'ALL'].map((r) => (
      <TouchableOpacity 
        key={r} 
        onPress={() => onSelect(r)}
        style={[styles.rangeButton, activeRange === r && styles.rangeButtonActive]}
      >
        <Text style={[styles.rangeText, activeRange === r && { color: Colors.dark.primary }]}>{r}</Text>
      </TouchableOpacity>
    ))}
  </View>
);

export default function ProgressScreen() {
  const insets = useSafeAreaInsets();
  const theme = Colors.dark;

  const [activeTab, setActiveTab] = useState<'lifts' | 'body'>('lifts');
  const [activeRange, setActiveRange] = useState('3M');
  const [prs, setPrs] = useState<any[]>([]);
  const [liftProgression, setLiftProgression] = useState<any[]>([]);
  const [bodyStats, setBodyStats] = useState<any>({ weights: [], measurements: [], waterLogs: [] });
  const [isLoading, setIsLoading] = useState(true);

  const [isWeightModalVisible, setIsWeightModalVisible] = useState(false);
  const [isWaterModalVisible, setIsWaterModalVisible] = useState(false);
  const [weightInput, setWeightInput] = useState('');
  const [waterInput, setWaterInput] = useState('250');

  const logWeight = async () => {
    if (!weightInput || isNaN(Number(weightInput))) return;
    try {
      await apiClient.post('/progress/body', { weightKg: Number(weightInput) });
      setIsWeightModalVisible(false);
      setWeightInput('');
      const bodyRes = await apiClient.get('/progress/body');
      setBodyStats(bodyRes.data || { weights: [], measurements: [], waterLogs: [] });
    } catch(err) { console.warn(err); }
  };
  
  const logWater = async () => {
    if (!waterInput || isNaN(Number(waterInput))) return;
    try {
      await apiClient.post('/progress/body', { waterMl: Number(waterInput) });
      setIsWaterModalVisible(false);
      const bodyRes = await apiClient.get('/progress/body');
      setBodyStats(bodyRes.data || { weights: [], measurements: [], waterLogs: [] });
    } catch(err) { console.warn(err); }
  };

  useEffect(() => {
    const fetchProgress = async () => {
      try {
        setIsLoading(true);
        const [prsRes, bodyRes] = await Promise.all([
          apiClient.get('/progress/prs'),
          apiClient.get('/progress/body').catch(() => ({ data: { weights: [], measurements: [], waterLogs: [] } }))
        ]);
        const prsData = prsRes.data.data || [];
        setPrs(prsData);
        setBodyStats(bodyRes.data || { weights: [], measurements: [], waterLogs: [] });
        
        if (prsData.length > 0) {
          const hero = prsData[0];
          const liftsRes = await apiClient.get(`/progress/lifts/${hero.exerciseId}`);
          setLiftProgression(liftsRes.data.data || []);
        }
      } catch (err) {
        console.warn('Failed to fetch progress:', err);
      } finally {
        setIsLoading(false);
      }
    };
    fetchProgress();
  }, []);

  const heroPr = prs.length > 0 ? prs[0] : null;

  return (
    <View style={styles.container}>
      <ScrollView 
        style={styles.scrollView}
        contentContainerStyle={[styles.scrollContent, { paddingTop: insets.top + 24, paddingBottom: 160 }]}
        showsVerticalScrollIndicator={false}
      >
        {/* Segmented Control */}
        <View style={styles.segmentedControl}>
          <TouchableOpacity style={[styles.segmentButton, activeTab === 'lifts' && styles.segmentButtonActive]} onPress={() => setActiveTab('lifts')}>
            <Text style={[styles.segmentText, activeTab === 'lifts' && { color: theme.primary }]}>LIFTS</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.segmentButton, activeTab === 'body' && styles.segmentButtonActive]} onPress={() => setActiveTab('body')}>
            <Text style={[styles.segmentText, activeTab === 'body' && { color: theme.primary }]}>BODY</Text>
          </TouchableOpacity>
        </View>

        {isLoading ? (
          <View style={styles.loaderContainer}>
            <ActivityIndicator size="large" color={theme.primary} />
            <Text style={styles.loaderText}>Crunching Numbers...</Text>
          </View>
        ) : (
          <>
            {/* Hero PR Section */}
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>PERSONAL RECORDS</Text>
              <MaterialIcons name="workspace-premium" size={24} color={theme.secondary} />
            </View>

            <View style={styles.heroCard}>
              <View style={styles.heroIconBg}>
                <MaterialIcons name="fitness-center" size={80} color="rgba(245, 245, 245, 0.05)" />
              </View>
              <View style={styles.heroContent}>
                <Text style={styles.heroLabel}>CURRENT PEAK: {heroPr ? heroPr.exercise?.name?.toUpperCase() : 'NONE'}</Text>
                <View style={styles.heroValueRow}>
                  <Text style={styles.heroValue}>{heroPr ? heroPr.value : '--'}</Text>
                  <Text style={styles.heroUnit}>KG</Text>
                  {heroPr && (
                    <View style={styles.heroTrend}>
                      <MaterialIcons name="trending-up" size={16} color={theme.secondary} />
                      <Text style={styles.heroTrendText}>NEW</Text>
                    </View>
                  )}
                </View>
                <Text style={styles.heroSubtitle}>{heroPr ? `Achieved on ${new Date(heroPr.achievedAt).toLocaleDateString()}` : 'Log a workout to set a PR'}</Text>
              </View>
            </View>

            {/* Lift Progression Chart (Placeholder for now) */}
            <View style={styles.chartContainer}>
              <View style={styles.chartHeader}>
                <Text style={styles.chartTitle}>LIFT PROGRESSION</Text>
                <TimeRangeSelector activeRange={activeRange} onSelect={setActiveRange} />
              </View>

              <LineChart 
                dataList={liftProgression.map(p => Number(p.bestWeightKg || 0))} 
                width={width - 96} 
                height={160} 
                themeColor={theme.primary} 
                labels={liftProgression.length > 0 ? [new Date(liftProgression[0].performedAt).toLocaleDateString(), new Date(liftProgression[liftProgression.length - 1].performedAt).toLocaleDateString()] : []}
              />
            </View>

            {/* Tab Rendering Logic */}
            {activeTab === 'lifts' ? (
              <>
                <View style={styles.sectionHeader}>
                  <Text style={styles.sectionTitle}>ALL PRS</Text>
                </View>
                <View style={styles.prList}>
                  {prs.length === 0 ? (
                    <View style={styles.emptyContainer}>
                      <Text style={styles.emptyText}>No PRs yet</Text>
                    </View>
                  ) : (
                    prs.map((pr, idx) => (
                      <PRItem 
                        key={pr.id}
                        icon="fitness-center" 
                        title={pr.exercise?.name?.toUpperCase() || 'UNKNOWN'} 
                        date={`ACHIEVED ${new Date(pr.achievedAt).toLocaleDateString()}`} 
                        value={pr.value ? pr.value.toString() : '--'} 
                        trend="up" 
                        color={idx % 2 === 0 ? theme.primary : theme.tertiary} 
                      />
                    ))
                  )}
                </View>
              </>
            ) : (
              <>
                {/* --- BODYWEIGHT SECTION --- */}
                <View style={styles.sectionHeader}>
                  <Text style={styles.sectionTitle}>BODYWEIGHT</Text>
                  <TouchableOpacity style={styles.logButton} onPress={() => setIsWeightModalVisible(true)}>
                    <MaterialIcons name="add" size={16} color={theme.tertiary} />
                    <Text style={[styles.logButtonText, { color: theme.tertiary }]}>LOG WEIGHT</Text>
                  </TouchableOpacity>
                </View>
                
                <View style={[styles.heroCard, { borderLeftColor: theme.tertiary, marginBottom: 16 }]}>
                  <View style={styles.heroContent}>
                    <Text style={[styles.heroLabel, { color: theme.tertiary }]}>CURRENT WEIGHT</Text>
                    <View style={styles.heroValueRow}>
                      <Text style={styles.heroValue}>{bodyStats.weights?.length > 0 ? bodyStats.weights[0].weightKg : '--'}</Text>
                      <Text style={styles.heroUnit}>KG</Text>
                    </View>
                    <Text style={styles.heroSubtitle}>Stay consistent to see results</Text>
                  </View>
                </View>

                {/* --- WATER SECTION --- */}
                <View style={[styles.sectionHeader, { marginTop: 16 }]}>
                  <Text style={styles.sectionTitle}>HYDRATION</Text>
                  <TouchableOpacity style={styles.logButton} onPress={() => setIsWaterModalVisible(true)}>
                    <MaterialIcons name="water-drop" size={16} color="#4DA8DA" />
                    <Text style={[styles.logButtonText, { color: '#4DA8DA' }]}>ADD WATER</Text>
                  </TouchableOpacity>
                </View>

                <View style={[styles.heroCard, { borderLeftColor: '#4DA8DA' }]}>
                  <View style={styles.heroContent}>
                    <Text style={[styles.heroLabel, { color: '#4DA8DA' }]}>TODAY'S WATER</Text>
                    <View style={styles.heroValueRow}>
                      <Text style={styles.heroValue}>{bodyStats.waterLogs?.length > 0 && new Date(bodyStats.waterLogs[0].loggedAt).toDateString() === new Date().toDateString() ? bodyStats.waterLogs[0].amountMl : 0}</Text>
                      <Text style={styles.heroUnit}>ML</Text>
                    </View>
                    <Text style={styles.heroSubtitle}>Stay hydrated to maximize performance</Text>
                  </View>
                </View>

                <View style={styles.chartContainer}>
                  <View style={styles.chartHeader}>
                    <Text style={styles.chartTitle}>WEIGHT TREND</Text>
                  </View>
                  <LineChart 
                    dataList={[...bodyStats.weights].reverse().map((w: any) => Number(w.weightKg))} 
                    width={width - 96} 
                    height={160} 
                    themeColor={theme.tertiary}
                    labels={bodyStats.weights.length > 0 ? [new Date(bodyStats.weights[bodyStats.weights.length - 1].loggedAt).toLocaleDateString(), new Date(bodyStats.weights[0].loggedAt).toLocaleDateString()] : []}
                  />
                </View>

                <View style={styles.sectionHeader}>
                  <Text style={styles.sectionTitle}>RECENT LOGS</Text>
                </View>
                <View style={styles.prList}>
                  {(!bodyStats.weights || bodyStats.weights.length === 0) ? (
                    <View style={styles.emptyContainer}>
                      <Text style={styles.emptyText}>No weight logs</Text>
                    </View>
                  ) : (
                    bodyStats.weights.slice(0, 5).map((log: any) => (
                      <View key={log.id} style={styles.prItem}>
                        <View style={styles.prItemLeft}>
                          <View style={[styles.prIconContainer, { backgroundColor: '#0e0e0e' }]}>
                            <MaterialIcons name="monitor-weight" size={24} color={theme.tertiary} />
                          </View>
                          <View>
                            <Text style={styles.prTitle}>{log.weightKg} KG</Text>
                            <Text style={styles.prDate}>{new Date(log.loggedAt).toLocaleDateString()}</Text>
                          </View>
                        </View>
                      </View>
                    ))
                  )}
                </View>
              </>
            )}
            
          </>
        )}
      </ScrollView>

      {/* --- MODALS --- */}
      <Modal visible={isWeightModalVisible} transparent animationType="fade">
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>LOG WEIGHT</Text>
            <TextInput style={styles.modalInput} keyboardType="decimal-pad" value={weightInput} onChangeText={setWeightInput} placeholder="e.g. 75.5" placeholderTextColor="#8c909f" />
            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.modalBtnCancel} onPress={() => setIsWeightModalVisible(false)}>
                <Text style={styles.modalBtnText}>CANCEL</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.modalBtnSave} onPress={logWeight}>
                <Text style={[styles.modalBtnText, { color: '#000' }]}>SAVE</Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      <Modal visible={isWaterModalVisible} transparent animationType="fade">
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>ADD WATER (ML)</Text>
            <TextInput style={styles.modalInput} keyboardType="numeric" value={waterInput} onChangeText={setWaterInput} placeholder="e.g. 250" placeholderTextColor="#8c909f" />
            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.modalBtnCancel} onPress={() => setIsWaterModalVisible(false)}>
                <Text style={styles.modalBtnText}>CANCEL</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.modalBtnSave, { backgroundColor: '#4DA8DA' }]} onPress={logWater}>
                <Text style={[styles.modalBtnText, { color: '#000' }]}>ADD</Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0D0D0D',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 24,
  },
  segmentedControl: {
    flexDirection: 'row',
    backgroundColor: '#0e0e0e',
    padding: 4,
    borderRadius: 12,
    marginBottom: 32,
  },
  segmentButton: {
    flex: 1,
    paddingVertical: 12,
    alignItems: 'center',
    borderRadius: 8,
  },
  segmentButtonActive: {
    backgroundColor: '#2A2A2A',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
    elevation: 4,
  },
  segmentText: {
    fontFamily: 'JetBrainsMono',
    fontSize: 10,
    fontWeight: '700',
    color: 'rgba(245, 245, 245, 0.4)',
    letterSpacing: 2,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 24,
  },
  sectionTitle: {
    fontFamily: 'BarlowBold',
    fontSize: 24,
    color: '#8c909f',
    letterSpacing: -0.5,
  },
  heroCard: {
    backgroundColor: '#2A2A2A',
    borderRadius: 16,
    padding: 24,
    borderLeftWidth: 4,
    borderLeftColor: '#ADC6FF',
    position: 'relative',
    overflow: 'hidden',
    marginBottom: 32,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 20 },
    shadowOpacity: 0.3,
    shadowRadius: 40,
    elevation: 10,
  },
  heroIconBg: {
    position: 'absolute',
    top: -10,
    right: -10,
    opacity: 0.2,
  },
  heroContent: {
    zIndex: 10,
  },
  heroLabel: {
    fontFamily: 'JetBrainsMono',
    fontSize: 10,
    color: '#ADC6FF',
    letterSpacing: 1,
    marginBottom: 8,
  },
  heroValueRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 8,
  },
  heroValue: {
    fontFamily: 'JetBrainsMono',
    fontSize: 48,
    color: '#FFF',
    lineHeight: 48,
  },
  heroUnit: {
    fontFamily: 'JetBrainsMono',
    fontSize: 18,
    color: '#FFF',
  },
  heroTrend: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginLeft: 8,
  },
  heroTrendText: {
    fontFamily: 'JetBrainsMono',
    fontSize: 14,
    fontWeight: '700',
    color: '#4AE176',
  },
  heroSubtitle: {
    fontFamily: 'InterRegular',
    fontSize: 12,
    color: '#8c909f',
    opacity: 0.6,
    marginTop: 8,
  },
  chartContainer: {
    backgroundColor: '#1C1B1B',
    padding: 24,
    borderRadius: 16,
    marginBottom: 32,
  },
  chartHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 24,
  },
  chartTitle: {
    fontFamily: 'BarlowBold',
    fontSize: 20,
    color: '#F5F5F5',
    letterSpacing: -0.5,
  },
  timeRangeContainer: {
    flexDirection: 'row',
    backgroundColor: '#0e0e0e',
    padding: 4,
    borderRadius: 8,
  },
  rangeButton: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 4,
  },
  rangeButtonActive: {
    backgroundColor: '#353534',
  },
  rangeText: {
    fontFamily: 'JetBrainsMono',
    fontSize: 10,
    color: 'rgba(245, 245, 245, 0.4)',
  },
  svgWrapper: {
    position: 'relative',
    height: 200,
  },
  svg: {
    marginTop: 8,
  },
  xAxis: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 8,
    marginTop: 8,
  },
  axisLabel: {
    fontFamily: 'JetBrainsMono',
    fontSize: 10,
    color: '#8c909f',
    opacity: 0.4,
  },
  prList: {
    gap: 12,
  },
  prItem: {
    backgroundColor: '#2A2A2A',
    padding: 16,
    borderRadius: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  prItemLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  prIconContainer: {
    width: 48,
    height: 48,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  prTitle: {
    fontFamily: 'InterBold',
    fontSize: 14,
    color: '#F5F5F5',
    letterSpacing: 1,
  },
  prDate: {
    fontFamily: 'JetBrainsMono',
    fontSize: 9,
    color: '#8c909f',
    opacity: 0.6,
    marginTop: 2,
  },
  prValueContainer: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 2,
  },
  prValueText: {
    fontFamily: 'JetBrainsMono',
    fontSize: 20,
    color: '#FFF',
  },
  prUnit: {
    fontFamily: 'JetBrainsMono',
    fontSize: 10,
    color: 'rgba(245, 245, 245, 0.4)',
  },
  trendIcon: {
    marginLeft: 8,
  },
  iconButton: {
    padding: 4,
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 32,
    backgroundColor: '#1A1A1A',
    borderRadius: 12,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: 'rgba(140, 144, 159, 0.2)',
  },
  emptyText: {
    fontFamily: 'BarlowBold',
    fontSize: 14,
    color: '#8c909f',
  },
  loaderContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 64,
  },
  loaderText: {
    marginTop: 16,
    fontFamily: 'SpaceGrotesk',
    color: '#8c909f',
    letterSpacing: 2,
    fontSize: 12,
  },
  logButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderRadius: 8,
  },
  logButtonText: {
    fontFamily: 'JetBrainsMono',
    fontSize: 10,
    fontWeight: '700',
  },
  modalOverlay: {
    flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', justifyContent: 'center', alignItems: 'center', padding: 24,
  },
  modalContent: {
    backgroundColor: '#1C1B1B', width: '100%', borderRadius: 16, padding: 24,
  },
  modalTitle: {
    fontFamily: 'BarlowBold', fontSize: 18, color: '#F5F5F5', marginBottom: 16,
  },
  modalInput: {
    backgroundColor: '#2A2A2A', borderRadius: 8, padding: 16, color: '#F5F5F5', fontFamily: 'JetBrainsMono', fontSize: 24, textAlign: 'center', marginBottom: 24,
  },
  modalActions: {
    flexDirection: 'row', gap: 12,
  },
  modalBtnCancel: {
    flex: 1, padding: 16, borderRadius: 8, backgroundColor: 'rgba(255,255,255,0.05)', alignItems: 'center',
  },
  modalBtnSave: {
    flex: 1, padding: 16, borderRadius: 8, backgroundColor: Colors.dark.tertiary, alignItems: 'center',
  },
  modalBtnText: {
    fontFamily: 'BarlowBold', fontSize: 14, color: '#F5F5F5',
  },
});
