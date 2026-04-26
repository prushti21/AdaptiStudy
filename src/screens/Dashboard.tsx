import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  StatusBar,
  Dimensions,
  TouchableOpacity,
  Alert,
  Modal,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  Animated,
  RefreshControl,
  FlatList,
  GestureResponderEvent,
  Keyboard,
  ActivityIndicator
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import auth from '@react-native-firebase/auth'; 
import firestore from '@react-native-firebase/firestore'; 
import AsyncStorage from '@react-native-async-storage/async-storage'; 

// IMPORT SERVICES
import AIEngine, { MissionRecommendation } from '../services/AIEngine';
import { getSessionHistory, getUserProfileStats, saveSession } from '../database/firebaseManager'; 

const { width } = Dimensions.get('window');

// 🎨 THEME CONSTANTS 
const THEME = {
  bg: '#16202b',       
  accent: '#720f32',   
  success: '#4ADE80',
  warning: '#FFD93D',
  info: '#3b82f6',     
  textMain: '#ffffff', 
  textSub: '#d1d1d6',
  glass: 'rgba(255, 255, 255, 0.05)',
  glassBorder: 'rgba(255, 255, 255, 0.1)',
  cardBg: '#1c252e',
  selectedDateBg: '#720f32',
};

// --- TYPES ---
interface Topic {
  id: number;
  text: string;    
  duration: number;    
  isCompleted: boolean;
  name?: string;       
}

interface DashboardProps {
  onAddPress: () => void;
  onTimerPress: () => void;
  onMissionStart: (mission: any) => void;
  onStatsPress: () => void;
  onProfilePress: () => void;
  onUrgentStart: () => void;
  onDeleteMission: (id: string) => void; 
  onUpdateMission: (id: string, newTitle: string) => void; 
  onAddTopic: (missionId: string, text: string, duration: number) => void; 
  onDeleteTopic: (missionId: string, topicId: number) => void;
  onUpdateTopic: (missionId: string, topicId: number, newText: string) => void;
  onUpdateTopicDuration?: (missionId: string, topicId: number, newDuration: number) => void;
  onVaultPress: () => void; 
  activeMission: any; 
  onAbortMission: () => void; 
  data: Array<{ id: string, title: string, subtitle: string, topics: Topic[] }>;
  onSaveAIMission?: (title: string, topics: any[]) => void; 
}

