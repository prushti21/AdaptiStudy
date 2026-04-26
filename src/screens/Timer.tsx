import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  StatusBar,
  TextInput,
  Keyboard,    
  ScrollView,
  Modal,        
  Dimensions,
  Animated,
  Vibration,
  AppState,
  ActivityIndicator
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import AsyncStorage from '@react-native-async-storage/async-storage'; 
import { activateKeepAwake, deactivateKeepAwake } from '@sayem314/react-native-keep-awake';
import notifee, { AndroidImportance, AndroidVisibility } from '@notifee/react-native'; 

// Import the Audio Engine
import Sound from 'react-native-sound';
type SoundInstance = InstanceType<typeof Sound>;

// IMPORT THE BRAIN & DATABASE 
import AIEngine from '../services/AIEngine';
import { saveSession as saveToDB } from '../database/firebaseManager';

const { width } = Dimensions.get('window');

// Enable playback in silence mode
Sound.setCategory('Playback');

//  THEME CONSTANTS
const THEME = {
  bg: '#16202b',       
  accent: '#720f32',   
  success: '#4ADE80',
  warning: '#FFD93D',
  textMain: '#ffffff', 
  textSub: '#d1d1d6',
  glass: 'rgba(255, 255, 255, 0.05)',
  glassBorder: 'rgba(255, 255, 255, 0.1)',
  cardBg: '#1c252e',
};

interface Props {
  onBack: () => void;
  initialMinutes?: number; 
  missionTitle?: string;
  missionTopics?: any[]; 
  onSessionComplete?: (subject: string, minutes: number, topicIndex: number) => void;
  mission?: any;
  onUpdateSession?: (topicIndex: number, newDuration: number) => void;
}

const TIMER_STATE_KEY = 'ADAPTISTUDY_TIMER_STATE'; 
const AUDIO_MEMORY_KEY = 'ADAPTISTUDY_FOCUS_AUDIO'; 

const AUDIO_TRACKS = [
    { id: 'Silence', icon: 'volume-off', label: 'Absolute Silence' },
    { id: 'Rain', icon: 'weather-pouring', label: 'Heavy Rain' },
    { id: 'BrownNoise', icon: 'waves', label: 'Brown Noise' },
    { id: 'Space', icon: 'weather-night', label: 'Deep Space' }
];

