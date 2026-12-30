import { useState } from 'react';
import { router } from 'expo-router';
import { AuthField, AuthShell, InlineAlert, PrimaryButton, TextLink } from '@/components/auth/AuthUI';
import { ApiError } from '@/services/api';
import { normalizePhone, requestPasswordRecovery, validPhone } from '@/services/authService';

export default function ForgotPasswordScreen() {
  const [phone, setPhone] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const next = async () => {
    setError('');
    if (!validPhone(phone)) return setError('Enter a valid Sri Lankan mobile number (07XXXXXXXX).');
    setSubmitting(true);
    try {
      await requestPasswordRecovery(phone);
      router.push({ pathname: '/otp-verification', params: { mode: 'reset', phone: normalizePhone(phone) } });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to send recovery OTP.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      eyebrow="Account recovery"
      title="Forgot password?"
      subtitle="Enter the mobile number linked to your FishMate account. We'll send a verification code."
      backTo="/login"
    >
      <AuthField
        label="Registered mobile number"
        value={phone}
        onChangeText={setPhone}
        keyboardType="phone-pad"
        placeholder="07X XXX XXXX"
        autoComplete="tel"
        maxLength={13}
      />
      {!!error && <InlineAlert message={error} />}
      <PrimaryButton
        title={submitting ? 'Sending code…' : 'Continue to verification'}
        onPress={next}
        disabled={submitting}
      />
      <TextLink text="Back to login" onPress={() => router.replace('/login')} />
    </AuthShell>
  );
}
