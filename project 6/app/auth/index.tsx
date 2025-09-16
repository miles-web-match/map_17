import React from 'react';
import { View, Text, StyleSheet, ImageBackground, Alert } from 'react-native';
import { router } from 'expo-router';
import { Button } from '@/components/ui/Button';
import { useAuth } from '@/contexts/AuthContext';
import { LoadingScreen } from '@/components/ui/LoadingScreen';
import { isSupabaseConfigured } from '@/lib/supabase';

export default function AuthIndexScreen() {
  const { session, loading } = useAuth();

  const handleAuthAction = (action: () => void) => {
    if (!isSupabaseConfigured) {
      Alert.alert(
        'Setup Required',
        'Please connect to Supabase first by clicking the "Connect to Supabase" button in the top right corner.',
        [{ text: 'OK' }]
      );
      return;
    }
    action();
  };

  if (loading) {
    return <LoadingScreen />;
  }

  if (session) {
    router.replace('/(tabs)/map');
    return null;
  }

  return (
    <ImageBackground
      source={{ uri: 'https://images.pexels.com/photos/1271619/pexels-photo-1271619.jpeg?auto=compress&cs=tinysrgb&w=1260&h=750&dpr=2' }}
      style={styles.background}
    >
      <View style={styles.overlay}>
        <View style={styles.container}>
          <View style={styles.header}>
            <Text style={styles.title}>BoltNews</Text>
            <Text style={styles.subtitle}>
              Discover amazing places and stay updated with AI-powered travel news
            </Text>
          </View>

          <View style={styles.buttonContainer}>
            <Button
              title="Admin Login"
              onPress={() => router.push('/auth/login?role=admin')}
              size="lg"
              style={styles.button}
            />
            <Button
              title="Customer Login"
              onPress={() => router.push('/auth/login?role=customer')}
              variant="secondary"
              size="lg"
              style={styles.button}
            />
            <Button
              title="Create Account"
              onPress={() => router.push('/auth/register')}
              variant="secondary"
              size="lg"
              style={[styles.button, styles.registerButton]}
            />
          </View>

          {!isSupabaseConfigured && (
            <View style={styles.setupNotice}>
              <Text style={styles.setupText}>
                ⚠️ Demo Mode: Use of@thisismerci.com / 1234 for admin testing. Click "Connect to Supabase" for full functionality.
              </Text>
            </View>
          )}
        </View>
      </View>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  background: {
    flex: 1,
  },
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
  },
  container: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  header: {
    alignItems: 'center',
    marginBottom: 48,
  },
  title: {
    fontSize: 48,
    fontWeight: '700',
    color: '#fff',
    marginBottom: 16,
  },
  subtitle: {
    fontSize: 18,
    color: '#f3f4f6',
    textAlign: 'center',
    lineHeight: 24,
  },
  buttonContainer: {
    gap: 16,
  },
  button: {
    width: '100%',
  },
  registerButton: {
    marginTop: 24,
  },
  setupNotice: {
    marginTop: 32,
    padding: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
  },
  setupText: {
    color: '#f3f4f6',
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
  },
});