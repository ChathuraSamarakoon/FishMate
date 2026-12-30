import { useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { AuthField, AuthShell, InlineAlert, PrimaryButton, TextLink } from '@/components/auth/AuthUI';
import { ApiError } from '@/services/api';
import { canResetPassword, confirmPasswordReset, maskPhone } from '@/services/authService';

export default function ResetPasswordScreen() {
  const { phone = '' } = useLocalSearchParams<{ phone?: string }>();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const authorized = canResetPassword(phone);

  const submit = async () => {
    setError('');
    if (!authorized) return setError('Verification required before changing your password.');
    if (password.length < 8) return setError('Use at least 8 characters.');
    if (password !== confirm) return setError('Passwords do not match.');

    setSubmitting(true);
    try {
      await confirmPasswordReset(phone, password);
      router.replace({ pathname: '/login', params: { reset: '1' } });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to reset password.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      eyebrow="Final step"
      title="Set a new password"
      subtitle={`Create a fresh password for ${maskPhone(phone) || 'your account'}.`}
      backTo="/login"
    >
      {!authorized && <InlineAlert message="Please verify your OTP before resetting your password." />}
      <AuthField
        label="New password"
        value={password}
        onChangeText={setPassword}
        isPassword
        placeholder="At least 8 characters"
        autoComplete="new-password"
      />
      <AuthField
        label="Confirm new password"
        value={confirm}
        onChangeText={setConfirm}
        isPassword
        placeholder="Repeat your new password"
      />
      {!!error && <InlineAlert message={error} />}
      <PrimaryButton
        title={submitting ? 'Updating…' : 'Update password'}
        onPress={submit}
        disabled={!authorized || submitting}
      />
      <TextLink text="Back to login" onPress={() => router.replace('/login')} />
    </AuthShell>
  );
}
