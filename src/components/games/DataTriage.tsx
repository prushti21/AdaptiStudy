import React, { useState, useEffect, useRef } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Dimensions, Animated, PanResponder, Vibration } from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';

const { width } = Dimensions.get('window');
const SWIPE_THRESHOLD = 120;

// Match your app's theme
const THEME = {
  bg: '#16202b',
  warning: '#FFD93D', // Yellow theme for Data Triage
  cardBg: '#1c252e',
  glassBorder: 'rgba(255, 255, 255, 0.1)',
  textSub: '#d1d1d6',
  success: '#4ADE80',
  error: '#FF6B6B',
};

// Logic Statements
const STATEMENTS = [
  { text: "7 x 8 = 56", isTrue: true },
  { text: "Water boils at 90°C", isTrue: false },
  { text: "Spiders have 6 legs", isTrue: false },
  { text: "A triangle has 3 sides", isTrue: true },
  { text: "Earth is the 4th planet from the Sun", isTrue: false },
  { text: "100 ÷ 4 = 25", isTrue: true },
  { text: "Mount Everest is the tallest mountain", isTrue: true },
  { text: "Sharks are mammals", isTrue: false },
  { text: "3² = 9", isTrue: true },
  { text: "Sound travels faster in space", isTrue: false },
  { text: "Oxygen is the lightest element", isTrue: false },
  { text: "Photosynthesis produces oxygen", isTrue: true },
  { text: "8 + 5 = 12", isTrue: false },
  { text: "Mars is known as the Red Planet", isTrue: true },
  { text: "The Great Wall of China is in Japan", isTrue: false },
];

interface Props {
  onClose: () => void;
}

