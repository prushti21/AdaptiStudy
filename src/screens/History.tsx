import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  StatusBar,
  Dimensions,
  Animated,
  Easing
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';

// Import from Firebase Manager
import { getSessionHistory } from '../database/firebaseManager';

const { width } = Dimensions.get('window');

//  THEME CONSTANTS (Midnight Dessert)
const THEME = {
  bg: '#16202b',       // Indigo Night
  accent: '#720f32',   // Berry Wine
  success: '#4ADE80',
  warning: '#FFD93D',
  textMain: '#ffffff', 
  textSub: '#d1d1d6',
  glass: 'rgba(255, 255, 255, 0.05)',
  glassBorder: 'rgba(255, 255, 255, 0.1)',
  cardBg: '#1c252e',
};

interface HistoryItem {
  id: string; 
  subject: string;
  duration: number;
  date: string; 
  timestamp: number;
  focusScore?: number; 
}

interface HistoryProps {
  onBack: () => void;
}

// 🤖 BORED/SLEEPING AI COMPANION (For Empty State)
const SleepingAI = () => {
    const breathAnim = useRef(new Animated.Value(1)).current;
    const floatAnim = useRef(new Animated.Value(0)).current;

    useEffect(() => {
        // Slow breathing animation
        Animated.loop(
            Animated.sequence([
                Animated.timing(breathAnim, { toValue: 1.05, duration: 2500, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
                Animated.timing(breathAnim, { toValue: 1, duration: 2500, easing: Easing.inOut(Easing.ease), useNativeDriver: true })
            ])
        ).start();

        // Slow floating animation
        Animated.loop(
            Animated.sequence([
                Animated.timing(floatAnim, { toValue: -15, duration: 3500, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
                Animated.timing(floatAnim, { toValue: 0, duration: 3500, easing: Easing.inOut(Easing.sin), useNativeDriver: true })
            ])
        ).start();
    }, []);

    return (
        <Animated.View style={{ transform: [{ translateY: floatAnim }], alignItems: 'center', marginBottom: 20 }}>
            <Animated.View style={[styles.sleepingOrb, { transform: [{ scale: breathAnim }] }]}>
                <Icon name="robot-dead-outline" size={45} color={THEME.textSub} style={{ opacity: 0.6 }} />
                <Text style={styles.zzzText}>z Z z</Text>
            </Animated.View>
        </Animated.View>
    );
};

const History = ({ onBack }: HistoryProps) => {
  const [historyData, setHistoryData] = useState<HistoryItem[]>([]);

  // FETCH REAL DATA ON LOAD
  useEffect(() => {
    const loadLog = async () => {
        try {
            const history = await getSessionHistory();
            
            if (history && Array.isArray(history)) {
                const formatted = history.map((s: any) => ({
                    id: s.id, 
                    subject: s.mission_name || 'Unknown Mission', 
                    duration: s.actual_duration || 0,
                    date: s.start_time, 
                    timestamp: s.start_time ? new Date(s.start_time).getTime() : Date.now(),
                    focusScore: s.rhythm_score !== undefined ? Math.round(s.rhythm_score * 100) : undefined
                }));
                
                const sorted = formatted.sort((a, b) => b.timestamp - a.timestamp);
                setHistoryData(sorted);
            }
        } catch (e) {
            console.log("Error loading history:", e);
        }
    };
    loadLog();
  }, []);
  
  const formatDate = (timestamp: number) => {
    const date = new Date(timestamp);
    return date.toLocaleDateString('en-US', { 
        month: 'short', 
        day: 'numeric', 
        hour: 'numeric', 
        minute: '2-digit' 
    });
  };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={THEME.bg} />
      
      {/* HEADER */}
      <View style={styles.header}>
        <TouchableOpacity onPress={onBack} style={styles.iconButton}>
          <Icon name="arrow-left" size={24} color="#FFF" />
        </TouchableOpacity>
        <Text style={styles.title}>FLIGHT LOG</Text>
        <View style={{ width: 44 }} /> 
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {historyData.length === 0 ? (
          <View style={styles.emptyState}>
            <SleepingAI />
            <Text style={styles.emptyText}>NO FLIGHTS RECORDED</Text>
            <Text style={styles.emptySubText}>The commander's log is empty. Awaiting your first mission.</Text>
          </View>
        ) : (
          historyData.map((item) => ( 
            <View key={item.id} style={styles.logCard}>
              <View style={styles.iconContainer}>
                  <Icon name="rocket-launch" size={24} color={THEME.accent} />
              </View>
              
              <View style={styles.infoContainer}>
                <Text style={styles.subjectText}>{item.subject}</Text>
                <Text style={styles.dateText}>{formatDate(item.timestamp)}</Text>
                {item.focusScore !== undefined && (
                   <Text style={[styles.scoreText, {color: item.focusScore > 80 ? THEME.success : THEME.warning}]}>
                      Efficiency: {item.focusScore}%
                   </Text>
                )}
              </View>

              <View style={styles.durationBadge}>
                <Icon name="clock-time-four-outline" size={14} color={THEME.textSub} style={{marginRight: 4}}/>
                <Text style={styles.durationText}>{item.duration}m</Text>
              </View>
            </View>
          ))
        )}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: THEME.bg },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 50, marginBottom: 20 },
  iconButton: { width: 44, height: 44, justifyContent: 'center', alignItems: 'center', backgroundColor: THEME.glass, borderRadius: 12, borderWidth: 1, borderColor: THEME.glassBorder },
  title: { fontSize: 18, fontWeight: 'bold', color: '#FFF', letterSpacing: 2 },
  
  scrollContent: { paddingHorizontal: 20, paddingBottom: 40 },
  
  logCard: {
    flexDirection: 'row',
    backgroundColor: THEME.cardBg,
    borderRadius: 20,
    padding: 15,
    marginBottom: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: THEME.glassBorder
  },
  iconContainer: {
    width: 45,
    height: 45,
    borderRadius: 15,
    backgroundColor: 'rgba(114, 15, 50, 0.2)', // Semi-transparent accent
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 15,
    borderWidth: 1,
    borderColor: 'rgba(114, 15, 50, 0.4)'
  },
  infoContainer: { flex: 1 },
  subjectText: { color: '#FFF', fontSize: 16, fontWeight: 'bold', marginBottom: 4 },
  dateText: { color: THEME.textSub, fontSize: 12 },
  scoreText: { fontSize: 11, fontWeight: 'bold', marginTop: 2, textTransform: 'uppercase' },
  
  durationBadge: {
    flexDirection: 'row',
    backgroundColor: THEME.glass,
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: THEME.glassBorder
  },
  durationText: { color: '#FFF', fontWeight: 'bold', fontSize: 14 },
  
  // Empty State Styles
  emptyState: { alignItems: 'center', marginTop: 120 },
  emptyText: { color: '#FFF', fontSize: 16, fontWeight: 'bold', marginTop: 10, letterSpacing: 1 },
  emptySubText: { color: THEME.textSub, fontSize: 13, marginTop: 8, textAlign: 'center', paddingHorizontal: 40, lineHeight: 20 },
  
  // Sleeping AI Styles
  sleepingOrb: {
      width: 90,
      height: 90,
      borderRadius: 45,
      backgroundColor: THEME.glass,
      borderWidth: 1,
      borderColor: THEME.glassBorder,
      justifyContent: 'center',
      alignItems: 'center',
      position: 'relative'
  },
  zzzText: {
      position: 'absolute',
      top: -15,
      right: -10,
      color: THEME.textSub,
      fontSize: 16,
      fontStyle: 'italic',
      fontWeight: 'bold',
      opacity: 0.7
  }
});

export default History;