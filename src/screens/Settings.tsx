import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  StatusBar,
  Switch,
  TextInput,
  SafeAreaView,
  ActivityIndicator,
  Modal
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import auth from '@react-native-firebase/auth';
import firestore from '@react-native-firebase/firestore';
import AsyncStorage from '@react-native-async-storage/async-storage';
import ReactNativeBiometrics, { BiometryTypes } from 'react-native-biometrics';

const rnBiometrics = new ReactNativeBiometrics();

// THEME CONSTANTS
const THEME = {
  bg: '#16202b',
  accent: '#720f32',
  success: '#4ADE80',
  warning: '#FFD93D',
  info: '#60A5FA',
  textMain: '#ffffff',
  textSub: '#d1d1d6',
  glass: 'rgba(255, 255, 255, 0.05)',
  glassBorder: 'rgba(255, 255, 255, 0.1)',
  cardBg: '#1c252e',
};

interface Props {
  onBack: () => void;
  onLogout: () => void;
  initialSection: string;
}

const Settings = ({ onBack, onLogout, initialSection }: Props) => {

  const [notifFatigue, setNotifFatigue] = useState(true);
  const [notifSound, setNotifSound] = useState(true);
  const [privacyBiometric, setPrivacyBiometric] = useState(false);
  const [biometricAvailable, setBiometricAvailable] = useState(false);
  const [biometricType, setBiometricType] = useState('Biometric');

  const [loading, setLoading] = useState(false);
  const [newName, setNewName] = useState('');

  const [modalVisible, setModalVisible] = useState(false);
  const [modalConfig, setModalConfig] = useState({
    title: '',
    message: '',
    icon: 'information',
    color: THEME.info,
    isConfirm: false,
    onConfirm: () => {}
  });

  const user = auth().currentUser;

  // Check biometric availability 
  useEffect(() => {
    const checkBiometrics = async () => {
      try {
        const { available, biometryType } = await rnBiometrics.isSensorAvailable();
        setBiometricAvailable(available);

        if (biometryType === BiometryTypes.FaceID) {
          setBiometricType('Face ID');
        } else if (biometryType === BiometryTypes.TouchID) {
          setBiometricType('Touch ID');
        } else if (biometryType === BiometryTypes.Biometrics) {
          setBiometricType('Fingerprint');
        }
      } catch (e) {
        setBiometricAvailable(false);
      }
    };
    checkBiometrics();
  }, []);

  // Load saved preferences
  useEffect(() => {
    const loadPreferences = async () => {
      try {
        const savedFatigue = await AsyncStorage.getItem('@pref_fatigue');
        const savedSound = await AsyncStorage.getItem('@pref_sound');
        const savedBiometric = await AsyncStorage.getItem('@pref_biometric');

        if (savedFatigue !== null) setNotifFatigue(savedFatigue === 'true');
        if (savedSound !== null) setNotifSound(savedSound === 'true');
        if (savedBiometric !== null) setPrivacyBiometric(savedBiometric === 'true');
      } catch (e) {
        console.log("Failed to load settings:", e);
      }
    };
    loadPreferences();
  }, []);

  const handleToggleFatigue = async (val: boolean) => {
    setNotifFatigue(val);
    await AsyncStorage.setItem('@pref_fatigue', val.toString());
  };

  const handleToggleSound = async (val: boolean) => {
    setNotifSound(val);
    await AsyncStorage.setItem('@pref_sound', val.toString());
  };

  //  REAL Biometric Toggle Handler
  const handleToggleBiometric = async (val: boolean) => {
    if (!biometricAvailable) {
      showAlert(
        "Not Available",
        "Biometric authentication is not available on this device. Please set up Face ID or Fingerprint in your device settings first.",
        "alert-circle",
        '#FF6B6B'
      );
      return;
    }

    if (val) {
      // Turning ON — verify biometrics first before enabling
      try {
        const { success } = await rnBiometrics.simplePrompt({
          promptMessage: `Confirm ${biometricType} to enable lock`,
          cancelButtonText: 'Cancel',
        });

        if (success) {
          setPrivacyBiometric(true);
          await AsyncStorage.setItem('@pref_biometric', 'true');
          showAlert(
            "Biometric Lock Enabled",
            `${biometricType} lock has been successfully activated. The app will require authentication on next launch.`,
            "check-circle",
            THEME.success
          );
        } else {
          // Authentication failed or cancelled — don't enable
          setPrivacyBiometric(false);
        }
      } catch (error: any) {
        setPrivacyBiometric(false);
        showAlert(
          "Authentication Failed",
          "Biometric verification failed. Please try again.",
          "alert-circle",
          '#FF6B6B'
        );
      }
    } else {
      // Turning OFF — verify biometrics before disabling
      try {
        const { success } = await rnBiometrics.simplePrompt({
          promptMessage: `Confirm ${biometricType} to disable lock`,
          cancelButtonText: 'Cancel',
        });

        if (success) {
          setPrivacyBiometric(false);
          await AsyncStorage.setItem('@pref_biometric', 'false');
          showAlert(
            "Biometric Lock Disabled",
            `${biometricType} lock has been turned off.`,
            "lock-open-outline",
            THEME.warning
          );
        }
      } catch (error) {
        // Cancelled — keep current state
      }
    }
  };

  const getHeaderTitle = () => {
    switch (initialSection) {
      case 'account': return 'ACCOUNT SETTINGS';
      case 'notifications': return 'NOTIFICATIONS';
      case 'privacy': return 'SECURITY';
      default: return 'SETTINGS';
    }
  };

  const showAlert = (title: string, message: string, icon: string = 'information', color: string = THEME.info, isConfirm = false, onConfirm = () => {}) => {
    setModalConfig({ title, message, icon, color, isConfirm, onConfirm });
    setModalVisible(true);
  };

  const handleUpdateName = async () => {
    if (!newName.trim() || !user) return;
    setLoading(true);
    try {
      await user.updateProfile({ displayName: newName.trim() });
      await firestore().collection('users').doc(user.uid).set({ name: newName.trim() }, { merge: true });
      showAlert("Profile Updated", "Your display name has been successfully updated.", "check-circle", THEME.success);
      setNewName('');
    } catch (error) {
      showAlert("Update Failed", "Could not update your profile. Please check your connection and try again.", "alert-circle", '#FF6B6B');
    }
    setLoading(false);
  };

  const handleChangePassword = async () => {
    if (user?.email) {
      showAlert(
        "Reset Password",
        `Would you like to send a password reset link to:\n${user.email}?`,
        "email-lock",
        THEME.warning,
        true,
        async () => {
          setModalVisible(false);
          try {
            await auth().sendPasswordResetEmail(user.email!);
            setTimeout(() => showAlert("Email Sent", "Please check your email inbox to reset your password.", "email-check", THEME.success), 500);
          } catch (error) {
            setTimeout(() => showAlert("Error", "Unable to send the reset email. Please try again later.", "alert-circle", '#FF6B6B'), 500);
          }
        }
      );
    }
  };

  const handleDataPurge = () => {
    showAlert(
      "Delete All Data?",
      "WARNING: This will permanently delete all your focus sessions and history from the cloud.\n\nThis action cannot be undone. You will be logged out upon completion.",
      "delete-alert",
      '#FF6B6B',
      true,
      async () => {
        setModalVisible(false);
        setLoading(true);
        try {
          const sessions = await firestore().collection('sessions').where('userId', '==', user?.uid).get();
          const batch = firestore().batch();
          sessions.forEach(doc => batch.delete(doc.ref));
          await batch.commit();

          const missions = await firestore().collection('missions').where('userId', '==', user?.uid).get();
          const batch2 = firestore().batch();
          missions.forEach(doc => batch2.delete(doc.ref));
          await batch2.commit();

          await AsyncStorage.clear();
          await auth().signOut();
          onLogout();
        } catch (e) {
          setLoading(false);
          setTimeout(() => showAlert("Error", "Data deletion failed. Please check your connection.", "alert-circle", '#FF6B6B'), 500);
        }
      }
    );
  };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={THEME.bg} />

      <SafeAreaView style={styles.safeArea}>
        <View style={styles.header}>
          <TouchableOpacity onPress={onBack} style={styles.backBtn}>
            <Icon name="arrow-left" size={24} color="#FFF" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>{getHeaderTitle()}</Text>
          <View style={{ width: 40 }} />
        </View>

        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>

          {/* SECTION: ACCOUNT */}
          {(initialSection === 'all' || initialSection === 'account') && (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>ACCOUNT PROFILE</Text>
              <View style={styles.card}>
                <Text style={styles.label}>UPDATE NAME</Text>
                <View style={styles.inputRow}>
                  <TextInput
                    style={styles.input}
                    placeholder={user?.displayName || "New Name..."}
                    placeholderTextColor={THEME.textSub}
                    value={newName}
                    onChangeText={setNewName}
                  />
                  <TouchableOpacity style={styles.iconBtn} onPress={handleUpdateName}>
                    {loading ? <ActivityIndicator color={THEME.accent} /> : <Icon name="check" size={24} color={THEME.success} />}
                  </TouchableOpacity>
                </View>
                <TouchableOpacity style={styles.rowBtn} onPress={handleChangePassword}>
                  <Icon name="email-lock" size={20} color={THEME.warning} />
                  <Text style={styles.rowBtnText}>Request Password Reset</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}

          {/* SECTION: NOTIFICATIONS */}
          {(initialSection === 'all' || initialSection === 'notifications') && (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>NOTIFICATIONS</Text>
              <View style={styles.card}>
                <View style={styles.toggleRow}>
                  <View>
                    <Text style={styles.toggleText}>Fatigue Alerts</Text>
                    <Text style={styles.toggleSub}>Warn when focus drops</Text>
                  </View>
                  <Switch
                    value={notifFatigue}
                    onValueChange={handleToggleFatigue}
                    trackColor={{ false: "#555", true: "rgba(255, 217, 61, 0.3)" }}
                    thumbColor={notifFatigue ? THEME.warning : "#f4f3f4"}
                  />
                </View>
                <View style={styles.divider} />
                <View style={styles.toggleRow}>
                  <View>
                    <Text style={styles.toggleText}>App Sounds</Text>
                    <Text style={styles.toggleSub}>UI beeps and alarms</Text>
                  </View>
                  <Switch
                    value={notifSound}
                    onValueChange={handleToggleSound}
                    trackColor={{ false: "#555", true: "rgba(74, 222, 128, 0.3)" }}
                    thumbColor={notifSound ? THEME.success : "#f4f3f4"}
                  />
                </View>
              </View>
            </View>
          )}

          {/* SECTION: SECURITY */}
          {(initialSection === 'all' || initialSection === 'privacy') && (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>SECURITY</Text>
              <View style={styles.card}>
                <View style={styles.toggleRow}>
                  <View style={{ flex: 1, marginRight: 10 }}>
                    <Text style={styles.toggleText}>Biometric Lock</Text>
                    <Text style={styles.toggleSub}>
                      {biometricAvailable
                        ? `Require ${biometricType} to open app`
                        : 'Not available on this device'}
                    </Text>
                  </View>
                  <Switch
                    value={privacyBiometric}
                    onValueChange={handleToggleBiometric}
                    trackColor={{ false: "#555", true: "rgba(96, 165, 250, 0.3)" }}
                    thumbColor={privacyBiometric ? THEME.info : "#f4f3f4"}
                    disabled={!biometricAvailable}
                  />
                </View>

                {/*  Show status badge */}
                {privacyBiometric && biometricAvailable && (
                  <View style={styles.biometricActiveBadge}>
                    <Icon name="shield-check" size={14} color={THEME.success} />
                    <Text style={styles.biometricActiveText}>{biometricType} Lock Active</Text>
                  </View>
                )}

                <TouchableOpacity style={styles.dangerBtn} onPress={handleDataPurge}>
                  <Icon name="delete-forever" size={20} color="#FF6B6B" />
                  <Text style={styles.dangerText}>DELETE ALL CLOUD DATA</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}

          {/* SECTION: HELP */}
          {initialSection === 'all' && (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>HELP & SUPPORT</Text>
              <View style={styles.card}>
                <TouchableOpacity style={styles.rowLink} onPress={() => showAlert("Focus Score", "Your Focus Score is calculated dynamically by measuring your actual study time versus your planned time, while deducting points for manual pauses and abandoned sessions.", "bullseye-arrow", THEME.info)}>
                  <Text style={styles.linkText}>How is Focus Score calculated?</Text>
                  <Icon name="chevron-right" size={20} color={THEME.textSub} />
                </TouchableOpacity>
                <View style={styles.divider} />
                <TouchableOpacity style={styles.rowLink} onPress={() => showAlert("Contact Support", "Need help? Please reach out to our support team at:\n\nsupport@adaptistudy.com", "lifebuoy", THEME.success)}>
                  <Text style={styles.linkText}>Contact Support</Text>
                  <Icon name="chevron-right" size={20} color={THEME.textSub} />
                </TouchableOpacity>
              </View>
            </View>
          )}

          <TouchableOpacity style={styles.logoutBtn} onPress={onLogout}>
            <Text style={styles.logoutText}>LOG OUT</Text>
          </TouchableOpacity>

          <Text style={styles.version}>AdaptiStudy v1.0.0</Text>

        </ScrollView>
      </SafeAreaView>

      {/* MODERN ALERT MODAL */}
      <Modal transparent visible={modalVisible} animationType="fade" onRequestClose={() => setModalVisible(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <View style={styles.modalHeader}>
              <Icon name={modalConfig.icon} size={24} color={modalConfig.color} />
              <Text style={styles.modalTitle}>{modalConfig.title}</Text>
            </View>
            <Text style={styles.modalText}>{modalConfig.message}</Text>

            {modalConfig.isConfirm ? (
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <TouchableOpacity style={[styles.modalBtn, { flex: 1, backgroundColor: THEME.glass, borderColor: THEME.glassBorder }]} onPress={() => setModalVisible(false)}>
                  <Text style={[styles.modalBtnText, { color: THEME.textSub }]}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.modalBtn, { flex: 1, backgroundColor: `${modalConfig.color}20`, borderColor: modalConfig.color }]} onPress={modalConfig.onConfirm}>
                  <Text style={[styles.modalBtnText, { color: modalConfig.color }]}>Confirm</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <TouchableOpacity style={[styles.modalBtn, { backgroundColor: THEME.glass, borderColor: THEME.glassBorder }]} onPress={() => setModalVisible(false)}>
                <Text style={[styles.modalBtnText, { color: '#FFF' }]}>Got it</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      </Modal>

    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: THEME.bg },
  safeArea: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 40, marginBottom: 10 },
  backBtn: { padding: 10, backgroundColor: THEME.glass, borderRadius: 12, borderWidth: 1, borderColor: THEME.glassBorder },
  headerTitle: { fontSize: 16, fontWeight: 'bold', color: '#FFF', letterSpacing: 1 },
  content: { padding: 20, paddingBottom: 50 },
  section: { marginBottom: 25 },
  sectionTitle: { color: THEME.accent, fontSize: 12, fontWeight: 'bold', marginBottom: 10, letterSpacing: 1 },
  card: { backgroundColor: THEME.cardBg, borderRadius: 16, padding: 15, borderWidth: 1, borderColor: THEME.glassBorder },
  label: { color: THEME.textSub, fontSize: 10, fontWeight: 'bold', marginBottom: 8, textTransform: 'uppercase' },
  inputRow: { flexDirection: 'row', gap: 10, marginBottom: 15 },
  input: { flex: 1, backgroundColor: THEME.glass, borderRadius: 10, paddingHorizontal: 15, color: '#FFF', height: 45, borderWidth: 1, borderColor: THEME.glassBorder },
  iconBtn: { width: 45, height: 45, backgroundColor: THEME.glass, borderRadius: 10, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: THEME.glassBorder },
  rowBtn: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10 },
  rowBtnText: { color: THEME.warning, fontWeight: '600' },
  toggleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 5 },
  toggleText: { color: '#FFF', fontSize: 15, fontWeight: '600' },
  toggleSub: { color: THEME.textSub, fontSize: 11 },
  divider: { height: 1, backgroundColor: THEME.glassBorder, marginVertical: 10 },
  biometricActiveBadge: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(74, 222, 128, 0.1)', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10, marginTop: 10, borderWidth: 1, borderColor: 'rgba(74, 222, 128, 0.3)' },
  biometricActiveText: { color: THEME.success, fontSize: 12, fontWeight: 'bold' },
  dangerBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 15, padding: 12, backgroundColor: 'rgba(255, 107, 107, 0.1)', borderRadius: 10, borderWidth: 1, borderColor: '#FF6B6B' },
  dangerText: { color: '#FF6B6B', fontWeight: 'bold', fontSize: 13 },
  rowLink: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 5 },
  linkText: { color: '#FFF', fontSize: 14 },
  logoutBtn: { backgroundColor: THEME.glass, padding: 18, borderRadius: 16, alignItems: 'center', marginBottom: 20, borderWidth: 1, borderColor: THEME.glassBorder },
  logoutText: { color: '#FF6B6B', fontWeight: 'bold', letterSpacing: 1 },
  version: { textAlign: 'center', color: THEME.textSub, fontSize: 10, opacity: 0.5 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.8)', justifyContent: 'center', alignItems: 'center', padding: 20 },
  modalBox: { width: '100%', backgroundColor: '#1c252e', borderWidth: 1, borderColor: THEME.glassBorder, borderRadius: 24, padding: 25, shadowColor: '#000', shadowOpacity: 0.3, shadowRadius: 20, elevation: 10 },
  modalHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 15 },
  modalTitle: { color: '#FFF', fontSize: 18, fontWeight: 'bold', marginLeft: 10 },
  modalText: { color: THEME.textSub, fontSize: 15, lineHeight: 22, marginBottom: 25 },
  modalBtn: { paddingVertical: 14, borderRadius: 12, borderWidth: 1, alignItems: 'center' },
  modalBtnText: { fontWeight: 'bold', fontSize: 15 }
});

export default Settings;