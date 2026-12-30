import { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { logoutUser } from '@/services/authService';
import { fishermanUi as ui } from './theme';
import { FishermanIcon } from './FishermanIcon';

export function FishermanLogoutButton() {
  const [busy, setBusy] = useState(false);
  const [visible, setVisible] = useState(false);

  const close = () => {
    if (!busy) setVisible(false);
  };

  const logOut = async () => {
    setBusy(true);
    await logoutUser();
    setVisible(false);
    router.replace('/login');
  };

  return (
    <>
      <Pressable
        accessibilityRole="button"
        disabled={busy}
        onPress={() => setVisible(true)}
        style={styles.logoutBtn}
      >
        <Text style={styles.logoutBtnText}>Log Out</Text>
      </Pressable>
      <Modal visible={visible} transparent animationType="fade" onRequestClose={close}>
        <View style={styles.overlay}>
          <Pressable accessible={false} style={StyleSheet.absoluteFill} onPress={close} />
          <View style={styles.dialog} accessibilityViewIsModal>
            <View style={styles.icon}>
              <FishermanIcon name="user" color={ui.tealDark} size={26} />
            </View>
            <Text accessibilityRole="header" style={styles.title}>Log out?</Text>
            <Text style={styles.message}>
              You’ll need to sign in again to manage your catches and orders.
            </Text>
            <View style={styles.actions}>
              <Pressable accessibilityRole="button" disabled={busy} onPress={close} style={styles.action}>
                <Text style={styles.label}>Cancel</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                disabled={busy}
                onPress={logOut}
                style={[styles.action, styles.confirm]}
              >
                <Text style={[styles.label, styles.confirmLabel]}>{busy ? 'Logging out…' : 'Log Out'}</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(11, 38, 57, 0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  dialog: {
    width: '100%',
    maxWidth: 360,
    padding: 22,
    borderRadius: 24,
    backgroundColor: ui.surface,
    alignItems: 'center',
  },
  icon: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: ui.tealLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontSize: 21, fontWeight: '900', color: ui.navy, marginTop: 14 },
  message: { fontSize: 14, lineHeight: 21, textAlign: 'center', color: '#496678', marginTop: 6 },
  actions: { flexDirection: 'row', gap: 12, marginTop: 22, width: '100%' },
  action: {
    flex: 1,
    minHeight: 46,
    borderRadius: 14,
    backgroundColor: ui.softBlue,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirm: { backgroundColor: '#B83948' },
  label: { fontSize: 14, fontWeight: '800', color: ui.navy },
  confirmLabel: { color: ui.surface },
  logoutBtn: {
    backgroundColor: ui.surface,
    borderWidth: 1,
    borderColor: '#F3B4BB',
    borderRadius: 16,
    height: 52,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
    marginBottom: 24,
  },
  logoutBtnText: {
    fontSize: 13,
    fontWeight: '900',
    color: '#B84958',
  },
});
