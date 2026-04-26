import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  StatusBar,
  ScrollView,
  Dimensions,
  Modal
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import auth from '@react-native-firebase/auth'; 
import firestore from '@react-native-firebase/firestore';

// IMPORT THE GAMES
import CognitiveOverride from '../components/games/CognitiveOverride';
import RadarGrid from '../components/games/RadarGrid';
import DataTriage from '../components/games/DataTriage';
import Sudoku from '../components/games/Sudoku';

const { width } = Dimensions.get('window');

// THEME CONSTANTS 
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
};

//  THE AVATAR ROSTER
const AVATARS = [
  { id: 'letter', icon: 'format-text', label: 'Standard' },
  { id: 'robot-outline', icon: 'robot-outline', label: 'Cybernetic' },
  { id: 'ninja', icon: 'ninja', label: 'Stealth' },
  { id: 'owl', icon: 'owl', label: 'Scholar' },
  { id: 'brain', icon: 'brain', label: 'Cognitive' },
  { id: 'rocket-launch-outline', icon: 'rocket-launch-outline', label: 'Explorer' },
  { id: 'chess-king', icon: 'chess-king', label: 'Tactician' },
  { id: 'ghost-outline', icon: 'ghost-outline', label: 'Phantom' },
];

interface Props {
  onBack: () => void;
  onLogout: () => void;
  onNavigateSettings: (section: string) => void; 
  onNavigateManual: () => void;
  user: { name: string; email: string }; 
}