const Timer = ({ onBack, initialMinutes = 25, missionTitle, missionTopics, onSessionComplete, mission, onUpdateSession }: Props) => {
  
  const activeTitle = mission ? mission.title : missionTitle;
  const activeTopics = mission ? mission.topics : missionTopics;
  
  const isGhostMode = mission?.id === 'URGENT_GHOST';
  
  // Zen Mode & Audio State
  const [isZenMode, setIsZenMode] = useState(false);
  const [selectedAudio, setSelectedAudio] = useState('Silence');
  const [audioMenuVisible, setAudioMenuVisible] = useState(false);
  const soundRef = useRef<any>(null); 

  const [currentTopicIndex, setCurrentTopicIndex] = useState(0);
  const [isBreak, setIsBreak] = useState(false);

  //  AI Prediction State
  const [isAIPredicting, setIsAIPredicting] = useState(false);

  // BIO-FEEDBACK STATE
  const [gatewayPhase, setGatewayPhase] = useState<'idle' | 'breathing' | 'preMood' | 'active' | 'postMood'>('idle');
  const [breathText, setBreathText] = useState('Breathe In');
  const [loggedPreMood, setLoggedPreMood] = useState<string | null>(null);
  
  // METACOGNITIVE CALIBRATION STATE
  const [postSessionMood, setPostSessionMood] = useState<string | null>(null);
  const [comprehension, setComprehension] = useState<number>(7); 

  const [finalScoreToSave, setFinalScoreToSave] = useState(1);
  const breathAnim = useRef(new Animated.Value(1)).current;

  const [alertVisible, setAlertVisible] = useState(false);
  const [alertConfig, setAlertConfig] = useState({
      title: '',
      message: '',
      buttons: [] as any[]
  });

  const showMissionAlert = (title: string, message: string, buttons: any[]) => {
      setAlertConfig({ title, message, buttons });
      setAlertVisible(true);
  };

  const getDuration = (topic: any) => {
      if (!topic) return null;
      if (topic.duration === 0) return 0;
      if (typeof topic.duration === 'string') {
          return parseInt(topic.duration.replace(/[^0-9]/g, '')) || null;
      }
      return topic.duration || null;
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins < 10 ? '0' : ''}${mins}:${secs < 10 ? '0' : ''}${secs}`;
  };

  const [timeLeft, setTimeLeft] = useState(initialMinutes * 60);
  const [elapsedTime, setElapsedTime] = useState(0);
  const [initialDuration, setInitialDuration] = useState(initialMinutes * 60);

  const [isActive, setIsActive] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  
  const [pauseCount, setPauseCount] = useState(0);
  const pauseTimestamps = useRef<number[]>([]);

  const hydrationIntervals = useRef<number[]>([]);

  const [manualMinutes, setManualMinutes] = useState(initialMinutes.toString());

  const [isRecovering, setIsRecovering] = useState(true);
  const [hasCheckedState, setHasCheckedState] = useState(false);
  const skipInitialReset = useRef(false); 

  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const pulseAnim = useRef(new Animated.Value(1)).current;
  
  const zenFadeAnim = useRef(new Animated.Value(1)).current;
  const appState = useRef(AppState.currentState);

  // --- 0.1 LOAD AUDIO PREFERENCES ---
  useEffect(() => {
      AsyncStorage.getItem(AUDIO_MEMORY_KEY).then(savedAudio => {
          if (savedAudio) setSelectedAudio(savedAudio);
      });
  }, []);

  const changeAudioTrack = (trackId: string) => {
      setSelectedAudio(trackId);
      AsyncStorage.setItem(AUDIO_MEMORY_KEY, trackId);
      setAudioMenuVisible(false);
  };

  // --- 0.2 THE LIVE ACOUSTIC ENGINE ---
  useEffect(() => {
      if (soundRef.current) {
          soundRef.current.stop(() => {
              soundRef.current?.release();
          });
          soundRef.current = null;
      }

      const shouldPlayAudio = (isActive || gatewayPhase === 'breathing' || gatewayPhase === 'preMood') && selectedAudio !== 'Silence';

      if (shouldPlayAudio) {
          let fileName = '';
          if (selectedAudio === 'Rain') fileName = 'rain.mp3';
          if (selectedAudio === 'BrownNoise') fileName = 'brown_noise.mp3';
          if (selectedAudio === 'Space') fileName = 'space.mp3';

          if (fileName) {
              const sound = new Sound(fileName, Sound.MAIN_BUNDLE, (error: any) => { 
                  if (error) {
                      console.log('Failed to load the sound file', error);
                      return;
                  }
                  sound.setNumberOfLoops(-1);
                  sound.play();
              });
              soundRef.current = sound;
          }
      }

      return () => {
          if (soundRef.current) {
              soundRef.current.stop();
              soundRef.current.release();
          }
      };
  }, [isActive, gatewayPhase, selectedAudio]);


  // --- 0. STRICT MODE (Anti-Distraction) ---
  useEffect(() => {
    const subscription = AppState.addEventListener('change', nextAppState => {
        if (appState.current.match(/inactive|background/) && nextAppState === 'active') {
            if (isActive && !isBreak && !isGhostMode) {
                setPauseCount(prev => prev + 5); 
                Vibration.vibrate([0, 500, 200, 500]);
                showMissionAlert(
                    "🚨 STRICT MODE WARNING",
                    "Distraction detected. Leaving the app during an active session breaks focus. A penalty has been applied to your Rhythm Score.",
                    [{ text: "I WILL FOCUS", style: "confirm", onPress: () => setAlertVisible(false) }]
                );
            }
        }
        appState.current = nextAppState;
    });

    return () => {
        subscription.remove();
    };
  }, [isActive, isBreak, isGhostMode]);

  // --- 0.5 ZEN MODE FADER LOGIC ---
  useEffect(() => {
    let fadeTimeout: NodeJS.Timeout;
    if (isZenMode && isActive && gatewayPhase === 'active') {
        fadeTimeout = setTimeout(() => {
            Animated.timing(zenFadeAnim, { toValue: 0, duration: 1000, useNativeDriver: true }).start();
        }, 5000); 
    } else {
        Animated.timing(zenFadeAnim, { toValue: 1, duration: 300, useNativeDriver: true }).start();
    }
    return () => clearTimeout(fadeTimeout);
  }, [isActive, isZenMode, gatewayPhase]);

  const revealZenUI = () => {
      if (isZenMode && isActive) {
          Animated.timing(zenFadeAnim, { toValue: 1, duration: 300, useNativeDriver: true }).start();
          setTimeout(() => {
              if (isActive) {
                  Animated.timing(zenFadeAnim, { toValue: 0, duration: 1000, useNativeDriver: true }).start();
              }
          }, 5000);
      }
  };

  // --- 1. INTELLIGENT RECOVERY ---
  useEffect(() => {
    if (isGhostMode) {
        setIsRecovering(false);
        setHasCheckedState(true);
        return; 
    }

    const checkCrashState = async () => {
        try {
            const saved = await AsyncStorage.getItem(TIMER_STATE_KEY);
            if (saved) {
                const state = JSON.parse(saved);
                
                if (state.subject === (activeTitle || "General")) {
                    if (state.isMinimized) {
                        showMissionAlert(
                            "SESSION PAUSED",
                            `You have an unfinished session. Resume from ${formatTime(state.timeLeft)} or Restart?`,
                            [
                                {
                                    text: "RESTART", style: "cancel", onPress: () => { 
                                        AsyncStorage.removeItem(TIMER_STATE_KEY);
                                        setAlertVisible(false);
                                        setIsRecovering(false);
                                        setHasCheckedState(true); 
                                    }
                                },
                                {
                                    text: "RESUME", style: "confirm", onPress: () => {
                                        setTimeLeft(state.timeLeft);
                                        setElapsedTime(state.elapsedTime || 0);
                                        if (state.savedTopicIndex !== undefined) setCurrentTopicIndex(state.savedTopicIndex);
                                        setManualMinutes(Math.floor(state.timeLeft / 60).toString());
                                        setIsZenMode(state.wasZenMode || false); 
                                        
                                        skipInitialReset.current = true; 
                                        AsyncStorage.removeItem(TIMER_STATE_KEY);
                                        setAlertVisible(false);
                                        setIsRecovering(false);
                                        setHasCheckedState(true);
                                        setGatewayPhase('active');
                                    }
                                }
                            ]
                        );
                        return; 
                    }

                    const now = Date.now();
                    const diffSeconds = Math.floor((state.expectedEndTime - now) / 1000);
                    const timeLost = state.originalTimeLeft - diffSeconds;

                    if (diffSeconds > 0) {
                        if (timeLost < 60) {
                             setTimeLeft(diffSeconds);
                             if (state.savedTopicIndex !== undefined) setCurrentTopicIndex(state.savedTopicIndex);
                             setIsZenMode(state.wasZenMode || false);
                             skipInitialReset.current = true; 
                             setIsRecovering(false);
                             setHasCheckedState(true);
                             setGatewayPhase('active'); 
                        } else {
                             showMissionAlert(
                                 "⚠️ SIGNAL RESTORED",
                                 `Connection restored. You have ${Math.ceil(diffSeconds / 60)}m remaining. Resume focus?`,
                                 [
                                     { text: "ABORT", style: "cancel", onPress: () => { 
                                         setAlertVisible(false);
                                         handleEarlyExit('ABORT');
                                         AsyncStorage.removeItem(TIMER_STATE_KEY); 
                                     }},
                                     { text: "RESUME", style: "confirm", onPress: () => {
                                         setTimeLeft(diffSeconds);
                                         if (state.savedTopicIndex !== undefined) setCurrentTopicIndex(state.savedTopicIndex);
                                         setIsZenMode(state.wasZenMode || false);
                                         skipInitialReset.current = true; 
                                         setAlertVisible(false);
                                         setIsRecovering(false);
                                         setHasCheckedState(true);
                                         setGatewayPhase('active'); 
                                     }}
                                 ]
                             );
                             return;
                        }
                    } else {
                        AsyncStorage.removeItem(TIMER_STATE_KEY);
                        setIsRecovering(false);
                        setHasCheckedState(true);
                    }
                } else {
                    setIsRecovering(false);
                    setHasCheckedState(true);
                }
            } else {
                setIsRecovering(false);
                setHasCheckedState(true);
            }
        } catch (e) {
            setIsRecovering(false);
            setHasCheckedState(true);
        }
    };
    checkCrashState();
  }, []);

  // --- 2.  AI PREDICTION ENGINE HOOK ---
  useEffect(() => {
    if (isRecovering || !hasCheckedState) return;

    const configureSessionTime = async () => {
        let finalDurationMinutes = initialMinutes;
        let topicName = activeTitle || "General Focus";

        if (activeTopics && activeTopics.length > 0 && !isBreak) {
            const topicObj = activeTopics[currentTopicIndex];
            topicName = topicObj.name || topicObj.text || "General";
            let rawDuration = getDuration(topicObj);

            if (skipInitialReset.current) {
                const secs = rawDuration ? rawDuration * 60 : timeLeft;
                setInitialDuration(secs); 
                AIEngine.getHydrationIntervals(topicName, secs / 60).then(intervals => { hydrationIntervals.current = intervals; });
                skipInitialReset.current = false; 
                return;
            }

            if (rawDuration === null || rawDuration === undefined) {
                setIsAIPredicting(true);
                finalDurationMinutes = await AIEngine.predictTopicDuration(topicName);
                setIsAIPredicting(false);
            } else {
                finalDurationMinutes = rawDuration;
            }
        } else if (!activeTopics || activeTopics.length === 0) {
            setIsAIPredicting(true);
            finalDurationMinutes = await AIEngine.predictTopicDuration(topicName);
            setIsAIPredicting(false);
        }

        const finalSeconds = finalDurationMinutes * 60;
        
        setTimeLeft(finalSeconds);
        setInitialDuration(finalSeconds); 
        setManualMinutes(finalDurationMinutes.toString());
        setElapsedTime(0);
        setIsActive(false);
        if(!isBreak) setGatewayPhase('idle');

        AIEngine.getHydrationIntervals(topicName, finalDurationMinutes).then(intervals => {
            hydrationIntervals.current = intervals;
        });
    };

    configureSessionTime();

  }, [currentTopicIndex, activeTopics, isRecovering, hasCheckedState, initialMinutes, activeTitle, isBreak]); 

  // --- ANIMATION ---
  useEffect(() => {
    if (isActive) {
      Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, { toValue: 1.1, duration: 1000, useNativeDriver: true }),
          Animated.timing(pulseAnim, { toValue: 1, duration: 1000, useNativeDriver: true })
        ])
      ).start();
    } else {
      pulseAnim.setValue(1);
    }
  }, [isActive]);

  // --- CRASH SAVER ---
  useEffect(() => {
    if (isGhostMode) return; 

    if (isActive) {
        const saveState = async () => {
            const state = {
                expectedEndTime: Date.now() + (timeLeft * 1000),
                subject: activeTitle || "General",
                savedTopicIndex: currentTopicIndex,
                originalTimeLeft: timeLeft,
                isMinimized: false,
                wasZenMode: isZenMode 
            };
            await AsyncStorage.setItem(TIMER_STATE_KEY, JSON.stringify(state));
        };
        saveState();
    } else if (!isRecovering && hasCheckedState) {
        const savePausedState = async () => {
            const state = {
                subject: activeTitle || "General",
                savedTopicIndex: currentTopicIndex,
                timeLeft: timeLeft,
                elapsedTime: elapsedTime,
                isMinimized: true,
                wasZenMode: isZenMode
            };
            await AsyncStorage.setItem(TIMER_STATE_KEY, JSON.stringify(state));
        };
        savePausedState();
    }
  }, [isActive, timeLeft, isRecovering, hasCheckedState]); 

  const handleMinimize = async () => {
      setIsActive(false); 
      const state = {
          subject: activeTitle || "General",
          savedTopicIndex: currentTopicIndex,
          timeLeft: timeLeft,
          elapsedTime: elapsedTime,
          isMinimized: true,
          wasZenMode: isZenMode
      };
      await AsyncStorage.setItem(TIMER_STATE_KEY, JSON.stringify(state));
      onBack(); 
  };

  const initiateGateway = () => {
      setPostSessionMood(null);
      setComprehension(7);

      if (isBreak || isGhostMode) {
          setGatewayPhase('active');
          setIsActive(true);
          return;
      }
      
      setGatewayPhase('breathing');
      
      Animated.sequence([
          Animated.timing(breathAnim, { toValue: 1.5, duration: 4000, useNativeDriver: true }),
          Animated.delay(2000),
          Animated.timing(breathAnim, { toValue: 1, duration: 4000, useNativeDriver: true })
      ]).start(() => {
          setGatewayPhase('preMood');
      });

      setTimeout(() => setBreathText('Hold'), 4000);
      setTimeout(() => setBreathText('Exhale'), 6000);
  };

  const handlePreMoodSubmit = (mood: string) => {
      setLoggedPreMood(mood);
      setGatewayPhase('active');
      setIsActive(true);
  };

  //  handlePostMoodSubmit — minimum 1 minute
  const handlePostMoodSubmit = (moodAfter: string, compScore: number) => {
      const topicObj = activeTopics && activeTopics.length > 0 ? activeTopics[currentTopicIndex] : null;
      const finishedTopicName = topicObj ? (topicObj.name || topicObj.text) : "General Focus";
      const studySeconds = elapsedTime; 
      const finishedMinutes = Math.max(1, Math.ceil(studySeconds / 60)); // ✅ minimum 1 min

      saveToDB(activeTitle || "General", finishedTopicName, finishedMinutes, finalScoreToSave, 'COMPLETE', isZenMode ? 'ZEN_MODE' : 'STANDARD', loggedPreMood || undefined, moodAfter, compScore);
      
      if (onSessionComplete) onSessionComplete(finishedTopicName, finishedMinutes, currentTopicIndex);
      
      if (activeTopics && currentTopicIndex < activeTopics.length - 1) {
          showMissionAlert(
              "SECTOR CLEARED", 
              `Focus Score: ${(finalScoreToSave * 100).toFixed(0)}%\nMoving to next objective.`,
              [{ text: "PROCEED", style: "confirm", onPress: () => {
                  setAlertVisible(false);
                  setGatewayPhase('idle'); 
                  setCurrentTopicIndex(prev => prev + 1);
              }}]
          );
      } else {
          AIEngine.calculateBreakTime(finishedTopicName, studySeconds).then(suggestedBreakMinutes => {
              showMissionAlert(
                  "MISSION ACCOMPLISHED", 
                  `Final Score: ${(finalScoreToSave * 100).toFixed(0)}%\nAI Suggests ${suggestedBreakMinutes}m Recovery.`,
                  [
                      { text: "NO, EXIT", style: "cancel", onPress: onBack },
                      { text: "YES, BREAK", style: "confirm", onPress: () => startBreakMode(suggestedBreakMinutes * 60) }
                  ]
              );
          });
      }
  };

  //  handleEarlyExit — always use elapsedTime, minimum 1 min
  const handleEarlyExit = (decision: 'ABORT' | 'RESTART') => {
    // Always use elapsedTime as source of truth for actual duration
    const actualMinutes = Math.max(1, Math.ceil(elapsedTime / 60));
    const score = decision === 'ABORT' ? 0 : AIEngine.calculateRhythmScore(initialDuration / 60, actualMinutes, pauseCount);
    
    const topicObj = activeTopics && activeTopics.length > 0 ? activeTopics[currentTopicIndex] : null;
    const currentTopicName = topicObj ? (topicObj.name || topicObj.text) : "Quick Session";

    AIEngine.saveSession({
        sessionId: Date.now().toString(),
        subject: activeTitle || "General",
        topic: currentTopicName,
        plannedDuration: isGhostMode ? actualMinutes : (initialDuration / 60), 
        actualDuration: actualMinutes,
        pauseCount: pauseCount,
        rhythmScore: score,
        startTime: Date.now(), 
        userDecision: decision 
    });

    saveToDB(activeTitle || "General", currentTopicName, actualMinutes, score, decision, isZenMode ? 'ZEN_MODE' : 'STANDARD', loggedPreMood || undefined, undefined, undefined);
    AsyncStorage.removeItem(TIMER_STATE_KEY);
    onBack();
  };

  const triggerSciFiNotification = async (title: string, body: string) => {
      try {
          await notifee.requestPermission();
          const channelId = await notifee.createChannel({
              id: 'tactical-alerts',
              name: 'Tactical Alerts',
              importance: AndroidImportance.HIGH,
              vibration: true,
              lights: true,
              lightColor: THEME.accent,
          });

          await notifee.displayNotification({
              title: `<font color="${THEME.accent}"><b>${title}</b></font>`,
              body: body,
              android: {
                  channelId,
                  color: THEME.accent,
                  smallIcon: 'ic_launcher', 
                  importance: AndroidImportance.HIGH,
                  visibility: AndroidVisibility.PUBLIC,
                  pressAction: { id: 'default' },
              },
          });
      } catch (error) {
          console.log("Notification error: ", error);
      }
  };

  // --- TIMER LOGIC ---
  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (isActive && gatewayPhase === 'active') { 
      activateKeepAwake();
      interval = setInterval(() => {
        setElapsedTime(prev => prev + 1);
        
        if (!(isGhostMode || initialDuration === 0)) {
            setTimeLeft((prev) => {
                if (hydrationIntervals.current.includes(prev)) {
                    Vibration.vibrate([0, 500, 200, 500]); 
                    showMissionAlert("💧 HYDRATION CHECK", "Cognitive load requires hydration. Take a sip.", [{ text: "DONE", style: "confirm", onPress: async () => { await AIEngine.logWaterIntake(); setAlertVisible(false); } }]);
                }
                if (prev <= 1) {
                    finishSessionAndSave(true); 
                    return 0;
                }
                return prev - 1;
            });
        }
      }, 1000);
      timerRef.current = interval;
    } else {
      deactivateKeepAwake();
    }
    return () => { clearInterval(interval); deactivateKeepAwake(); };
  }, [isActive, isGhostMode, currentTopicIndex, activeTopics, initialDuration, gatewayPhase]); 

  //  finishSessionAndSave — minimum 1 minute
  const finishSessionAndSave = async (isNaturalFinish: boolean = false) => {
      setIsActive(false);
      AsyncStorage.removeItem(TIMER_STATE_KEY);
      if (timerRef.current) clearInterval(timerRef.current);
      Vibration.vibrate(500);

      if (isNaturalFinish) {
          const topicObj = activeTopics && activeTopics.length > 0 ? activeTopics[currentTopicIndex] : null;
          const finishedTopicName = topicObj ? (topicObj.name || topicObj.text) : (activeTitle || "Focus Session");
          
          if (isGhostMode) {
              triggerSciFiNotification("URGENT MODE COMPLETED", `Commander, you focused for ${formatTime(elapsedTime)}. Sector secure.`);
          } else if (isBreak) {
              triggerSciFiNotification("RECOVERY COMPLETE", "Systems fully recharged. Return to base for the next mission.");
          } else {
              triggerSciFiNotification("MISSION ACCOMPLISHED", `Sector Cleared: ${finishedTopicName}. Neural calibration successful.`);
          }
      }

      if (isGhostMode) {
          const finishedMinutes = Math.max(1, Math.ceil(elapsedTime / 60)); // ✅ minimum 1 min
          const score = 1; 
          saveToDB(activeTitle || "General", "Quick Session", finishedMinutes, score, 'COMPLETE', 'STANDARD');
          showMissionAlert("SESSION ENDED", `You focused for ${formatTime(elapsedTime)}. Well done.`, [{ text: "CLOSE", style: "confirm", onPress: onBack }]);
          return;
      }

      if (isBreak) {
          showMissionAlert("RECOVERY COMPLETE", "Systems fully recharged. Ready for next mission.", [{ text: "EXIT", style: "confirm", onPress: onBack }]);
          return;
      }

      const topicObj = activeTopics && activeTopics.length > 0 ? activeTopics[currentTopicIndex] : null;
      const plannedDuration = topicObj ? (getDuration(topicObj) || initialMinutes) : initialMinutes;
      const finishedMinutes = Math.max(1, Math.ceil(elapsedTime / 60)); // ✅ minimum 1 min
      let score = 1.0; 
      if (!isNaturalFinish) {
         score = AIEngine.calculateRhythmScore(plannedDuration, finishedMinutes, pauseCount);
      }
      
      setFinalScoreToSave(score);
      setGatewayPhase('postMood'); 
  };

  const startBreakMode = (breakSeconds: number) => {
      setAlertVisible(false);
      setIsBreak(true);
      setGatewayPhase('active'); 
      setTimeLeft(breakSeconds); 
      setManualMinutes(Math.ceil(breakSeconds / 60).toString());
      setIsActive(true);
  };

  const toggleTimer = () => {
    if (isEditing) handleSaveTime();
    if (gatewayPhase === 'idle') {
        initiateGateway(); 
        return;
    }
    
    if (isActive && !isBreak) {
        const newPauseCount = pauseCount + 1;
        setPauseCount(newPauseCount);
        
        if (newPauseCount >= 3) {
             setIsActive(false); 
             Vibration.vibrate([0, 500, 200, 500, 200, 500]); 
             
             showMissionAlert(
                 "🚨 MISSION ABORTED",
                 "Maximum pause limit reached. Critical fatigue detected. This session has been terminated to protect data integrity.",
                 [{ text: "ACKNOWLEDGE", style: "cancel", onPress: () => {
                     setAlertVisible(false);
                     handleEarlyExit('ABORT'); 
                 }}]
             );
             return; 
        }
    }
    
    setIsActive(!isActive);
    Vibration.vibrate(50);
  };

  const resetTimer = () => {
    if (isActive && !isBreak) {
        handleEarlyExit('RESTART');
        return; 
    }
    setIsActive(false);
    setIsEditing(false);
    setGatewayPhase('idle');
    setPostSessionMood(null);
    setComprehension(7);
    setPauseCount(0); 
    setElapsedTime(0); 
    AsyncStorage.removeItem(TIMER_STATE_KEY);
    pauseTimestamps.current = []; 
    
    if (isBreak) {
        setTimeLeft(300);
        setManualMinutes("5");
    } else {
        const duration = activeTopics && activeTopics.length > 0 
            ? (getDuration(activeTopics[currentTopicIndex]) || initialMinutes)
            : initialMinutes;
            
        if (duration === 0) {
            setTimeLeft(0);
        } else {
            const secs = duration * 60;
            setTimeLeft(secs);
            setInitialDuration(secs); 
        }
        setManualMinutes(duration.toString());
    }
  };

  const handleTimePress = () => {
    if (!isActive && gatewayPhase === 'idle' && !isAIPredicting) {
      setIsEditing(!isEditing); 
      if (!isEditing) {
        setManualMinutes(Math.floor(timeLeft / 60).toString());
      }
    }
  };

  const handleSaveTime = () => {
    const mins = parseInt(manualMinutes);
    if (!isNaN(mins) && mins >= 0) {
      if (mins === 0) {
          setTimeLeft(0);
          setElapsedTime(0);
          setInitialDuration(0);
      } else {
          const secs = mins * 60;
          setTimeLeft(secs);
          setInitialDuration(secs); 
      }
      if (onUpdateSession && !isBreak && !isGhostMode) {
          onUpdateSession(currentTopicIndex, mins);
      }
    } 
    setIsEditing(false);
    Keyboard.dismiss();
  };

  const getDisplayTime = () => {
      if (isGhostMode || initialDuration === 0) {
          return formatTime(elapsedTime); 
      }
      return formatTime(timeLeft); 
  };

  const getCurrentTopicName = () => {
      if (isBreak) return "RECOVERY MODE"; 
      if (isGhostMode) return "URGENT MODE";
      if (activeTopics && activeTopics.length > 0) {
          const t = activeTopics[currentTopicIndex];
          return t.name || t.text || "Unknown Topic";
      }
      return activeTitle ? activeTitle : (isZenMode ? "ZEN IMMERSION" : "General Focus");
  };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={isZenMode && isActive && gatewayPhase === 'active' ? '#000' : THEME.bg} />

      {gatewayPhase === 'breathing' ? (
          <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
              <Text style={styles.gatewayTitle}>Breath-Sync Gateway</Text>
              <Text style={styles.gatewaySub}>Lowering cortisol. Prepare for immersion.</Text>
              <Animated.View style={[styles.breathingCircle, { transform: [{ scale: breathAnim }] }]} />
              <Text style={styles.breathingText}>{breathText}</Text>
          </View>
      ) : gatewayPhase === 'preMood' ? (
          <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
              <Text style={styles.gatewayTitle}>Energy Calibration</Text>
              <Text style={styles.gatewaySub}>How is your current energy level?</Text>
              <View style={{flexDirection: 'row', gap: 15, marginTop: 40}}>
                  <TouchableOpacity style={styles.moodBtn} onPress={() => handlePreMoodSubmit('Low')}><Text style={styles.moodText}>Low</Text></TouchableOpacity>
                  <TouchableOpacity style={styles.moodBtn} onPress={() => handlePreMoodSubmit('Med')}><Text style={styles.moodText}>Med</Text></TouchableOpacity>
                  <TouchableOpacity style={styles.moodBtn} onPress={() => handlePreMoodSubmit('High')}><Text style={styles.moodText}>High</Text></TouchableOpacity>
              </View>
          </View>
      ) : gatewayPhase === 'postMood' ? (
          <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 20 }}>
              <Text style={styles.gatewayTitle}>Mission Log</Text>
              <Text style={[styles.gatewaySub, { marginBottom: 30 }]}>Metacognitive Calibration</Text>
              
              <Text style={{color: '#FFF', fontSize: 16, marginBottom: 15, fontWeight: 'bold'}}>1. Comprehension Rating (1-10)</Text>
              <View style={{flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 10, marginBottom: 40}}>
                  {[1,2,3,4,5,6,7,8,9,10].map(num => (
                      <TouchableOpacity 
                          key={num} 
                          onPress={() => setComprehension(num)}
                          style={{
                              width: 45, height: 45, borderRadius: 22.5, 
                              backgroundColor: comprehension === num ? THEME.accent : THEME.glass,
                              justifyContent: 'center', alignItems: 'center',
                              borderWidth: 1, borderColor: comprehension === num ? THEME.accent : THEME.glassBorder
                          }}>
                          <Text style={{color: '#FFF', fontWeight: 'bold', fontSize: 16}}>{num}</Text>
                      </TouchableOpacity>
                  ))}
              </View>

              <Text style={{color: '#FFF', fontSize: 16, marginBottom: 15, fontWeight: 'bold'}}>2. Mental Fatigue</Text>
              <View style={{flexDirection: 'row', gap: 15, marginBottom: 40}}>
                  <TouchableOpacity 
                      style={[styles.moodBtn, postSessionMood === 'Drained' && { backgroundColor: THEME.accent, borderColor: THEME.accent }]} 
                      onPress={() => setPostSessionMood('Drained')}>
                      <Text style={styles.moodText}>Drained</Text>
                  </TouchableOpacity>
                  <TouchableOpacity 
                      style={[styles.moodBtn, postSessionMood === 'Energized' && { backgroundColor: THEME.accent, borderColor: THEME.accent }]} 
                      onPress={() => setPostSessionMood('Energized')}>
                      <Text style={styles.moodText}>Energized</Text>
                  </TouchableOpacity>
              </View>

              {postSessionMood && (
                  <TouchableOpacity 
                      style={{ backgroundColor: THEME.success, paddingVertical: 16, paddingHorizontal: 60, borderRadius: 25, shadowColor: THEME.success, shadowOpacity: 0.4, shadowRadius: 10, elevation: 5 }} 
                      onPress={() => handlePostMoodSubmit(postSessionMood, comprehension)}>
                      <Text style={{color: '#000', fontWeight: 'bold', fontSize: 15, letterSpacing: 1}}>LOG MISSION</Text>
                  </TouchableOpacity>
              )}
          </View>
      ) : (
          <TouchableOpacity activeOpacity={1} style={{flex: 1}} onPress={revealZenUI}>
            <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
              
              <Animated.View style={[styles.header, { opacity: zenFadeAnim }]}>
                <TouchableOpacity onPress={handleMinimize} style={styles.iconButton}>
                  <Icon name="chevron-down" size={30} color="#FFF" />
                </TouchableOpacity>
                
                <View style={{alignItems: 'center', flex: 1}}>
                  <Text style={styles.headerTitle} numberOfLines={1}>
                      {isZenMode ? "DEEP WORK" : (activeTitle || "Focus Mode")}
                  </Text>
                  <Text style={[styles.headerSubtitle, isBreak && {color: THEME.success}, isGhostMode && {color: THEME.warning}, isZenMode && {color: '#8B5CF6'}]}>
                      {getCurrentTopicName()}
                  </Text>
                </View>
                
                <TouchableOpacity onPress={() => setAudioMenuVisible(true)} style={styles.iconButton}>
                    <Icon name={selectedAudio === 'Silence' ? "volume-off" : "headphones"} size={22} color={selectedAudio === 'Silence' ? THEME.textSub : THEME.accent} />
                </TouchableOpacity>
              </Animated.View>

              {!isActive && gatewayPhase === 'idle' && !isGhostMode && !isBreak && !isAIPredicting && (
                 <Animated.View style={[styles.toggleContainer, { opacity: zenFadeAnim }]}>
                     <TouchableOpacity style={[styles.toggleBtn, !isZenMode && styles.toggleActiveStd]} onPress={() => setIsZenMode(false)}>
                         <Text style={[styles.toggleText, !isZenMode && {color: '#FFF'}]}>STANDARD</Text>
                     </TouchableOpacity>
                     <TouchableOpacity style={[styles.toggleBtn, isZenMode && styles.toggleActiveZen]} onPress={() => setIsZenMode(true)}>
                         <Icon name="yin-yang" size={14} color={isZenMode ? '#FFF' : THEME.textSub} style={{marginRight: 4}}/>
                         <Text style={[styles.toggleText, isZenMode && {color: '#FFF'}]}>ZEN MODE</Text>
                     </TouchableOpacity>
                 </Animated.View>
              )}

              <View style={styles.clockContainer}>
                <Animated.View style={[
                    styles.outerRing, 
                    { transform: [{ scale: pulseAnim }] },
                    isBreak && {borderColor: THEME.success, shadowColor: THEME.success},
                    isGhostMode && {borderColor: THEME.warning, shadowColor: THEME.warning, backgroundColor: 'rgba(255, 217, 61, 0.1)'},
                    isZenMode && {borderColor: '#8B5CF6', shadowColor: '#8B5CF6', backgroundColor: 'rgba(139, 92, 246, 0.05)'}
                ]}>
                  
                  <View style={[styles.timerCircle, isGhostMode && {borderColor: THEME.warning}, isZenMode && {borderColor: '#8B5CF6'}]}>
                      
                      {isAIPredicting ? (
                          <View style={{ alignItems: 'center' }}>
                              <ActivityIndicator size="large" color={THEME.accent} style={{marginBottom: 10}} />
                              <Text style={{color: THEME.accent, fontSize: 12, fontWeight: 'bold', letterSpacing: 1, textAlign: 'center'}}>AI PREDICTING{'\n'}OPTIMAL TIME</Text>
                          </View>
                      ) : isEditing ? (
                        <View style={{ alignItems: 'center' }}>
                          <TextInput 
                            style={[styles.inputTime, isBreak && {color: THEME.success}, isGhostMode && {color: THEME.warning}, isZenMode && {color: '#8B5CF6'}]}
                            value={manualMinutes}
                            onChangeText={setManualMinutes}
                            keyboardType="numeric"
                            maxLength={3}
                            autoFocus
                            onBlur={handleSaveTime} 
                            returnKeyType="done"
                            onSubmitEditing={handleSaveTime}
                          />
                          <Text style={[styles.inputLabel, isBreak && {color: THEME.success}]}>MINUTES</Text>
                        </View>
                      ) : (
                        <TouchableOpacity onPress={handleTimePress} activeOpacity={0.7} style={{ alignItems: 'center' }} disabled={isZenMode && isActive}>
                          <Text style={[styles.timerText, isBreak && {color: THEME.success}, isGhostMode && {color: THEME.warning}, isZenMode && {color: '#8B5CF6'}]}>
                              {getDisplayTime()}
                          </Text>
                          <Text style={[styles.inputLabel, isGhostMode && {color: THEME.warning}, isZenMode && {color: '#8B5CF6'}]}>
                              {isBreak ? "RECHARGING" : isGhostMode ? "URGENT MODE" : isZenMode ? "ZEN MODE" : "FOCUSING"}
                          </Text>
                        </TouchableOpacity>
                      )}
                  </View>

                </Animated.View>
              </View>

              <Animated.View style={[styles.controlsContainer, { opacity: zenFadeAnim }]}>
                {isActive ? (
                   isZenMode ? (
                       <TouchableOpacity style={[styles.mainBtn, { backgroundColor: '#FF6B6B', width: 80, height: 80, borderRadius: 40 }]} onPress={() => handleEarlyExit('ABORT')}>
                           <Icon name="stop" size={40} color="#FFF" />
                       </TouchableOpacity>
                   ) : (
                       <TouchableOpacity style={[styles.mainBtn, { backgroundColor: '#FF6B6B', width: 80, height: 80, borderRadius: 40 }]} onPress={toggleTimer}>
                           <Icon name="pause" size={40} color="#FFF" />
                       </TouchableOpacity>
                   )
                ) : (
                   <View style={styles.controlRow}>
                       <TouchableOpacity style={styles.secondaryBtn} onPress={resetTimer} disabled={isAIPredicting}>
                           <Icon name="refresh" size={28} color={isAIPredicting ? THEME.textSub : "#FFF"} />
                       </TouchableOpacity>
                       <TouchableOpacity 
                           style={[styles.mainBtn, isBreak && {backgroundColor: THEME.success}, isGhostMode && {backgroundColor: THEME.warning}, isZenMode && {backgroundColor: '#8B5CF6'}, isAIPredicting && {backgroundColor: THEME.glass}]} 
                           onPress={toggleTimer}
                           disabled={isAIPredicting}
                       >
                          <Icon name="play" size={40} color={isAIPredicting ? THEME.textSub : "#FFF"} style={{marginLeft: 4}} />
                       </TouchableOpacity>
                       <TouchableOpacity style={styles.secondaryBtn} onPress={handleTimePress} disabled={isAIPredicting}>
                           <Icon name={isEditing ? "check" : "pencil"} size={28} color={isAIPredicting ? THEME.textSub : "#FFF"} />
                       </TouchableOpacity>
                   </View>
                )}
              </Animated.View>

              {!isBreak && !isGhostMode && activeTopics && activeTopics.length > 0 && (
                  <Animated.View style={[styles.queueContainer, { opacity: zenFadeAnim }]}>
                      <Text style={styles.queueLabel}>Mission Queue</Text>
                      {activeTopics.map((topic: any, index: number) => {
                          let itemStyle = styles.queueItemWaiting; 
                          let textStyle = styles.queueTextWaiting;
                          let durationStyle = styles.queueDurationWaiting;

                          if (index === currentTopicIndex) {
                              itemStyle = styles.queueItemActive; 
                              textStyle = styles.queueTextActive;
                              durationStyle = styles.queueDurationActive;
                          } else if (index < currentTopicIndex) {
                              itemStyle = styles.queueItemDone;   
                              textStyle = styles.queueTextDone;
                              durationStyle = styles.queueDurationDone;
                          }
                          
                          const topicName = topic.name || topic.text || "Unknown";
                          const displayDuration = typeof topic.duration === 'string' ? topic.duration : (topic.duration || "Auto") + (topic.duration ? 'm' : '');

                          return (
                              <View key={topic.id || index} style={[styles.queueItem, itemStyle]}>
                                  <View style={[styles.queueBadge, { borderColor: textStyle.color }]}><Text style={[styles.badgeText, { color: textStyle.color }]}>{index + 1}</Text></View>
                                  <Text style={[styles.queueText, textStyle, { flex: 1 }]}>{topicName}</Text>
                                  <Text style={[styles.queueDuration, durationStyle]}>{displayDuration}</Text>
                                  {index < currentTopicIndex && <Icon name="check-circle" size={20} color={THEME.textSub} style={{marginLeft: 10}}/>}
                              </View>
                          );
                      })}
                  </Animated.View>
              )}
            </ScrollView>
          </TouchableOpacity>
      )}

      <Modal transparent visible={audioMenuVisible} animationType="fade" onRequestClose={() => setAudioMenuVisible(false)}>
          <TouchableOpacity style={styles.audioOverlay} activeOpacity={1} onPress={() => setAudioMenuVisible(false)}>
              <View style={styles.audioMenu}>
                  <Text style={styles.audioMenuHeader}>ACOUSTIC ISOLATION</Text>
                  {AUDIO_TRACKS.map(track => (
                      <TouchableOpacity 
                          key={track.id} 
                          style={[styles.audioMenuItem, selectedAudio === track.id && styles.audioMenuItemActive]}
                          onPress={() => changeAudioTrack(track.id)}
                      >
                          <Icon name={track.icon} size={20} color={selectedAudio === track.id ? THEME.accent : THEME.textSub} />
                          <Text style={[styles.audioMenuText, selectedAudio === track.id && { color: THEME.accent }]}>{track.label}</Text>
                          {selectedAudio === track.id && <Icon name="check" size={18} color={THEME.accent} style={{marginLeft: 'auto'}} />}
                      </TouchableOpacity>
                  ))}
              </View>
          </TouchableOpacity>
      </Modal>

      <Modal transparent visible={alertVisible} animationType="fade" onRequestClose={() => setAlertVisible(false)}>
          <View style={styles.modalOverlay} pointerEvents="box-none">
              <View style={[styles.modalContent, isGhostMode && {borderColor: THEME.warning}, isZenMode && {borderColor: '#8B5CF6'}]}>
                  <View style={[styles.modalHeaderDecor, isGhostMode && {backgroundColor: THEME.warning}, isZenMode && {backgroundColor: '#8B5CF6'}]} />
                  <Text style={styles.modalTitle}>{alertConfig.title}</Text>
                  <Text style={styles.modalMessage}>{alertConfig.message}</Text>
                  
                  <View style={styles.modalButtons}>
                      {alertConfig.buttons.map((btn, idx) => (
                          <TouchableOpacity 
                              key={idx} 
                              onPress={() => { if(btn.onPress) btn.onPress(); else setAlertVisible(false); }} 
                              style={[
                                  styles.modalBtn, 
                                  btn.style === 'cancel' ? styles.modalBtnCancel : styles.modalBtnConfirm,
                                  (isGhostMode && btn.style !== 'cancel') && {backgroundColor: THEME.warning, borderColor: THEME.warning},
                                  (isZenMode && btn.style !== 'cancel') && {backgroundColor: '#8B5CF6', borderColor: '#8B5CF6'}
                              ]}
                          >
                              <Text style={[styles.modalBtnText, btn.style === 'cancel' ? styles.modalBtnTextCancel : styles.modalBtnTextConfirm]}>{btn.text}</Text>
                          </TouchableOpacity>
                      ))}
                  </View>
              </View>
          </View>
      </Modal>

    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: THEME.bg },
  scrollContent: { padding: 20, paddingTop: 60, paddingBottom: 40, alignItems: 'center' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', width: '100%', marginBottom: 30 },
  iconButton: { width: 44, height: 44, justifyContent: 'center', alignItems: 'center', backgroundColor: THEME.glass, borderRadius: 12, borderWidth: 1, borderColor: THEME.glassBorder },
  headerTitle: { fontSize: 20, fontWeight: 'bold', color: '#FFF', letterSpacing: 1, textAlign: 'center' },
  headerSubtitle: { fontSize: 14, color: THEME.accent, fontWeight: '600', marginTop: 4, letterSpacing: 1 },
  clockContainer: { alignItems: 'center', justifyContent: 'center', marginBottom: 40 },
  outerRing: { width: 280, height: 280, borderRadius: 140, borderWidth: 2, borderColor: 'rgba(114, 15, 50, 0.5)', justifyContent: 'center', alignItems: 'center', backgroundColor: 'rgba(114, 15, 50, 0.1)' },
  timerCircle: { width: 240, height: 240, borderRadius: 120, backgroundColor: '#1c252e', justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: THEME.glassBorder },
  timerText: { fontSize: 60, fontWeight: 'bold', color: '#FFF', fontVariant: ['tabular-nums'] },
  inputTime: { fontSize: 60, fontWeight: 'bold', color: THEME.accent, textAlign: 'center', padding: 0, minWidth: 100 },
  inputLabel: { fontSize: 12, color: THEME.textSub, fontWeight: 'bold', marginTop: 5, letterSpacing: 2 },
  controlsContainer: { alignItems: 'center', marginBottom: 40, height: 80, justifyContent: 'center' },
  controlRow: { flexDirection: 'row', alignItems: 'center', gap: 30 },
  mainBtn: { width: 80, height: 80, borderRadius: 40, backgroundColor: THEME.accent, justifyContent: 'center', alignItems: 'center', shadowColor: THEME.accent, shadowOpacity: 0.4, shadowRadius: 10, elevation: 5 },
  secondaryBtn: { width: 60, height: 60, borderRadius: 30, backgroundColor: THEME.glass, borderWidth: 1, borderColor: THEME.glassBorder, justifyContent: 'center', alignItems: 'center' },
  toggleContainer: { flexDirection: 'row', backgroundColor: THEME.cardBg, alignSelf: 'center', borderRadius: 20, padding: 5, borderWidth: 1, borderColor: THEME.glassBorder, marginBottom: 30, width: 240 },
  toggleBtn: { flex: 1, flexDirection: 'row', paddingVertical: 10, justifyContent: 'center', alignItems: 'center', borderRadius: 15 },
  toggleActiveStd: { backgroundColor: THEME.accent },
  toggleActiveZen: { backgroundColor: '#8B5CF6' },
  toggleText: { fontSize: 11, fontWeight: 'bold', color: THEME.textSub, letterSpacing: 1 },
  queueContainer: { width: '100%' },
  queueLabel: { color: THEME.textSub, fontSize: 14, fontWeight: 'bold', marginBottom: 15, marginLeft: 5, letterSpacing: 1 },
  queueItem: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 15, paddingVertical: 12, borderRadius: 20, marginBottom: 10, borderWidth: 1 },
  queueBadge: { width: 24, height: 24, borderRadius: 12, justifyContent: 'center', alignItems: 'center', marginRight: 12, borderWidth: 1, backgroundColor: THEME.glass },
  badgeText: { fontSize: 12, fontWeight: 'bold' },
  queueText: { fontSize: 16, fontWeight: '600' },
  queueDuration: { fontSize: 14, fontWeight: 'bold' },
  queueItemActive: { backgroundColor: THEME.accent, borderColor: THEME.accent },
  queueTextActive: { color: '#FFF' }, 
  queueDurationActive: { color: '#FFF' },
  queueItemWaiting: { backgroundColor: THEME.glass, borderColor: THEME.glassBorder },
  queueTextWaiting: { color: '#FFF' },
  queueDurationWaiting: { color: THEME.textSub },
  queueItemDone: { backgroundColor: 'rgba(0,0,0,0.2)', borderColor: 'transparent' },
  queueTextDone: { color: 'rgba(255,255,255,0.2)', textDecorationLine: 'line-through' },
  queueDurationDone: { color: 'rgba(255,255,255,0.2)' },
  audioOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-start', alignItems: 'flex-end', paddingTop: 100, paddingRight: 20 },
  audioMenu: { backgroundColor: '#1F2937', borderRadius: 16, padding: 15, borderWidth: 1, borderColor: THEME.accent, width: 220, shadowColor: '#000', shadowOpacity: 0.5, shadowRadius: 15, elevation: 10 },
  audioMenuHeader: { fontSize: 10, color: THEME.textSub, fontWeight: 'bold', letterSpacing: 2, marginBottom: 15, marginLeft: 5 },
  audioMenuItem: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, paddingHorizontal: 15, borderRadius: 12, marginBottom: 5 },
  audioMenuItemActive: { backgroundColor: 'rgba(114, 15, 50, 0.2)', borderColor: THEME.accent, borderWidth: 1 },
  audioMenuText: { color: '#FFF', fontSize: 14, fontWeight: 'bold', marginLeft: 12 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.9)', justifyContent: 'center', alignItems: 'center', padding: 20 },
  modalContent: { width: '100%', backgroundColor: '#1F2937', borderWidth: 1, borderColor: THEME.accent, borderRadius: 24, padding: 25, alignItems: 'center', shadowColor: '#000', shadowOpacity: 0.5, shadowRadius: 20, elevation: 15 },
  modalHeaderDecor: { width: 60, height: 4, backgroundColor: THEME.accent, borderRadius: 2, marginBottom: 20 },
  modalTitle: { fontSize: 18, fontWeight: 'bold', color: '#FFF', letterSpacing: 1, textAlign: 'center', marginBottom: 15, textTransform: 'uppercase' },
  modalMessage: { fontSize: 15, color: '#d1d1d6', textAlign: 'center', lineHeight: 22, marginBottom: 30 },
  modalButtons: { flexDirection: 'row', gap: 15, width: '100%', justifyContent: 'center' },
  modalBtn: { paddingVertical: 14, paddingHorizontal: 25, borderRadius: 14, borderWidth: 1, minWidth: 100, alignItems: 'center' },
  modalBtnConfirm: { backgroundColor: THEME.accent, borderColor: THEME.accent },
  modalBtnCancel: { backgroundColor: 'transparent', borderColor: THEME.glassBorder },
  modalBtnText: { fontSize: 14, fontWeight: 'bold', letterSpacing: 1 },
  modalBtnTextConfirm: { color: '#FFF' },
  modalBtnTextCancel: { color: THEME.textSub },
  gatewayTitle: { fontSize: 24, fontWeight: 'bold', color: '#FFF', marginBottom: 10, letterSpacing: 1 },
  gatewaySub: { fontSize: 14, color: THEME.textSub, marginBottom: 40 },
  breathingCircle: { width: 150, height: 150, borderRadius: 75, backgroundColor: 'rgba(114, 15, 50, 0.4)', borderWidth: 2, borderColor: THEME.accent },
  breathingText: { position: 'absolute', top: '50%', color: '#FFF', fontSize: 18, fontWeight: 'bold', marginTop: 10 },
  moodBtn: { paddingVertical: 15, paddingHorizontal: 30, backgroundColor: THEME.glass, borderRadius: 20, borderWidth: 1, borderColor: THEME.glassBorder },
  moodText: { color: '#FFF', fontSize: 16, fontWeight: 'bold' }
});

export default Timer;