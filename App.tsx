import React, { useState, useEffect, useRef } from 'react';
import { View, StatusBar, Alert, ActivityIndicator, Animated, PanResponder, Dimensions, Text, TouchableOpacity, StyleSheet } from 'react-native';
import auth, { FirebaseAuthTypes } from '@react-native-firebase/auth'; 
import firestore from '@react-native-firebase/firestore'; 
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import AsyncStorage from '@react-native-async-storage/async-storage'; 
import notifee from '@notifee/react-native';
import ReactNativeBiometrics from 'react-native-biometrics';

// Screens
import Welcome from './src/screens/Welcome';
import Login from './src/screens/Login';
import Signup from './src/screens/Signup';
import ResetPassword from './src/screens/ResetPassword';
import Dashboard from './src/screens/Dashboard';
import AddMission from './src/screens/AddMission'; 
import Timer from './src/screens/Timer'; 
import Stats from './src/screens/Stats';
import History from './src/screens/History'; 
import Profile from './src/screens/Profile'; 
import Manual from './src/screens/Manual'; 
import Settings from './src/screens/Settings';
import KnowledgeVault from './src/screens/KnowledgeVault';

// Database Helpers
import { createMission, deleteMission, Mission, Topic } from './src/database/firebaseManager';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');
const rnBiometrics = new ReactNativeBiometrics();

//  BIOMETRIC LOCK SCREEN (Only shown if user enabled toggle)

const BiometricLockScreen = ({ onUnlock }: { onUnlock: () => void }) => {
  const [failed, setFailed] = useState(false);
  const pulseAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 1.15, duration: 1500, useNativeDriver: true }),
        Animated.timing(pulseAnim, { toValue: 1, duration: 1500, useNativeDriver: true })
      ])
    ).start();
    triggerBiometrics();
  }, []);

  const triggerBiometrics = async () => {
    setFailed(false);
    try {
      const { success } = await rnBiometrics.simplePrompt({
        promptMessage: 'Verify your identity to access AdaptiStudy',
        cancelButtonText: 'Cancel',
      });
      if (success) {
        onUnlock();
      } else {
        setFailed(true);
      }
    } catch (error) {
      setFailed(true);
    }
  };

  return (
    <View style={lockStyles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#16202b" />
      <Animated.View style={[lockStyles.orbRing, { transform: [{ scale: pulseAnim }] }]}>
        <View style={lockStyles.orbCore}>
          <Icon name="fingerprint" size={50} color="#FFF" />
        </View>
      </Animated.View>
      <Text style={lockStyles.title}>AdaptiStudy</Text>
      <Text style={lockStyles.subtitle}>
        {failed ? 'Authentication failed. Try again.' : 'Verifying your identity...'}
      </Text>
      {failed && (
        <TouchableOpacity style={lockStyles.retryBtn} onPress={triggerBiometrics}>
          <Text style={lockStyles.retryText}>TRY AGAIN</Text>
        </TouchableOpacity>
      )}
    </View>
  );
};

const lockStyles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#16202b', justifyContent: 'center', alignItems: 'center', padding: 30 },
  orbRing: { width: 130, height: 130, borderRadius: 65, borderWidth: 2, borderColor: 'rgba(114, 15, 50, 0.6)', justifyContent: 'center', alignItems: 'center', backgroundColor: 'rgba(114, 15, 50, 0.1)', marginBottom: 30 },
  orbCore: { width: 90, height: 90, borderRadius: 45, backgroundColor: '#720f32', justifyContent: 'center', alignItems: 'center' },
  title: { fontSize: 28, fontWeight: 'bold', color: '#FFF', letterSpacing: 1, marginBottom: 10 },
  subtitle: { fontSize: 14, color: '#d1d1d6', textAlign: 'center', marginBottom: 30 },
  retryBtn: { backgroundColor: '#720f32', paddingVertical: 14, paddingHorizontal: 40, borderRadius: 14 },
  retryText: { color: '#FFF', fontWeight: 'bold', fontSize: 14, letterSpacing: 1 },
});


