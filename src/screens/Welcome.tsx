import React, { useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  StatusBar,
  Animated,
  Easing,
  Dimensions,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';

//  THEME CONSTANTS (Midnight Dessert)
const THEME = {
  bg: '#16202b',       // Main Background
  accent: '#720f32',   // Berry Wine
  textMain: '#ffffff', 
  textSub: '#d1d1d6',  
};

const { width, height } = Dimensions.get('window');

// PARTICLE CONFIGURATION
const PARTICLE_COUNT = 15;
const PARTICLES = Array.from({ length: PARTICLE_COUNT }).map((_, i) => ({
  id: i,
  // Random start positions
  initialX: Math.random() * width,
  initialY: Math.random() * height,
  size: Math.random() * 6 + 2, // Size between 2 and 8
  opacity: Math.random() * 0.3 + 0.1, // Low opacity (0.1 to 0.4)
  duration: Math.random() * 3000 + 4000, // Random speed
  color: Math.random() > 0.8 ? THEME.accent : '#FFF', // Mostly white, some red
}));

interface Props {
  onStart: () => void;
}

const Welcome = ({ onStart }: Props) => {
  // Main Animations
  const floatAnim = useRef(new Animated.Value(0)).current; 
  const spinAnim = useRef(new Animated.Value(0)).current;  
  const fadeAnim = useRef(new Animated.Value(0)).current;  
  const slideAnim = useRef(new Animated.Value(30)).current; 
  const scaleAnim = useRef(new Animated.Value(1)).current; 
  const textScaleAnim = useRef(new Animated.Value(1)).current; 

  // Particle Animations
  const particleAnims = useRef(PARTICLES.map(() => new Animated.Value(0))).current;

  useEffect(() => {
    // 1. MAIN ENTRANCE
    Animated.parallel([
      Animated.timing(fadeAnim, { toValue: 1, duration: 1500, useNativeDriver: true }),
      Animated.timing(slideAnim, { toValue: 0, duration: 1500, easing: Easing.out(Easing.exp), useNativeDriver: true })
    ]).start();

    // 2. LOGO LOOPS
    Animated.loop(
      Animated.sequence([
        Animated.timing(floatAnim, { toValue: 1.1, duration: 2000, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
        Animated.timing(floatAnim, { toValue: 1, duration: 2000, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
      ])
    ).start();

    Animated.loop(
        Animated.timing(spinAnim, { toValue: 1, duration: 8000, easing: Easing.linear, useNativeDriver: true })
    ).start();

    // 3. TEXT BREATHING
    Animated.loop(
      Animated.sequence([
        Animated.timing(textScaleAnim, { toValue: 1.05, duration: 2000, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
        Animated.timing(textScaleAnim, { toValue: 1, duration: 2000, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
      ])
    ).start();

    // 4. BUTTON PULSE
    Animated.loop(
      Animated.sequence([
        Animated.timing(scaleAnim, { toValue: 1.02, duration: 1000, useNativeDriver: true }),
        Animated.timing(scaleAnim, { toValue: 1, duration: 1000, useNativeDriver: true }),
      ])
    ).start();

    //  5. PARTICLE ANIMATION LOOP
    particleAnims.forEach((anim, i) => {
      Animated.loop(
        Animated.sequence([
          Animated.timing(anim, {
            toValue: 1, 
            duration: PARTICLES[i].duration,
            easing: Easing.linear,
            useNativeDriver: true, 
          }),
          Animated.timing(anim, {
            toValue: 0, 
            duration: 0, // Reset instantly
            useNativeDriver: true,
          })
        ])
      ).start();
    });

  }, []);

  const spin = spinAnim.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });
  const reverseSpin = spinAnim.interpolate({ inputRange: [0, 1], outputRange: ['360deg', '0deg'] });

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#16202b" translucent={false} />
      
      {/* BACKGROUND PARTICLES LAYER */}
      <View style={StyleSheet.absoluteFill}>
        {PARTICLES.map((p, i) => {
          const translateY = particleAnims[i].interpolate({
            inputRange: [0, 1],
            outputRange: [0, -100] // Move UP by 100 pixels
          });
          const opacity = particleAnims[i].interpolate({
            inputRange: [0, 0.5, 1],
            outputRange: [0, p.opacity, 0] // Fade in then out
          });

          return (
            <Animated.View
              key={p.id}
              style={{
                position: 'absolute',
                left: p.initialX,
                top: p.initialY,
                width: p.size,
                height: p.size,
                borderRadius: p.size / 2,
                backgroundColor: p.color,
                opacity: opacity,
                transform: [{ translateY }],
              }}
            />
          );
        })}
      </View>

      {/* FOREGROUND CONTENT */}
      <View style={styles.overlay}>
        
        {/* LOGO */}
        <View style={styles.iconContainer}>
            <Animated.View style={[styles.ringOuter, { transform: [{ rotate: spin }] }]} />
            <Animated.View style={[styles.ringInner, { transform: [{ rotate: reverseSpin }] }]} />
            <Animated.View style={[styles.coreGlow, { transform: [{ scale: floatAnim }] }]}>
               <Icon name="bullseye-arrow" size={50} color="#FFF" />
            </Animated.View>
        </View>

        {/* TEXT */}
        <Animated.View style={[styles.textContainer, { opacity: fadeAnim, transform: [{ translateY: slideAnim }] }]}>
          <Animated.Text style={[styles.appName, { transform: [{ scale: textScaleAnim }] }]}>
            AdaptiStudy
          </Animated.Text>
          <View style={styles.divider} />
          <Text style={styles.quote}>"Precision in every session"</Text>
        </Animated.View>

        {/* BUTTON */}
        <View style={styles.bottomContainer}>
          <TouchableOpacity onPress={onStart} activeOpacity={0.8}>
            <Animated.View style={[styles.button, { transform: [{ scale: scaleAnim }] }]}>
              <Text style={styles.buttonText}>START SESSION</Text>
              <Icon name="arrow-right" size={20} color="#FFF" />
            </Animated.View>
          </TouchableOpacity>
        </View>

      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { 
    flex: 1, 
    backgroundColor: '#16202b', 
  },
  overlay: { 
    flex: 1, 
    justifyContent: 'space-between',
    paddingVertical: 80,
    alignItems: 'center',
    zIndex: 10, // Ensure content sits ON TOP of particles
  },
  
  // ... (STYLES REMAIN THE SAME AS BEFORE) ...
  iconContainer: {
    width: 200, height: 200, justifyContent: 'center', alignItems: 'center', marginTop: 40,
  },
  ringOuter: {
    position: 'absolute', width: 160, height: 160, borderRadius: 80, borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.1)', borderTopColor: '#720f32', borderRightColor: 'transparent',
  },
  ringInner: {
    position: 'absolute', width: 120, height: 120, borderRadius: 60, borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.1)', borderBottomColor: '#FFF', borderLeftColor: 'transparent',
  },
  coreGlow: {
    width: 70, height: 70, borderRadius: 35, backgroundColor: '#720f32',
    justifyContent: 'center', alignItems: 'center',
    shadowColor: '#720f32', shadowOffset: { width: 0, height: 0 }, shadowOpacity: 0.8, shadowRadius: 25, elevation: 15,
    borderWidth: 2, borderColor: 'rgba(255,255,255,0.3)',
  },
  textContainer: { alignItems: 'center', marginBottom: 60, paddingHorizontal: 20 },
  appName: {
    fontSize: 40, color: '#ffffff', letterSpacing: 1, fontWeight: '700',
    textShadowColor: 'rgba(255,255,255,0.3)', textShadowOffset: { width: 0, height: 0 }, textShadowRadius: 15,
  },
  divider: { width: 40, height: 3, backgroundColor: '#720f32', borderRadius: 2, marginVertical: 20 },
  quote: { fontSize: 16, color: '#d1d1d6', textAlign: 'center', fontWeight: '400', letterSpacing: 0.5, fontStyle: 'italic' },
  bottomContainer: { width: '100%', paddingHorizontal: 40, paddingBottom: 20 },
  button: {
    width: '100%', height: 60, backgroundColor: '#720f32', borderRadius: 16,
    flexDirection: 'row', justifyContent: 'center', alignItems: 'center',
    shadowColor: '#720f32', shadowOpacity: 0.4, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 8,
  },
  buttonText: { fontSize: 16, fontWeight: 'bold', color: '#FFF', marginRight: 8, letterSpacing: 1.5 },
});

export default Welcome;