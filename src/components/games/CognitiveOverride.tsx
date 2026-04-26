import React, { useState, useEffect, useRef } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Animated, Dimensions, Vibration } from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';

const { width } = Dimensions.get('window');

// Match your app's theme
const THEME = {
  bg: '#16202b',
  accent: '#720f32',
  cardBg: '#1c252e',
  glassBorder: 'rgba(255, 255, 255, 0.1)',
  textSub: '#d1d1d6',
};

// Game Colors
const COLORS = [
  { label: 'RED', hex: '#FF6B6B' },
  { label: 'BLUE', hex: '#60A5FA' },
  { label: 'GREEN', hex: '#4ADE80' },
  { label: 'YELLOW', hex: '#FFD93D' },
];

interface Props {
  onClose: () => void;
}

const CognitiveOverride = ({ onClose }: Props) => {
  const [gameState, setGameState] = useState<'START' | 'PLAYING' | 'END'>('START');
  const [score, setScore] = useState(0);
  const [timeLeft, setTimeLeft] = useState(30);

  const [currentText, setCurrentText] = useState(COLORS[0]);
  const [currentColor, setCurrentColor] = useState(COLORS[1]);
  const [options, setOptions] = useState(COLORS);

  const shakeAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (gameState === 'PLAYING' && timeLeft > 0) {
      timer = setInterval(() => setTimeLeft((prev) => prev - 1), 1000);
    } else if (timeLeft === 0 && gameState === 'PLAYING') {
      setGameState('END');
      Vibration.vibrate(400);
    }
    return () => clearInterval(timer);
  }, [gameState, timeLeft]);

  const generateRound = () => {
    const randomText = COLORS[Math.floor(Math.random() * COLORS.length)];
    let randomColor = COLORS[Math.floor(Math.random() * COLORS.length)];
    
    // Ensure the text and color are usually different to trick the brain
    if (Math.random() > 0.2) {
        while (randomColor.hex === randomText.hex) {
            randomColor = COLORS[Math.floor(Math.random() * COLORS.length)];
        }
    }

    // Shuffle options
    const shuffled = [...COLORS].sort(() => Math.random() - 0.5);
    
    setCurrentText(randomText);
    setCurrentColor(randomColor);
    setOptions(shuffled);
  };

  const startGame = () => {
    setScore(0);
    setTimeLeft(30);
    setGameState('PLAYING');
    generateRound();
  };

  const handleTap = (selectedHex: string) => {
    if (selectedHex === currentColor.hex) {
      // Correct! Tap the COLOR of the text, not the word.
      setScore((prev) => prev + 1);
      generateRound();
    } else {
      // Wrong!
      Vibration.vibrate(50);
      Animated.sequence([
        Animated.timing(shakeAnim, { toValue: 10, duration: 50, useNativeDriver: true }),
        Animated.timing(shakeAnim, { toValue: -10, duration: 50, useNativeDriver: true }),
        Animated.timing(shakeAnim, { toValue: 10, duration: 50, useNativeDriver: true }),
        Animated.timing(shakeAnim, { toValue: 0, duration: 50, useNativeDriver: true })
      ]).start();
    }
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={onClose} style={styles.iconButton}>
          <Icon name="close" size={24} color="#FFF" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>COGNITIVE OVERRIDE</Text>
        <View style={{ width: 44 }} />
      </View>

      {/* Screens */}
      {gameState === 'START' && (
        <View style={styles.centerContent}>
          <Icon name="brain" size={60} color="#FF6B6B" style={{ marginBottom: 20 }} />
          <Text style={styles.title}>Color vs. Text</Text>
          <Text style={styles.instructions}>
            The brain reads words faster than it processes colors. Break the autopilot. 
            {"\n\n"}Tap the button that matches the <Text style={{color: '#FFF', fontWeight: 'bold'}}>COLOR</Text> of the ink, ignoring what the word actually says.
          </Text>
          <TouchableOpacity style={styles.mainBtn} onPress={startGame}>
            <Text style={styles.mainBtnText}>INITIATE SEQUENCE</Text>
          </TouchableOpacity>
        </View>
      )}

      {gameState === 'PLAYING' && (
        <View style={styles.centerContent}>
          <View style={styles.hud}>
            <Text style={styles.hudText}>Time: <Text style={{color: '#FFF'}}>{timeLeft}s</Text></Text>
            <Text style={styles.hudText}>Score: <Text style={{color: '#FFF'}}>{score}</Text></Text>
          </View>

          <Animated.View style={[styles.wordContainer, { transform: [{ translateX: shakeAnim }] }]}>
            <Text style={[styles.hugeWord, { color: currentColor.hex }]}>
              {currentText.label}
            </Text>
          </Animated.View>

          <View style={styles.grid}>
            {options.map((opt) => (
              <TouchableOpacity
                key={opt.label}
                style={styles.colorBtn}
                onPress={() => handleTap(opt.hex)}
                activeOpacity={0.7}
              >
                <Text style={[styles.colorBtnText, { color: opt.hex }]}>{opt.label}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      )}

      {gameState === 'END' && (
        <View style={styles.centerContent}>
          <Text style={styles.gameOverText}>CALIBRATION COMPLETE</Text>
          <Text style={styles.finalScore}>{score}</Text>
          <Text style={styles.instructions}>Overridden pathways. Your brain is now locked in.</Text>
          <TouchableOpacity style={styles.mainBtn} onPress={startGame}>
            <Text style={styles.mainBtnText}>RETRY</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: THEME.bg },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingTop: 50, paddingBottom: 20 },
  iconButton: { width: 44, height: 44, justifyContent: 'center', alignItems: 'center', backgroundColor: THEME.cardBg, borderRadius: 12, borderWidth: 1, borderColor: THEME.glassBorder },
  headerTitle: { fontSize: 14, fontWeight: 'bold', color: '#FFF', letterSpacing: 2 },
  
  centerContent: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 30 },
  title: { fontSize: 24, fontWeight: 'bold', color: '#FFF', marginBottom: 15 },
  instructions: { color: THEME.textSub, fontSize: 14, textAlign: 'center', lineHeight: 22, marginBottom: 40 },
  
  mainBtn: { backgroundColor: '#FF6B6B', paddingVertical: 16, paddingHorizontal: 40, borderRadius: 16, shadowColor: '#FF6B6B', shadowOpacity: 0.4, shadowRadius: 10, elevation: 5 },
  mainBtnText: { color: '#FFF', fontWeight: 'bold', fontSize: 14, letterSpacing: 1 },

  hud: { flexDirection: 'row', justifyContent: 'space-between', width: '100%', position: 'absolute', top: 20, paddingHorizontal: 20 },
  hudText: { color: THEME.textSub, fontSize: 16, fontWeight: 'bold', letterSpacing: 1 },

  wordContainer: { height: 150, justifyContent: 'center', alignItems: 'center', marginBottom: 40 },
  hugeWord: { fontSize: 65, fontWeight: '900', letterSpacing: 4, textTransform: 'uppercase' },

  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 15 },
  colorBtn: { width: (width - 90) / 2, height: 80, backgroundColor: THEME.cardBg, borderRadius: 20, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: THEME.glassBorder },
  colorBtnText: { fontSize: 18, fontWeight: 'bold', letterSpacing: 1 },

  gameOverText: { color: THEME.textSub, fontSize: 14, fontWeight: 'bold', letterSpacing: 2, marginBottom: 10 },
  finalScore: { fontSize: 80, fontWeight: 'bold', color: '#FFF', marginBottom: 20 },
});

export default CognitiveOverride;