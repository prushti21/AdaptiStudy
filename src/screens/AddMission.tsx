import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StatusBar,
  Alert,
  ActivityIndicator
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import AIEngine from '../services/AIEngine';

//  THEME CONSTANTS 
const THEME = {
  bg: '#16202b',       
  accent: '#720f32',   
  glass: 'rgba(255, 255, 255, 0.05)',
  textSub: '#d1d1d6',
  glassBorder: 'rgba(255, 255, 255, 0.1)',
  success: '#4ADE80',  
};

const AddMission = ({ navigation, onAddMission }: any) => {
  const [subject, setSubject] = useState('');
  const [topicText, setTopicText] = useState('');
  const [topicDuration, setTopicDuration] = useState('');
  const [topics, setTopics] = useState<any[]>([]);
  const [isPredicting, setIsPredicting] = useState(false);

  //  Ask AI for a personalized time suggestion
  const handleAISuggestion = async () => {
      if (!topicText.trim()) {
          Alert.alert("Missing Info", "Please enter a topic name first so the AI knows what you are studying.");
          return;
      }
      
      setIsPredicting(true);
      
      // Fetch personalized pace from our upgraded AI Engine
      const suggestedTime = await AIEngine.predictTopicDuration(topicText);
      setTopicDuration(suggestedTime.toString());
      
      setIsPredicting(false);
  };

  const addTopic = () => {
    if (!topicText || !topicDuration) {
        Alert.alert("Missing Info", "Please enter a topic name and duration.");
        return;
    }
    const newTopic = {
        id: Date.now(),
        text: topicText,
        duration: parseInt(topicDuration)
    };
    setTopics([...topics, newTopic]);
    setTopicText('');
    setTopicDuration('');
  };

  const removeTopic = (id: number) => {
    setTopics(topics.filter(t => t.id !== id));
  };

  const handleInitialize = () => {
    if (!subject.trim()) {
        Alert.alert("Required", "Please enter a Mission Name (Subject).");
        return;
    }

    let finalTopics = [...topics];
    
    // Safe push if the user forgot to hit the '+' button.
    if (topicText.trim() !== '') {
        const mins = parseInt(topicDuration) || 25; 
        finalTopics.push({
            id: Date.now(),
            text: topicText.trim(),
            duration: mins
        });
    }

    // Prevent submitting completely empty missions
    if (finalTopics.length === 0) {
        Alert.alert("Required", "Please add at least one topic to this mission.");
        return;
    }

    if (onAddMission) {
        onAddMission({ title: subject.trim(), topics: finalTopics });
    }
    
    navigation.goBack(); 
  };

  // Dynamically calculate total time STRICTLY for topics officially added to the list
  const calculateTotalTime = () => {
      return topics.reduce((acc, curr) => acc + curr.duration, 0);
  };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={THEME.bg} />
      
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
            <Icon name="arrow-left" size={24} color="#FFF" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>NEW MISSION</Text>
        <View style={{width: 40}} /> 
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        
        {/* INPUTS ROW */}
        <View style={styles.topRow}>
            {/* Subject Card */}
            <View style={styles.card}>
                <View style={styles.iconCircle}>
                    <Icon name="book-variant" size={24} color="#FFF" />
                </View>
                <Text style={styles.label}>SUBJECT</Text>
                <TextInput 
                    style={styles.mainInput}
                    placeholder="e.g. Physics"
                    placeholderTextColor="rgba(255,255,255,0.3)"
                    value={subject}
                    onChangeText={setSubject}
                />
            </View>

            {/* Add Topic Card */}
            <View style={styles.card}>
                <View style={[styles.iconCircle, { backgroundColor: 'rgba(255,255,255,0.1)' }]}>
                    <Icon name="playlist-plus" size={24} color="#FFF" />
                </View>
                <Text style={styles.label}>ADD TOPIC</Text>
                
                <View style={{flexDirection: 'row', gap: 5, width: '100%'}}>
                    <TextInput 
                        style={[styles.smallInput, {flex: 2}]} 
                        placeholder="Topic" 
                        placeholderTextColor="rgba(255,255,255,0.3)"
                        value={topicText}
                        onChangeText={setTopicText}
                    />
                    <TextInput 
                        style={[styles.smallInput, {flex: 1}]} 
                        placeholder="Min" 
                        placeholderTextColor="rgba(255,255,255,0.3)"
                        keyboardType="numeric"
                        value={topicDuration}
                        onChangeText={setTopicDuration}
                    />
                </View>

                {/* ACTION BUTTONS ROW */}
                <View style={{ flexDirection: 'row', gap: 5, width: '100%', marginTop: 10 }}>
                    {/* AI Suggest Button */}
                    <TouchableOpacity style={styles.aiBtn} onPress={handleAISuggestion} disabled={isPredicting}>
                        {isPredicting ? (
                            <ActivityIndicator size="small" color="#FFF" />
                        ) : (
                            <Icon name="brain" size={20} color="#FFF" />
                        )}
                    </TouchableOpacity>

                    {/* Original Add Button */}
                    <TouchableOpacity style={styles.addBtn} onPress={addTopic}>
                        <Icon name="plus" size={24} color="#FFF" />
                    </TouchableOpacity>
                </View>
            </View>
        </View>

        {/* TIMELINE SECTION */}
        <View style={styles.timelineSection}>
            <View style={styles.timelineHeader}>
                <Text style={styles.sectionTitle}>MISSION MANIFEST</Text>
                <Text style={styles.totalTime}>Total: {calculateTotalTime()} min</Text>
            </View>

            {topics.length === 0 && topicText.trim() === '' ? (
                <View style={styles.emptyState}>
                    <Icon name="timeline-clock-outline" size={40} color="rgba(255,255,255,0.2)" />
                    <Text style={styles.emptyText}>Add topics to build your mission timeline.</Text>
                </View>
            ) : (
                <View>
                    {topics.map((t, index) => (
                        <View key={t.id} style={styles.timelineItem}>
                            <View style={styles.timelineLeft}>
                                <View style={styles.dot} />
                                {(index !== topics.length - 1 || topicText.trim() !== '') && <View style={styles.line} />}
                            </View>
                            <View style={styles.timelineContent}>
                                <Text style={styles.topicName}>{t.text}</Text>
                                <Text style={styles.topicTime}>{t.duration} min</Text>
                            </View>
                            {/* Switched to a trash bin icon for clearer UX */}
                            <TouchableOpacity style={styles.deleteHitbox} onPress={() => removeTopic(t.id)}>
                                <Icon name="trash-can-outline" size={24} color="#ff4d6d" />
                            </TouchableOpacity>
                        </View>
                    ))}
                    
                    {/* Ghost preview of the topic currently being typed */}
                    {topicText.trim() !== '' && (
                        <View style={[styles.timelineItem, { opacity: 0.5 }]}>
                            <View style={styles.timelineLeft}>
                                <View style={[styles.dot, { backgroundColor: 'transparent', borderColor: THEME.textSub }]} />
                            </View>
                            <View style={styles.timelineContent}>
                                <Text style={styles.topicName}>{topicText}</Text>
                                <Text style={styles.topicTime}>{parseInt(topicDuration) || 25} min (Pending)</Text>
                            </View>
                        </View>
                    )}
                </View>
            )}
        </View>

      </ScrollView>

      {/* FOOTER BUTTON */}
      <View style={styles.footer}>
        <TouchableOpacity style={styles.initButton} onPress={handleInitialize}>
            <Text style={styles.initButtonText}>INITIALIZE MISSION</Text>
            <Icon name="rocket-launch" size={20} color="#FFF" />
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: THEME.bg },
  scrollContent: { padding: 20 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 50, paddingBottom: 20 },
  headerTitle: { color: '#FFF', fontSize: 16, fontWeight: 'bold', letterSpacing: 2 },
  backBtn: { width: 40, height: 40, justifyContent: 'center', alignItems: 'center', backgroundColor: THEME.glass, borderRadius: 12, borderWidth: 1, borderColor: THEME.glassBorder },
  
  topRow: { flexDirection: 'row', gap: 15, marginBottom: 30 },
  card: { flex: 1, backgroundColor: THEME.glass, borderRadius: 20, padding: 15, alignItems: 'center', borderWidth: 1, borderColor: THEME.glassBorder },
  iconCircle: { width: 40, height: 40, borderRadius: 20, backgroundColor: THEME.accent, justifyContent: 'center', alignItems: 'center', marginBottom: 10 },
  label: { color: THEME.textSub, fontSize: 10, fontWeight: 'bold', marginBottom: 10, letterSpacing: 1 },
  mainInput: { width: '100%', backgroundColor: 'rgba(0,0,0,0.3)', borderRadius: 10, padding: 10, color: '#FFF', textAlign: 'center' },
  smallInput: { backgroundColor: 'rgba(0,0,0,0.3)', borderRadius: 10, padding: 8, color: '#FFF', textAlign: 'center', fontSize: 12 },
  
  addBtn: { flex: 2, height: 36, backgroundColor: 'rgba(255,255,255,0.1)', borderRadius: 10, justifyContent: 'center', alignItems: 'center' },
  aiBtn: { flex: 1, height: 36, backgroundColor: THEME.success, borderRadius: 10, justifyContent: 'center', alignItems: 'center' },
  
  timelineSection: { marginTop: 10 },
  timelineHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 20, alignItems: 'flex-end' },
  sectionTitle: { color: THEME.textSub, fontSize: 12, fontWeight: 'bold', letterSpacing: 1 },
  totalTime: { color: THEME.success, fontWeight: 'bold' },
  
  emptyState: { alignItems: 'center', marginTop: 30, opacity: 0.5, gap: 10 },
  emptyText: { color: '#FFF', fontSize: 12 },
  
  timelineItem: { flexDirection: 'row', marginBottom: 0, minHeight: 60 },
  timelineLeft: { alignItems: 'center', width: 30 },
  dot: { width: 12, height: 12, borderRadius: 6, backgroundColor: THEME.accent, borderWidth: 2, borderColor: '#FFF' },
  line: { width: 2, flex: 1, backgroundColor: 'rgba(255,255,255,0.1)', marginVertical: 4 },
  timelineContent: { flex: 1, marginLeft: 10, paddingBottom: 20 },
  topicName: { color: '#FFF', fontSize: 16, fontWeight: 'bold' },
  topicTime: { color: THEME.textSub, fontSize: 12 },
  deleteHitbox: { padding: 10, marginRight: -10 }, 
  
  footer: { padding: 20, paddingBottom: 40 },
  initButton: { backgroundColor: THEME.accent, height: 56, borderRadius: 18, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 10, shadowColor: THEME.accent, shadowOpacity: 0.4, shadowRadius: 10 },
  initButtonText: { color: '#FFF', fontSize: 16, fontWeight: 'bold', letterSpacing: 1 },
});

export default AddMission;