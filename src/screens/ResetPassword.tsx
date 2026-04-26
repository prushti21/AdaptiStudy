import React, { useState } from 'react';
import {
  View, Text, StyleSheet, TextInput, TouchableOpacity,
  StatusBar, Alert, ActivityIndicator, SafeAreaView,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import auth from '@react-native-firebase/auth';

// THEME CONSTANTS 
const THEME = {
  bg: '#16202b',
  accent: '#720f32',
  success: '#4ADE80',
  warning: '#FFD93D',
  textMain: '#ffffff',
  textSub: '#d1d1d6',
  glass: 'rgba(255, 255, 255, 0.05)',
  glassBorder: 'rgba(255, 255, 255, 0.1)',
  cardBg: '#1c252e',
};

interface Props {
  onResetSuccess: () => void;
  onNavigateLogin: () => void;
}

const ResetPassword = ({ onResetSuccess, onNavigateLogin }: Props) => {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSendResetEmail = async () => {
    if (!email.trim()) {
      Alert.alert("Input Required", "Please enter your registered email.");
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email.trim())) {
      Alert.alert("Invalid Email", "Please enter a valid email address.");
      return;
    }

    setLoading(true);
    try {
      // Send password reset email directly via Firebase Auth
      await auth().sendPasswordResetEmail(email.trim());

      Alert.alert(
        "Reset Link Sent",
        "A password reset link has been sent to " + email.trim() + ". Please check your inbox and follow the instructions.",
        [{ text: "OK", onPress: onResetSuccess }]
      );
    } catch (error: any) {
      console.log("Reset error:", error.code, error.message);
      if (error.code === 'auth/user-not-found' || error.code === 'auth/invalid-credential') {
        Alert.alert("Account Not Found", "No account found with this email address.");
      } else if (error.code === 'auth/invalid-email') {
        Alert.alert("Invalid Email", "Please enter a valid email address.");
      } else if (error.code === 'auth/too-many-requests') {
        Alert.alert("Too Many Requests", "Please wait a moment before trying again.");
      } else {
        Alert.alert("Error", error.code + ": " + error.message);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={THEME.bg} />

      <SafeAreaView style={styles.safeArea}>
        <View style={styles.contentContainer}>

          {/* HEADER */}
          <TouchableOpacity onPress={onNavigateLogin} style={styles.backButton}>
            <Icon name="arrow-left" size={28} color="#FFF" />
          </TouchableOpacity>

          <Text style={styles.title}>RECOVERY MODE</Text>
          <Text style={styles.subtitle}>Enter your email to receive a reset link.</Text>

          {/* FORM CARD */}
          <View style={styles.card}>

            <Text style={styles.label}>IDENTIFY ACCOUNT</Text>
            <View style={styles.inputWrapper}>
              <Icon name="email-outline" size={20} color={THEME.textSub} style={{ marginRight: 10 }} />
              <TextInput
                style={styles.input}
                placeholder="Email Address"
                placeholderTextColor="rgba(255,255,255,0.3)"
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
              />
            </View>

            <Text style={styles.infoText}>
              A password reset link will be sent to your registered email address.
            </Text>

            <TouchableOpacity
              style={styles.actionButton}
              onPress={handleSendResetEmail}
              disabled={loading}
            >
              {loading ? <ActivityIndicator color="#FFF" /> : (
                <>
                  <Text style={styles.buttonText}>SEND RESET LINK</Text>
                  <Icon name="email-send" size={20} color="#FFF" />
                </>
              )}
            </TouchableOpacity>

          </View>

          {/* BACK TO LOGIN */}
          <TouchableOpacity onPress={onNavigateLogin} style={styles.backToLogin}>
            <Icon name="arrow-left" size={16} color={THEME.textSub} />
            <Text style={styles.backToLoginText}>Back to Login</Text>
          </TouchableOpacity>

        </View>
      </SafeAreaView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: THEME.bg },
  safeArea: { flex: 1 },
  contentContainer: { padding: 30, paddingTop: 60, flex: 1 },

  backButton: {
    width: 44, height: 44, borderRadius: 12, backgroundColor: THEME.glass,
    justifyContent: 'center', alignItems: 'center', marginBottom: 20,
    borderWidth: 1, borderColor: THEME.glassBorder
  },

  title: { fontSize: 24, fontWeight: 'bold', color: '#FFF', letterSpacing: 2, marginBottom: 5 },
  subtitle: { fontSize: 14, color: THEME.textSub, marginBottom: 40 },

  card: {
    backgroundColor: THEME.cardBg,
    borderRadius: 24,
    padding: 25,
    borderWidth: 1,
    borderColor: THEME.glassBorder,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.3,
    shadowRadius: 20,
    elevation: 10
  },

  label: {
    color: THEME.accent, fontSize: 11, fontWeight: 'bold',
    marginBottom: 10, marginTop: 5, letterSpacing: 1
  },

  inputWrapper: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: THEME.glass, borderRadius: 16, paddingHorizontal: 15, height: 60,
    marginBottom: 20, borderWidth: 1, borderColor: THEME.glassBorder
  },
  input: { flex: 1, color: '#FFF', fontSize: 16 },

  infoText: {
    color: THEME.textSub,
    fontSize: 13,
    lineHeight: 20,
    marginBottom: 24,
    textAlign: 'center',
    opacity: 0.7,
  },

  actionButton: {
    marginTop: 5, backgroundColor: THEME.accent, height: 56, borderRadius: 18,
    flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 10,
    shadowColor: THEME.accent, shadowOpacity: 0.4, shadowRadius: 10, elevation: 5,
  },
  buttonText: { color: '#FFF', fontSize: 16, fontWeight: 'bold', letterSpacing: 1 },

  backToLogin: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    marginTop: 30, gap: 6,
  },
  backToLoginText: { color: THEME.textSub, fontSize: 14 },
});

export default ResetPassword;