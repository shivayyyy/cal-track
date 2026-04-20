import React, { useState } from 'react';
import { 
  StyleSheet, 
  View, 
  Text, 
  TextInput, 
  TouchableOpacity, 
  Dimensions, 
  KeyboardAvoidingView, 
  Platform,
  TouchableWithoutFeedback,
  Keyboard
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialIcons } from '@expo/vector-icons';
import { useRouter, Link } from 'expo-router';
import Colors from '@/constants/Colors';
import { apiClient } from '../../src/api/client';
import { useAuthStore } from '../../src/store/auth.store';

const { width, height } = Dimensions.get('window');

const GRID_SIZE = 40;

const KineticGrid = () => {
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

export default function SignupScreen() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const { setTokens } = useAuthStore();

  const handleSignup = async () => {
    if (!email.trim() || !displayName.trim() || !password.trim()) {
      setError('All fields are required.');
      return;
    }

    try {
      setIsLoading(true);
      setError(null);
      
      const res = await apiClient.post('/auth/register', { 
        email, 
        displayName, 
        password 
      });
      
      const { accessToken, refreshToken, user } = res.data;
      
      await setTokens(accessToken, refreshToken, user.hasProfile, user.displayName ?? displayName);
      
      router.replace('/(tabs)');
    } catch (e: any) {
      setError(e.response?.data?.error?.message || 'Failed to initialize identity protocol.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
      <View style={styles.container}>
        <KineticGrid />
        
        <KeyboardAvoidingView 
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.keyboardView}
        >
          <View style={styles.content}>
            {/* Header / Logo */}
            <View style={styles.header}>
              <View style={styles.logoContainer}>
                <MaterialIcons name="person-add" size={32} color={Colors.dark.primary} />
              </View>
              <Text style={styles.title}>FORGE IDENTITY</Text>
              <Text style={styles.subtitle}>ENTER THE MONOLITH.</Text>
            </View>

            {/* Form */}
            <View style={styles.formContainer}>
              <View style={styles.form}>
                {/* Email Field */}
                <View style={styles.inputGroup}>
                  <Text style={styles.label}>EMAIL ADDRESS</Text>
                  <View style={styles.inputWrapper}>
                    <View style={styles.prefixWrapper}>
                      <MaterialIcons name="email" size={18} color="#ADC6FF" />
                    </View>
                    <TextInput
                      style={[styles.input, { paddingLeft: 44 }]}
                      placeholder="admin@monolith.com"
                      placeholderTextColor="rgba(140, 144, 159, 0.4)"
                      value={email}
                      onChangeText={setEmail}
                      autoCapitalize="none"
                      keyboardType="email-address"
                    />
                  </View>
                </View>

                {/* Display Name Field */}
                <View style={styles.inputGroup}>
                  <Text style={styles.label}>DISPLAY NAME</Text>
                  <View style={styles.inputWrapper}>
                    <View style={styles.prefixWrapper}>
                      <Text style={styles.prefixText}>@</Text>
                    </View>
                    <TextInput
                      style={[styles.input, { paddingLeft: 44 }]}
                      placeholder="username"
                      placeholderTextColor="rgba(140, 144, 159, 0.4)"
                      value={displayName}
                      onChangeText={setDisplayName}
                      autoCapitalize="none"
                    />
                  </View>
                </View>

                {/* Password Field */}
                <View style={styles.inputGroup}>
                  <Text style={styles.label}>PASSWORD PROTOCOL</Text>
                  <View style={styles.inputWrapper}>
                    <TextInput
                      style={styles.input}
                      placeholder="••••••••"
                      placeholderTextColor="rgba(140, 144, 159, 0.4)"
                      value={password}
                      onChangeText={setPassword}
                      secureTextEntry={!showPassword}
                    />
                    <TouchableOpacity 
                      onPress={() => setShowPassword(!showPassword)}
                      style={styles.eyeButton}
                    >
                      <MaterialIcons 
                        name={showPassword ? "visibility" : "visibility-off"} 
                        size={20} 
                        color="rgba(140, 144, 159, 0.6)" 
                      />
                    </TouchableOpacity>
                  </View>
                  <Text style={styles.helperText}>Minimum 8 characters secure code.</Text>
                </View>

                {error && <Text style={styles.errorText}>{error}</Text>}

                {/* Primary CTA */}
                <TouchableOpacity 
                  activeOpacity={0.8} 
                  onPress={handleSignup}
                  disabled={isLoading}
                  style={styles.buttonContainer}
                >
                  <LinearGradient
                    colors={[Colors.dark.primary, Colors.dark.primaryContainer]}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={styles.button}
                  >
                    <Text style={styles.buttonText}>{isLoading ? 'CONNECTING...' : 'FORGE NOW'}</Text>
                  </LinearGradient>
                </TouchableOpacity>
              </View>

              <View style={styles.footer}>
                <Text style={styles.footerText}>
                  Entity already established?{' '}
                  <Link href="/(auth)/login" asChild>
                    <Text style={styles.footerLink}>Sign In</Text>
                  </Link>
                </Text>
              </View>
            </View>
          </View>

        </KeyboardAvoidingView>
      </View>
    </TouchableWithoutFeedback>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0D0D0D',
  },
  gridContainer: {
    ...StyleSheet.absoluteFillObject,
    opacity: 0.4,
  },
  gridLine: {
    position: 'absolute',
    backgroundColor: 'rgba(173, 198, 255, 0.05)',
  },
  keyboardView: {
    flex: 1,
  },
  content: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  header: {
    alignItems: 'center',
    marginBottom: 40,
  },
  logoContainer: {
    padding: 12,
    backgroundColor: 'rgba(77, 142, 255, 0.1)',
    borderRadius: 12,
    marginBottom: 16,
    shadowColor: Colors.dark.primary,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.2,
    shadowRadius: 20,
    elevation: 5,
  },
  title: {
    fontFamily: 'BarlowBold',
    fontSize: 48,
    color: '#e5e2e1',
    fontStyle: 'italic',
    letterSpacing: -2,
    lineHeight: 48,
  },
  subtitle: {
    fontFamily: 'JetBrainsMono',
    fontSize: 12,
    color: '#FFB690',
    letterSpacing: 4,
    marginTop: 8,
  },
  formContainer: {
    width: '100%',
    maxWidth: 400,
    backgroundColor: '#1C1B1B',
    borderRadius: 24,
    padding: 32,
    borderWidth: 1,
    borderColor: 'rgba(66, 71, 84, 0.1)',
  },
  form: {
    gap: 20,
  },
  inputGroup: {
    gap: 4,
  },
  label: {
    fontFamily: 'JetBrainsMono',
    fontSize: 10,
    color: '#8c909f',
    letterSpacing: 2,
    marginLeft: 4,
  },
  inputWrapper: {
    position: 'relative',
    backgroundColor: '#0e0e0e',
    borderRadius: 12,
  },
  input: {
    fontFamily: 'InterRegular',
    color: '#e5e2e1',
    paddingVertical: 16,
    paddingHorizontal: 20,
    fontSize: 16,
  },
  eyeButton: {
    position: 'absolute',
    right: 16,
    top: '50%',
    marginTop: -10,
  },
  prefixWrapper: {
    position: 'absolute',
    left: 16,
    top: '50%',
    marginTop: -10,
    zIndex: 1,
  },
  prefixText: {
    fontFamily: 'JetBrainsMono',
    fontSize: 16,
    color: '#ADC6FF',
    fontWeight: '700',
  },
  helperText: {
    fontFamily: 'InterRegular',
    fontSize: 10,
    color: 'rgba(140, 144, 159, 0.6)',
    marginLeft: 4,
    marginTop: 4,
  },
  buttonContainer: {
    marginTop: 16,
    borderRadius: 12,
    overflow: 'hidden',
    shadowColor: Colors.dark.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
    elevation: 4,
  },
  button: {
    paddingVertical: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonText: {
    fontFamily: 'BarlowBold',
    color: '#002e6a',
    fontSize: 18,
    letterSpacing: 2,
  },
  footer: {
    marginTop: 24,
    alignItems: 'center',
  },
  footerText: {
    fontFamily: 'InterRegular',
    fontSize: 14,
    color: '#8c909f',
  },
  footerLink: {
    color: '#4AE176',
    fontFamily: 'InterBold',
  },
  errorText: {
    color: '#ffb4ab',
    fontFamily: 'JetBrainsMono',
    fontSize: 12,
    textAlign: 'center',
  }
});