const Profile = ({ onBack, onLogout, onNavigateSettings, onNavigateManual, user }: Props) => {
  
  const [userName, setUserName] = useState(user.name || 'Student');
  const [userStats, setUserStats] = useState({
    totalHours: 0,
    missionCount: 0,
    xp: 0,
    level: 1,
    xpToNext: 1000,
    rankName: 'Novice',
    streak: 0,
  });

  // Modern Info Modal State
  const [infoVisible, setInfoVisible] = useState(false);
  const [infoContent, setInfoContent] = useState({ title: '', message: '', icon: '' });

  //  Avatar Customization State
  const [selectedAvatar, setSelectedAvatar] = useState<string>('letter');
  const [avatarModalVisible, setAvatarModalVisible] = useState(false);

  // Game State
  const [activeGame, setActiveGame] = useState<string | null>(null);

  // 1. REAL-TIME NAME & AVATAR SYNC 
  useEffect(() => {
    const currentUser = auth().currentUser;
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
                
                //  Load the saved avatar from Firebase
                if (userData?.avatar) setSelectedAvatar(userData.avatar);
            }
        });
    return () => unsubscribe();
  }, []);

  // 2. REAL-TIME DB STATS & XP SYNC 
  useEffect(() => {
    const currentUser = auth().currentUser;
    if (!currentUser) return;

    const unsubscribeStats = firestore()
      .collection('user_stats')
      .doc(currentUser.uid)
      .onSnapshot(doc => {
          if (doc.exists()) {
              const dbStats = doc.data();
              
              const currentXP = dbStats?.xp || 0;
              const currentLevel = Math.floor(currentXP / 1000) + 1;
              const xpProgress = currentXP % 1000;
              const totalMins = dbStats?.totalMinutes || 0;

              setUserStats({
                  totalHours: parseFloat((totalMins / 60).toFixed(1)),
                  missionCount: dbStats?.totalMissions || 0,
                  xp: xpProgress, 
                  level: currentLevel,
                  xpToNext: 1000,
                  rankName: dbStats?.level || 'Novice',
                  streak: dbStats?.streak || 0, 
              });
          }
      });

    return () => {
        unsubscribeStats();
    };
  }, []);

  const showInfo = (title: string, message: string, icon: string = 'information') => {
      setInfoContent({ title, message, icon });
      setInfoVisible(true);
  };

  //  SAVE AVATAR TO FIREBASE
  const changeAvatar = async (iconId: string) => {
      setSelectedAvatar(iconId);
      setAvatarModalVisible(false);
      
      const uid = auth().currentUser?.uid;
      if (uid) {
          try {
              await firestore().collection('users').doc(uid).set({ avatar: iconId }, { merge: true });
          } catch (error) {
              console.error("Failed to save avatar", error);
          }
      }
  };

  // SMART NAVIGATION HANDLER
  const handleMenuPress = (label: string) => {
    switch (label) {
        case 'App Guide':
            onNavigateManual();
            break;
        case 'Account Profile':
            onNavigateSettings('account'); 
            break;
        case 'Notifications':
            onNavigateSettings('notifications'); 
            break;
        case 'Security':
            onNavigateSettings('privacy'); 
            break;
        case 'Help & Support':
            showInfo("Support", "Need assistance? Please reach out to our team at support@adaptistudy.com.", "lifebuoy");
            break;
        default:
            onNavigateSettings('all');
            break;
    }
  };

  const menuItems = [
    { icon: 'book-open-variant', label: 'App Guide' }, 
    { icon: 'account-cog', label: 'Account Profile' },
    { icon: 'bell-ring', label: 'Notifications' },
    { icon: 'shield-account', label: 'Security' },
    { icon: 'help-circle', label: 'Help & Support' },
  ];

  // COGNITIVE WARM-UP DATA
  const warmupGames = [
      { id: 'override', title: 'Cognitive Override', sub: 'Color vs Text', icon: 'brain', color: THEME.accent },
      { id: 'radar', title: 'Radar Grid', sub: 'Visual Scanning', icon: 'radar', color: THEME.info },
      { id: 'triage', title: 'Data Triage', sub: 'Logic Swiping', icon: 'cards-outline', color: THEME.warning },
      { id: 'sudoku', title: 'Classic Sudoku', sub: 'Logic Analysis', icon: 'checkerboard', color: THEME.success },
  ];

  const handleWarmupPress = (gameId: string) => {
      setActiveGame(gameId);
  };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={THEME.bg} />

      {/* --- HEADER --- */}
      <View style={styles.header}>
        <TouchableOpacity onPress={onBack} style={styles.iconButton}>
          <Icon name="arrow-left" size={24} color="#FFF" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>PROFILE</Text>
        
        {/*  OPENS THE AVATAR LOCKER ROOM */}
        <TouchableOpacity style={styles.iconButton} onPress={() => setAvatarModalVisible(true)}>
          <Icon name="palette" size={20} color="#FFF" />
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>

        {/* --- ID CARD --- */}
        <View style={styles.profileCard}>
          <View style={styles.avatarSection}>
              <TouchableOpacity activeOpacity={0.8} onPress={() => setAvatarModalVisible(true)} style={styles.avatarCircle}>
                {selectedAvatar === 'letter' || !selectedAvatar ? (
                    <Text style={styles.avatarText}>
                        {userName.charAt(0).toUpperCase()}
                    </Text>
                ) : (
                    <Icon name={selectedAvatar} size={42} color="#FFF" />
                )}
              </TouchableOpacity>
              <View style={styles.rankTag}>
                <Text style={styles.rankText}>LVL {userStats.level}</Text>
              </View>
          </View>
          
          <Text style={styles.userName}>{userName}</Text>
          <Text style={styles.userEmail}>{user.email || "Offline Mode"}</Text>

          {/* XP BAR */}
          <View style={styles.xpContainer}>
              <View style={styles.xpHeader}>
                  <Text style={styles.xpLabel}>{userStats.rankName}</Text>
                  <Text style={styles.xpLabel}>{userStats.xp} / {userStats.xpToNext} XP</Text>
              </View>
              <View style={styles.xpBarBg}>
                  <View style={[styles.xpBarFill, { width: `${(userStats.xp / userStats.xpToNext) * 100}%` }]} />
              </View>
          </View>
        </View>

        {/* --- HUD STATS --- */}
        <View style={styles.statsRow}>
            <TouchableOpacity 
                style={styles.statBox} 
                activeOpacity={0.7}
                onPress={() => showInfo("Focus Time", `You have successfully maintained deep focus for a total of ${userStats.totalHours} hours since you started.`, "clock-time-four-outline")}
            >
               <Icon name="clock-time-four-outline" size={24} color={THEME.warning} />
               <Text style={styles.statValue}>{userStats.totalHours}h</Text>
               <Text style={styles.statLabel}>Focus Time</Text>
            </TouchableOpacity>

            <TouchableOpacity 
                style={styles.statBox} 
                activeOpacity={0.7}
                onPress={() => showInfo("Missions Completed", `You have successfully completed ${userStats.missionCount} focus sessions.`, "flag-checkered")}
            >
               <Icon name="flag-checkered" size={24} color={THEME.success} />
               <Text style={styles.statValue}>{userStats.missionCount}</Text>
               <Text style={styles.statLabel}>Missions</Text>
            </TouchableOpacity>

            <TouchableOpacity 
                style={styles.statBox} 
                activeOpacity={0.7}
                onPress={() => showInfo("Focus Streak", userStats.streak > 0 ? `You are on a ${userStats.streak}-day learning streak! Keep logging in every day to grow it.` : `You don't have an active streak right now. Complete a mission today to start one!`, "fire")}
            >
               <Icon name="fire" size={24} color={userStats.streak > 0 ? THEME.accent : THEME.textSub} />
               <Text style={styles.statValue}>{userStats.streak}</Text>
               <Text style={styles.statLabel}>Streak</Text>
            </TouchableOpacity>
        </View>

        {/* NEURAL CALIBRATION HUB */}
        <View style={styles.warmupContainer}>
            <Text style={styles.sectionTitle}>NEURAL CALIBRATION</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.warmupScroll}>
                {warmupGames.map((game) => (
                    <TouchableOpacity key={game.id} style={[styles.warmupCard, { borderColor: game.color }]} onPress={() => handleWarmupPress(game.id)} activeOpacity={0.8}>
                        <View style={[styles.warmupIconBox, { backgroundColor: game.color }]}>
                            <Icon name={game.icon} size={24} color="#FFF" />
                        </View>
                        <Text style={styles.warmupTitle} numberOfLines={1}>{game.title}</Text>
                        <Text style={styles.warmupSub} numberOfLines={1}>{game.sub}</Text>
                    </TouchableOpacity>
                ))}
            </ScrollView>
        </View>

        {/* --- MENU OPTIONS --- */}
        <View style={styles.menuContainer}>
           {menuItems.map((item, index) => (
               <TouchableOpacity key={index} style={styles.menuItem} onPress={() => handleMenuPress(item.label)}>
                   <View style={styles.menuIconBox}>
                      <Icon name={item.icon} size={20} color="#FFF" />
                   </View>
                   <Text style={styles.menuText}>{item.label}</Text>
                   <Icon name="chevron-right" size={20} color={THEME.textSub} />
               </TouchableOpacity>
           ))}
        </View>

        {/* --- LOGOUT --- */}
        <TouchableOpacity style={styles.logoutButton} onPress={onLogout}>
            <Icon name="logout" size={20} color="#FF6B6B" />
            <Text style={styles.logoutText}>SIGN OUT</Text>
        </TouchableOpacity>

        <Text style={styles.versionText}>AdaptiStudy v1.0.0</Text>

      </ScrollView>

      {/* FULL-SCREEN GAME MODAL */}
      <Modal visible={activeGame !== null} animationType="slide" transparent={false} onRequestClose={() => setActiveGame(null)}>
          {activeGame === 'override' && <CognitiveOverride onClose={() => setActiveGame(null)} />}
          {activeGame === 'radar' && <RadarGrid onClose={() => setActiveGame(null)} />}
          {activeGame === 'triage' && <DataTriage onClose={() => setActiveGame(null)} />}
          {activeGame === 'sudoku' && <Sudoku onClose={() => setActiveGame(null)} />}
      </Modal>

      {/*  THE LOCKER ROOM (AVATAR MODAL) */}
      <Modal transparent visible={avatarModalVisible} animationType="slide" onRequestClose={() => setAvatarModalVisible(false)}>
          <View style={styles.avatarModalOverlay}>
              <View style={styles.avatarModalContent}>
                  <View style={styles.avatarModalHeader}>
                      <Text style={styles.avatarModalTitle}>The Locker Room</Text>
                      <TouchableOpacity onPress={() => setAvatarModalVisible(false)}>
                          <Icon name="close" size={24} color="#FFF" />
                      </TouchableOpacity>
                  </View>
                  <Text style={styles.avatarModalSub}>Select your operational identifier.</Text>
                  
                  <View style={styles.avatarGrid}>
                      {AVATARS.map((avatar) => {
                          const isActive = selectedAvatar === avatar.id;
                          return (
                              <TouchableOpacity 
                                  key={avatar.id} 
                                  onPress={() => changeAvatar(avatar.id)}
                                  style={[styles.avatarOption, isActive && styles.avatarOptionActive]}
                              >
                                  <View style={[styles.avatarIconWrapper, isActive && { backgroundColor: THEME.accent }]}>
                                      <Icon name={avatar.icon} size={32} color="#FFF" />
                                  </View>
                                  <Text style={[styles.avatarOptionLabel, isActive && { color: THEME.accent, fontWeight: 'bold' }]}>
                                      {avatar.label}
                                  </Text>
                              </TouchableOpacity>
                          )
                      })}
                  </View>
              </View>
          </View>
      </Modal>

      {/* MODERN INFO MODAL */}
      <Modal transparent visible={infoVisible} animationType="fade" onRequestClose={() => setInfoVisible(false)}>
          <View style={styles.modalOverlay}>
              <View style={styles.infoBox}>
                  <View style={styles.infoHeader}>
                      <Icon name={infoContent.icon} size={24} color={THEME.info} />
                      <Text style={styles.infoTitle}>{infoContent.title}</Text>
                  </View>
                  <Text style={styles.infoText}>{infoContent.message}</Text>
                  <TouchableOpacity style={styles.infoBtn} onPress={() => setInfoVisible(false)}>
                      <Text style={styles.infoBtnText}>Got it</Text>
                  </TouchableOpacity>
              </View>
          </View>
      </Modal>

    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: THEME.bg },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingTop: 50, paddingBottom: 20 },
  iconButton: { width: 40, height: 40, justifyContent: 'center', alignItems: 'center', backgroundColor: THEME.glass, borderRadius: 12, borderWidth: 1, borderColor: THEME.glassBorder },
  headerTitle: { fontSize: 16, fontWeight: 'bold', color: '#FFF', letterSpacing: 2 },
  scrollContent: { padding: 20, paddingBottom: 40 },
  
  // ID CARD
  profileCard: { alignItems: 'center', backgroundColor: '#1c252e', borderRadius: 24, padding: 25, borderWidth: 1, borderColor: THEME.glassBorder, marginBottom: 20 },
  avatarSection: { marginBottom: 15, position: 'relative' },
  avatarCircle: { width: 80, height: 80, borderRadius: 40, backgroundColor: THEME.accent, justifyContent: 'center', alignItems: 'center', borderWidth: 2, borderColor: '#FFF' },
  avatarText: { fontSize: 32, fontWeight: 'bold', color: '#FFF' },
  rankTag: { position: 'absolute', bottom: -10, alignSelf: 'center', backgroundColor: THEME.warning, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
  rankText: { fontWeight: 'bold', fontSize: 10, color: '#000' },
  userName: { color: '#FFF', fontSize: 20, fontWeight: 'bold', marginBottom: 2, marginTop: 10 },
  userEmail: { color: THEME.textSub, fontSize: 12, marginBottom: 20 },
  
  // XP
  xpContainer: { width: '100%' },
  xpHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
  xpLabel: { color: THEME.textSub, fontSize: 10, fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: 1 },
  xpBarBg: { height: 6, backgroundColor: 'rgba(255,255,255,0.1)', borderRadius: 3, overflow: 'hidden' },
  xpBarFill: { height: '100%', backgroundColor: THEME.accent, borderRadius: 3 },
  
  // STATS
  statsRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 10, marginBottom: 25 },
  statBox: { flex: 1, backgroundColor: THEME.glass, borderRadius: 16, alignItems: 'center', padding: 15, borderWidth: 1, borderColor: THEME.glassBorder },
  statValue: { color: '#FFF', fontSize: 18, fontWeight: 'bold', marginTop: 5 },
  statLabel: { color: THEME.textSub, fontSize: 10, marginTop: 2, textTransform: 'uppercase' },

  // WARMUP HUB STYLES
  warmupContainer: { marginBottom: 25 },
  sectionTitle: { color: THEME.textSub, fontSize: 11, fontWeight: 'bold', letterSpacing: 1.5, marginBottom: 15, marginLeft: 5 },
  warmupScroll: { paddingRight: 20 },
  warmupCard: { width: 140, backgroundColor: '#1c252e', borderRadius: 20, padding: 15, marginRight: 15, borderWidth: 1, borderTopWidth: 2, shadowColor: '#000', shadowOpacity: 0.3, shadowRadius: 10, elevation: 5 },
  warmupIconBox: { width: 40, height: 40, borderRadius: 12, justifyContent: 'center', alignItems: 'center', marginBottom: 12 },
  warmupTitle: { color: '#FFF', fontSize: 14, fontWeight: 'bold', marginBottom: 4 },
  warmupSub: { color: THEME.textSub, fontSize: 10 },
  
  // MENU
  menuContainer: { backgroundColor: '#1c252e', borderRadius: 20, paddingVertical: 10, paddingHorizontal: 15, marginBottom: 20, borderWidth: 1, borderColor: THEME.glassBorder },
  menuItem: { flexDirection: 'row', alignItems: 'center', paddingVertical: 15, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.05)' },
  menuIconBox: { width: 32, height: 32, borderRadius: 10, backgroundColor: THEME.glass, justifyContent: 'center', alignItems: 'center', marginRight: 15 },
  menuText: { flex: 1, color: '#FFF', fontSize: 14, fontWeight: '600' },
  
  // LOGOUT
  logoutButton: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', backgroundColor: 'rgba(255, 107, 107, 0.1)', borderRadius: 16, padding: 16, borderWidth: 1, borderColor: 'rgba(255, 107, 107, 0.3)', marginBottom: 30, width: '100%' },
  logoutText: { color: '#FF6B6B', fontSize: 14, fontWeight: 'bold', marginLeft: 10, letterSpacing: 1 },
  versionText: { textAlign: 'center', color: 'rgba(255,255,255,0.2)', fontSize: 10 },

  // MODERN INFO MODAL
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.8)', justifyContent: 'center', alignItems: 'center', padding: 20 },
  infoBox: { width: '100%', backgroundColor: '#1c252e', borderWidth: 1, borderColor: THEME.glassBorder, borderRadius: 24, padding: 25, shadowColor: '#000', shadowOpacity: 0.3, shadowRadius: 20, elevation: 10 },
  infoHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 15 },
  infoTitle: { color: '#FFF', fontSize: 18, fontWeight: 'bold', marginLeft: 10 },
  infoText: { color: THEME.textSub, fontSize: 15, lineHeight: 22, marginBottom: 25 },
  infoBtn: { backgroundColor: THEME.glass, paddingVertical: 14, borderRadius: 12, borderWidth: 1, borderColor: THEME.glassBorder, alignItems: 'center' },
  infoBtnText: { color: '#FFF', fontWeight: 'bold', fontSize: 15 },

  // AVATAR MODAL STYLES
  avatarModalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.9)', justifyContent: 'flex-end' },
  avatarModalContent: { backgroundColor: '#1c252e', borderTopLeftRadius: 30, borderTopRightRadius: 30, padding: 25, paddingBottom: 50, borderWidth: 1, borderColor: THEME.glassBorder },
  avatarModalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  avatarModalTitle: { fontSize: 20, fontWeight: 'bold', color: '#FFF' },
  avatarModalSub: { fontSize: 14, color: THEME.textSub, marginBottom: 25 },
  avatarGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  avatarOption: { width: '23%', alignItems: 'center', marginBottom: 20 },
  avatarOptionActive: { transform: [{ scale: 1.05 }] },
  avatarIconWrapper: { width: 60, height: 60, borderRadius: 30, backgroundColor: THEME.glass, justifyContent: 'center', alignItems: 'center', marginBottom: 8, borderWidth: 1, borderColor: THEME.glassBorder },
  avatarOptionLabel: { color: THEME.textSub, fontSize: 10, textAlign: 'center' }
});

export default Profile;