//  EVOLVING GLOBAL AI COMPANION (100% unchanged)

const GlobalAICompanion = () => {
    const [level, setLevel] = useState(1);
    const [greetingVisible, setGreetingVisible] = useState(false);

    const pulseAnim = useRef(new Animated.Value(1)).current;
    const spinAnim = useRef(new Animated.Value(0)).current;
    const opacityAnim = useRef(new Animated.Value(0)).current;
    const pan = useRef(new Animated.ValueXY({ x: SCREEN_WIDTH - 65, y: 100 })).current; 
    const panVal = useRef({ x: SCREEN_WIDTH - 65, y: 100 });

    useEffect(() => {
        const user = auth().currentUser;
        if (!user) return;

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

    useEffect(() => {
        const listenerId = pan.addListener((value) => {
            panVal.current = value;
        });

        Animated.loop(
            Animated.sequence([
                Animated.timing(pulseAnim, { toValue: 1.1, duration: 1500, useNativeDriver: true }),
                Animated.timing(pulseAnim, { toValue: 1, duration: 1500, useNativeDriver: true })
            ])
        ).start();

        Animated.loop(
          Animated.timing(spinAnim, { toValue: 1, duration: 8000, useNativeDriver: true })
        ).start();

        return () => {
            pan.removeListener(listenerId);
        };
    }, []);

    const spin = spinAnim.interpolate({
        inputRange: [0, 1],
        outputRange: ['0deg', '360deg']
    });
    
    const reverseSpin = spinAnim.interpolate({
        inputRange: [0, 1],
        outputRange: ['360deg', '0deg']
    });

    const panResponder = useRef(
        PanResponder.create({
            onStartShouldSetPanResponder: () => false,
            onMoveShouldSetPanResponder: (_, gestureState) => {
                return Math.abs(gestureState.dx) > 2 || Math.abs(gestureState.dy) > 2;
            },
            onPanResponderMove: Animated.event(
                [null, { dx: pan.x, dy: pan.y }],
                { useNativeDriver: false } 
            ),
            onPanResponderRelease: (e, gestureState) => {
                pan.flattenOffset(); 

                let finalY = panVal.current.y;
                if (finalY < 50) finalY = 50; 
                if (finalY > SCREEN_HEIGHT - 100) finalY = SCREEN_HEIGHT - 100; 

                const isLeftHalf = panVal.current.x < (SCREEN_WIDTH / 2);
                const finalX = isLeftHalf ? 15 : SCREEN_WIDTH - 70;

                Animated.spring(pan, {
                    toValue: { x: finalX, y: finalY },
                    friction: 5,
                    useNativeDriver: false 
                }).start();
            },
            onPanResponderGrant: () => {
                pan.setOffset({
                    x: panVal.current.x,
                    y: panVal.current.y
                });
                pan.setValue({ x: 0, y: 0 });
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

    const isScholar = level >= 5;
    const isCommander = level >= 10;
    const orbColor = isCommander ? '#FFD93D' : '#e11d48'; 
    const iconColor = isCommander ? '#000' : '#FFF';

    return (
        <Animated.View 
            {...panResponder.panHandlers}
            style={[{
                position: 'absolute',
                zIndex: 9999,  
                transform: [
                    { translateX: pan.x }, 
                    { translateY: pan.y }
                ]
            }]}
        >
            {greetingVisible && (
              <Animated.View style={{
                  position: 'absolute', 
                  right: 65, 
                  top: 10,
                  backgroundColor: 'rgba(28, 37, 46, 0.95)', 
                  paddingHorizontal: 15, 
                  paddingVertical: 10, 
                  borderRadius: 15, 
                  borderWidth: 1, 
                  borderColor: 'rgba(255, 255, 255, 0.2)', 
                  width: 180,
                  opacity: opacityAnim
              }}>
                  <Text style={{color: '#FFF', fontSize: 11, fontWeight: 'bold', textAlign: 'center'}}>
                      {isCommander ? "Awaiting orders, Commander." : isScholar ? "Ready to focus, Scholar." : "I am Adapti, your AI companion."}
                  </Text>
              </Animated.View>
            )}

            <TouchableOpacity activeOpacity={0.8} onPress={handlePress} style={{ width: 60, height: 60, justifyContent: 'center', alignItems: 'center' }}>
                
                {isCommander && (
                    <Animated.View style={{ position: 'absolute', width: 68, height: 68, borderRadius: 34, borderWidth: 1, borderColor: '#FFD93D', opacity: 0.5, transform: [{ rotate: reverseSpin }] }} />
                )}

                {isScholar && (
                    <Animated.View style={{ position: 'absolute', width: 56, height: 56, borderRadius: 28, borderWidth: 2, borderStyle: 'dashed', borderColor: orbColor, transform: [{ rotate: spin }] }} />
                )}

                <Animated.View style={{
                    width: 44, 
                    height: 44, 
                    borderRadius: 22, 
                    backgroundColor: orbColor, 
                    justifyContent: 'center', 
                    alignItems: 'center', 
                    shadowColor: orbColor, 
                    shadowOpacity: 0.5, 
                    shadowRadius: 10,   
                    elevation: 8,
                    borderWidth: 1,
                    borderColor: 'rgba(255,255,255,0.2)', 
                    transform: [{ scale: pulseAnim }]
                }}>
                      <Icon name="robot-outline" size={24} color={iconColor} />
                </Animated.View>

            </TouchableOpacity>
        </Animated.View>
    );
};


//  MAIN APP

const App = (): React.JSX.Element => {
  const [currentScreen, setCurrentScreen] = useState('welcome');
  const [prevScreen, setPrevScreen] = useState('welcome');
  const [initializing, setInitializing] = useState(true);
  const [user, setUser] = useState<FirebaseAuthTypes.User | null>(null);

  //  BIOMETRIC GATE STATE (only 2 new lines added here)
  const [isBiometricLocked, setIsBiometricLocked] = useState(false);
  const [biometricChecked, setBiometricChecked] = useState(false);
  
  const [globalName, setGlobalName] = useState<string>('');
  const [settingsSection, setSettingsSection] = useState('all');
  const [missions, setMissions] = useState<Mission[]>([]);
  const [activeMission, setActiveMission] = useState<Mission | null>(null);
  const [tempSignupData, setTempSignupData] = useState<any>(null);

  const activeMissionIdRef = useRef<string | null>(null);

  //  CHECK BIOMETRIC PREFERENCE ON APP LAUNCH
  useEffect(() => {
    const checkBiometricLock = async () => {
      try {
        const biometricEnabled = await AsyncStorage.getItem('@pref_biometric');
        if (biometricEnabled === 'true') {
          const { available } = await rnBiometrics.isSensorAvailable();
          if (available) {
            setIsBiometricLocked(true);
          }
        }
      } catch (e) {
        console.log('Biometric check error:', e);
      } finally {
        setBiometricChecked(true);
      }
    };
    checkBiometricLock();
  }, []);

  // Request notification permission ONCE when app launches
  useEffect(() => {
      const requestNotificationPermission = async () => {
          try {
              await notifee.requestPermission();
          } catch (e) {
              console.log('Notification permission error:', e);
          }
      };
      requestNotificationPermission();
  }, []);

  // 1. AUTH LISTENER 
  useEffect(() => {
    const authSubscriber = auth().onAuthStateChanged(async (userState) => {
      setUser(userState);
      if (initializing) setInitializing(false);

      if (userState) {
        setCurrentScreen(prev => ['welcome', 'login', 'signup', 'reset'].includes(prev) ? 'dashboard' : prev);
      } else {
        setMissions([]);
        setActiveMission(null);
        setCurrentScreen('welcome');
      }
    });

    return authSubscriber; 
  }, [initializing]);

  //  GLOBAL NAME LISTENER 
  useEffect(() => {
      if (!user) return;

      if (user.displayName) setGlobalName(user.displayName);

      const unsubscribe = firestore()
        .collection('users')
        .doc(user.uid)
        .onSnapshot(doc => {
            const docExists = typeof doc.exists === 'function' ? doc.exists() : doc.exists;
            
            if (docExists) {
                const userData = doc.data();
                const realName = userData?.name || userData?.fullName || userData?.displayName;
                if (realName) {
                    setGlobalName(realName);
                } else if (!user.displayName) {
                    setGlobalName('Student');
                }
            }
        });

      return () => unsubscribe();
  }, [user]);

  useEffect(() => {
    activeMissionIdRef.current = activeMission?.id || null;
  }, [activeMission]);

  // 2. REAL-TIME DATA LISTENER
  useEffect(() => {
    if (!user) return;

    const unsubscribe = firestore()
      .collection('missions')
      .where('userId', '==', user.uid)
      .onSnapshot(
        (querySnapshot) => {
          const loadedMissions = querySnapshot.docs.map(doc => ({
            id: doc.id,
            ...doc.data(),
          })) as Mission[];

          loadedMissions.sort((a, b) => b.createdAt - a.createdAt);
          setMissions(loadedMissions);

          if (activeMissionIdRef.current) {
             const freshActive = loadedMissions.find(m => m.id === activeMissionIdRef.current);
             if (freshActive) {
                 const isDone = freshActive.topics?.length > 0 && freshActive.topics.every((t: any) => t.isCompleted);
                 if (isDone) {
                     setActiveMission(null);
                 } else {
                     setActiveMission(freshActive);
                 }
             }
          }
        },
        (error) => {
          console.error("[App] Real-time Sync Error:", error);
        }
      );

    return () => unsubscribe();
  }, [user]);

  // 3. ACTIONS & CLOUD UPDATES (all 100% unchanged)

  const handleUrgentStart = async () => {
    try { await AsyncStorage.removeItem('ADAPTISTUDY_TIMER_STATE'); } catch (e) {}
    const ghostMission: Mission = {
        id: 'URGENT_GHOST', 
        title: 'Urgent Focus',
        subtitle: 'Stopwatch Mode',
        userId: user?.uid || 'ghost',
        createdAt: Date.now(),
        topics: [{ id: 1, name: 'Quick Session', text: 'Quick Session', duration: 0, isCompleted: false }]
    };
    setActiveMission(ghostMission);
    setCurrentScreen('timer');
  };

  const handleSaveMission = async (title: string, topics: { id: string | number; text?: string; name?: string; duration: number }[]) => {
    const totalMins = topics.reduce((sum, t) => sum + Number(t.duration), 0);
    const subtitle = `${totalMins} min`;
    const normalizedTopics: Topic[] = topics.map(t => ({
      id: Number(t.id), name: t.text || t.name || 'Untitled', text: t.text || t.name || 'Untitled',    
      duration: Number(t.duration), isCompleted: false,
    }));
    try {
      setCurrentScreen('dashboard');
      await createMission(title, normalizedTopics, subtitle); 
    } catch (error: any) {
      console.error("SAVE ERROR:", error);
      Alert.alert("Error", "Could not save mission to cloud.");
    }
  };

  const handleDeleteMission = async (id: string) => {
    try {
      await deleteMission(id);
      if(activeMission?.id === id) {
          setActiveMission(null);
          try { await AsyncStorage.removeItem('ADAPTISTUDY_TIMER_STATE'); } catch (e) {}
      }
    } catch (error) { Alert.alert("Error", "Could not delete mission."); }
  };

  const handleAddTopic = async (missionId: string, text: string, duration: number) => {
      const mission = missions.find(m => m.id === missionId);
      if (!mission) return;
      const newTopic: Topic = { id: Date.now(), name: text, text: text, duration: Number(duration), isCompleted: false };
      const updatedTopics = [...mission.topics, newTopic];
      const newTotal = updatedTopics.reduce((sum, t) => sum + Number(t.duration), 0);
      try { await firestore().collection('missions').doc(missionId).update({ topics: updatedTopics, subtitle: `${newTotal} min` }); } 
      catch (e) { console.error("Error adding topic:", e); }
  };

  const handleUpdateTopic = async (missionId: string, topicId: number, newText: string) => {
      const mission = missions.find(m => m.id === missionId);
      if (!mission) return;
      const updatedTopics = mission.topics.map(t => t.id === topicId ? { ...t, name: newText, text: newText } : t);
      try { await firestore().collection('missions').doc(missionId).update({ topics: updatedTopics }); } 
      catch (e) { console.error("Error updating topic text:", e); }
  };

  const handleUpdateTopicDuration = async (missionId: string, topicId: number, newDuration: number) => {
      const mission = missions.find(m => m.id === missionId);
      if (!mission) return;
      const updatedTopics = mission.topics.map(t => t.id === topicId ? { ...t, duration: Number(newDuration) } : t);
      const newTotal = updatedTopics.reduce((sum, t) => sum + Number(t.duration), 0);
      try { await firestore().collection('missions').doc(missionId).update({ topics: updatedTopics, subtitle: `${newTotal} min` }); } 
      catch (e) { console.error("Error updating topic duration:", e); }
  };

  const handleDeleteTopic = async (missionId: string, topicId: number) => {
      const mission = missions.find(m => m.id === missionId);
      if (!mission) return;
      const updatedTopics = mission.topics.filter(t => t.id !== topicId);
      const newTotal = updatedTopics.reduce((sum, t) => sum + Number(t.duration), 0);
      try { await firestore().collection('missions').doc(missionId).update({ topics: updatedTopics, subtitle: `${newTotal} min` }); } 
      catch (e) { console.error("Error deleting topic:", e); }
  };

  const handleUpdateActiveSession = (topicIndex: number, newDuration: number) => {
    if (!activeMission) return;
    if (activeMission.id === 'URGENT_GHOST') return;
    const updatedMissions = missions.map(m => {
        if (m.id === activeMission.id) {
            const newTopics = [...m.topics];
            if (newTopics[topicIndex]) { newTopics[topicIndex] = { ...newTopics[topicIndex], duration: newDuration }; }
            const newTotal = newTopics.reduce((sum, t) => sum + t.duration, 0);
            const updatedMission = { ...m, topics: newTopics, subtitle: `${newTotal} min` };
            setActiveMission(updatedMission);
            return updatedMission;
        }
        return m;
    });
    setMissions(updatedMissions);
  };

  // Show loading until biometric check AND auth check are both done
  if (!biometricChecked || initializing) {
    return <ActivityIndicator size="large" color="#720f32" style={{flex:1, backgroundColor:'#16202b'}} />;
  }

  //  SHOW BIOMETRIC LOCK SCREEN IF ENABLED
  if (isBiometricLocked) {
    return <BiometricLockScreen onUnlock={() => setIsBiometricLocked(false)} />;
  }

  const renderScreen = () => {
    switch (currentScreen) {
      case 'welcome':
        return <Welcome onStart={() => setCurrentScreen('login')} />;
      case 'login':
        return (
          <Login 
            onLogin={() => setCurrentScreen('dashboard')} 
            onNavigateSignup={() => setCurrentScreen('signup')}
            onNavigateReset={() => setCurrentScreen('reset')}
          />
        );
      case 'signup':
        return (
          <Signup 
            savedData={tempSignupData}
            onUpdateTempData={(data) => setTempSignupData(data)}
            onSignupSuccess={() => { setTempSignupData(null); setCurrentScreen('dashboard'); }}
            onNavigateLogin={() => setCurrentScreen('login')}
            onNavigateManual={() => { setPrevScreen('signup'); setCurrentScreen('manual'); }}
          />
        );
      case 'reset':
        return <ResetPassword onResetSuccess={() => setCurrentScreen('login')} onNavigateLogin={() => setCurrentScreen('login')} />;
      case 'dashboard':
        return (
          <Dashboard 
            data={missions} 
            activeMission={activeMission} 
            onAbortMission={async () => {
                setActiveMission(null);
                try { await AsyncStorage.removeItem('ADAPTISTUDY_TIMER_STATE'); } catch (e) {}
            }}
            onAddPress={() => setCurrentScreen('add-mission')}
            onTimerPress={() => setCurrentScreen('timer')}
            onStatsPress={() => setCurrentScreen('stats')}
            onProfilePress={() => setCurrentScreen('profile')}
            onVaultPress={() => setCurrentScreen('vault')} 
            onSaveAIMission={(title, topics) => handleSaveMission(title, topics)}
            onMissionStart={async (mission) => {
              if (!activeMission || activeMission.id !== mission.id) {
                  try { await AsyncStorage.removeItem('ADAPTISTUDY_TIMER_STATE'); } catch (e) {}
              }
              setActiveMission(mission);
              setCurrentScreen('timer');
            }}
            onUrgentStart={handleUrgentStart}
            onDeleteMission={handleDeleteMission}
            onUpdateMission={async (id, newTitle) => {
                try { await firestore().collection('missions').doc(id).update({ title: newTitle }); } 
                catch (e) { console.error(e); }
            }}
            onAddTopic={handleAddTopic}
            onUpdateTopic={handleUpdateTopic}
            onUpdateTopicDuration={handleUpdateTopicDuration}
            onDeleteTopic={handleDeleteTopic}
          />
        );
      case 'add-mission':
        return (
            <AddMission 
                navigation={{ goBack: () => setCurrentScreen('dashboard') }} 
                onAddMission={(missionData: any) => handleSaveMission(missionData.title, missionData.topics)} 
            />
        );
      case 'timer':
        return (
          <Timer 
            onBack={() => setCurrentScreen('dashboard')} 
            mission={activeMission}
            onUpdateSession={handleUpdateActiveSession}
            onSessionComplete={async (subject, minutes, topicIndex) => {
               if (activeMission && activeMission.id !== 'URGENT_GHOST') {
                   try {
                       const updatedTopics = [...activeMission.topics];
                       if (updatedTopics[topicIndex]) {
                           updatedTopics[topicIndex].isCompleted = true;
                           await firestore().collection('missions').doc(activeMission.id).update({ topics: updatedTopics });
                       }
                   } catch (e) { console.error("Failed to mark topic as completed:", e); }
               }
            }}
          />
        );
      case 'vault':
        return <KnowledgeVault onBack={() => setCurrentScreen('dashboard')} />;
      case 'stats':
        return <Stats onBack={() => setCurrentScreen('dashboard')} onHistoryPress={() => setCurrentScreen('history')} />;
      case 'history':
        return <History onBack={() => setCurrentScreen('stats')} />;
      case 'profile':
        return (
          <Profile 
            onBack={() => setCurrentScreen('dashboard')} 
            onLogout={async () => { await auth().signOut(); setCurrentScreen('welcome'); }} 
            onNavigateSettings={(section: string) => { setSettingsSection(section); setCurrentScreen('settings'); }}
            onNavigateManual={() => { setPrevScreen('profile'); setCurrentScreen('manual'); }} 
            user={{ name: globalName, email: user?.email || '' }} 
          />
        );
      case 'manual':
        return <Manual onBack={() => setCurrentScreen(prevScreen)} />;
      case 'settings':
        return (
          <Settings 
            onBack={() => setCurrentScreen('profile')} 
            onLogout={async () => await auth().signOut()} 
            initialSection={settingsSection}
          />
        );
      default: return null;
    }
  };

  const showGlobalOrb = user && !['welcome', 'login', 'signup', 'reset'].includes(currentScreen);

  return (
    <View style={{ flex: 1, backgroundColor: '#16202b' }}>
      <StatusBar barStyle="light-content" backgroundColor="transparent" translucent={true} />
      {showGlobalOrb && <GlobalAICompanion />}
      {renderScreen()}
    </View>
  );
};

export default App;