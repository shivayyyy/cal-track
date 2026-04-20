import React, { useEffect, useState } from 'react';
import { View, ActivityIndicator, StyleSheet, Text } from 'react-native';
import { useAuthStore } from '../store/auth.store';
import { getDatabase } from '../db/schema';
import { injectStoreGetters } from '../api/client';
import { useSyncStore } from '../store/sync.store';

// We inject these dynamically to resolve Axios/Zustand hydration
injectStoreGetters(useAuthStore.getState, useSyncStore.getState);

export default function SplashScreen({ navigation }: any) {
  const { isHydrated, isAuthenticated, hydrateTokens } = useAuthStore();
  const [dbReady, setDbReady] = useState(false);

  useEffect(() => {
    async function init() {
      try {
        // 1. Initialize SQLite Database
        await getDatabase();
        setDbReady(true);

        // 2. Hydrate JWTs
        await hydrateTokens();
      } catch (error) {
        console.error('Initialization failed:', error);
      }
    }
    init();
  }, []);

  useEffect(() => {
    if (isHydrated && dbReady) {
      if (isAuthenticated) {
        // TODO: Validate JWT expiry using jwt-decode, potentially call /auth/refresh via interceptor 
        navigation.replace('Home');
      } else {
        navigation.replace('Welcome');
      }
    }
  }, [isHydrated, dbReady, isAuthenticated, navigation]);

  return (
    <View style={styles.container}>
      <Text style={styles.logo}>🏋️ Iron Log</Text>
      <ActivityIndicator size="large" color="#ffffff" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0a0a0a',
    justifyContent: 'center',
    alignItems: 'center',
  },
  logo: {
    fontSize: 48,
    fontWeight: 'bold',
    color: '#ffffff',
    marginBottom: 20,
  },
});
