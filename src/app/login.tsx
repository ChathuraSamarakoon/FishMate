import { useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { Pressable, StyleSheet, Text } from 'react-native';
import { AuthField, AuthShell, InlineAlert, PrimaryButton, TextLink, ui } from '@/components/auth/AuthUI';
import { ApiError } from '@/services/api';
import { loginUser, normalizePhone } from '@/services/authService';

export default function LoginScreen() {
  const { registered, reset } = useLocalSearchParams<{ registered?: string; reset?: string }>();
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const signIn = async () => {
    setError('');
    setSubmitting(true);
    try {
      const account = await loginUser(normalizePhone(phone), password);
      router.replace(account.role === 'customer' ? '/customer/home' : '/fisherman/dashboard');
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Invalid mobile number or password. Please try again.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      eyebrow="Welcome back"
      title="Log in to FishMate"
      subtitle="Your marketplace, your fishing community. Let's get you connected."
      backTo="/welcome"
    >
      {registered === '1' && (
        <InlineAlert kind="success" message="Account verified successfully! You can now log in." />
      )}
      {reset === '1' && (
        <InlineAlert
          kind="success"
          message="Password updated successfully. Sign in with your new password."
        />
      )}
      <AuthField
        label="Mobile number"
        value={phone}
        onChangeText={setPhone}
        placeholder="07X XXX XXXX"
        keyboardType="phone-pad"
        autoComplete="tel"
        maxLength={13}
      />
      <AuthField
        label="Password"
        value={password}
        onChangeText={setPassword}
        placeholder="Enter your password"
        isPassword
        autoComplete="current-password"
      />
      <Pressable
        onPress={() => router.push('/forgot-password')}
        style={styles.forgot}
        accessibilityRole="link"
      >
        <Text style={styles.forgotText}>Forgot password?</Text>
      </Pressable>
      {!!error && <InlineAlert message={error} />}
      <PrimaryButton title={submitting ? 'Logging in…' : 'Log in'} onPress={signIn} disabled={submitting} />
      <TextLink
        prefix="New to FishMate?"
        text="Create an account"
        onPress={() => router.push('/role-select')}
      />
    </AuthShell>
  );
}

const styles = StyleSheet.create({
  forgot: { alignSelf: 'flex-end', marginTop: -4, marginBottom: 22, paddingVertical: 5 },
  forgotText: { fontSize: 12, color: ui.teal, fontWeight: '800' },
});
