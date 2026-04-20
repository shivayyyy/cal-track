import React, { useEffect, useRef } from 'react';
import { StyleSheet, View, Text, Animated, Easing } from 'react-native';
import { KineticGrid } from './KineticGrid';

export const LoadingScreen = () => {
  const rotateAnim = useRef(new Animated.Value(0)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.loop(
      Animated.timing(rotateAnim, {
        toValue: 1,
        duration: 2000,
        easing: Easing.linear,
        useNativeDriver: true,
      })
    ).start();

    Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.2,
          duration: 1000,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 1000,
          useNativeDriver: true,
        }),
      ])
    ).start();
  }, []);

  const spin = rotateAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  return (
    <View style={styles.container}>
      <KineticGrid />
      <View style={styles.center}>
        <Animated.View style={[styles.loader, { transform: [{ rotate: spin }, { scale: pulseAnim }] }]}>
          <View style={styles.innerLoader} />
        </Animated.View>
        <Text style={styles.text}>CALIBRATING BIOLOGY...</Text>
        <Text style={styles.subtext}>SYNCING FORGE PROTOCOL</Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0D0D0D',
    justifyContent: 'center',
    alignItems: 'center',
  },
  center: {
    alignItems: 'center',
    gap: 20,
  },
  loader: {
    width: 60,
    height: 60,
    borderRadius: 30,
    borderWidth: 2,
    borderColor: 'rgba(173, 198, 255, 0.1)',
    borderTopColor: '#ADC6FF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  innerLoader: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255, 182, 144, 0.2)',
    borderBottomColor: '#FFB690',
  },
  text: {
    fontFamily: 'JetBrainsMono',
    fontSize: 12,
    color: '#ADC6FF',
    letterSpacing: 2,
    marginTop: 10,
  },
  subtext: {
    fontFamily: 'JetBrainsMono',
    fontSize: 8,
    color: '#FFB690',
    letterSpacing: 4,
    opacity: 0.6,
  },
});