const Dashboard = ({ 
    onAddPress, 
    onTimerPress, 
    onMissionStart, 
    onStatsPress, 
    onProfilePress,
    onUrgentStart, 
    onDeleteMission, 
    onUpdateMission,
    onAddTopic,     
    onDeleteTopic,   
    onUpdateTopic,
    onUpdateTopicDuration, 
    onVaultPress, 
    activeMission, 
    onAbortMission, 
    data,
    onSaveAIMission 
}: DashboardProps) => {
    
  // --- STATE ---
  const [selectedDate, setSelectedDate] = useState(new Date()); 
  const [viewDate, setViewDate] = useState(new Date()); 
  
  // Metrics & UI Interactions
  const [focusValue, setFocusValue] = useState(-1); 
  const [fatigueValue, setFatigueValue] = useState(0);
  const [dailyMinutes, setDailyMinutes] = useState(0); 
  const [showFormulas, setShowFormulas] = useState(false);
  const [activeMetric, setActiveMetric] = useState<'none' | 'focus' | 'fatigue'>('none');
  
  // Live Hydration & Flow State
  const [hydration, setHydration] = useState(0); 
  const [isFlowState, setIsFlowState] = useState(false); 

  // Consistency Graph Data
  const [consistencyData, setConsistencyData] = useState([0,0,0,0,0,0,0]);
  const [consistencyLabels, setConsistencyLabels] = useState(['-','-','-','-','-','-','-']);

  const [refreshing, setRefreshing] = useState(false);
  
  // User Info
  const currentUser = auth().currentUser;
  const [userName, setUserName] = useState('Student'); 
  
  // Modals
  const [modalVisible, setModalVisible] = useState(false);
  const [calendarVisible, setCalendarVisible] = useState(false);
  
  // Daily AI Briefing State
  const [briefingVisible, setBriefingVisible] = useState(false);
  const [briefingData, setBriefingData] = useState({ streak: 0, topSubject: 'General', time: 'N/A' });

  // Time Machine State
  const [timeMachineData, setTimeMachineData] = useState<{mins: number, missions: number, fatigue: number} | null>(null);
  const [viewingTimeMachine, setViewingTimeMachine] = useState(false);
  const [rawHistory, setRawHistory] = useState<any[]>([]);

  // Mission Editing
  const [selectedMissionId, setSelectedMissionId] = useState<string | null>(null);
  const [newTopicText, setNewTopicText] = useState('');
  const [newTopicDuration, setNewTopicDuration] = useState('');
  const [aiRecs, setAiRecs] = useState<MissionRecommendation[]>([]);

  // Ebbinghaus Memory Decay State
  const [memoryDecay, setMemoryDecay] = useState<{subject: string, retention: number}[]>([]);

  // Quick Start Focus Modal State
  const [quickLaunchVisible, setQuickLaunchVisible] = useState(false);
  const [quickLaunchSubject, setQuickLaunchSubject] = useState('');

  // AI Syllabus Architect State
  const [architectVisible, setArchitectVisible] = useState(false);
  const [architectSubject, setArchitectSubject] = useState('');
  const [architectDays, setArchitectDays] = useState('5');
  const [isGeneratingSyllabus, setIsGeneratingSyllabus] = useState(false);

  // Refs
  const dateListRef = useRef<FlatList>(null);
  const currentMission = data?.find(m => m.id === selectedMissionId);
  const [listReady, setListReady] = useState(false);
  const dropAnims = useRef([...Array(8)].map(() => new Animated.Value(1))).current;

  // Swipe Gesture
  const [touchX, setTouchX] = useState(0);
  const handleTouchStart = (e: GestureResponderEvent) => setTouchX(e.nativeEvent.pageX);
  const handleTouchEnd = (e: GestureResponderEvent) => {
      const swipeDistance = touchX - e.nativeEvent.pageX;
      if (swipeDistance > 80) onProfilePress(); 
      if (swipeDistance < -80) onStatsPress();  
  };

  //  CHECK FOR DAILY AI BRIEFING 
  useEffect(() => {
    const checkDailyBriefing = async () => {
        try {
            const today = new Date().toISOString().split('T')[0];
            const lastBriefingDate = await AsyncStorage.getItem('LAST_BRIEFING_DATE');

            if (lastBriefingDate !== today) {
                const userStats = await getUserProfileStats();
                const recommendations = await AIEngine.getRecommendations();
                
                let topRec = 'General Studies';
                let topTime = '25';
                if (recommendations && recommendations.length > 0) {
                    topRec = recommendations[0].title;
                    topTime = recommendations[0].time.toString(); 
                }

                setBriefingData({ 
                    streak: userStats?.streak || 0, 
                    topSubject: topRec,
                    time: topTime
                });
                
                setBriefingVisible(true);
                await AsyncStorage.setItem('LAST_BRIEFING_DATE', today);
            }
        } catch (e) {
            console.log("Error checking daily briefing:", e);
        }
    };
    
    setTimeout(() => {
        checkDailyBriefing();
    }, 1000);
  }, []);

  // 1. NAME FETCHING 
  useEffect(() => {
    if (!currentUser) return;
    if (currentUser.displayName) setUserName(currentUser.displayName);
    const unsubscribe = firestore()
        .collection('users')
        .doc(currentUser.uid)
        .onSnapshot(doc => {
            if (doc.exists()) {
                const userData = doc.data();
                const realName = userData?.name || userData?.fullName || userData?.displayName;
                if (realName) setUserName(realName);
            }
        });
    return () => unsubscribe();
  }, [currentUser]);

  // 2. ANALYTICS & GRAPH DATA 
  useEffect(() => {
    loadAnalytics();
    const syncDelay = setTimeout(() => { loadAnalytics(); }, 1500);
    return () => clearTimeout(syncDelay);
  }, [selectedDate, data]); 

  useEffect(() => {
      if (listReady) {
          try {
              dateListRef.current?.scrollToIndex({ index: 25, animated: true, viewPosition: 0.5 });
          } catch (e) { }
      }
  }, [listReady]);

  const loadAnalytics = async () => {
      const recommendations = await AIEngine.getRecommendations();
      const currentWater = await AIEngine.getDailyWaterIntake();
      const decayData = await AIEngine.getMemoryDecayList(); 
      
      setAiRecs(recommendations);
      setHydration(currentWater);
      setMemoryDecay(decayData); 

      try {
        const history = await getSessionHistory();
        if (!history) return;
        setRawHistory(history); 

        let dayMinutes = 0;
        let sevenDayFocusSum = 0, sevenDayFocusCount = 0, sevenDayStruggles = 0, sevenDayTotalSessions = 0;
        const todayForMath = new Date();
        
        const preciseToday = new Date();
        preciseToday.setHours(0,0,0,0);

        history.forEach((session: any) => {
            const sDate = new Date(session.start_time);
            
            const compareDate = new Date(sDate);
            compareDate.setHours(0,0,0,0);
            
            if (compareDate.getTime() === preciseToday.getTime()) {
                const sessionMins = session.actual_duration > 0 ? session.actual_duration : 1;
                dayMinutes += sessionMins;
            }

            const diffTime = Math.abs(todayForMath.getTime() - sDate.getTime());
            const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)); 

            if (diffDays <= 7) {
                if (session.rhythm_score !== undefined && session.rhythm_score !== null) {
                    sevenDayFocusSum += session.rhythm_score;
                    sevenDayFocusCount++;
                }
                if (session.user_decision === 'ABORT' || session.user_decision === 'RESTART') {
                    sevenDayStruggles++;
                }
                sevenDayTotalSessions++;
            }
        });

        setDailyMinutes(dayMinutes);
        if (sevenDayFocusCount > 0) {
            setFocusValue(Math.round((sevenDayFocusSum / sevenDayFocusCount) * 100));
        } else {
            setFocusValue(-1);
        }
        
        const calcFatigue = sevenDayTotalSessions > 0 ? Math.round((sevenDayStruggles / sevenDayTotalSessions) * 100) : 0;
        setFatigueValue(calcFatigue);

        if (history.length >= 3) {
            const lastThree = history.slice(0, 3);
            const isFlowing = lastThree.every((s: any) => s.rhythm_score === 1 && s.user_decision !== 'ABORT');
            setIsFlowState(isFlowing);
        } else {
            setIsFlowState(false);
        }

        const today = new Date();
        today.setHours(0,0,0,0);
        const newConsData = [0,0,0,0,0,0,0];
        const newConsLabels = ['','','','','','',''];

        for(let i=0; i<7; i++) {
            const d = new Date(today);
            d.setDate(today.getDate() - (6 - i));
            newConsLabels[i] = d.toLocaleDateString('en-US', {weekday: 'short'}).charAt(0);
            
            let dayTotal = 0;
            history.forEach((session: any) => {
                const sessionDate = new Date(session.start_time);
                if (isSameDate(sessionDate, d)) {
                    const sessionMins = session.actual_duration > 0 ? session.actual_duration : 1;
                    dayTotal += sessionMins;
                }
            });
            newConsData[i] = dayTotal;
        }
        setConsistencyData(newConsData);
        setConsistencyLabels(newConsLabels);

      } catch (error) {
        console.log("Error loading stats:", error);
      }
  };

  const onRefresh = React.useCallback(async () => {
    setRefreshing(true);
    await loadAnalytics();
    setTimeout(() => setRefreshing(false), 1000);
  }, []);

  const handleDrinkWater = async () => {
      if (hydration >= 8) return; 
      const newAmount = await AIEngine.logWaterIntake();
      if (newAmount > 0 && newAmount <= 8) {
          Animated.sequence([
              Animated.timing(dropAnims[newAmount - 1], { toValue: 1.8, duration: 200, useNativeDriver: true }),
              Animated.spring(dropAnims[newAmount - 1], { toValue: 1, friction: 3, tension: 40, useNativeDriver: true })
          ]).start();
      }
      setHydration(newAmount);
  };

  const initializeQuickLaunch = () => {
      if (quickLaunchSubject.trim() === '') {
          Alert.alert("Input Required", "Please enter what you are studying.");
          return;
      }
      Keyboard.dismiss();
      setQuickLaunchVisible(false);
      
      const quickMission = {
          id: Date.now().toString(),
          title: quickLaunchSubject,
          topics: []
      };
      
      setQuickLaunchSubject(''); 
      onMissionStart(quickMission);
  };

  const handleDashboardAbort = async () => {
      if (activeMission) {
          const topicName = activeMission.topics && activeMission.topics.length > 0 ? (activeMission.topics[0].name || activeMission.topics[0].text) : "Aborted Quick Session";
          await saveSession(
              activeMission.title || "General", 
              topicName, 
              0,         
              0,         
              'ABORT',   
              'STANDARD'
          );
          await AsyncStorage.removeItem('ADAPTISTUDY_TIMER_STATE');
      }
      onAbortMission();
      loadAnalytics();
  };

  //  Execute AI Syllabus Generation
  const handleGenerateSyllabus = async () => {
      const daysInt = parseInt(architectDays);
      if (architectSubject.trim() === '' || isNaN(daysInt) || daysInt <= 0 || daysInt > 30) {
          Alert.alert("Invalid Input", "Please provide a valid subject and timeframe (1-30 days).");
          return;
      }

      Keyboard.dismiss();
      setIsGeneratingSyllabus(true);

      try {
          const syllabus = await AIEngine.generateSyllabus(architectSubject, daysInt);
          
          if (!onSaveAIMission) {
              throw new Error("Syllabus saving hook is missing in App.tsx!");
          }

          // Push each day as a separate mission into the user's queue
          for (let i = 0; i < syllabus.length; i++) {
              const dayPlan = syllabus[i];
              
              // Map AI's topics to our Topic interface format
              const formattedTopics = dayPlan.topics.map((t: any, idx: number) => ({
                  id: Date.now() + idx + Math.random(), // guarantee uniqueness
                  text: t.text,
                  name: t.text,
                  duration: t.duration
              }));

              // We add a tiny delay so Firebase timestamps them sequentially
              await new Promise(resolve => setTimeout(resolve, 500));
              
              // Trigger the save function passed from App.tsx
              onSaveAIMission(dayPlan.title, formattedTopics);
          }

          setArchitectVisible(false);
          setArchitectSubject('');
          Alert.alert("Architect Protocol Complete", `Generated ${daysInt} daily missions for ${architectSubject}. Your queue has been updated.`);

      } catch (error: any) {
          Alert.alert("Generation Failed", error.message || "The AI encountered an error.");
      } finally {
          setIsGeneratingSyllabus(false);
      }
  };

  const isSameDate = (d1: Date, d2: Date) => d1.getDate() === d2.getDate() && d1.getMonth() === d2.getMonth() && d1.getFullYear() === d2.getFullYear();
  const getDaysInMonth = (date: Date) => new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
  const getFirstDayOffset = (date: Date) => { const day = new Date(date.getFullYear(), date.getMonth(), 1).getDay(); return day === 0 ? 6 : day - 1; };
  const changeMonth = (increment: number) => { const newDate = new Date(viewDate); newDate.setMonth(newDate.getMonth() + increment); setViewDate(newDate); };

  const handleEditMission = (id: string) => { setSelectedMissionId(id); setModalVisible(true); };
  const saveTitle = (text: string) => { if (currentMission) onUpdateMission(currentMission.id, text); };
  const deleteMission = () => {
    if (currentMission) {
        Alert.alert("Abort Mission?", "Permanently delete this subject?", [
            { text: "Cancel", style: "cancel" },
            { text: "Delete", style: "destructive", onPress: () => { onDeleteMission(currentMission.id); setModalVisible(false); }}
        ]);
    }
  };
  
  const addNewTopic = () => {
      const mins = parseInt(newTopicDuration);
      if (newTopicText.trim().length === 0 || isNaN(mins) || mins <= 0) { 
          Alert.alert("Input Error", "Please provide a valid topic name and duration."); 
          return; 
      }
      if (currentMission) { 
          onAddTopic(currentMission.id, newTopicText, mins); 
          setNewTopicText(''); 
          setNewTopicDuration(''); 
          Keyboard.dismiss(); 
      }
  };

  const handleAIOptimizedPress = () => {
      if (aiRecs.length > 0) {
          const topRec = aiRecs[0];
          Alert.alert("AI Catch-Up Mission", `Based on your history, the AI recommends studying ${topRec.title} for ${topRec.time} minutes.`, [
              { text: "Not Now", style: "cancel" },
              { text: "Initialize", style: "default", onPress: onAddPress } 
          ]);
      }
  };

  const handleSafeMissionStart = (mission: any) => {
      const missionTotalMins = mission.topics.reduce((acc: number, t: any) => acc + (Number(t.duration) || 0), 0);
      if (missionTotalMins >= 60 && fatigueValue >= 70) {
          Alert.alert("⚠️ BURNOUT WARNING", "Commander, executing this full queue without a long break will spike your fatigue to dangerous levels. Recommend splitting into two sessions.", [
              { text: "Abort", style: "cancel" },
              { text: "Proceed Anyway", style: "destructive", onPress: () => onMissionStart(mission) }
          ]);
      } else {
          onMissionStart(mission);
      }
  };

  const openTimeMachine = (date: Date) => {
      let dayMins = 0;
      let missionCount = 0;
      let struggles = 0;

      rawHistory.forEach((session: any) => {
          const sDate = new Date(session.start_time);
          if (isSameDate(sDate, date)) {
              dayMins += (session.actual_duration > 0 ? session.actual_duration : 1);
              missionCount++;
              if (session.user_decision === 'ABORT' || session.user_decision === 'RESTART') {
                  struggles++;
              }
          }
      });

      const dayFatigue = missionCount > 0 ? Math.round((struggles / missionCount) * 100) : 0;
      
      setSelectedDate(date);
      setTimeMachineData({ mins: dayMins, missions: missionCount, fatigue: dayFatigue });
      setViewingTimeMachine(true);
  };

  const isMissionDone = activeMission?.topics?.length > 0 && activeMission.topics.every((t: any) => t.isCompleted);
  const showActiveCard = activeMission && !isMissionDone;

  const generateDates = () => {
      const dates = [];
      const today = new Date();
      for (let i = -25; i <= 5; i++) {
          const d = new Date(today);
          d.setDate(today.getDate() + i);
          dates.push(d);
      }
      return dates;
  };
  const dateData = generateDates();

  const handleMetricPress = (type: 'focus' | 'fatigue') => {
      if (activeMetric === type) {
          setActiveMetric('none');
          setShowFormulas(false);
      } else {
          setActiveMetric(type);
          setShowFormulas(true);
      }
  };

  const renderLineChart = () => {
      const GRAPH_HEIGHT = 70;
      const chartWidth = width - 100; 
      const maxVal = Math.max(...consistencyData, 10); 
      const points = consistencyData.map((val, i) => {
          const x = i * (chartWidth / 6); 
          const y = GRAPH_HEIGHT - ((val / maxVal) * GRAPH_HEIGHT);
          return { x, y };
      });

      return (
          <View style={{ marginTop: 20 }}>
              <View style={{ height: GRAPH_HEIGHT, width: chartWidth, alignSelf: 'center', position: 'relative' }}>
                  {points.map((p, i) => {
                      if (i === points.length - 1) return null;
                      const p2 = points[i+1];
                      const length = Math.sqrt(Math.pow(p2.x - p.x, 2) + Math.pow(p2.y - p.y, 2));
                      const angle = Math.atan2(p2.y - p.y, p2.x - p.x) * (180 / Math.PI);
                      const cx = (p.x + p2.x) / 2;
                      const cy = (p.y + p2.y) / 2;
                      return (
                          <View key={`line-${i}`} style={{ position: 'absolute', left: cx - length / 2, top: cy - 1, width: length, height: 2, backgroundColor: THEME.accent, transform: [{ rotate: `${angle}deg` }], zIndex: 1 }} />
                      );
                  })}
                  {points.map((p, i) => {
                      const isToday = i === 6; 
                      return (
                          <View key={`dot-${i}`} style={{ position: 'absolute', left: p.x - 6, top: p.y - 6, width: 12, height: 12, borderRadius: 6, backgroundColor: isToday ? THEME.success : THEME.textMain, borderWidth: 2, borderColor: THEME.cardBg, zIndex: 10 }} />
                      )
                  })}
              </View>
              <View style={{ height: 20, width: chartWidth, alignSelf: 'center', marginTop: 15, position: 'relative' }}>
                  {consistencyLabels.map((day, i) => (
                      <Text key={`label-${i}`} style={[ styles.graphDayText, i === 6 && { color: THEME.success }, { position: 'absolute', left: i * (chartWidth / 6) - 10 } ]}>{day}</Text>
                  ))}
              </View>
          </View>
      );
  };

  return (
    <View style={styles.container} onTouchStart={handleTouchStart} onTouchEnd={handleTouchEnd}>
      <StatusBar barStyle="light-content" backgroundColor={THEME.bg} />

      <View style={styles.headerCard}>
          <View style={styles.headerContent}>
              <View style={styles.avatarCircle}>
                  <Text style={styles.avatarText}>{userName.charAt(0).toUpperCase()}</Text>
              </View>
              <View style={{marginLeft: 15, flex: 1}}>
                  <Text style={styles.greetingTitle}>Welcome Back</Text>
                  <Text style={styles.userNameText} numberOfLines={1}>{userName}</Text>
              </View>
              <View style={styles.headerIcons}>
                 <TouchableOpacity style={styles.actionBtnThunder} onPress={onUrgentStart}>
                     <Icon name="lightning-bolt" size={24} color={THEME.warning} />
                 </TouchableOpacity>
                 <TouchableOpacity style={styles.actionBtnCalendar} onPress={() => {setViewingTimeMachine(false); setCalendarVisible(true);}}>
                     <Icon name="calendar-month" size={24} color="#FFF" />
                 </TouchableOpacity>
              </View>
          </View>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={THEME.accent} />}>

        <View style={styles.dateStripContainer}>
             <FlatList
                ref={dateListRef}
                data={dateData}
                horizontal
                showsHorizontalScrollIndicator={false}
                keyExtractor={(_, index) => index.toString()}
                getItemLayout={(_, index) => ({ length: 71, offset: 71 * index, index })}
                onLayout={() => setListReady(true)} 
                renderItem={({ item }) => {
                    const isSelected = isSameDate(item, selectedDate);
                    return (
                        <TouchableOpacity style={[styles.dateItem, isSelected && styles.dateItemActive]} onPress={() => setSelectedDate(item)}>
                            <Text style={[styles.dayText, isSelected && styles.textActive]}>{item.toLocaleDateString('en-US', { weekday: 'short' }).toUpperCase()}</Text>
                            <Text style={[styles.dateNumText, isSelected && styles.textActive]}>{item.getDate()}</Text>
                        </TouchableOpacity>
                    );
                }}
             />
        </View>

        <View style={styles.metricsHeader}>
            <Text style={styles.sectionLabel}>TODAY'S METRICS</Text>
            <Text style={styles.metricsValueGreen}>{dailyMinutes} MIN FOCUSED</Text>
        </View>

        {showActiveCard && (
          <View style={styles.activeMissionContainer}>
            <Text style={[styles.sectionLabel, {color: THEME.accent, marginBottom: 10}]}>LIVE SESSION</Text>
            <TouchableOpacity style={styles.activeCard} onPress={() => handleSafeMissionStart(activeMission)} activeOpacity={0.95}>
              <View style={styles.activeCardHeader}>
                <View style={styles.activeIconContainer}><Icon name="bullseye-arrow" size={28} color="#FFF" /></View>
                <View style={{ flex: 1, marginLeft: 15 }}>
                  <Text style={styles.activeTitle}>{activeMission.title}</Text>
                  <Text style={styles.activeStatus}>IN PROGRESS</Text>
                </View>
              </View>
              <View style={styles.activeActions}>
                <TouchableOpacity style={styles.abortBtn} onPress={handleDashboardAbort}><Text style={styles.abortText}>ABORT</Text></TouchableOpacity>
                <TouchableOpacity style={styles.resumeBtn} onPress={() => handleSafeMissionStart(activeMission)}><Text style={styles.resumeText}>RESUME</Text><Icon name="arrow-right" size={16} color="#FFF" /></TouchableOpacity>
              </View>
            </TouchableOpacity>
          </View>
        )}

        <View style={styles.statsRow}>
             <TouchableOpacity activeOpacity={0.8} onPress={() => handleMetricPress('focus')} style={[styles.metricCard, activeMetric === 'focus' && { borderColor: THEME.success }]}>
                 <View style={styles.metricHeader}>
                     <Text style={styles.metricLabel}>FOCUS</Text>
                     <Icon name="brain" size={20} color={activeMetric === 'focus' ? THEME.success : THEME.accent} />
                 </View>
                 <Text style={styles.metricBigValue}>{focusValue >= 0 ? `${focusValue}%` : '--'}</Text>
                 <View style={styles.metricBarBg}>
                     <View style={[styles.metricBarFill, { width: `${focusValue >= 0 ? focusValue : 0}%`, backgroundColor: activeMetric === 'focus' ? THEME.success : THEME.accent }]} />
                 </View>
             </TouchableOpacity>

             <TouchableOpacity activeOpacity={0.8} onPress={() => handleMetricPress('fatigue')} style={[styles.metricCard, activeMetric === 'fatigue' && { borderColor: '#FF6B6B' }]}>
                 <View style={styles.metricHeader}>
                     <Text style={styles.metricLabel}>FATIGUE</Text>
                     <Icon name="heart-pulse" size={20} color="#FF6B6B" />
                 </View>
                 <Text style={styles.metricBigValue}>{fatigueValue >= 0 ? `${fatigueValue}%` : '--'}</Text>
                 <View style={styles.metricBarBg}>
                     <View style={[styles.metricBarFill, { width: `${fatigueValue >= 0 ? fatigueValue : 0}%`, backgroundColor: '#FF6B6B' }]} />
                 </View>
             </TouchableOpacity>
        </View>

        {showFormulas && (
             <View style={styles.formulaBox}>
                 <Text style={styles.formulaTitle}>Calculation Engine</Text>
                 {activeMetric === 'focus' ? (
                     <Text style={styles.formulaText}>Focus = (Sum of Rhythm Scores) ÷ (Total Sessions Completed)</Text>
                 ) : (
                     <Text style={styles.formulaText}>Fatigue = (Aborted Sessions ÷ Total Attempts) × 100</Text>
                 )}
             </View>
        )}

        {!showActiveCard && (
            <View style={{ paddingHorizontal: 20, marginBottom: 25 }}>
                <TouchableOpacity style={styles.launchZoneBtn} onPress={() => setQuickLaunchVisible(true)}>
                    <Icon name="timer-sand" size={24} color="#FFF" style={{marginRight: 10}} />
                    <Text style={styles.launchZoneText}>ENTER THE ZONE</Text>
                </TouchableOpacity>
            </View>
        )}

        {isFlowState && (
            <View style={styles.flowStateContainer}>
                <Icon name="fire" size={16} color="#FFD93D" />
                <Text style={styles.flowStateText}>FLOW STATE ACTIVE</Text>
            </View>
        )}

        <View style={[styles.hydrationContainer, hydration === 8 && styles.hydrationContainerOptimal]}>
            <View style={{flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10}}>
                <Text style={styles.sectionLabel}>HYDRATION CHECK</Text>
                {hydration === 8 ? (
                    <Text style={[styles.hydrationText, {color: THEME.success, textShadowColor: THEME.success, textShadowRadius: 10}]}>OPTIMAL</Text>
                ) : (
                    <Text style={styles.hydrationText}>{hydration}/8 Glasses</Text>
                )}
            </View>
            <View style={styles.waterDropsRow}>
                {[...Array(8)].map((_, i) => (
                    <TouchableOpacity key={i} onPress={handleDrinkWater} activeOpacity={0.7} disabled={hydration >= 8}>
                        <Animated.View style={{ transform: [{ scale: dropAnims[i] }] }}>
                            <Icon name={i < hydration ? "water" : "water-outline"} size={32} color={i < hydration ? (hydration === 8 ? THEME.success : THEME.info) : THEME.textSub} />
                        </Animated.View>
                    </TouchableOpacity>
                ))}
            </View>
        </View>

        <View style={styles.sectionHeaderRow}>
             <Text style={styles.sectionTitle}>Missions</Text>
             {aiRecs.length > 0 && (
                 <TouchableOpacity onPress={handleAIOptimizedPress} style={styles.aiBadge}>
                     <Icon name="robot-outline" size={12} color="#FFF" />
                     <Text style={styles.aiBadgeText}>AI OPTIMIZED</Text>
                 </TouchableOpacity>
             )}
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.missionsScroll}>
            {/*  The AI Syllabus Builder Button */}
            <View style={{ flexDirection: 'column', gap: 10, marginRight: 15 }}>
                <TouchableOpacity style={[styles.addCard, { height: 75, marginRight: 0 }]} onPress={onAddPress}>
                    <Icon name="plus" size={24} color="#FFF" />
                    <Text style={[styles.addCardTitle, { marginTop: 5, fontSize: 12 }]}>Manual</Text>
                </TouchableOpacity>
                
                <TouchableOpacity style={[styles.addCard, { height: 75, marginRight: 0, borderColor: THEME.accent, backgroundColor: 'rgba(114, 15, 50, 0.1)' }]} onPress={() => setArchitectVisible(true)}>
                    <Icon name="brain" size={24} color={THEME.accent} />
                    <Text style={[styles.addCardTitle, { marginTop: 5, fontSize: 12, color: THEME.accent }]}>AI Builder</Text>
                </TouchableOpacity>
            </View>

            {data && data.length > 0 && data.filter(item => {
                 const isMissionFullyComplete = item.topics.length > 0 && item.topics.every(t => t.isCompleted);
                 return !isMissionFullyComplete; 
              }).map((item) => {
              const missionTotalMins = item.topics.reduce((acc, t) => acc + (Number(t.duration) || 0), 0);
              
              const decayInfo = memoryDecay.find(d => d.subject.toLowerCase() === item.title.toLowerCase());
              const isDecaying = decayInfo && decayInfo.retention < 60; 

              return (
                <TouchableOpacity key={item.id} style={styles.missionCard} onPress={() => handleEditMission(item.id)}>
                    <View style={{flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', width: '100%'}}>
                        <TouchableOpacity style={styles.cardPlayBtn} onPress={() => handleSafeMissionStart(item)}>
                            <Icon name="play" size={20} color="#FFF" />
                        </TouchableOpacity>
                        
                        {isDecaying && (
                            <View style={styles.decayBadge}>
                                <Icon name="brain" size={10} color="#FF6B6B" />
                                <Text style={styles.decayBadgeText}>{decayInfo.retention}%</Text>
                            </View>
                        )}
                    </View>
                    <View>
                        <Text style={styles.missionTitle} numberOfLines={1}>{item.title}</Text>
                        <Text style={styles.missionSub} numberOfLines={1}>{missionTotalMins} min total</Text>
                    </View>
                </TouchableOpacity>
              );
            })}
        </ScrollView>

        <View style={styles.consistencyContainer}>
            <Text style={styles.sectionLabel}>CONSISTENCY (LAST 7 DAYS)</Text>
            {renderLineChart()}
        </View>

      </ScrollView>

      {/* Bottom Navigation */}
      <View style={styles.bottomNavContainer}>
          <View style={styles.bottomNavCapsule}>
              <TouchableOpacity style={styles.navItem} onPress={() => {}}><Icon name="home-variant" size={28} color={THEME.accent} /></TouchableOpacity>
              <View style={styles.navDivider} />
              
              <TouchableOpacity style={styles.navItem} onPress={onVaultPress}><Icon name="book-open-page-variant" size={26} color={THEME.textSub} /></TouchableOpacity>
              <View style={styles.navDivider} />

              <TouchableOpacity style={styles.navItem} onPress={onStatsPress}><Icon name="chart-line" size={26} color={THEME.textSub} /></TouchableOpacity>
              <View style={styles.navDivider} />
              
              <TouchableOpacity style={styles.navItem} onPress={onProfilePress}><Icon name="account" size={26} color={THEME.textSub} /></TouchableOpacity>
          </View>
      </View>

      {/*  AI Syllabus Architect Modal */}
      <Modal animationType="fade" transparent={true} visible={architectVisible} onRequestClose={() => { if(!isGeneratingSyllabus) setArchitectVisible(false); }}>
          <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={styles.quickLaunchOverlay}>
              <View style={[styles.quickLaunchContent, { borderColor: '#8B5CF6' }]}>
                  <View style={styles.quickLaunchHeader}>
                      <Icon name="robot-outline" size={24} color="#8B5CF6" />
                      <Text style={[styles.quickLaunchTitle, { color: '#8B5CF6' }]}>AI Syllabus Architect</Text>
                      {!isGeneratingSyllabus && (
                          <TouchableOpacity onPress={() => setArchitectVisible(false)}>
                              <Icon name="close" size={24} color={THEME.textSub} />
                          </TouchableOpacity>
                      )}
                  </View>
                  
                  {isGeneratingSyllabus ? (
                      <View style={{ alignItems: 'center', paddingVertical: 40 }}>
                          <ActivityIndicator size="large" color="#8B5CF6" style={{ marginBottom: 20, transform: [{scale: 1.5}] }} />
                          <Text style={{ color: '#FFF', fontSize: 16, fontWeight: 'bold' }}>Generating Curriculum...</Text>
                          <Text style={{ color: THEME.textSub, fontSize: 13, marginTop: 10, textAlign: 'center' }}>Breaking down the subject and optimizing time blocks.</Text>
                      </View>
                  ) : (
                      <>
                          <Text style={styles.quickLaunchSub}>What do you need to learn, and how many days do you have?</Text>
                          
                          <Text style={styles.inputLabel}>Subject / Goal</Text>
                          <TextInput
                              style={[styles.quickLaunchInput, { marginBottom: 15 }]}
                              placeholder="e.g., Python Programming"
                              placeholderTextColor={THEME.textSub}
                              value={architectSubject}
                              onChangeText={setArchitectSubject}
                          />

                          <Text style={styles.inputLabel}>Number of Days</Text>
                          <TextInput
                              style={styles.quickLaunchInput}
                              placeholder="e.g., 5"
                              placeholderTextColor={THEME.textSub}
                              keyboardType="numeric"
                              value={architectDays}
                              onChangeText={setArchitectDays}
                              maxLength={2}
                          />

                          <TouchableOpacity style={[styles.quickLaunchGoBtn, { backgroundColor: '#8B5CF6' }]} onPress={handleGenerateSyllabus}>
                              <Text style={styles.quickLaunchGoText}>BUILD SYLLABUS</Text>
                          </TouchableOpacity>
                      </>
                  )}
              </View>
          </KeyboardAvoidingView>
      </Modal>

      <Modal animationType="fade" transparent={true} visible={quickLaunchVisible} onRequestClose={() => setQuickLaunchVisible(false)}>
          <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={styles.quickLaunchOverlay}>
              <View style={styles.quickLaunchContent}>
                  <View style={styles.quickLaunchHeader}>
                      <Icon name="rocket-launch" size={24} color={THEME.accent} />
                      <Text style={styles.quickLaunchTitle}>Initialize Session</Text>
                      <TouchableOpacity onPress={() => setQuickLaunchVisible(false)}>
                          <Icon name="close" size={24} color={THEME.textSub} />
                      </TouchableOpacity>
                  </View>
                  
                  <Text style={styles.quickLaunchSub}>What is your objective? The AI will calculate the optimal focus time.</Text>
                  
                  <TextInput
                      style={styles.quickLaunchInput}
                      placeholder="e.g., Python Arrays, Calculus, Reading..."
                      placeholderTextColor={THEME.textSub}
                      value={quickLaunchSubject}
                      onChangeText={setQuickLaunchSubject}
                      autoFocus
                      returnKeyType="go"
                      onSubmitEditing={initializeQuickLaunch}
                  />

                  <TouchableOpacity style={styles.quickLaunchGoBtn} onPress={initializeQuickLaunch}>
                      <Text style={styles.quickLaunchGoText}>ENGAGE AUTOPILOT</Text>
                  </TouchableOpacity>
              </View>
          </KeyboardAvoidingView>
      </Modal>

      <Modal animationType="fade" transparent={true} visible={briefingVisible} onRequestClose={() => setBriefingVisible(false)}>
          <View style={styles.briefingOverlay}>
              <View style={styles.briefingContent}>
                  <View style={styles.briefingIconRing}>
                      <Icon name="robot" size={40} color={THEME.accent} />
                  </View>
                  <Text style={styles.briefingTitle}>Daily Briefing</Text>
                  
                  <Text style={styles.briefingBody}>
                      Good morning, Commander. You have a <Text style={{color: THEME.warning, fontWeight: 'bold'}}>{briefingData.streak}-day streak</Text> on the line. 
                  </Text>
                  
                  <View style={styles.briefingTargetBox}>
                      <Text style={styles.briefingTargetLabel}>AI RECOMMENDED START</Text>
                      <Text style={styles.briefingTargetSubject}>{briefingData.topSubject}</Text>
                      <Text style={styles.briefingTargetTime}>{briefingData.time} Minutes</Text>
                  </View>

                  <TouchableOpacity style={styles.briefingBtn} onPress={() => setBriefingVisible(false)}>
                      <Text style={styles.briefingBtnText}>ACKNOWLEDGE</Text>
                  </TouchableOpacity>
              </View>
          </View>
      </Modal>

      <Modal animationType="slide" transparent={true} visible={modalVisible} onRequestClose={() => setModalVisible(false)}>
            <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={styles.modalOverlay}>
                <View style={styles.modalContent}>
                    <View style={styles.modalHeader}>
                        <Text style={styles.modalTitle}>Mission Control</Text>
                        <TouchableOpacity onPress={() => setModalVisible(false)}><Icon name="close" size={24} color="#FFF" /></TouchableOpacity>
                    </View>
                    <Text style={styles.inputLabel}>Mission Name</Text>
                    <TextInput style={styles.modalInput} value={currentMission?.title || ''} onChangeText={saveTitle} placeholderTextColor="rgba(255,255,255,0.4)"/>
                    <Text style={[styles.inputLabel, {marginTop: 10}]}>Topics</Text>
                    <View style={styles.topicListContainer}>
                        <ScrollView style={{maxHeight: 200}}>
                            {currentMission?.topics.map((topic, index) => (
                                <View key={topic.id} style={styles.topicRow}>
                                    <View style={styles.topicNumber}><Text style={{color: '#FFF', fontWeight:'bold', fontSize:10}}>{index + 1}</Text></View>
                                    <TextInput style={[styles.topicInput, {flex: 1}]} value={topic.name || topic.text} onChangeText={(text) => onUpdateTopic(currentMission.id, Number(topic.id), text)} placeholder="Topic..." placeholderTextColor="rgba(255,255,255,0.3)" />
                                    <TextInput style={styles.topicTimeInput} value={String(topic.duration || 0)} onChangeText={(val) => { if(onUpdateTopicDuration) onUpdateTopicDuration(currentMission.id, Number(topic.id), parseInt(val)||0); }} keyboardType="numeric" maxLength={3} />
                                    <TouchableOpacity onPress={() => onDeleteTopic(currentMission.id, Number(topic.id))} style={styles.deleteTopicBtn}><Icon name="trash-can-outline" size={18} color="#FF6B6B" /></TouchableOpacity>
                                </View>
                            ))}
                        </ScrollView>
                        <View style={styles.addTopicRow}>
                            <TextInput style={[styles.topicInput, { flex: 1, marginRight: 10 }]} placeholder="+ New topic..." placeholderTextColor="rgba(255,255,255,0.4)" value={newTopicText} onChangeText={setNewTopicText} />
                            <TextInput style={[styles.topicInput, { width: 60, textAlign: 'center' }]} placeholder="Min" placeholderTextColor="rgba(255,255,255,0.4)" value={newTopicDuration} onChangeText={setNewTopicDuration} keyboardType="numeric" maxLength={3} />
                            <TouchableOpacity style={styles.addTopicBtn} onPress={addNewTopic}><Icon name="plus" size={24} color="#FFF" /></TouchableOpacity>
                        </View>
                    </View>
                    <TouchableOpacity style={styles.deleteButton} onPress={deleteMission}><Icon name="trash-can-outline" size={20} color="#FF6B6B" /><Text style={styles.deleteButtonText}>Abort Mission</Text></TouchableOpacity>
                </View>
            </KeyboardAvoidingView>
      </Modal>

      <Modal animationType="fade" transparent={true} visible={calendarVisible} onRequestClose={() => setCalendarVisible(false)}>
            <View style={styles.calendarOverlay}>
                <View style={styles.calendarContent}>
                    
                    {!viewingTimeMachine ? (
                        <>
                            <View style={styles.calendarHeaderRow}>
                                 <TouchableOpacity onPress={() => changeMonth(-1)} style={styles.calNavBtn}><Icon name="chevron-left" size={28} color="#FFF" /></TouchableOpacity>
                                 <View style={{alignItems: 'center'}}>
                                    <Text style={styles.calendarTitle}>{viewDate.toLocaleString('default', { month: 'long' }).toUpperCase()}</Text>
                                    <Text style={styles.calendarYear}>{viewDate.getFullYear()}</Text>
                                 </View>
                                 <TouchableOpacity onPress={() => changeMonth(1)} style={styles.calNavBtn}><Icon name="chevron-right" size={28} color="#FFF" /></TouchableOpacity>
                            </View>
                            <View style={styles.calendarWeekRow}>
                                {['MON','TUE','WED','THU','FRI','SAT','SUN'].map((day, i) => <Text key={i} style={styles.calendarWeekText}>{day}</Text>)}
                            </View>
                            <View style={styles.calendarGrid}>
                                {Array.from({ length: getFirstDayOffset(viewDate) }).map((_, i) => <View key={`empty-${i}`} style={styles.calendarDay} />)}
                                {Array.from({ length: getDaysInMonth(viewDate) }, (_, i) => i + 1).map((day) => {
                                    const date = new Date(viewDate.getFullYear(), viewDate.getMonth(), day);
                                    const isSelected = isSameDate(date, selectedDate);
                                    return (
                                        <TouchableOpacity key={day} style={[styles.calendarDay, isSelected && styles.calendarDayActive]} onPress={() => openTimeMachine(date)}>
                                            <Text style={[styles.calendarDayText, isSelected && styles.calendarDayTextActive]}>{day}</Text>
                                            {isSelected && <View style={styles.activeDot} />}
                                        </TouchableOpacity>
                                    );
                                })}
                            </View>
                            <TouchableOpacity style={styles.closeCalendarBtn} onPress={() => setCalendarVisible(false)}><Text style={styles.closeButtonText}>CLOSE LOG</Text></TouchableOpacity>
                        </>
                    ) : (
                        <View style={styles.timeMachineView}>
                            <View style={{flexDirection: 'row', justifyContent: 'space-between', width: '100%', marginBottom: 20}}>
                                <TouchableOpacity onPress={() => setViewingTimeMachine(false)}><Icon name="arrow-left" size={24} color="#FFF" /></TouchableOpacity>
                                <Icon name="history" size={24} color={THEME.accent} />
                            </View>
                            
                            <Text style={styles.tmDateTitle}>{selectedDate.toLocaleDateString('default', { month: 'long', day: 'numeric', year: 'numeric' })}</Text>
                            <Text style={styles.tmSubtitle}>Daily Logbook Entry</Text>

                            <View style={styles.tmStatsContainer}>
                                <View style={styles.tmStatBox}>
                                    <Icon name="clock-time-four-outline" size={28} color={THEME.warning} />
                                    <Text style={styles.tmStatValue}>{timeMachineData?.mins}m</Text>
                                    <Text style={styles.tmStatLabel}>FOCUSED</Text>
                                </View>
                                <View style={styles.tmStatBox}>
                                    <Icon name="flag-checkered" size={28} color={THEME.success} />
                                    <Text style={styles.tmStatValue}>{timeMachineData?.missions}</Text>
                                    <Text style={styles.tmStatLabel}>SESSIONS</Text>
                                </View>
                            </View>

                            <View style={styles.tmFatigueRow}>
                                <Icon name="heart-pulse" size={20} color="#FF6B6B" />
                                <Text style={styles.tmFatigueText}>Recorded Fatigue: {timeMachineData?.fatigue}%</Text>
                            </View>

                            <TouchableOpacity style={[styles.closeCalendarBtn, {marginTop: 20}]} onPress={() => {setViewingTimeMachine(false); setCalendarVisible(false);}}>
                                <Text style={styles.closeButtonText}>RETURN TO DASHBOARD</Text>
                            </TouchableOpacity>
                        </View>
                    )}

                </View>
            </View>
      </Modal>

    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: THEME.bg },
  scrollContent: { paddingBottom: 120 },

  headerCard: { paddingTop: 60, paddingBottom: 15, paddingHorizontal: 20 },
  headerContent: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#1c252e', padding: 15, borderRadius: 20, borderWidth: 1, borderColor: THEME.glassBorder },
  avatarCircle: { width: 45, height: 45, borderRadius: 23, backgroundColor: THEME.accent, justifyContent: 'center', alignItems: 'center' },
  avatarText: { fontSize: 18, fontWeight: 'bold', color: '#FFF' },
  greetingTitle: { color: THEME.textSub, fontSize: 11, letterSpacing: 1 },
  userNameText: { color: '#FFF', fontSize: 18, fontWeight: 'bold' },
  headerIcons: { flexDirection: 'row', gap: 10 },
  actionBtnThunder: { width: 42, height: 42, backgroundColor: '#333', borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
  actionBtnCalendar: { width: 42, height: 42, backgroundColor: '#333', borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
  
  dateStripContainer: { marginTop: 5, paddingHorizontal: 0 },
  dateItem: { width: 55, height: 75, backgroundColor: THEME.glass, borderRadius: 18, justifyContent: 'center', alignItems: 'center', marginRight: 8, marginLeft: 8 },
  dateItemActive: { backgroundColor: THEME.selectedDateBg, transform: [{scale: 1.05}] },
  dayText: { color: THEME.textSub, fontSize: 10, fontWeight: '600', marginBottom: 4 },
  dateNumText: { color: '#FFF', fontSize: 18, fontWeight: 'bold' },
  textActive: { color: '#FFF' },

  metricsHeader: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 25, marginTop: 25, marginBottom: 15, alignItems: 'center' },
  sectionLabel: { color: THEME.textSub, fontSize: 11, fontWeight: 'bold', letterSpacing: 1.5, textTransform: 'uppercase' },
  metricsValueGreen: { color: THEME.success, fontSize: 12, fontWeight: 'bold', letterSpacing: 0.5 },
  
  statsRow: { flexDirection: 'row', gap: 15, paddingHorizontal: 20, marginBottom: 15 },
  metricCard: { flex: 1, backgroundColor: THEME.cardBg, borderRadius: 20, padding: 18, borderWidth: 1, borderColor: THEME.glassBorder },
  metricHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 15 },
  metricLabel: { color: THEME.textSub, fontSize: 11, fontWeight: 'bold', letterSpacing: 1 },
  metricBigValue: { color: '#FFF', fontSize: 28, fontWeight: 'bold', marginBottom: 10 },
  metricBarBg: { height: 4, backgroundColor: 'rgba(255,255,255,0.1)', borderRadius: 2 },
  metricBarFill: { height: 4, borderRadius: 2 },

  flowStateContainer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255, 217, 61, 0.1)', paddingVertical: 8, marginHorizontal: 20, borderRadius: 12, borderWidth: 1, borderColor: 'rgba(255, 217, 61, 0.3)', marginBottom: 15, gap: 8 },
  flowStateText: { color: THEME.warning, fontSize: 12, fontWeight: 'bold', letterSpacing: 2 },

  formulaBox: { marginHorizontal: 20, marginBottom: 15, backgroundColor: 'rgba(255,255,255,0.05)', padding: 15, borderRadius: 15, borderWidth: 1, borderColor: THEME.glassBorder },
  formulaTitle: { color: THEME.accent, fontSize: 10, fontWeight: 'bold', textTransform: 'uppercase', marginBottom: 5 },
  formulaText: { color: '#FFF', fontSize: 13 },

  launchZoneBtn: { flexDirection: 'row', backgroundColor: THEME.accent, paddingVertical: 18, borderRadius: 16, alignItems: 'center', justifyContent: 'center', shadowColor: THEME.accent, shadowOpacity: 0.4, shadowRadius: 15, elevation: 8 },
  launchZoneText: { color: '#FFF', fontSize: 14, fontWeight: 'bold', letterSpacing: 2 },

  quickLaunchOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.8)', justifyContent: 'center', alignItems: 'center', padding: 20 },
  quickLaunchContent: { width: '100%', backgroundColor: '#1c252e', borderRadius: 24, padding: 25, borderWidth: 1, borderColor: THEME.accent },
  quickLaunchHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 15 },
  quickLaunchTitle: { fontSize: 18, fontWeight: 'bold', color: '#FFF', textTransform: 'uppercase', letterSpacing: 1 },
  quickLaunchSub: { fontSize: 13, color: THEME.textSub, marginBottom: 25, lineHeight: 20 },
  quickLaunchInput: { backgroundColor: THEME.glass, color: '#FFF', fontSize: 16, padding: 18, borderRadius: 14, borderWidth: 1, borderColor: THEME.glassBorder, marginBottom: 25 },
  quickLaunchGoBtn: { backgroundColor: THEME.accent, paddingVertical: 16, borderRadius: 14, alignItems: 'center' },
  quickLaunchGoText: { color: '#FFF', fontWeight: 'bold', fontSize: 13, letterSpacing: 1 },

  hydrationContainer: { marginHorizontal: 20, marginBottom: 25, backgroundColor: THEME.cardBg, padding: 20, borderRadius: 20, borderWidth: 1, borderColor: THEME.glassBorder },
  hydrationContainerOptimal: { borderColor: THEME.success, shadowColor: THEME.success, shadowOpacity: 0.2, shadowRadius: 10, elevation: 5 },
  hydrationText: { color: THEME.info, fontSize: 12, fontWeight: 'bold' },
  waterDropsRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 5 },

  consistencyContainer: { marginHorizontal: 20, marginTop: 20, marginBottom: 30, backgroundColor: THEME.cardBg, padding: 20, borderRadius: 20, borderWidth: 1, borderColor: THEME.glassBorder },
  graphDayText: { color: THEME.textSub, fontSize: 10, fontWeight: 'bold', textAlign: 'center', width: 20 },

  activeMissionContainer: { paddingHorizontal: 20, marginBottom: 30 },
  activeCard: { backgroundColor: '#2a1a21', borderRadius: 20, padding: 20, borderWidth: 1, borderColor: THEME.accent },
  activeCardHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 20 },
  activeIconContainer: { width: 40, height: 40, borderRadius: 20, backgroundColor: THEME.accent, justifyContent: 'center', alignItems: 'center' },
  activeTitle: { color: '#FFF', fontSize: 18, fontWeight: 'bold' },
  activeStatus: { color: THEME.success, fontSize: 10, fontWeight: 'bold', marginTop: 4, letterSpacing: 1 },
  activeActions: { flexDirection: 'row', gap: 10 },
  abortBtn: { flex: 1, padding: 14, borderRadius: 14, alignItems: 'center', borderWidth: 1, borderColor: '#FF6B6B' },
  abortText: { color: '#FF6B6B', fontWeight: 'bold', fontSize: 12 },
  resumeBtn: { flex: 2, backgroundColor: THEME.accent, padding: 14, borderRadius: 14, alignItems: 'center', flexDirection: 'row', justifyContent: 'center', gap: 5 },
  resumeText: { color: '#FFF', fontWeight: 'bold', fontSize: 12 },

  sectionHeaderRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 25, marginBottom: 15, gap: 10 },
  sectionTitle: { fontSize: 20, fontWeight: 'bold', color: '#FFF' },
  aiBadge: { flexDirection: 'row', backgroundColor: THEME.glass, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 12, alignItems: 'center', gap: 5, borderWidth: 1, borderColor: THEME.glassBorder },
  aiBadgeText: { fontSize: 10, fontWeight: 'bold', color: '#FFF' },
  
  missionsScroll: { paddingHorizontal: 20 },
  addCard: { width: 100, height: 160, borderRadius: 24, marginRight: 15, justifyContent: 'center', alignItems: 'center', borderWidth: 2, borderColor: 'rgba(255,255,255,0.1)', borderStyle: 'dashed' },
  addCardTitle: { color: '#FFF', marginTop: 10, fontWeight: 'bold' },
  missionCard: { width: 150, height: 160, backgroundColor: THEME.cardBg, borderRadius: 24, padding: 15, marginRight: 15, justifyContent: 'space-between', borderWidth: 1, borderColor: THEME.glassBorder },
  cardPlayBtn: { width: 40, height: 40, borderRadius: 14, backgroundColor: THEME.accent, justifyContent: 'center', alignItems: 'center', marginBottom: 10 },
  missionTitle: { color: '#FFF', fontSize: 16, fontWeight: 'bold' },
  missionSub: { color: THEME.textSub, fontSize: 12 },
  
  decayBadge: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(255, 107, 107, 0.15)', paddingHorizontal: 6, paddingVertical: 4, borderRadius: 8, borderWidth: 1, borderColor: 'rgba(255, 107, 107, 0.4)', gap: 3 },
  decayBadgeText: { color: '#FF6B6B', fontSize: 9, fontWeight: 'bold', letterSpacing: 0.5 },

  bottomNavContainer: { position: 'absolute', bottom: 30, width: '100%', alignItems: 'center' },
  bottomNavCapsule: { flexDirection: 'row', backgroundColor: '#1c252e', borderRadius: 35, paddingHorizontal: 25, paddingVertical: 15, borderWidth: 1, borderColor: THEME.glassBorder, shadowColor: "#000", shadowOpacity: 0.5, shadowRadius: 10, elevation: 10, alignItems: 'center' },
  navItem: { padding: 10 },
  navDivider: { width: 1, height: 20, backgroundColor: 'rgba(255,255,255,0.1)', marginHorizontal: 10 },

  briefingOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.85)', justifyContent: 'center', alignItems: 'center', padding: 20 },
  briefingContent: { width: '100%', backgroundColor: '#1c252e', borderRadius: 24, padding: 30, alignItems: 'center', borderWidth: 1, borderColor: THEME.glassBorder },
  briefingIconRing: { width: 80, height: 80, borderRadius: 40, backgroundColor: 'rgba(114, 15, 50, 0.1)', borderWidth: 2, borderColor: THEME.accent, justifyContent: 'center', alignItems: 'center', marginBottom: 20 },
  briefingTitle: { fontSize: 24, fontWeight: 'bold', color: '#FFF', marginBottom: 15, letterSpacing: 1 },
  briefingBody: { fontSize: 15, color: THEME.textSub, textAlign: 'center', lineHeight: 22, marginBottom: 30 },
  briefingTargetBox: { width: '100%', backgroundColor: 'rgba(255,255,255,0.03)', borderRadius: 16, padding: 20, alignItems: 'center', marginBottom: 30, borderWidth: 1, borderColor: 'rgba(255,255,255,0.05)' },
  briefingTargetLabel: { fontSize: 10, color: THEME.success, fontWeight: 'bold', letterSpacing: 2, marginBottom: 8 },
  briefingTargetSubject: { fontSize: 22, color: '#FFF', fontWeight: 'bold', marginBottom: 5 },
  briefingTargetTime: { fontSize: 14, color: THEME.textSub },
  briefingBtn: { width: '100%', backgroundColor: THEME.accent, paddingVertical: 16, borderRadius: 14, alignItems: 'center', shadowColor: THEME.accent, shadowOpacity: 0.4, shadowRadius: 10, elevation: 5 },
  briefingBtnText: { color: '#FFF', fontWeight: 'bold', fontSize: 14, letterSpacing: 1 },

  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.85)', justifyContent: 'flex-end' },
  modalContent: { backgroundColor: '#1c252e', borderTopLeftRadius: 30, borderTopRightRadius: 30, padding: 25, paddingBottom: 50, maxHeight: '85%' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 25 },
  modalTitle: { fontSize: 18, fontWeight: 'bold', color: '#FFF' },
  inputLabel: { color: THEME.textSub, marginBottom: 10, fontSize: 11, fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: 1 },
  modalInput: { backgroundColor: THEME.glass, color: '#FFF', borderRadius: 14, padding: 15, fontSize: 16, borderWidth: 1, borderColor: THEME.glassBorder, marginBottom: 15 },
  topicListContainer: { backgroundColor: 'rgba(0,0,0,0.2)', borderRadius: 15, padding: 10, marginBottom: 20 },
  topicRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 10, gap: 10 },
  topicNumber: { width: 20, height: 20, borderRadius: 10, backgroundColor: THEME.glass, justifyContent: 'center', alignItems: 'center' },
  topicInput: { backgroundColor: THEME.glass, color: '#FFF', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, flex: 1, borderWidth: 1, borderColor: 'rgba(255,255,255,0.05)' },
  topicTimeInput: { backgroundColor: THEME.glass, color: THEME.warning, borderRadius: 10, paddingHorizontal: 5, paddingVertical: 10, fontSize: 13, width: 50, textAlign: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.05)', fontWeight: 'bold' },
  deleteTopicBtn: { padding: 8 },
  addTopicRow: { flexDirection: 'row', alignItems: 'center', marginTop: 10, gap: 10 },
  addTopicBtn: { width: 44, height: 44, borderRadius: 14, backgroundColor: THEME.accent, justifyContent: 'center', alignItems: 'center' },
  deleteButton: { flexDirection: 'row', backgroundColor: 'rgba(255, 107, 107, 0.1)', borderRadius: 14, padding: 16, alignItems: 'center', justifyContent: 'center', gap: 10, borderWidth: 1, borderColor: 'rgba(255, 107, 107, 0.3)' },
  deleteButtonText: { color: '#FF6B6B', fontWeight: 'bold', fontSize: 14 },
  
  calendarOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.8)', justifyContent: 'center', padding: 20 },
  calendarContent: { backgroundColor: '#1c252e', borderRadius: 30, padding: 25, width: '100%', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)', shadowColor: "#720f32", shadowOpacity: 0.2, shadowRadius: 20 },
  calendarHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 25 },
  calNavBtn: { width: 44, height: 44, backgroundColor: 'rgba(255,255,255,0.05)', borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
  calendarTitle: { fontSize: 18, fontWeight: '900', color: '#FFF', letterSpacing: 2 },
  calendarYear: { fontSize: 12, color: '#720f32', fontWeight: 'bold', letterSpacing: 4 },
  calendarWeekRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 15 },
  calendarWeekText: { color: '#6b7280', width: 40, textAlign: 'center', fontWeight: 'bold', fontSize: 10 },
  calendarGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-start', marginBottom: 25 },
  calendarDay: { width: '13%', aspectRatio: 1, margin: '0.6%', borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.03)', justifyContent: 'center', alignItems: 'center', marginBottom: 5 },
  calendarDayActive: { backgroundColor: '#720f32', borderColor: '#ff4d6d', borderWidth: 1 },
  calendarDayText: { color: '#9ca3af', fontWeight: '600', fontSize: 14 },
  calendarDayTextActive: { color: '#FFF', fontWeight: 'bold' },
  activeDot: { width: 4, height: 4, borderRadius: 2, backgroundColor: '#FFF', marginTop: 4 },
  closeCalendarBtn: { backgroundColor: '#720f32', padding: 16, borderRadius: 16, alignItems: 'center', width: '100%', shadowColor: "#720f32", shadowOpacity: 0.4, shadowRadius: 10 },
  closeButtonText: { color: '#FFF', fontWeight: 'bold', letterSpacing: 1 },

  timeMachineView: { alignItems: 'center', width: '100%' },
  tmDateTitle: { fontSize: 24, fontWeight: 'bold', color: '#FFF', marginBottom: 5 },
  tmSubtitle: { fontSize: 12, color: THEME.accent, fontWeight: 'bold', letterSpacing: 2, textTransform: 'uppercase', marginBottom: 30 },
  tmStatsContainer: { flexDirection: 'row', justifyContent: 'space-around', width: '100%', marginBottom: 25, gap: 15 },
  tmStatBox: { flex: 1, backgroundColor: 'rgba(255,255,255,0.03)', borderRadius: 20, padding: 20, alignItems: 'center', borderWidth: 1, borderColor: THEME.glassBorder },
  tmStatValue: { fontSize: 28, fontWeight: 'bold', color: '#FFF', marginTop: 10, marginBottom: 5 },
  tmStatLabel: { fontSize: 10, color: THEME.textSub, fontWeight: 'bold', letterSpacing: 1 },
  tmFatigueRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(255, 107, 107, 0.1)', paddingHorizontal: 20, paddingVertical: 12, borderRadius: 14, borderWidth: 1, borderColor: 'rgba(255, 107, 107, 0.3)', marginBottom: 10 },
  tmFatigueText: { color: '#FF6B6B', fontWeight: 'bold', fontSize: 14, marginLeft: 10 }
});

export default Dashboard;