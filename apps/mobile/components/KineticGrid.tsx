import React from 'react';
import { StyleSheet, View, Dimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';

const { width, height } = Dimensions.get('window');
const GRID_SIZE = 40;

export const KineticGrid = () => {
  const horizontalLines = Math.ceil(height / GRID_SIZE);
  const verticalLines = Math.ceil(width / GRID_SIZE);

  return (
    <View style={StyleSheet.absoluteFill}>
      <View style={styles.gridContainer}>
        {[...Array(horizontalLines)].map((_, i) => (
          <View 
            key={`h-${i}`} 
            style={[styles.gridLine, { top: i * GRID_SIZE, width: '100%', height: 1 }]} 
          />
        ))}
        {[...Array(verticalLines)].map((_, i) => (
          <View 
            key={`v-${i}`} 
            style={[styles.gridLine, { left: i * GRID_SIZE, height: '100%', width: 1 }]} 
          />
        ))}
      </View>
      <LinearGradient
        colors={['#0D0D0D', 'transparent', '#0D0D0D']}
        style={StyleSheet.absoluteFill}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  gridContainer: {
    ...StyleSheet.absoluteFillObject,
    opacity: 0.3,
  },
  gridLine: {
    position: 'absolute',
    backgroundColor: 'rgba(173, 198, 255, 0.05)',
  },
});
