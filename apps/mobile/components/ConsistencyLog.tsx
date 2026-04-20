import React, { useMemo } from 'react';
import { StyleSheet, View, Text, ScrollView } from 'react-native';

interface HeatmapData {
  date: string;
  level: number; // 0 to 4
}

interface ConsistencyLogProps {
  data: HeatmapData[];
}

const COLORS = [
  '#2A2A2A', // 0: empty
  '#4A3E2D', // 1: light
  '#7A6038', // 2: med
  '#A98244', // 3: high
  '#FFC46B', // 4: max
];

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export const ConsistencyLog: React.FC<ConsistencyLogProps> = ({ data }) => {
// ... keep logic exactly the same until styles
  const { columns, monthLabels } = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const dataMap = new Map<string, number>();
    data.forEach((d) => {
      dataMap.set(d.date, d.level);
    });

    const daysInGrid = 52 * 7; 
    const currentDayOfWeek = today.getDay(); 
    const daysUntilEndOfWeek = 6 - currentDayOfWeek;
    
    const endDate = new Date(today);
    endDate.setDate(endDate.getDate() + daysUntilEndOfWeek);

    const generatedDays: { date: string; level: number }[] = [];
    for (let i = daysInGrid - 1; i >= 0; i--) {
      const d = new Date(endDate);
      d.setDate(d.getDate() - i);
      const dateStr = d.toISOString().slice(0, 10);
      
      if (d > today) {
         generatedDays.push({ date: dateStr, level: 0 });
      } else {
         generatedDays.push({ date: dateStr, level: dataMap.get(dateStr) || 0 });
      }
    }

    const cols: { date: string; level: number }[][] = [];
    for (let i = 0; i < generatedDays.length; i += 7) {
      cols.push(generatedDays.slice(i, i + 7));
    }

    const labels: { text: string; colIndex: number }[] = [];
    let lastMonth = -1;
    cols.forEach((col, idx) => {
      const d = new Date(col[0].date);
      const m = d.getMonth();
      if (m !== lastMonth) {
        if (idx !== 0 || d.getDate() < 15) {
          labels.push({ text: MONTH_NAMES[m], colIndex: idx });
        }
        lastMonth = m;
      }
    });

    return { columns: cols, monthLabels: labels };
  }, [data]);

  return (
    <View style={styles.container}>
      <Text style={styles.title}>CONSISTENCY LOG</Text>
      <View style={styles.mainGraphContainer}>
        {/* Y Axis Labels (Days) */}
        <View style={styles.yAxis}>
          <View style={styles.yAxisDays}>
            <Text style={styles.yAxisText}></Text>
            <Text style={styles.yAxisText}>Mon</Text>
            <Text style={styles.yAxisText}></Text>
            <Text style={styles.yAxisText}>Wed</Text>
            <Text style={styles.yAxisText}></Text>
            <Text style={styles.yAxisText}>Fri</Text>
            <Text style={styles.yAxisText}></Text>
          </View>
        </View>

        {/* Scrollable Grid */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
          <View>
            <View style={styles.monthLabelsRow}>
              {columns.map((col, i) => {
                const label = monthLabels.find((l) => l.colIndex === i);
                return (
                  <View key={`month-${i}`} style={styles.monthLabelWrapper}>
                    {label && <Text style={styles.monthText}>{label.text}</Text>}
                  </View>
                );
              })}
            </View>

            <View style={styles.grid}>
              {columns.map((col, colIdx) => (
                <View key={colIdx} style={styles.column}>
                  {col.map((day, rowIdx) => (
                    <View 
                      key={rowIdx} 
                      style={[styles.box, { backgroundColor: COLORS[Math.min(day.level, 4)] }]} 
                    />
                  ))}
                </View>
              ))}
            </View>
          </View>
        </ScrollView>
      </View>

      <View style={styles.footer}>
        <Text style={styles.learnText}>Learn how we track consistency</Text>
        <View style={styles.legendContainer}>
          <Text style={styles.legendText}>Less</Text>
          {COLORS.map((color, idx) => (
            <View key={`legend-${idx}`} style={[styles.box, { backgroundColor: color }]} />
          ))}
          <Text style={styles.legendText}>More</Text>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#1C1B1B',
    padding: 24,
    borderRadius: 16,
    marginBottom: 40,
  },
  title: {
    fontFamily: 'BarlowBold',
    fontSize: 24,
    color: '#F5F5F5',
    fontStyle: 'italic',
    letterSpacing: -0.5,
    marginBottom: 16,
  },
  mainGraphContainer: {
    flexDirection: 'row',
  },
  yAxis: {
    marginRight: 8,
    marginTop: 18, 
  },
  yAxisDays: {
    gap: 4,
  },
  yAxisText: {
    fontFamily: 'InterRegular',
    fontSize: 9,
    color: '#8c909f',
    height: 10,
    lineHeight: 10,
  },
  scrollContent: {
    paddingRight: 16,
  },
  monthLabelsRow: {
    flexDirection: 'row',
    height: 16,
    marginBottom: 2,
    gap: 4,
  },
  monthLabelWrapper: {
    width: 10,
    overflow: 'visible',
  },
  monthText: {
    position: 'absolute',
    fontFamily: 'InterRegular',
    fontSize: 9,
    color: '#8c909f',
    width: 30,
  },
  grid: {
    flexDirection: 'row',
    gap: 4,
  },
  column: {
    gap: 4,
  },
  box: {
    width: 10,
    height: 10,
    borderRadius: 2,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 16,
  },
  learnText: {
    fontFamily: 'InterRegular',
    fontSize: 10,
    color: '#8c909f',
  },
  legendContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  legendText: {
    fontFamily: 'InterRegular',
    fontSize: 10,
    color: '#8c909f',
    marginHorizontal: 2,
  }
});
