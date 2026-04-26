import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  StatusBar,
  SafeAreaView,
  LayoutAnimation,
  Platform,
  UIManager
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';

// Enable LayoutAnimation for Android
if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

//  THEME CONSTANTS 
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
};

interface Props {
  onBack: () => void;
}

const Manual = ({ onBack }: Props) => {
  const [activeSection, setActiveSection] = useState<number | null>(0); 

  const toggleSection = (index: number) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setActiveSection(activeSection === index ? null : index);
  };

  const guideData = [
    {
      id: 0,
      title: "Missions & Urgent Focus",
      icon: "rocket-launch",
      color: THEME.accent,
      content: (
        <>
          <Text style={styles.bodyText}>
            AdaptiStudy offers two distinct protocols for initiating a study session:
          </Text>
          <View style={styles.infoBlock}>
              <Text style={styles.bulletText}>• <Text style={{color: '#FFF', fontWeight: 'bold'}}>Planned Missions:</Text> Build a structured syllabus with estimated durations. The A.I. tracks your efficiency against your plan.</Text>
              <Text style={styles.bulletText}>• <Text style={{color: THEME.warning, fontWeight: 'bold'}}>Urgent Focus:</Text> Accessible directly from the Dashboard. This bypasses mission creation and launches an immediate stopwatch session for unplanned study bursts.</Text>
          </View>
        </>
      )
    },
    {
      id: 1,
      title: "A.I. Engine & Topic Memory",
      icon: "brain",
      color: THEME.success,
      content: (
        <>
          <Text style={styles.bodyText}>
            The A.I. engine actively learns your study speed and builds a profile on your cognitive performance over time.
          </Text>
          <View style={styles.formulaBox}>
              <Text style={styles.formulaText}>Prediction = (History × 0.7) + (Recent × 0.3)</Text>
          </View>
          <Text style={styles.bulletText}>• <Text style={styles.highlight}>Weighted Average:</Text> When you study a topic, the A.I. merges your new session data with your historical performance, favoring your historical average to prevent outlier sessions from ruining your stats.</Text>
          <Text style={styles.bulletText}>• <Text style={{color: '#FF6B6B', fontWeight: 'bold'}}>Fatigue Protection:</Text> Sessions aborted under 1 minute are discarded by the A.I. to protect your efficiency metrics from accidental clicks.</Text>
        </>
      )
    },
    {
      id: 2,
      title: "Global A.I. Companion",
      icon: "robot-outline",
      color: THEME.zen,
      content: (
        <>
          <Text style={styles.bodyText}>
            The floating orb is your dynamic A.I. companion. It watches your progress and physically evolves as you level up your account:
          </Text>
          <Text style={styles.bulletText}>• <Text style={{color: THEME.accent, fontWeight: 'bold'}}>Level 1-4 (Novice):</Text> Standard pulsing crimson core.</Text>
          <Text style={styles.bulletText}>• <Text style={{color: THEME.zen, fontWeight: 'bold'}}>Level 5 (Scholar):</Text> The orb generates an inner, rotating dashed energy ring.</Text>
          <Text style={styles.bulletText}>• <Text style={{color: THEME.warning, fontWeight: 'bold'}}>Level 10 (Commander):</Text> The orb transforms, generating an outer golden ring and altering its core dialogue when tapped.</Text>
        </>
      )
    },
    {
      id: 3,
      title: "Bio-Tracking & Dashboard",
      icon: "water",
      color: THEME.info,
      content: (
        <>
          <Text style={styles.bodyText}>
            Physical health directly correlates with cognitive endurance and memory retention.
          </Text>
          <Text style={[styles.bodyText, {marginTop: 10}]}>
            Tap the water drop icons on your Dashboard to track your daily <Text style={{color: THEME.info, fontWeight: 'bold'}}>8 glasses</Text>. The Dashboard also provides a 7-day calendar and reads your real-time <Text style={{color: '#FFF', fontWeight: 'bold'}}>Focus</Text> and <Text style={{color: '#FF6B6B', fontWeight: 'bold'}}>Fatigue</Text> metrics from the database.
          </Text>
        </>
      )
    },
    {
      id: 4,
      title: "Ranks, XP & Streaks",
      icon: "star-shooting",
      color: THEME.warning,
      content: (
        <>
          <Text style={styles.bodyText}>
            Consistency is the key to deep learning. The database gamifies your progress to keep you locked in.
          </Text>
          <View style={styles.infoBlock}>
              <Text style={styles.bulletText}><Text style={{color: '#FFF', fontWeight: 'bold'}}>Base XP:</Text> You earn 1 XP for every actual minute you spend studying.</Text>
              <Text style={styles.bulletText}><Text style={{color: THEME.success, fontWeight: 'bold'}}>Bonuses:</Text> Gain a flat +15 XP for completing a topic, and a 1.2x Multiplier for achieving a perfect Flow State score.</Text>
              <Text style={styles.bulletText}><Text style={{color: '#FFF', fontWeight: 'bold'}}>Rank Thresholds:</Text> Novice ➔ Scholar (1000 XP) ➔ Commander (2500 XP) ➔ Master (5000 XP) ➔ Grandmaster (10000 XP).</Text>
          </View>
        </>
      )
    },
    {
      id: 5,
      title: "Privacy & Data Security",
      icon: "shield-lock",
      color: THEME.textSub,
      content: (
        <>
          <Text style={styles.bodyText}>
            AdaptiStudy uses a secure Google Firebase backend. The A.I. studies your habits and syncs them in real-time to the cloud.
          </Text>
          <View style={styles.warningBox}>
            <Icon name="alert-octagon" size={20} color="#FF6B6B" />
            <Text style={styles.warningText}>
              CRITICAL: If you forget your password, your profile will be locked out. Use the "Account Settings" page to request a reset link if needed.
            </Text>
          </View>
        </>
      )
    }
  ];

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={THEME.bg} />
      
      {/* HEADER */}
      <View style={styles.header}>
        <TouchableOpacity onPress={onBack} style={styles.backButton}>
          <Icon name="arrow-left" size={24} color="#FFF" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>FIELD GUIDE</Text>
        <View style={{ width: 44 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        
        <Text style={styles.introText}>
            Welcome to AdaptiStudy. Tap on any section below to learn how the system optimizes your cognitive performance.
        </Text>

        {/* ACCORDION LIST */}
        {guideData.map((section, index) => {
            const isOpen = activeSection === index;
            
            return (
                <View key={section.id} style={[styles.accordionCard, isOpen && styles.accordionCardOpen]}>
                    {/* Header (Clickable) */}
                    <TouchableOpacity 
                        style={styles.accordionHeader} 
                        onPress={() => toggleSection(index)}
                        activeOpacity={0.7}
                    >
                        <View style={styles.headerLeft}>
                            <Icon name={section.icon} size={24} color={section.color} />
                            <Text style={styles.sectionTitle}>{section.title}</Text>
                        </View>
                        <Icon 
                            name={isOpen ? "chevron-up" : "chevron-down"} 
                            size={24} 
                            color={THEME.textSub} 
                        />
                    </TouchableOpacity>

                    {/* Content (Expands/Collapses) */}
                    {isOpen && (
                        <View style={styles.accordionContent}>
                            {section.content}
                        </View>
                    )}
                </View>
            );
        })}

        <TouchableOpacity style={styles.confirmButton} onPress={onBack}>
          <Text style={styles.confirmButtonText}>Acknowledge</Text>
        </TouchableOpacity>

      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: THEME.bg },
  header: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    justifyContent: 'space-between', 
    paddingHorizontal: 20, 
    paddingVertical: 15,
    marginTop: 10,
  },
  backButton: { 
    padding: 8, 
    backgroundColor: THEME.glass, 
    borderRadius: 12,
    borderWidth: 1,
    borderColor: THEME.glassBorder
  },
  headerTitle: { color: '#FFF', fontSize: 16, fontWeight: 'bold', letterSpacing: 1 },
  scrollContent: { padding: 20, paddingBottom: 50 },
  
  introText: {
    color: THEME.textSub,
    fontSize: 14,
    lineHeight: 22,
    marginBottom: 25,
    textAlign: 'center',
    paddingHorizontal: 10
  },

  // ACCORDION UI
  accordionCard: {
    backgroundColor: THEME.cardBg, 
    borderRadius: 20, 
    marginBottom: 15,
    borderWidth: 1,
    borderColor: THEME.glassBorder,
    overflow: 'hidden'
  },
  accordionCardOpen: {
    borderColor: 'rgba(255,255,255,0.2)', 
  },
  accordionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 20,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 15
  },
  sectionTitle: { 
    color: '#FFF', 
    fontSize: 14, 
    fontWeight: 'bold', 
    letterSpacing: 0.5 
  },
  accordionContent: {
    paddingHorizontal: 20,
    paddingBottom: 25,
    paddingTop: 5,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.05)'
  },

  // CONTENT STYLES
  bodyText: { color: THEME.textSub, fontSize: 14, lineHeight: 22 },
  highlight: { color: THEME.success, fontWeight: 'bold' },
  bulletText: { color: THEME.textSub, fontSize: 13, marginTop: 10, lineHeight: 20 },
  
  infoBlock: {
    marginTop: 15,
    backgroundColor: THEME.glass,
    padding: 15,
    borderRadius: 12,
    borderLeftWidth: 3,
    borderLeftColor: THEME.warning
  },

  // WARNING BOX
  warningBox: { 
    marginTop: 15, 
    padding: 15, 
    backgroundColor: 'rgba(255,107,107,0.1)', 
    borderRadius: 16, 
    borderWidth: 1, 
    borderColor: 'rgba(255,107,107,0.3)',
    flexDirection: 'row',
    gap: 10,
    alignItems: 'flex-start'
  },
  warningText: { color: '#FF6B6B', fontSize: 12, fontWeight: '600', flex: 1, lineHeight: 18 },
  
  // FORMULA
  formulaBox: { 
    backgroundColor: '#000', 
    padding: 15, 
    borderRadius: 12, 
    marginVertical: 15,
    borderWidth: 1,
    borderColor: THEME.success
  },
  formulaText: { color: THEME.success, fontSize: 12, fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace', textAlign: 'center' },
  
  // MAIN BUTTON
  confirmButton: { 
    backgroundColor: THEME.accent, 
    height: 56, 
    borderRadius: 18, 
    justifyContent: 'center', 
    alignItems: 'center', 
    marginTop: 20,
    marginBottom: 30,
    shadowColor: THEME.accent,
    shadowOpacity: 0.4,
    shadowRadius: 10,
    elevation: 5
  },
  confirmButtonText: { color: '#FFF', fontWeight: 'bold', fontSize: 16, letterSpacing: 1 }
});

export default Manual;