import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  StatusBar,
  ScrollView,
  Alert,
  ActivityIndicator,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import auth from '@react-native-firebase/auth';
import firestore from '@react-native-firebase/firestore';
import { GoogleSignin, statusCodes } from '@react-native-google-signin/google-signin';

// THEME CONSTANTS (Midnight Dessert)
const THEME = {
  bg: '#16202b',
  accent: '#720f32',
  success: '#4ADE80',
  textMain: '#ffffff',
  textSub: '#d1d1d6',
  glass: 'rgba(255, 255, 255, 0.05)',
};

// Configure Google Sign-In
GoogleSignin.configure({
  webClientId: '93778783567-gqp14pqgnqghvv1fdvmk8dja32gme27r.apps.googleusercontent.com',
  offlineAccess: true,
  forceCodeForRefreshToken: true,
});

interface Props {
  onSignupSuccess: () => void;
  onNavigateLogin: () => void;
  onNavigateManual: () => void;
  savedData: any;
  onUpdateTempData: (data: any) => void;
}

const Signup = ({ onSignupSuccess, onNavigateLogin, onNavigateManual, savedData, onUpdateTempData }: Props) => {
  const [name, setName] = useState(savedData?.name || '');
  const [email, setEmail] = useState(savedData?.email || '');
  const [password, setPassword] = useState(savedData?.password || '');
  const [showPassword, setShowPassword] = useState(false);
  const [agreedToPrivacy, setAgreedToPrivacy] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);

  const isValidEmail = (email: string) => {
    const regex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
    return regex.test(email);
  };

  // Email/Password Signup
  const handleSignup = async () => {
    const safeEmail = email.trim();
    const safeName = name.trim();

    if (!safeName || !safeEmail || !password) {
      Alert.alert("Incomplete", "Please fill all fields to create your account.");
      return;
    }
    if (!agreedToPrivacy) {
      Alert.alert("Terms", "Please accept the privacy policy to continue.");
      return;
    }
    if (!isValidEmail(safeEmail)) {
      Alert.alert("Invalid Email", "Please enter a standard email format.");
      return;
    }
    if (password.length < 6) {
      Alert.alert("Weak Password", "For security protocols, your password must be at least 6 characters.");
      return;
    }

    setIsLoading(true);

    try {
      // Create User in Firebase Auth
      const userCredential = await auth().createUserWithEmailAndPassword(safeEmail, password);
      const uid = userCredential.user.uid;

      // Prepare Profile Data
      const profileData = {
        name: safeName,
        email: safeEmail,
        rank: 'Novice',
        createdAt: Date.now(),
        privacy_agreed: true,
      };

      // Rollback Protocol — race DB write against 8 second timeout
      const writePromise = firestore().collection('users').doc(uid).set(profileData);
      const timeoutPromise = new Promise((_, reject) =>
        setTimeout(() => reject(new Error('TIMEOUT')), 8000)
      );

      try {
        await Promise.race([writePromise, timeoutPromise]);
        setName('');
        setEmail('');
        setPassword('');
        setAgreedToPrivacy(false);
        setIsLoading(false);
        onSignupSuccess();
      } catch (dbError: any) {
        // DB failed — delete Auth user to prevent ghost accounts
        console.error("Database build failed, executing rollback...", dbError);
        await userCredential.user.delete();
        throw new Error("Network timeout: Failed to build user profile. Please check your connection and try again.");
      }

    } catch (error: any) {
      setIsLoading(false);
      if (error.message.includes("Network timeout")) {
        Alert.alert("Connection Error", error.message);
      } else if (error.code === 'auth/email-already-in-use') {
        Alert.alert("Account Exists", "That email is already registered. Please log in.");
      } else if (error.code === 'auth/weak-password') {
        Alert.alert("Weak Password", "Password should be at least 6 characters.");
      } else {
        Alert.alert("Error", error.message);
      }
    }
  };

  // Google Sign-In / Sign-Up
  const handleGoogleSignup = async () => {
    if (!agreedToPrivacy) {
      Alert.alert("Terms", "Please accept the privacy policy before signing up with Google.");
      return;
    }

    setIsGoogleLoading(true);
    try {
      // Check Google Play Services
      await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });

      // Sign in with Google
      const signInResult = await GoogleSignin.signIn();
      const idToken = signInResult.data?.idToken || (signInResult as any).idToken;

      if (!idToken) {
        throw new Error('No ID token returned from Google Sign-In');
      }

      // Create Firebase credential from Google token
      const googleCredential = auth.GoogleAuthProvider.credential(idToken);
      const userCredential = await auth().signInWithCredential(googleCredential);

      const uid = userCredential.user.uid;
      const googleUser = userCredential.user;

      // Check if user already exists in Firestore
      const userDoc = await firestore().collection('users').doc(uid).get();

      if (!userDoc.exists) {
        // New user — create Firestore profile
        const profileData = {
          name: googleUser.displayName || 'Commander',
          email: googleUser.email || '',
          rank: 'Novice',
          createdAt: Date.now(),
          privacy_agreed: true,
        };

        const writePromise = firestore().collection('users').doc(uid).set(profileData);
        const timeoutPromise = new Promise((_, reject) =>
          setTimeout(() => reject(new Error('TIMEOUT')), 8000)
        );

        try {
          await Promise.race([writePromise, timeoutPromise]);
        } catch (dbError: any) {
          console.error("Database build failed for Google user, rollback...", dbError);
          await userCredential.user.delete();
          throw new Error("Network timeout: Failed to build user profile. Please try again.");
        }
      }

      setIsGoogleLoading(false);
      onSignupSuccess();

    } catch (error: any) {
      setIsGoogleLoading(false);

      if (error.code === statusCodes.SIGN_IN_CANCELLED) {
        return;
      } else if (error.code === statusCodes.IN_PROGRESS) {
        Alert.alert("In Progress", "Google Sign-In is already in progress.");
      } else if (error.code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE) {
        Alert.alert("Not Available", "Google Play Services is not available on this device.");
      } else {
        Alert.alert("Google Sign-Up Failed", error.message || "An error occurred. Please try again.");
      }
    }
  };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={THEME.bg} />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <TouchableOpacity onPress={onNavigateLogin} style={styles.backButton}>
            <Icon name="arrow-left" size={28} color="#FFF" />
          </TouchableOpacity>

          <View style={styles.miniLogo}>
            <Icon name="bullseye-arrow" size={30} color="#FFF" />
          </View>

          <TouchableOpacity onPress={onNavigateManual}>
            <Icon name="information-outline" size={26} color={THEME.textSub} />
          </TouchableOpacity>
        </View>

        <View style={styles.titleSection}>
          <Text style={styles.headerTitle}>Join AdaptiStudy</Text>
          <Text style={styles.headerSubtitle}>Start your journey to precision focus.</Text>
        </View>

        <View style={styles.formCard}>

          <Text style={styles.inputLabel}>FULL NAME</Text>
          <View style={styles.inputWrapper}>
            <Icon name="account-outline" size={20} color="rgba(255,255,255,0.4)" style={styles.inputIcon} />
            <TextInput
              style={styles.input}
              placeholder="How should we address you?"
              placeholderTextColor="rgba(255,255,255,0.25)"
              value={name}
              onChangeText={(txt) => { setName(txt); onUpdateTempData({ ...savedData, name: txt }); }}
            />
          </View>

          <Text style={styles.inputLabel}>EMAIL ADDRESS</Text>
          <View style={styles.inputWrapper}>
            <Icon name="email-outline" size={20} color="rgba(255,255,255,0.4)" style={styles.inputIcon} />
            <TextInput
              style={styles.input}
              placeholder="you@example.com"
              placeholderTextColor="rgba(255,255,255,0.25)"
              keyboardType="email-address"
              autoCapitalize="none"
              value={email}
              onChangeText={(txt) => { setEmail(txt); onUpdateTempData({ ...savedData, email: txt }); }}
            />
          </View>

          <Text style={styles.inputLabel}>PASSWORD</Text>
          <View style={styles.inputWrapper}>
            <Icon name="lock-outline" size={20} color="rgba(255,255,255,0.4)" style={styles.inputIcon} />
            <TextInput
              style={styles.input}
              placeholder="Choose a strong password"
              placeholderTextColor="rgba(255,255,255,0.25)"
              secureTextEntry={!showPassword}
              value={password}
              onChangeText={(txt) => { setPassword(txt); onUpdateTempData({ ...savedData, password: txt }); }}
            />
            <TouchableOpacity onPress={() => setShowPassword(!showPassword)}>
              <Icon name={showPassword ? "eye-off" : "eye"} size={20} color="rgba(255,255,255,0.3)" />
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            style={styles.privacyRow}
            onPress={() => setAgreedToPrivacy(!agreedToPrivacy)}
          >
            <View style={[styles.checkbox, agreedToPrivacy && styles.checkboxActive]}>
              {agreedToPrivacy && <Icon name="check" size={16} color="#FFF" />}
            </View>
            <Text style={styles.privacyText}>
              I agree to allow the AI to analyze my study habits for better results.
            </Text>
          </TouchableOpacity>

          {/* EMAIL SIGNUP BUTTON */}
          <TouchableOpacity
            style={[styles.signupButton, !agreedToPrivacy && styles.signupButtonDisabled]}
            onPress={handleSignup}
            disabled={isLoading || isGoogleLoading || !agreedToPrivacy}
          >
            {isLoading ? (
              <ActivityIndicator color="#FFF" />
            ) : (
              <Text style={styles.signupButtonText}>CREATE ACCOUNT</Text>
            )}
          </TouchableOpacity>

          {/* DIVIDER */}
          <View style={styles.dividerRow}>
            <View style={styles.line} />
            <Text style={styles.dividerText}>OR CONTINUE WITH</Text>
            <View style={styles.line} />
          </View>

          {/* GOOGLE SIGNUP BUTTON */}
          <TouchableOpacity
            style={[styles.googleButton, !agreedToPrivacy && styles.signupButtonDisabled]}
            onPress={handleGoogleSignup}
            disabled={isLoading || isGoogleLoading || !agreedToPrivacy}
          >
            {isGoogleLoading ? (
              <ActivityIndicator size="small" color="#FFF" />
            ) : (
              <>
                <Icon name="google" size={22} color="#FFF" />
                <Text style={styles.googleText}>Continue with Google</Text>
              </>
            )}
          </TouchableOpacity>

          <Text style={styles.noteText}>
            * Accept privacy policy above to enable Google Sign-Up
          </Text>

        </View>

        {/* FOOTER */}
        <View style={styles.footer}>
          <Text style={styles.footerText}>Already have an account? </Text>
          <TouchableOpacity onPress={onNavigateLogin}>
            <Text style={styles.linkText}>Sign In</Text>
          </TouchableOpacity>
        </View>

      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: THEME.bg },
  scrollContent: { paddingBottom: 40 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 60,
    marginBottom: 20
  },
  backButton: { width: 44, height: 44, justifyContent: 'center' },
  miniLogo: {
    width: 50, height: 50, borderRadius: 25,
    backgroundColor: THEME.accent,
    justifyContent: 'center', alignItems: 'center',
    shadowColor: THEME.accent, shadowOpacity: 0.5,
    shadowRadius: 10, elevation: 5
  },
  titleSection: { paddingHorizontal: 25, marginBottom: 30 },
  headerTitle: { color: '#FFF', fontSize: 28, fontWeight: 'bold' },
  headerSubtitle: { color: THEME.textSub, fontSize: 14, marginTop: 5 },

  formCard: { marginHorizontal: 25 },
  inputLabel: {
    color: THEME.textSub, fontSize: 11, fontWeight: 'bold',
    marginBottom: 8, letterSpacing: 1, opacity: 0.6
  },
  inputWrapper: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: THEME.glass, borderRadius: 16,
    paddingHorizontal: 15, height: 56, marginBottom: 20,
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)'
  },
  inputIcon: { marginRight: 10 },
  input: { flex: 1, color: '#FFF', fontSize: 15 },

  privacyRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 30, marginTop: 10 },
  checkbox: {
    width: 24, height: 24, borderRadius: 6, borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.2)', marginRight: 12,
    justifyContent: 'center', alignItems: 'center'
  },
  checkboxActive: { backgroundColor: THEME.accent, borderColor: THEME.accent },
  privacyText: { color: THEME.textSub, fontSize: 12, flex: 1, lineHeight: 18 },

  signupButton: {
    backgroundColor: THEME.accent, height: 56, borderRadius: 16,
    justifyContent: 'center', alignItems: 'center',
    shadowColor: THEME.accent, shadowOpacity: 0.3,
    shadowRadius: 10, elevation: 5
  },
  signupButtonDisabled: { backgroundColor: '#2a2d35', opacity: 0.5 },
  signupButtonText: { color: '#FFF', fontSize: 16, fontWeight: 'bold', letterSpacing: 1 },

  dividerRow: { flexDirection: 'row', alignItems: 'center', marginVertical: 24 },
  line: { flex: 1, height: 1, backgroundColor: 'rgba(255,255,255,0.1)' },
  dividerText: {
    color: 'rgba(255,255,255,0.3)', fontSize: 10,
    marginHorizontal: 10, letterSpacing: 1
  },

  googleButton: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    backgroundColor: THEME.glass, height: 52, borderRadius: 14,
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.15)',
    gap: 10,
  },
  googleText: { color: '#FFF', fontSize: 15, fontWeight: '600' },

  noteText: {
    color: 'rgba(255,255,255,0.25)', fontSize: 11,
    textAlign: 'center', marginTop: 10
  },

  footer: { flexDirection: 'row', justifyContent: 'center', marginTop: 32 },
  footerText: { color: THEME.textSub, fontSize: 14 },
  linkText: { color: '#FFF', fontSize: 14, fontWeight: 'bold', textDecorationLine: 'underline' },
});

export default Signup;