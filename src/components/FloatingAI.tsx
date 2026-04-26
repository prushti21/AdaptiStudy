import React, { useState, useEffect, useRef } from 'react';
import {
  Animated,
  PanResponder,
  StyleSheet,
  TouchableOpacity,
  Dimensions,
  View,
  Text
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import auth from '@react-native-firebase/auth';
import firestore from '@react-native-firebase/firestore';

const { width, height } = Dimensions.get('window');

const THEME = {
  accent: '#720f32',
  warning: '#FFD93D',
  info: '#60A5FA',
  glassBorder: 'rgba(255, 255, 255, 0.2)',
};

const FloatingAI = () => {
  const [level, setLevel] = useState(1);
  const [greetingVisible, setGreetingVisible] = useState(false);

  // Animations
  const pan = useRef(new Animated.ValueXY({ x: width - 80, y: height - 150 })).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const spinAnim = useRef(new Animated.Value(0)).current;
  const opacityAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const user = auth().currentUser;
    if (!user) return;

    // Real-time listener for Level Ups!
    const unsubscribe = firestore()
      .collection('user_stats')
      .doc(user.uid)
      .onSnapshot(doc => {
        if (doc.exists()) {
            const data = doc.data();
            const currentXP = data?.xp || 0;
            const currentLevel = Math.floor(currentXP / 1000) + 1;
            setLevel(currentLevel);
        }
      });

    return () => unsubscribe();
  }, []);

  // Idle Animations
  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 1.1, duration: 1500, useNativeDriver: true }),
        Animated.timing(pulseAnim, { toValue: 1, duration: 1500, useNativeDriver: true })
      ])
    ).start();

    Animated.loop(
      Animated.timing(spinAnim, { toValue: 1, duration: 8000, useNativeDriver: true })
    ).start();
  }, []);

  const spin = spinAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg']
  });

  const panResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: () => {
        pan.setOffset({
            x: (pan.x as any)._value,
            y: (pan.y as any)._value
        });
        pan.setValue({ x: 0, y: 0 });
      },
      onPanResponderMove: Animated.event([null, { dx: pan.x, dy: pan.y }], { useNativeDriver: false }),
      onPanResponderRelease: () => {
        pan.flattenOffset();
      }
    })
  ).current;

  const handlePress = () => {
    setGreetingVisible(true);
    Animated.sequence([
        Animated.timing(opacityAnim, { toValue: 1, duration: 300, useNativeDriver: true }),
        Animated.delay(2500),
        Animated.timing(opacityAnim, { toValue: 0, duration: 500, useNativeDriver: true })
    ]).start(() => setGreetingVisible(false));
  };

  // 🌟 EVOLUTION LOGIC
  // Level 1-4: Basic Orb
  // Level 5-9: Orb with outer spinning ring
  // Level 10+: Glowing core with dual rings and golden aura
  
  const isScholar = level >= 5;
  const isCommander = level >= 10;

  const orbColor = isCommander ? THEME.warning : THEME.accent;
  const iconColor = isCommander ? '#000' : '#FFF';

  return (
    <Animated.View
      style={[styles.container, { transform: [{ translateX: pan.x }, { translateY: pan.y }] }]}
      {...panResponder.panHandlers}
    >
      {greetingVisible && (
        <Animated.View style={[styles.chatBubble, { opacity: opacityAnim }]}>
            <Text style={styles.chatText}>
                {isCommander ? "Awaiting orders, Commander." : isScholar ? "Ready to focus, Scholar." : "I am Adapti, your AI companion."}
            </Text>
        </Animated.View>
      )}

      <TouchableOpacity activeOpacity={0.8} onPress={handlePress} style={styles.touchArea}>
          <Animated.View style={[styles.orbCore, { backgroundColor: orbColor, transform: [{ scale: pulseAnim }] }]}>
              <Icon name="robot-outline" size={24} color={iconColor} />
          </Animated.View>

          {/* Evolution 1: Single Ring */}
          {isScholar && (
              <Animated.View style={[styles.orbRing, { borderColor: orbColor, transform: [{ rotate: spin }] }]} />
          )}

          {/* Evolution 2: Outer Golden Ring */}
          {isCommander && (
              <Animated.View style={[styles.orbOuterRing, { transform: [{ rotate: spinAnim.interpolate({ inputRange: [0, 1], outputRange: ['360deg', '0deg'] }) }] }]} />
          )}
      </TouchableOpacity>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  container: { position: 'absolute', zIndex: 9999, alignItems: 'center' },
  touchArea: { width: 60, height: 60, justifyContent: 'center', alignItems: 'center' },
  
  orbCore: { width: 44, height: 44, borderRadius: 22, justifyContent: 'center', alignItems: 'center', shadowColor: '#000', shadowOpacity: 0.5, shadowRadius: 10, elevation: 10, zIndex: 2 },
  orbRing: { position: 'absolute', width: 56, height: 56, borderRadius: 28, borderWidth: 2, borderStyle: 'dashed', zIndex: 1 },
  orbOuterRing: { position: 'absolute', width: 68, height: 68, borderRadius: 34, borderWidth: 1, borderColor: THEME.warning, opacity: 0.5, zIndex: 0 },

  chatBubble: { position: 'absolute', right: 70, backgroundColor: 'rgba(28, 37, 46, 0.95)', paddingHorizontal: 15, paddingVertical: 10, borderRadius: 15, borderWidth: 1, borderColor: THEME.glassBorder, width: 160 },
  chatText: { color: '#FFF', fontSize: 11, fontWeight: 'bold', textAlign: 'center' }
});

export default FloatingAI;