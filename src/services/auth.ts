// src/services/auth.ts
import auth, { FirebaseAuthTypes } from '@react-native-firebase/auth';
import firestore from '@react-native-firebase/firestore';

// Define the return type to make TypeScript happy
interface AuthResponse {
  user: FirebaseAuthTypes.User | null;
  error: string | null;
}

// 1. Sign Up Function
export const signUp = async (
  email: string, 
  password: string, 
  additionalData: any
): Promise<AuthResponse> => {
  try {
    // A. Create the User in Authentication
    const userCredential = await auth().createUserWithEmailAndPassword(email, password);
    const user = userCredential.user;

    // B. Save Name & Security Qs to Firestore Database
    await firestore().collection('users').doc(user.uid).set({
      email: email,
      name: additionalData.name,
      securityQuestion: additionalData.securityQuestion,
      securityAnswer: additionalData.securityAnswer,
      createdAt: firestore.FieldValue.serverTimestamp(),
      role: 'commander', 
    });

    return { user: user, error: null };
  } catch (error: any) {
    // We cast error as 'any' to access the .message property safely
    return { user: null, error: error.message || 'An unknown error occurred' };
  }
};

// 2. Sign In Function
export const signIn = async (
  email: string, 
  password: string
): Promise<AuthResponse> => {
  try {
    const userCredential = await auth().signInWithEmailAndPassword(email, password);
    return { user: userCredential.user, error: null };
  } catch (error: any) {
    return { user: null, error: error.message || 'An unknown error occurred' };
  }
};

// 3. Sign Out Function
export const logout = async (): Promise<void> => {
  try {
    await auth().signOut();
  } catch (error: any) {
    console.error(error);
  }
};