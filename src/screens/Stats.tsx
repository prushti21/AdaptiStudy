import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  StatusBar,
  ScrollView,
  Dimensions,
  Animated,
  Easing,
  Modal,
  FlatList
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';

// IMPORT DATABASE & AI
import { getSessionHistory } from '../database/firebaseManager';
import AIEngine from '../services/AIEngine';

const { width } = Dimensions.get('window');

const THEME = {
  bg: '#16202b',
  accent: '#720f32',
  success: '#4ADE80',
  warning: '#FFD93D',
  info: '#60A5FA',
  zen: '#8B5CF6',
  textMain: '#ffffff',
  textSub: '#d1d1d6',
  glass: 'rgba(255, 255, 255, 0.05)',
  glassBorder: 'rgba(255, 255, 255, 0.1)',
  cardBg: '#1c252e',
  pastelGood: '#88D4B0',
  pastelWarn: '#E2C076',
  pastelBad: '#E07A80',
};

interface Session {
  id: string;
  actual_duration?: number;
  rhythm_score?: number;
  user_decision?: string;
  start_time: string;
  mission_name?: string;
  session_type?: string;
}

interface SubjectNode {
  name: string;
  mins: number;
  focus: number;
  aborts: number;
  x: number;
  y: number;
  size: number;
}

interface Props {
  onBack: () => void;
  onHistoryPress?: () => void;
}

