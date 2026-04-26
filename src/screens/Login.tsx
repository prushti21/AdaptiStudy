import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  StatusBar,
  Alert,
  ActivityIndicator,
  Animated,
  Dimensions,
  Easing,
  Keyboard
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import auth from '@react-native-firebase/auth';
import { GoogleSignin, statusCodes } from '@react-native-google-signin/google-signin';

const { width, height } = Dimensions.get('window');

const THEME = {
  bg: '#16202b',
  accent: '#720f32',
  textMain: '#ffffff',
  textSub: '#d1d1d6',
  glass: 'rgba(255, 255, 255, 0.08)',
};

//  Configure Google Sign-In once
GoogleSignin.configure({
  webClientId: '93778783567-gqp14pqgnqghvv1fdvmk8dja32gme27r.apps.googleusercontent.com',
});

interface Props {
  onLogin: (user: any) => void;
  onNavigateSignup: () => void;
  onNavigateReset: () => void;
}

const Login = ({ onLogin, onNavigateSignup, onNavigateReset }: Props) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);

  // Background Particles Animation
  const particleAnims = useRef([new Animated.Value(0), new Animated.Value(0), new Animated.Value(0)]).current;

  useEffect(() => {
    particleAnims.forEach((anim) => {
      Animated.loop(
        Animated.timing(anim, {
          toValue: 1,
          duration: Math.random() * 3000 + 4000,
          easing: Easing.linear,
          useNativeDriver: true,
        })
      ).start();
    });
  }, []);

  const isValidEmail = (email: string) => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  };

  //  Standard Email/Password Login
  const handleLogin = async () => {
    Keyboard.dismiss();
    const safeEmail = email.trim();

    if (!safeEmail || !password) {
      Alert.alert("Authentication Error", "Commander, both credentials are required to access the system.");
      return;
    }

    if (!isValidEmail(safeEmail)) {
      Alert.alert("Invalid Syntax", "Please enter a valid email address sequence.");
      return;
    }

    setIsLoading(true);
    try {
      const userCredential = await auth().signInWithEmailAndPassword(safeEmail, password);
      setIsLoading(false);
      onLogin(userCredential.user);
    } catch (error: any) {
      setIsLoading(false);
      let msg = "System Access Denied.";
      if (error.code === 'auth/user-not-found' || error.code === 'auth/invalid-credential') msg = "No record found for this identifier.";
      if (error.code === 'auth/wrong-password') msg = "Incorrect security passcode.";
      if (error.code === 'auth/too-many-requests') msg = "Too many failed attempts. Security lockout active. Try again later.";
      Alert.alert("Login Failed", msg);
    }
  };

  // REAL Google Sign-In
  const handleGoogleSignIn = async () => {
    setIsGoogleLoading(true);
    try {
      // Check if Google Play Services are available (Android)
      await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });

      // Sign in with Google
      const signInResult = await GoogleSignin.signIn();

      // Get the ID token
      const idToken = signInResult.data?.idToken || (signInResult as any).idToken;

      if (!idToken) {
        throw new Error('No ID token returned from Google Sign-In');
      }

      // Create Firebase credential from Google token
      const googleCredential = auth.GoogleAuthProvider.credential(idToken);

      // Sign into Firebase with the Google credential
      const userCredential = await auth().signInWithCredential(googleCredential);

      setIsGoogleLoading(false);
      onLogin(userCredential.user);

    } catch (error: any) {
      setIsGoogleLoading(false);

      if (error.code === statusCodes.SIGN_IN_CANCELLED) {
        // User cancelled — do nothing
        return;
      } else if (error.code === statusCodes.IN_PROGRESS) {
        Alert.alert("Sign-In In Progress", "Google Sign-In is already in progress.");
      } else if (error.code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE) {
        Alert.alert("Not Available", "Google Play Services is not available on this device.");
      } else {
        console.error("Google Sign-In Error:", error);
        Alert.alert("Google Sign-In Failed", error.message || "An error occurred. Please try again.");
      }
    }
  };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={THEME.bg} />

      {/*  BACKGROUND PARTICLES */}
      {particleAnims.map((anim, i) => (
        <Animated.View
          key={i}
          style={[
            styles.particle,
            {
              left: Math.random() * width,
              top: Math.random() * height,
              opacity: anim.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, 0.2, 0] }),
              transform: [{ translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [0, -100] }) }],
            },
          ]}
        />
      ))}

      <View style={styles.overlay}>
        {/* LOGO AREA */}
        <View style={styles.logoContainer}>
          <View style={styles.logoCircle}>
            <Icon name="bullseye-arrow" size={40} color="#FFF" />
          </View>
          <Text style={styles.title}>WELCOME BACK</Text>
          <Text style={styles.subtitle}>Sign in to resume your focus.</Text>
        </View>

        {/* INPUTS */}
        <View style={styles.formContainer}>
          <View style={styles.inputWrapper}>
            <Icon name="email-outline" size={20} color={THEME.textSub} style={styles.inputIcon} />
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

          <View style={styles.inputWrapper}>
            <Icon name="lock-outline" size={20} color={THEME.textSub} style={styles.inputIcon} />
            <TextInput
              style={styles.input}
              placeholder="Password"
              placeholderTextColor="rgba(255,255,255,0.3)"
              value={password}
              onChangeText={setPassword}
              secureTextEntry={!showPassword}
              autoCapitalize="none"
            />
            <TouchableOpacity onPress={() => setShowPassword(!showPassword)}>
              <Icon name={showPassword ? "eye-off" : "eye"} size={20} color="rgba(255,255,255,0.3)" />
            </TouchableOpacity>
          </View>

          <TouchableOpacity onPress={onNavigateReset} style={{ alignSelf: 'flex-end' }}>
            <Text style={styles.forgotText}>Forgot Password?</Text>
          </TouchableOpacity>

          {/* EMAIL LOGIN BUTTON */}
          <TouchableOpacity style={styles.loginButton} onPress={handleLogin} disabled={isLoading || isGoogleLoading}>
            {isLoading ? <ActivityIndicator color="#FFF" /> : <Text style={styles.loginButtonText}>SIGN IN</Text>}
          </TouchableOpacity>

          {/* DIVIDER */}
          <View style={styles.dividerRow}>
            <View style={styles.line} />
            <Text style={styles.dividerText}>OR CONTINUE WITH</Text>
            <View style={styles.line} />
          </View>

          {/* SOCIAL BUTTONS — Google only, full width */}
          <TouchableOpacity
            style={styles.googleButton}
            onPress={handleGoogleSignIn}
            disabled={isLoading || isGoogleLoading}
          >
            {isGoogleLoading ? (
              <ActivityIndicator size="small" color="#FFF" />
            ) : (
              <>
                <Icon name="google" size={24} color="#FFF" />
                <Text style={styles.socialText}>Continue with Google</Text>
              </>
            )}
          </TouchableOpacity>
        </View>

        {/* FOOTER */}
        <View style={styles.footer}>
          <Text style={styles.footerText}>New here? </Text>
          <TouchableOpacity onPress={onNavigateSignup}>
            <Text style={styles.linkText}>Create Account</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: THEME.bg },
  particle: { position: 'absolute', width: 4, height: 4, borderRadius: 2, backgroundColor: '#FFF' },
  overlay: { flex: 1, padding: 30, justifyContent: 'center' },
  logoContainer: { alignItems: 'center', marginBottom: 40 },
  logoCircle: {
    width: 80, height: 80, borderRadius: 40, backgroundColor: THEME.accent,
    justifyContent: 'center', alignItems: 'center', marginBottom: 20,
    shadowColor: THEME.accent, shadowOpacity: 0.5, shadowRadius: 15, elevation: 10,
  },
  title: { fontSize: 24, fontWeight: 'bold', color: THEME.textMain, letterSpacing: 1.5 },
  subtitle: { fontSize: 14, color: THEME.textSub, marginTop: 5 },
  formContainer: { width: '100%' },
  inputWrapper: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: THEME.glass,
    borderRadius: 16, paddingHorizontal: 15, height: 56, marginBottom: 16,
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)',
  },
  inputIcon: { marginRight: 10 },
  input: { flex: 1, color: '#FFF', fontSize: 16 },
  forgotText: { color: THEME.textSub, fontSize: 13 },
  loginButton: {
    marginTop: 24, backgroundColor: THEME.accent, height: 56, borderRadius: 16,
    justifyContent: 'center', alignItems: 'center',
    shadowColor: THEME.accent, shadowOpacity: 0.4, shadowRadius: 8, elevation: 6,
  },
  loginButtonText: { color: '#FFF', fontSize: 16, fontWeight: 'bold', letterSpacing: 1 },
  dividerRow: { flexDirection: 'row', alignItems: 'center', marginVertical: 30 },
  line: { flex: 1, height: 1, backgroundColor: 'rgba(255,255,255,0.1)' },
  dividerText: { color: 'rgba(255,255,255,0.3)', fontSize: 10, marginHorizontal: 10, letterSpacing: 1 },
  googleButton: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    backgroundColor: THEME.glass, width: '100%', height: 50, borderRadius: 12,
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)',
  },
  socialText: { color: '#FFF', marginLeft: 10, fontWeight: '600' },
  footer: { flexDirection: 'row', justifyContent: 'center', marginTop: 40 },
  footerText: { color: THEME.textSub, fontSize: 14 },
  linkText: { color: '#FFF', fontSize: 14, fontWeight: 'bold', textDecorationLine: 'underline' },
});

export default Login;