const DataTriage = ({ onClose }: Props) => {
  const [gameState, setGameState] = useState<'START' | 'PLAYING' | 'END'>('START');
  const [score, setScore] = useState(0);
  const [timeLeft, setTimeLeft] = useState(30);
  
  const [deck, setDeck] = useState([...STATEMENTS].sort(() => Math.random() - 0.5));
  const [currentIndex, setCurrentIndex] = useState(0);

  const position = useRef(new Animated.ValueXY()).current;
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    if (gameState === 'PLAYING' && timeLeft > 0) {
      timerRef.current = setInterval(() => setTimeLeft((prev) => prev - 1), 1000);
    } else if (timeLeft === 0 && gameState === 'PLAYING') {
      setGameState('END');
      Vibration.vibrate(400);
      if (timerRef.current) clearInterval(timerRef.current);
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [gameState, timeLeft]);

  const startGame = () => {
    setDeck([...STATEMENTS].sort(() => Math.random() - 0.5));
    setCurrentIndex(0);
    setScore(0);
    setTimeLeft(30);
    setGameState('PLAYING');
  };

  const handleSwipe = (direction: 'left' | 'right') => {
    const currentCard = deck[currentIndex];
    const guessedTrue = direction === 'right';

    if (currentCard.isTrue === guessedTrue) {
      setScore((prev) => prev + 1);
    } else {
      Vibration.vibrate(50);
    }

    // Move to next card, loop back if we run out
    setCurrentIndex((prev) => (prev + 1 < deck.length ? prev + 1 : 0));
    position.setValue({ x: 0, y: 0 }); // Reset position instantly for the next card
  };

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onPanResponderMove: (_, gesture) => {
        position.setValue({ x: gesture.dx, y: gesture.dy });
      },
      onPanResponderRelease: (_, gesture) => {
        if (gesture.dx > SWIPE_THRESHOLD) {
          // Swipe Right (True)
          Animated.timing(position, {
            toValue: { x: width + 100, y: gesture.dy },
            duration: 150,
            useNativeDriver: false,
          }).start(() => handleSwipe('right'));
        } else if (gesture.dx < -SWIPE_THRESHOLD) {
          // Swipe Left (False)
          Animated.timing(position, {
            toValue: { x: -width - 100, y: gesture.dy },
            duration: 150,
            useNativeDriver: false,
          }).start(() => handleSwipe('left'));
        } else {
          // Bounce back to center
          Animated.spring(position, {
            toValue: { x: 0, y: 0 },
            friction: 5,
            useNativeDriver: false,
          }).start();
        }
      },
    })
  ).current;

  // Animation values for swiping
  const rotate = position.x.interpolate({
    inputRange: [-width / 2, 0, width / 2],
    outputRange: ['-10deg', '0deg', '10deg'],
    extrapolate: 'clamp',
  });

  const trueOpacity = position.x.interpolate({
    inputRange: [0, SWIPE_THRESHOLD],
    outputRange: [0, 1],
    extrapolate: 'clamp',
  });

  const falseOpacity = position.x.interpolate({
    inputRange: [-SWIPE_THRESHOLD, 0],
    outputRange: [1, 0],
    extrapolate: 'clamp',
  });

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={onClose} style={styles.iconButton}>
          <Icon name="close" size={24} color="#FFF" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>DATA TRIAGE</Text>
        <View style={{ width: 44 }} />
      </View>

      {/* START SCREEN */}
      {gameState === 'START' && (
        <View style={styles.centerContent}>
          <Icon name="cards-outline" size={60} color={THEME.warning} style={{ marginBottom: 20 }} />
          <Text style={styles.title}>Logic Swiping</Text>
          <Text style={styles.instructions}>
            Wake up your analytical cortex. You will be presented with rapid-fire data points.
            {"\n\n"}Swipe <Text style={{color: THEME.success, fontWeight: 'bold'}}>RIGHT if TRUE</Text>.
            {"\n"}Swipe <Text style={{color: THEME.error, fontWeight: 'bold'}}>LEFT if FALSE</Text>.
          </Text>
          <TouchableOpacity style={styles.mainBtn} onPress={startGame}>
            <Text style={styles.mainBtnText}>BEGIN SORTING</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* PLAYING SCREEN */}
      {gameState === 'PLAYING' && (
        <View style={styles.gameContent}>
          <View style={styles.hud}>
            <Text style={styles.hudText}>Time: <Text style={{color: '#FFF'}}>{timeLeft}s</Text></Text>
            <Text style={styles.hudText}>Processed: <Text style={{color: '#FFF'}}>{score}</Text></Text>
          </View>

          <View style={styles.cardContainer}>
            {/* The draggable active card */}
            <Animated.View
              {...panResponder.panHandlers}
              style={[
                styles.swipeCard,
                {
                  transform: [{ translateX: position.x }, { translateY: position.y }, { rotate }],
                },
              ]}
            >
              <Animated.View style={[styles.stampContainer, { left: 20, opacity: trueOpacity }]}>
                <Text style={[styles.stampText, { color: THEME.success, borderColor: THEME.success }]}>TRUE</Text>
              </Animated.View>
              <Animated.View style={[styles.stampContainer, { right: 20, opacity: falseOpacity }]}>
                <Text style={[styles.stampText, { color: THEME.error, borderColor: THEME.error }]}>FALSE</Text>
              </Animated.View>

              <Text style={styles.cardStatement}>{deck[currentIndex].text}</Text>
              <Icon name="gesture-swipe-horizontal" size={30} color={THEME.textSub} style={{position: 'absolute', bottom: 20, opacity: 0.3}} />
            </Animated.View>
          </View>
        </View>
      )}

      {/* END SCREEN */}
      {gameState === 'END' && (
        <View style={styles.centerContent}>
          <Text style={styles.gameOverText}>TRIAGE COMPLETE</Text>
          <Text style={styles.finalScore}>{score}</Text>
          <Text style={styles.instructions}>Data sorted. Your analytical pathways are highly active.</Text>
          <TouchableOpacity style={styles.mainBtn} onPress={startGame}>
            <Text style={styles.mainBtnText}>RUN AGAIN</Text>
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
  
  mainBtn: { backgroundColor: THEME.warning, paddingVertical: 16, paddingHorizontal: 40, borderRadius: 16, shadowColor: THEME.warning, shadowOpacity: 0.4, shadowRadius: 10, elevation: 5 },
  mainBtnText: { color: '#000', fontWeight: 'bold', fontSize: 14, letterSpacing: 1 },

  gameContent: { flex: 1, alignItems: 'center', paddingTop: 20 },
  hud: { flexDirection: 'row', justifyContent: 'space-between', width: '100%', paddingHorizontal: 30, marginBottom: 20 },
  hudText: { color: THEME.textSub, fontSize: 16, fontWeight: 'bold', letterSpacing: 1 },

  cardContainer: { flex: 1, width: '100%', alignItems: 'center', justifyContent: 'center', paddingBottom: 100 },
  swipeCard: {
    width: width - 60,
    height: 350,
    backgroundColor: THEME.cardBg,
    borderRadius: 24,
    borderWidth: 2,
    borderColor: THEME.glassBorder,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
    position: 'absolute',
    shadowColor: '#000',
    shadowOpacity: 0.3,
    shadowRadius: 20,
    elevation: 10,
  },
  cardStatement: { fontSize: 28, fontWeight: 'bold', color: '#FFF', textAlign: 'center', lineHeight: 40 },
  
  stampContainer: { position: 'absolute', top: 40, transform: [{ rotate: '-15deg' }], zIndex: 10 },
  stampText: { fontSize: 32, fontWeight: '900', borderWidth: 3, borderRadius: 10, paddingHorizontal: 15, paddingVertical: 5, letterSpacing: 2 },

  gameOverText: { color: THEME.textSub, fontSize: 14, fontWeight: 'bold', letterSpacing: 2, marginBottom: 10 },
  finalScore: { fontSize: 80, fontWeight: 'bold', color: THEME.warning, marginBottom: 20 },
});

export default DataTriage;