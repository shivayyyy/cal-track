import FontAwesome from '@expo/vector-icons/FontAwesome';
import { DarkTheme, DefaultTheme, ThemeProvider } from '@react-navigation/native';
import { useFonts } from 'expo-font';
import { Stack, useRouter, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { View } from 'react-native';
import { useAuthStore } from '../src/store/auth.store';

import { 
  BarlowCondensed_700Bold,
  BarlowCondensed_400Regular 
} from '@expo-google-fonts/barlow-condensed';
import { 
  Inter_400Regular, 
  Inter_700Bold 
} from '@expo-google-fonts/inter';
import { 
  JetBrainsMono_400Regular 
} from '@expo-google-fonts/jetbrains-mono';
import {
  SpaceGrotesk_700Bold
} from '@expo-google-fonts/space-grotesk';
import {
  Lexend_400Regular
} from '@expo-google-fonts/lexend';

import { useColorScheme } from '@/components/useColorScheme';
import { LoadingScreen } from '@/components/LoadingScreen';

export {
  // Catch any errors thrown by the Layout component.
  ErrorBoundary,
} from 'expo-router';

export const unstable_settings = {
  // Ensure that reloading on `/modal` keeps a back button present.
  initialRouteName: '(auth)',
};

// Prevent the splash screen from auto-hiding before asset loading is complete.
SplashScreen.preventAutoHideAsync();

function RootLayoutNav() {
  const colorScheme = useColorScheme();
  const router = useRouter();
  const segments = useSegments();
  const { isAuthenticated, hasProfile, isHydrated } = useAuthStore();

  useEffect(() => {
    if (!isHydrated) return;

    const inAuthGroup = segments[0] === '(auth)';
    const inOnboarding = segments[0] === 'onboarding';

    if (!isAuthenticated && !inAuthGroup) {
      // Redirect to login if not authenticated and not in auth group
      router.replace('/(auth)/login');
    } else if (isAuthenticated && (inAuthGroup || inOnboarding)) {
      // Redirect to tabs if authenticated and trying to access auth/onboarding screens
      router.replace('/(tabs)');
    }
  }, [isAuthenticated, hasProfile, isHydrated, segments]);

  if (!isHydrated) {
    return <LoadingScreen />;
  }

  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <Stack>
        <Stack.Screen name="(auth)" options={{ headerShown: false }} />
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="onboarding" options={{ headerShown: false, gestureEnabled: false }} />
        <Stack.Screen name="active-workout" options={{ headerShown: false, presentation: 'fullScreenModal' }} />
        <Stack.Screen name="create-routine" options={{ headerShown: false, presentation: 'fullScreenModal' }} />
        <Stack.Screen name="template-picker" options={{ headerShown: false, presentation: 'fullScreenModal' }} />
        <Stack.Screen name="exercise-library" options={{ headerShown: false }} />
        <Stack.Screen name="exercise/[id]" options={{ headerShown: false }} />
        <Stack.Screen name="notes" options={{ headerShown: false }} />
        <Stack.Screen name="routine-selector" options={{ headerShown: false }} />
        <Stack.Screen name="routine-builder" options={{ headerShown: false }} />
        <Stack.Screen name="modal" options={{ presentation: 'modal' }} />
      </Stack>
    </ThemeProvider>
  );
}


export default function RootLayout() {
  const { hydrateTokens, isHydrated } = useAuthStore();
  const [loaded, error] = useFonts({
    SpaceMono: require('../assets/fonts/SpaceMono-Regular.ttf'),
    BarlowBold: BarlowCondensed_700Bold,
    BarlowRegular: BarlowCondensed_400Regular,
    InterRegular: Inter_400Regular,
    InterBold: Inter_700Bold,
    JetBrainsMono: JetBrainsMono_400Regular,
    SpaceGrotesk: SpaceGrotesk_700Bold,
    Lexend: Lexend_400Regular,
    ...FontAwesome.font,
  });

  // Expo Router uses Error Boundaries to catch errors in the navigation tree.
  useEffect(() => {
    if (error) throw error;
  }, [error]);

  useEffect(() => {
    hydrateTokens();
  }, []);

  useEffect(() => {
    if (loaded && isHydrated) {
      SplashScreen.hideAsync();
    }
  }, [loaded, isHydrated]);

  if (!loaded) {
    return null;
  }

  return (
    <View style={{ flex: 1 }}>
      <RootLayoutNav />
    </View>
  );
}
