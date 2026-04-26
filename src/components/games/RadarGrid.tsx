import React, { useState, useEffect, useRef } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Dimensions, Vibration, Animated } from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';

const { width } = Dimensions.get('window');

// Match your app's theme
const THEME = {
  bg: '#16202b',
  info: '#60A5FA', // Blue theme for Radar Grid
  cardBg: '#1c252e',
  glassBorder: 'rgba(255, 255, 255, 0.1)',
  textSub: '#d1d1d6',
  error: '#FF6B6B',
};

interface Props {
  onClose: () => void;
}

const RadarGrid = ({ onClose }: Props) => {
  const [gameState, setGameState] = useState<'START' | 'PLAYING' | 'END'>('START');
  const [grid, setGrid] = useState<number[]>([]);
  const [nextNumber, setNextNumber] = useState(1);
  
  // Stopwatch states
  const [startTime, setStartTime] = useState<number>(0);
  const [elapsedTime, setElapsedTime] = useState<string>("0.0");
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  const shakeAnim = useRef(new Animated.Value(0)).current;

  const generateGrid = () => {
    const numbers = Array.from({ length: 25 }, (_, i) => i + 1);
    // Shuffle array
    for (let i = numbers.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [numbers[i], numbers[j]] = [numbers[j], numbers[i]];
    }
    setGrid(numbers);
  };

  const startGame = () => {
    generateGrid();
    setNextNumber(1);
    setGameState('PLAYING');
    setStartTime(Date.now());
    
    timerRef.current = setInterval(() => {
      const now = Date.now();
      const diff = (now - startTime) / 1000;
      setElapsedTime(diff.toFixed(1));
    }, 100);
  };

  useEffect(() => {
    // Sync the timer to the actual start time once it is set
    if (gameState === 'PLAYING' && startTime > 0) {
      if (timerRef.current) clearInterval(timerRef.current);
      timerRef.current = setInterval(() => {
        const now = Date.now();
        const diff = (now - startTime) / 1000;
        setElapsedTime(diff.toFixed(1));
      }, 100);
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [gameState, startTime]);

  const handleTap = (num: number) => {
    if (num === nextNumber) {
      // Correct tap
      if (num === 25) {
        // Game Won
        if (timerRef.current) clearInterval(timerRef.current);
        setGameState('END');
        Vibration.vibrate([0, 50, 100, 50]); // Success vibration
      } else {
        setNextNumber(num + 1);
      }
    } else if (num > nextNumber) {
      // Wrong tap
      Vibration.vibrate(50);
      Animated.sequence([
        Animated.timing(shakeAnim, { toValue: 8, duration: 50, useNativeDriver: true }),
        Animated.timing(shakeAnim, { toValue: -8, duration: 50, useNativeDriver: true }),
        Animated.timing(shakeAnim, { toValue: 8, duration: 50, useNativeDriver: true }),
        Animated.timing(shakeAnim, { toValue: 0, duration: 50, useNativeDriver: true })
      ]).start();
    }
  };

  // Calculate cell size based on screen width so it fits perfectly (5x5 grid)
  const margin = 5;
  const cellSize = (width - 60 - (margin * 10)) / 5; 

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={onClose} style={styles.iconButton}>
          <Icon name="close" size={24} color="#FFF" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>RADAR GRID</Text>
        <View style={{ width: 44 }} />
      </View>

      {/* START SCREEN */}
      {gameState === 'START' && (
        <View style={styles.centerContent}>
          <Icon name="radar" size={60} color={THEME.info} style={{ marginBottom: 20 }} />
          <Text style={styles.title}>Visual Scanning</Text>
          <Text style={styles.instructions}>
            Expand your peripheral vision. Keep your eyes in the center of the grid and find the numbers using your peripherals.
            {"\n\n"}Tap the numbers in order from <Text style={{color: '#FFF', fontWeight: 'bold'}}>1 to 25</Text> as fast as possible.
          </Text>
          <TouchableOpacity style={styles.mainBtn} onPress={startGame}>
            <Text style={styles.mainBtnText}>BEGIN SCAN</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* PLAYING SCREEN */}
      {gameState === 'PLAYING' && (
        <View style={styles.gameContent}>
          <View style={styles.hud}>
            <Text style={styles.hudText}>Next Target: <Text style={{color: THEME.info, fontSize: 24}}>{nextNumber}</Text></Text>
            <Text style={styles.hudText}>{elapsedTime}s</Text>
          </View>

          <Animated.View style={[styles.gridContainer, { transform: [{ translateX: shakeAnim }] }]}>
            {grid.map((num, index) => {
              const isFound = num < nextNumber;
              return (
                <TouchableOpacity
                  key={index}
                  style={[
                    styles.cell,
                    { width: cellSize, height: cellSize, margin: margin },
                    isFound ? styles.cellFound : styles.cellActive
                  ]}
                  onPress={() => handleTap(num)}
                  activeOpacity={0.6}
                  disabled={isFound}
                >
                  <Text style={[styles.cellText, isFound && styles.cellTextFound]}>
                    {num}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </Animated.View>
        </View>
      )}

      {/* END SCREEN */}
      {gameState === 'END' && (
        <View style={styles.centerContent}>
          <Text style={styles.gameOverText}>SCAN COMPLETE</Text>
          <Text style={styles.finalScore}>{elapsedTime}s</Text>
          <Text style={styles.instructions}>Excellent reflex tracking. Your visual cortex is primed.</Text>
          <TouchableOpacity style={styles.mainBtn} onPress={startGame}>
            <Text style={styles.mainBtnText}>CALIBRATE AGAIN</Text>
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
  
  mainBtn: { backgroundColor: THEME.info, paddingVertical: 16, paddingHorizontal: 40, borderRadius: 16, shadowColor: THEME.info, shadowOpacity: 0.4, shadowRadius: 10, elevation: 5 },
  mainBtnText: { color: '#FFF', fontWeight: 'bold', fontSize: 14, letterSpacing: 1 },

  gameContent: { flex: 1, alignItems: 'center', paddingTop: 20, paddingHorizontal: 20 },
  hud: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', width: '100%', marginBottom: 40, paddingHorizontal: 10 },
  hudText: { color: '#FFF', fontSize: 18, fontWeight: 'bold', letterSpacing: 1 },

  gridContainer: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', alignContent: 'center' },
  cell: { justifyContent: 'center', alignItems: 'center', borderRadius: 12, borderWidth: 1 },
  cellActive: { backgroundColor: THEME.cardBg, borderColor: THEME.glassBorder },
  cellFound: { backgroundColor: 'rgba(96, 165, 250, 0.1)', borderColor: 'rgba(96, 165, 250, 0.3)' }, // Soft info blue
  cellText: { fontSize: 22, fontWeight: 'bold', color: '#FFF' },
  cellTextFound: { color: THEME.info, opacity: 0.5 },

  gameOverText: { color: THEME.textSub, fontSize: 14, fontWeight: 'bold', letterSpacing: 2, marginBottom: 10 },
  finalScore: { fontSize: 70, fontWeight: 'bold', color: THEME.info, marginBottom: 20 },
});

export default RadarGrid;