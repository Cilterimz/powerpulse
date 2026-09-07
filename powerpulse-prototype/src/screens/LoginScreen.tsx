import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  Pressable,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../navigation/types';

import { useAppStore } from '../store/useAppStore';
import { Card } from '../components/Card';
import * as authApi from '../services/auth';

export function LoginScreen() {
  const [isRegister, setIsRegister] = useState(false);
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [isFromKosovo, setIsFromKosovo] = useState<boolean | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');
  
  const login = useAppStore((s) => s.login);
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();

  const handleAuth = async () => {
    setError('');
    if (!email.trim() || !password || (isRegister && (!name.trim() || isFromKosovo === null))) {
      setError(isRegister ? 'Complete your name, email, password, and Kosovo residency answer.' : 'Enter your email and password.');
      return;
    }
    setIsSubmitting(true);
    try {
      const result = isRegister
        ? await authApi.register({ name: name.trim(), email: email.trim(), password, isFromKosovo: isFromKosovo as boolean })
        : await authApi.login({ email: email.trim(), password });
      if (!result.user) throw new Error('Supabase did not return a user.');
      login({ ...result.user, id: result.user.id }, result.token);
      navigation.goBack();
    } catch (requestError) {
      const message = requestError instanceof Error ? requestError.message : 'Authentication failed.';
      setError(message);
      Alert.alert(isRegister ? 'Email setup required' : 'Login failed', message);
    } finally {
      setIsSubmitting(false);
    }
  };


  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={styles.screen}
    >
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.header}>
          <Pressable onPress={() => navigation.goBack()} style={styles.backBtn}>
            <Ionicons name="close" size={24} color="#EAF0FF" />
          </Pressable>
          <Text style={styles.title}>{isRegister ? 'Create Account' : 'Welcome Back'}</Text>
          <Text style={styles.subtitle}>
            {isRegister 
              ? 'Join PowerPulse to start managing your energy.' 
              : 'Sign in to access your appliances and rewards.'}
          </Text>
        </View>

        <Card style={styles.formCard}>
          {isRegister && (
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Full Name</Text>
              <TextInput
                style={styles.input}
                value={name}
                onChangeText={setName}
                placeholder="John Doe"
                placeholderTextColor="#5A7099"
              />
            </View>
          )}

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Email Address</Text>
            <TextInput
              style={styles.input}
              value={email}
              onChangeText={setEmail}
              placeholder="john@example.com"
              placeholderTextColor="#5A7099"
              autoCapitalize="none"
              keyboardType="email-address"
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Password</Text>
            <TextInput
              style={styles.input}
              value={password}
              onChangeText={setPassword}
              placeholder="Password"
              placeholderTextColor="#5A7099"
              secureTextEntry
            />
          </View>

          {isRegister && (
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Are you from Kosovo?</Text>
              <View style={styles.choiceRow}>
                {[true, false].map((choice) => (
                  <Pressable
                    key={String(choice)}
                    onPress={() => setIsFromKosovo(choice)}
                    style={[styles.choice, isFromKosovo === choice && styles.choiceSelected]}
                  >
                    <Ionicons
                      name={isFromKosovo === choice ? 'radio-button-on' : 'radio-button-off'}
                      size={18}
                      color={isFromKosovo === choice ? '#4DA3FF' : '#5A7099'}
                    />
                    <Text style={styles.choiceText}>{choice ? 'Yes' : 'No'}</Text>
                  </Pressable>
                ))}
              </View>
            </View>
          )}

          {!!error && <Text style={styles.errorText}>{error}</Text>}

          <Pressable
            onPress={handleAuth}
            disabled={isSubmitting}
            style={({ pressed }) => [styles.primaryBtn, isSubmitting && styles.primaryBtnDisabled, pressed && { opacity: 0.8 }]}
          >
            <Text style={styles.primaryBtnText}>
              {isSubmitting ? 'Please wait...' : isRegister ? 'Register' : 'Login'}
            </Text>
          </Pressable>

          <Pressable
            onPress={() => setIsRegister(!isRegister)}
            style={styles.switchBtn}
          >
            <Text style={styles.switchText}>
              {isRegister 
                ? 'Already have an account? Login' 
                : "Don't have an account? Register"}
            </Text>
          </Pressable>
        </Card>
        
        <View style={styles.footer}>
          <Text style={styles.footerText}>
            By continuing, you agree to our Terms of Service and Privacy Policy.
          </Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#0B1220',
  },
  scrollContent: {
    padding: 16,
    paddingTop: Platform.OS === 'ios' ? 56 : 32,
  },
  header: {
    marginBottom: 24,
  },
  backBtn: {
    marginBottom: 20,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#16233A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    color: '#EAF0FF',
    fontSize: 28,
    fontWeight: '900',
  },
  subtitle: {
    color: '#5A7099',
    fontSize: 15,
    marginTop: 8,
    fontWeight: '600',
    lineHeight: 22,
  },
  formCard: {
    padding: 16,
    gap: 16,
  },
  inputGroup: {
    gap: 8,
  },
  label: {
    color: '#5A7099',
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  input: {
    backgroundColor: '#0B1220',
    borderWidth: 1,
    borderColor: '#22304A',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    color: '#EAF0FF',
    fontSize: 16,
    fontWeight: '600',
  },
  choiceRow: {
    flexDirection: 'row',
    gap: 10,
  },
  choice: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderWidth: 1,
    borderColor: '#22304A',
    borderRadius: 12,
  },
  choiceSelected: {
    borderColor: '#4DA3FF',
    backgroundColor: 'rgba(77,163,255,0.1)',
  },
  choiceText: {
    color: '#EAF0FF',
    fontWeight: '700',
  },
  errorText: {
    color: '#FF7A90',
    fontSize: 13,
    lineHeight: 18,
  },
  successText: {
    color: '#16BD66',
    fontSize: 13,
    lineHeight: 18,
  },
  primaryBtn: {
    backgroundColor: '#4DA3FF',
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: 'center',
    marginTop: 8,
  },
  primaryBtnText: {
    color: '#0B1220',
    fontSize: 16,
    fontWeight: '900',
  },
  primaryBtnDisabled: {
    opacity: 0.55,
  },
  switchBtn: {
    alignItems: 'center',
    marginTop: 4,
  },
  switchText: {
    color: '#4DA3FF',
    fontWeight: '700',
    fontSize: 14,
  },
  footer: {
    marginTop: 32,
    alignItems: 'center',
  },
  footerText: {
    color: '#5A7099',
    fontSize: 12,
    textAlign: 'center',
    lineHeight: 18,
  },
});