const Stats = ({ onBack, onHistoryPress }: Props) => {
  const [viewMode, setViewMode] = useState<'STANDARD' | 'ZEN'>('STANDARD');
  const [activeGraph, setActiveGraph] = useState<'activity' | 'neural' | 'focus'>('neural');
  const [rawHistory, setRawHistory] = useState<Session[]>([]);

  const [totalHours, setTotalHours] = useState(0);
  const [totalSessions, setTotalSessions] = useState(0);
  const [focusLevel, setFocusLevel] = useState(0);
  const [fatigueLevel, setFatigueLevel] = useState(0);
  const [peakTime, setPeakTime] = useState('Calculating...');
  const [topSubject, setTopSubject] = useState('');

  const [weeklyBars, setWeeklyBars] = useState([
    { day: '-', value: 0 }, { day: '-', value: 0 },
    { day: '-', value: 0 }, { day: '-', value: 0 },
    { day: '-', value: 0 }, { day: '-', value: 0 },
    { day: '-', value: 0 }
  ]);
  const barAnims = useRef([0, 1, 2, 3, 4, 5, 6].map(() => new Animated.Value(0))).current;

  const [nodes, setNodes] = useState<SubjectNode[]>([]);
  const [hasData, setHasData] = useState(false);

  const [insightVisible, setInsightVisible] = useState(false);
  const [insightType, setInsightType] = useState<'time' | 'missions' | 'fatigue'>('time');
  const [subjectBreakdown, setSubjectBreakdown] = useState<{ name: string, mins: number, focus: number, aborts: number }[]>([]);
  const [missionBreakdown, setMissionBreakdown] = useState({ completed: 0, aborted: 0 });

  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(20)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const contentFadeAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    fetchData();
    startIntroAnimation();
    startPulse();
  }, []);

  useEffect(() => {
    if (rawHistory.length > 0) {
      processStats(rawHistory, viewMode);
    }
  }, [viewMode, rawHistory]);

  const fetchData = async () => {
    try {
      const history = await getSessionHistory();
      console.log(`[Stats] Fetched ${history.length} sessions from Firestore`);
      setRawHistory(history as Session[]);
      const peak = await AIEngine.calculatePeakFocusTime();
      setPeakTime(peak);
    } catch (e) {
      console.log('Error fetching stats:', e);
    }
  };

  const startIntroAnimation = () => {
    Animated.parallel([
      Animated.timing(fadeAnim, { toValue: 1, duration: 800, useNativeDriver: true }),
      Animated.timing(slideAnim, { toValue: 0, duration: 800, easing: Easing.out(Easing.back(1.5)), useNativeDriver: true })
    ]).start();
  };

  const startPulse = () => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 1.1, duration: 2500, useNativeDriver: true }),
        Animated.timing(pulseAnim, { toValue: 1, duration: 2500, useNativeDriver: true })
      ])
    ).start();
  };

  const handleTabSwitch = (tab: 'activity' | 'neural' | 'focus') => {
    if (tab === activeGraph) return;
    Animated.timing(contentFadeAnim, { toValue: 0, duration: 150, useNativeDriver: true }).start(() => {
      setActiveGraph(tab);
      Animated.timing(contentFadeAnim, { toValue: 1, duration: 200, useNativeDriver: true }).start();
    });
  };

  const processStats = (allHistory: Session[], mode: 'STANDARD' | 'ZEN') => {
    if (!allHistory || allHistory.length === 0) {
      setHasData(false);
      return;
    }

    const now = new Date();
    const todayMidnight = new Date(now);
    todayMidnight.setHours(0, 0, 0, 0);
    // Bar chart still only shows last 7 days separately
    const history = allHistory.filter(s => {
      if (!s.start_time) return false;

      try {
        const sessionDate = new Date(s.start_time);
        if (isNaN(sessionDate.getTime())) return false;
      } catch {
        return false;
      }

      //  Treat missing or undefined session_type as STANDARD
      const sType = s.session_type || 'STANDARD';
      const matchesMode = mode === 'ZEN' ? sType === 'ZEN_MODE' : sType !== 'ZEN_MODE';

      return matchesMode;
    });

    console.log(`[Stats] After filter: ${history.length} sessions match mode=${mode}`);

    if (history.length === 0) {
      setHasData(false);
      setTotalHours(0);
      setTotalSessions(0);
      setFocusLevel(0);
      setFatigueLevel(0);
      setNodes([]);
      const emptyBars = weeklyBars.map(b => ({ ...b, value: 0 }));
      setWeeklyBars(emptyBars);
      barAnims.forEach(anim => anim.setValue(0));
      return;
    }

    setHasData(true);

    let totalMins = 0;
    let focusSum = 0;
    let focusCount = 0;
    let aborts = 0;

    const subjectsMap: { [key: string]: { mins: number, focusSum: number, fCount: number, aborts: number } } = {};

    //  Bar chart still shows last 7 days
    const newBars: { day: string, value: number }[] = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(todayMidnight);
      d.setDate(todayMidnight.getDate() - i);
      newBars.push({ day: d.toLocaleDateString('en-US', { weekday: 'short' }).charAt(0), value: 0 });
    }

    history.forEach(s => {
      const mins = (s.actual_duration || 0) > 0 ? (s.actual_duration || 0) : 1;
      totalMins += mins;

      if (s.user_decision === 'ABORT') aborts++;
      if (s.rhythm_score !== undefined && s.rhythm_score !== null) {
        focusSum += s.rhythm_score;
        focusCount++;
      }

      let rawName = (s.mission_name || 'General').trim();
      if (rawName.length === 0) rawName = 'General';
      const sName = rawName.charAt(0).toUpperCase() + rawName.slice(1).toLowerCase();

      if (!subjectsMap[sName]) subjectsMap[sName] = { mins: 0, focusSum: 0, fCount: 0, aborts: 0 };
      subjectsMap[sName].mins += mins;
      if (s.rhythm_score !== undefined && s.rhythm_score !== null) {
        subjectsMap[sName].focusSum += s.rhythm_score;
        subjectsMap[sName].fCount++;
      }
      if (s.user_decision === 'ABORT') subjectsMap[sName].aborts++;

      const sDate = new Date(s.start_time);
      sDate.setHours(0, 0, 0, 0);
      const diffMs = todayMidnight.getTime() - sDate.getTime();
      const diffDaysBars = Math.round(diffMs / (1000 * 60 * 60 * 24));
      if (diffDaysBars >= 0 && diffDaysBars <= 6) {
        newBars[6 - diffDaysBars].value += mins;
      }
    });

    setTotalHours(parseFloat((totalMins / 60).toFixed(1)));
    setTotalSessions(history.length);
    setFocusLevel(focusCount > 0 ? Math.round((focusSum / focusCount) * 100) : 0);
    setFatigueLevel(history.length > 0 ? Math.round((aborts / history.length) * 100) : 0);
    setMissionBreakdown({ completed: history.length - aborts, aborted: aborts });

    const maxBarVal = Math.max(...newBars.map(b => b.value), 1);
    newBars.forEach((b, i) => {
      const targetHeight = (b.value / maxBarVal) * 100;
      Animated.spring(barAnims[i], {
        toValue: Math.max(targetHeight, b.value > 0 ? 5 : 0),
        friction: 6,
        tension: 40,
        useNativeDriver: false
      }).start();
    });
    setWeeklyBars(newBars);

    const subArray = Object.keys(subjectsMap).map(key => {
      const data = subjectsMap[key];
      const focus = data.fCount > 0 ? Math.round((data.focusSum / data.fCount) * 100) : 0;
      return { name: key, mins: data.mins, focus, aborts: data.aborts };
    }).sort((a, b) => {
      if (a.name === 'General' && b.name !== 'General') return 1;
      if (b.name === 'General' && a.name !== 'General') return -1;
      return b.mins - a.mins;
    });

    setSubjectBreakdown(subArray);
    if (subArray.length > 0) setTopSubject(subArray[0].name);

    const maxMins = Math.max(...subArray.map(s => s.mins), 1);
    const centerX = (width - 80) / 2;
    const centerY = 120;
    const radius = 95;

    const generatedNodes = subArray.slice(0, 7).map((sub, index, arr) => {
      if (index === 0) return { ...sub, x: centerX, y: centerY, size: 85 };
      const angle = ((index - 1) / (arr.length - 1)) * Math.PI * 2 - (Math.PI / 2);
      const x = centerX + Math.cos(angle) * radius;
      const y = centerY + Math.sin(angle) * radius;
      const size = Math.max(35, (sub.mins / maxMins) * 55);
      return { ...sub, x, y, size };
    });

    setNodes(generatedNodes);
  };

  const openInsight = (type: 'time' | 'missions' | 'fatigue') => {
    setInsightType(type);
    setInsightVisible(true);
  };

  const renderActiveGraph = () => {
    switch (activeGraph) {
      case 'activity':
        return (
          <View style={styles.graphContent}>
            <Text style={styles.graphTitle}>ACTIVITY LOG</Text>
            <View style={styles.barContainer}>
              {weeklyBars.map((item, i) => (
                <View key={i} style={styles.barWrapper}>
                  <View style={[styles.barTrack, !hasData && styles.barTrackEmpty]}>
                    <Animated.View
                      style={[
                        styles.barFill,
                        {
                          height: barAnims[i].interpolate({ inputRange: [0, 100], outputRange: ['0%', '100%'] }),
                          backgroundColor: item.value > 0 ? (viewMode === 'ZEN' ? THEME.zen : THEME.accent) : 'transparent'
                        }
                      ]}
                    />
                  </View>
                  <Text style={[styles.barLabel, i === 6 && { color: THEME.success }]}>{item.day}</Text>
                </View>
              ))}
            </View>
          </View>
        );

      case 'neural':
        return (
          <View style={styles.graphContent}>
            <Text style={[styles.graphTitle, { marginBottom: 10 }]}>{viewMode} PATHWAYS</Text>
            <View style={styles.canvas}>
              {!hasData ? (
                <View style={styles.emptyCenter}>
                  <Icon name={viewMode === 'ZEN' ? 'flower-tulip' : 'brain'} size={40} color={THEME.textSub} style={{ opacity: 0.3 }} />
                  <Text style={styles.emptyStateText}>No data recorded yet.{'\n'}Complete a session to see your neural map!</Text>
                </View>
              ) : (
                nodes.map((node, i) => {
                  let nodeColor = THEME.pastelWarn;
                  if (node.focus >= 80) nodeColor = THEME.pastelGood;
                  if (node.focus < 50) nodeColor = THEME.pastelBad;
                  if (i === 0) nodeColor = 'rgba(114, 15, 50, 0.8)';

                  return (
                    <Animated.View key={i} style={[
                      styles.nodeContainer,
                      { left: node.x - (node.size / 2), top: node.y - (node.size / 2), width: node.size, height: node.size },
                      i === 0 && { transform: [{ scale: pulseAnim }] }
                    ]}>
                      <View style={[styles.node, { backgroundColor: nodeColor, shadowColor: nodeColor, opacity: i === 0 ? 1 : 0.9 }]} />
                      <Text style={styles.nodeLabel} numberOfLines={1}>{node.name}</Text>
                    </Animated.View>
                  );
                })
              )}
            </View>
          </View>
        );

      case 'focus':
        return (
          <View style={styles.graphContent}>
            <Text style={styles.graphTitle}>CORE SUBJECT</Text>
            {hasData && topSubject ? (
              <View style={styles.emptyCenter}>
                <Icon name="bullseye-arrow" size={50} color={viewMode === 'ZEN' ? THEME.zen : THEME.accent} />
                <Text style={styles.bigSubjectText}>{topSubject}</Text>
                <Text style={styles.insightText}>Dominant focus subject of all time.</Text>
              </View>
            ) : (
              <View style={styles.emptyCenter}>
                <Icon name="bullseye-arrow" size={40} color={THEME.textSub} style={{ opacity: 0.3 }} />
                <Text style={styles.emptyStateText}>Awaiting mission data.</Text>
              </View>
            )}
          </View>
        );
    }
  };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={THEME.bg} />

      <View style={styles.header}>
        <TouchableOpacity onPress={onBack} style={styles.iconButton}><Icon name="arrow-left" size={24} color="#FFF" /></TouchableOpacity>
        <Text style={styles.headerTitle}>COMMAND CENTER</Text>
        <TouchableOpacity onPress={onHistoryPress} style={styles.iconButton}><Icon name="history" size={24} color="#FFF" /></TouchableOpacity>
      </View>

      <Animated.ScrollView style={{ flex: 1, opacity: fadeAnim, transform: [{ translateY: slideAnim }] }} showsVerticalScrollIndicator={false}>

        <View style={styles.toggleContainer}>
          <TouchableOpacity style={[styles.toggleBtn, viewMode === 'STANDARD' && styles.toggleActiveStd]} onPress={() => setViewMode('STANDARD')}>
            <Text style={[styles.toggleText, viewMode === 'STANDARD' && { color: '#FFF' }]}>STANDARD</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.toggleBtn, viewMode === 'ZEN' && styles.toggleActiveZen]} onPress={() => setViewMode('ZEN')}>
            <Icon name="yin-yang" size={14} color={viewMode === 'ZEN' ? '#FFF' : THEME.textSub} style={{ marginRight: 5 }} />
            <Text style={[styles.toggleText, viewMode === 'ZEN' && { color: '#FFF' }]}>ZEN MODE</Text>
          </TouchableOpacity>
        </View>

        <View style={[styles.stageCard, viewMode === 'ZEN' && { borderColor: 'rgba(139, 92, 246, 0.3)' }]}>
          <Animated.View style={{ flex: 1, opacity: contentFadeAnim }}>
            {renderActiveGraph()}
          </Animated.View>
        </View>

        <View style={styles.peakCard}>
          <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 15 }}>
            <Icon name="robot-outline" size={24} color={viewMode === 'ZEN' ? THEME.zen : THEME.pastelGood} />
            <Text style={[styles.peakTitle, { color: viewMode === 'ZEN' ? THEME.zen : THEME.pastelGood }]}>AI Performance Analysis</Text>
          </View>
          <View style={styles.peakDataRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.peakLabel}>COGNITIVE PEAK</Text>
              <Text style={styles.peakValue}>{peakTime}</Text>
            </View>
            <View style={styles.peakDivider} />
            <View style={{ flex: 1, alignItems: 'flex-end' }}>
              <Text style={styles.peakLabel}>AVERAGE FOCUS</Text>
              <Text style={[styles.peakValue, { color: focusLevel >= 80 ? THEME.pastelGood : '#FFF' }]}>{focusLevel}%</Text>
            </View>
          </View>
        </View>

        <View style={styles.statsRow}>
          <TouchableOpacity style={styles.smallStat} onPress={() => openInsight('time')} activeOpacity={0.7}>
            <Icon name="clock-outline" size={24} color={THEME.pastelWarn} style={{ marginBottom: 5 }} />
            <Text style={styles.smallStatVal}>{totalHours}h</Text>
            <Text style={styles.smallStatLab}>Total Time</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.smallStat} onPress={() => openInsight('missions')} activeOpacity={0.7}>
            <Icon name="rocket-launch" size={24} color={viewMode === 'ZEN' ? THEME.zen : THEME.pastelGood} style={{ marginBottom: 5 }} />
            <Text style={[styles.smallStatVal, { color: viewMode === 'ZEN' ? THEME.zen : THEME.pastelGood }]}>{totalSessions}</Text>
            <Text style={styles.smallStatLab}>Missions</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.smallStat} onPress={() => openInsight('fatigue')} activeOpacity={0.7}>
            <Icon name="heart-pulse" size={24} color={THEME.pastelBad} style={{ marginBottom: 5 }} />
            <Text style={[styles.smallStatVal, { color: THEME.pastelBad }]}>{fatigueLevel}%</Text>
            <Text style={styles.smallStatLab}>Fatigue</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.deck}>
          <TouchableOpacity onPress={() => handleTabSwitch('activity')} style={[styles.deckCard, activeGraph === 'activity' && (viewMode === 'ZEN' ? styles.activeDeckZen : styles.activeDeckStd)]}>
            <Icon name="chart-bar" size={24} color={activeGraph === 'activity' ? '#FFF' : THEME.textSub} />
            <Text style={[styles.deckText, activeGraph === 'activity' && { color: '#FFF' }]}>Activity</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={() => handleTabSwitch('neural')} style={[styles.deckCard, activeGraph === 'neural' && (viewMode === 'ZEN' ? styles.activeDeckZen : styles.activeDeckStd)]}>
            <Icon name="brain" size={24} color={activeGraph === 'neural' ? '#FFF' : THEME.textSub} />
            <Text style={[styles.deckText, activeGraph === 'neural' && { color: '#FFF' }]}>Neural</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={() => handleTabSwitch('focus')} style={[styles.deckCard, activeGraph === 'focus' && (viewMode === 'ZEN' ? styles.activeDeckZen : styles.activeDeckStd)]}>
            <Icon name="bullseye-arrow" size={24} color={activeGraph === 'focus' ? '#FFF' : THEME.textSub} />
            <Text style={[styles.deckText, activeGraph === 'focus' && { color: '#FFF' }]}>Focus</Text>
          </TouchableOpacity>
        </View>

      </Animated.ScrollView>

      <Modal visible={insightVisible} transparent animationType="slide" onRequestClose={() => setInsightVisible(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalDragHandle} />

            {insightType === 'time' && (
              <>
                <Text style={styles.modalTitle}>Time Allocation</Text>
                <Text style={styles.modalSub}>Subject breakdown for {viewMode} Mode (All Time)</Text>
                {subjectBreakdown.length > 0 ? (
                  <FlatList
                    data={subjectBreakdown}
                    keyExtractor={(item) => item.name}
                    renderItem={({ item }) => (
                      <View style={styles.insightRow}>
                        <View>
                          <Text style={styles.insightName}>{item.name}</Text>
                          <Text style={[styles.insightFocus, { color: item.focus >= 80 ? THEME.pastelGood : THEME.pastelWarn }]}>{item.focus}% Focus</Text>
                        </View>
                        <Text style={styles.insightVal}>{Math.floor(item.mins / 60)}h {item.mins % 60}m</Text>
                      </View>
                    )}
                  />
                ) : <Text style={styles.emptyStateText}>No time logged yet.</Text>}
              </>
            )}

            {insightType === 'missions' && (
              <>
                <Text style={styles.modalTitle}>Mission Success Rate</Text>
                <Text style={styles.modalSub}>Completion vs Abort Ratio (All Time)</Text>
                <View style={styles.insightRow}>
                  <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                    <Icon name="check-circle" color={viewMode === 'ZEN' ? THEME.zen : THEME.pastelGood} size={20} />
                    <Text style={[styles.insightName, { marginLeft: 8 }]}>Completed</Text>
                  </View>
                  <Text style={[styles.insightVal, { color: viewMode === 'ZEN' ? THEME.zen : THEME.pastelGood }]}>{missionBreakdown.completed}</Text>
                </View>
                <View style={styles.insightRow}>
                  <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                    <Icon name="close-circle" color={THEME.pastelBad} size={20} />
                    <Text style={[styles.insightName, { marginLeft: 8 }]}>Aborted</Text>
                  </View>
                  <Text style={[styles.insightVal, { color: THEME.pastelBad }]}>{missionBreakdown.aborted}</Text>
                </View>
              </>
            )}

            {insightType === 'fatigue' && (
              <>
                <Text style={styles.modalTitle}>Fatigue Origins</Text>
                <Text style={styles.modalSub}>Subjects causing highest mental load</Text>
                {subjectBreakdown.filter(s => s.aborts > 0).length > 0 ? (
                  <FlatList
                    data={subjectBreakdown.filter(s => s.aborts > 0)}
                    keyExtractor={(item) => item.name}
                    renderItem={({ item }) => (
                      <View style={styles.insightRow}>
                        <Text style={styles.insightName}>{item.name}</Text>
                        <Text style={[styles.insightVal, { color: THEME.pastelBad }]}>{item.aborts} Aborts</Text>
                      </View>
                    )}
                  />
                ) : <Text style={styles.emptyStateText}>No fatigue recorded. Excellent pacing!</Text>}
              </>
            )}

            <TouchableOpacity style={[styles.modalCloseBtn, viewMode === 'ZEN' && { backgroundColor: THEME.zen }]} onPress={() => setInsightVisible(false)}>
              <Text style={styles.modalCloseText}>CLOSE</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: THEME.bg },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingTop: 50, paddingBottom: 15 },
  headerTitle: { fontSize: 16, fontWeight: 'bold', color: '#FFF', letterSpacing: 2 },
  iconButton: { width: 44, height: 44, justifyContent: 'center', alignItems: 'center', backgroundColor: THEME.glass, borderRadius: 15, borderWidth: 1, borderColor: THEME.glassBorder },
  toggleContainer: { flexDirection: 'row', backgroundColor: THEME.cardBg, marginHorizontal: 20, borderRadius: 20, padding: 5, borderWidth: 1, borderColor: THEME.glassBorder, marginBottom: 15 },
  toggleBtn: { flex: 1, flexDirection: 'row', paddingVertical: 12, justifyContent: 'center', alignItems: 'center', borderRadius: 15 },
  toggleActiveStd: { backgroundColor: THEME.accent },
  toggleActiveZen: { backgroundColor: THEME.zen },
  toggleText: { fontSize: 12, fontWeight: 'bold', color: THEME.textSub, letterSpacing: 1 },
  stageCard: { marginHorizontal: 20, backgroundColor: THEME.cardBg, borderRadius: 30, padding: 25, height: 320, borderWidth: 1, borderColor: THEME.glassBorder, marginBottom: 15 },
  graphContent: { flex: 1 },
  graphTitle: { color: THEME.textSub, fontSize: 10, fontWeight: 'bold', letterSpacing: 2, textTransform: 'uppercase' },
  canvas: { flex: 1, position: 'relative' },
  nodeContainer: { position: 'absolute', justifyContent: 'center', alignItems: 'center', zIndex: 10 },
  node: { width: '100%', height: '100%', borderRadius: 100, shadowOpacity: 0.5, shadowRadius: 10, elevation: 8 },
  nodeLabel: { position: 'absolute', bottom: -20, color: '#FFF', fontSize: 10, fontWeight: 'bold', textShadowColor: '#000', textShadowRadius: 5 },
  barContainer: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', flex: 1, paddingBottom: 10, marginTop: 15 },
  barWrapper: { alignItems: 'center', gap: 8, flex: 1 },
  barTrack: { width: 8, height: '100%', backgroundColor: 'rgba(255,255,255,0.03)', borderRadius: 4, justifyContent: 'flex-end' },
  barTrackEmpty: { borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)', borderStyle: 'dashed', backgroundColor: 'transparent' },
  barFill: { width: '100%', borderRadius: 4 },
  barLabel: { color: THEME.textSub, fontSize: 10, fontWeight: 'bold' },
  bigSubjectText: { color: '#FFF', fontSize: 24, fontWeight: 'bold', textAlign: 'center', marginTop: 10 },
  insightText: { color: THEME.textSub, fontSize: 12, textAlign: 'center' },
  peakCard: { marginHorizontal: 20, backgroundColor: THEME.glass, borderRadius: 20, padding: 20, borderWidth: 1, borderColor: THEME.glassBorder, marginBottom: 15 },
  peakTitle: { fontSize: 14, fontWeight: 'bold', marginLeft: 10, letterSpacing: 1 },
  peakDataRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  peakLabel: { fontSize: 10, color: THEME.textSub, fontWeight: 'bold', letterSpacing: 1, marginBottom: 5 },
  peakValue: { fontSize: 18, fontWeight: 'bold', color: '#FFF' },
  peakDivider: { width: 1, height: 30, backgroundColor: THEME.glassBorder },
  statsRow: { flexDirection: 'row', paddingHorizontal: 20, gap: 12, marginBottom: 20 },
  smallStat: { flex: 1, backgroundColor: THEME.cardBg, borderRadius: 20, padding: 15, borderWidth: 1, borderColor: THEME.glassBorder, alignItems: 'center' },
  smallStatVal: { color: '#FFF', fontSize: 18, fontWeight: 'bold' },
  smallStatLab: { color: THEME.textSub, fontSize: 10, marginTop: 2, textTransform: 'uppercase' },
  deck: { flexDirection: 'row', paddingHorizontal: 20, gap: 10, paddingBottom: 40 },
  deckCard: { flex: 1, height: 80, backgroundColor: THEME.cardBg, borderRadius: 18, justifyContent: 'center', alignItems: 'center', gap: 6, borderWidth: 1, borderColor: THEME.glassBorder },
  activeDeckStd: { backgroundColor: THEME.accent, borderColor: '#FFF', transform: [{ scale: 1.02 }] },
  activeDeckZen: { backgroundColor: THEME.zen, borderColor: '#FFF', transform: [{ scale: 1.02 }] },
  deckText: { color: THEME.textSub, fontSize: 10, fontWeight: 'bold', textTransform: 'uppercase' },
  emptyCenter: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 5 },
  emptyStateText: { color: THEME.textSub, fontSize: 12, textAlign: 'center', fontStyle: 'italic' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.8)', justifyContent: 'flex-end' },
  modalContent: { backgroundColor: THEME.cardBg, borderTopLeftRadius: 30, borderTopRightRadius: 30, padding: 25, maxHeight: '60%', borderWidth: 1, borderColor: THEME.glassBorder },
  modalDragHandle: { width: 40, height: 4, backgroundColor: THEME.glassBorder, borderRadius: 2, alignSelf: 'center', marginBottom: 20 },
  modalTitle: { fontSize: 20, fontWeight: 'bold', color: '#FFF' },
  modalSub: { fontSize: 12, color: THEME.textSub, marginBottom: 20, marginTop: 2 },
  insightRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: THEME.glass, padding: 15, borderRadius: 15, marginBottom: 10 },
  insightName: { color: '#FFF', fontSize: 14, fontWeight: 'bold' },
  insightFocus: { fontSize: 10, marginTop: 2 },
  insightVal: { color: '#FFF', fontSize: 14, fontWeight: 'bold' },
  modalCloseBtn: { backgroundColor: THEME.accent, padding: 16, borderRadius: 16, alignItems: 'center', marginTop: 20 },
  modalCloseText: { color: '#FFF', fontWeight: 'bold', letterSpacing: 1 }
});

export default Stats;