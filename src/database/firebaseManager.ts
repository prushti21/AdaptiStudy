import firestore from '@react-native-firebase/firestore';
import auth from '@react-native-firebase/auth';

// --- TYPES ---
export interface Topic {
  id: number;
  name: string;
  text: string;
  duration: number;
  isCompleted: boolean;
}

export interface Mission {
  id: string; 
  title: string;
  subtitle: string;
  topics: Topic[];
  userId: string;
  createdAt: number;
}

// --- HELPER: Get Current User ---
export const getCurrentUserId = () => {
  const user = auth().currentUser;
  return user ? user.uid : null;
};

const db = firestore();


// 1. AI BRAIN (Topic Memory & Health)

export const saveTopicStats = async (topicName: string, actualDuration: number) => {
  const userId = getCurrentUserId();
  if (!userId || !topicName) return;

  const cleanName = topicName.trim().toLowerCase();
  const docId = `${userId}_${cleanName.replace(/\s+/g, '_')}`;
  const docRef = db.collection('topic_performance').doc(docId);

  try {
    const doc = await docRef.get();
    const exists = typeof doc.exists === 'function' ? doc.exists() : doc.exists;

    if (exists) { 
      const data = doc.data();
      const oldAvg = data?.avgDuration || actualDuration;
      // Weighted average: 70% history, 30% new session
      const newAvg = (oldAvg * 0.7) + (actualDuration * 0.3);

      await docRef.update({
        avgDuration: Math.round(newAvg),
        timesStudied: firestore.FieldValue.increment(1),
        lastStudied: Date.now(),
      });
    } else {
      // First time learning this topic
      await docRef.set({
        userId,
        topicName: cleanName,
        avgDuration: actualDuration,
        timesStudied: 1,
        lastStudied: Date.now(),
      });
    }
    console.log(`[AI] Brain updated for topic: ${cleanName}`);
  } catch (error) {
    console.log("Error saving topic stats:", error);
  }
};

export const getTopicPrediction = async (topicName: string): Promise<number | null> => {
  const userId = getCurrentUserId();
  if (!userId || !topicName) return null;

  const cleanName = topicName.trim().toLowerCase();
  const docId = `${userId}_${cleanName.replace(/\s+/g, '_')}`;

  try {
    const doc = await db.collection('topic_performance').doc(docId).get();
    const exists = typeof doc.exists === 'function' ? doc.exists() : doc.exists;
    
    if (exists) {
      return doc.data()?.avgDuration || null;
    }
  } catch (e) {
    console.log("Error predicting topic:", e);
  }
  return null;
};

export const saveUserHealthMetrics = async (metrics: any) => {
    const userId = getCurrentUserId();
    if (!userId) return;
    
    try {
        await db.collection('user_health').doc(userId).set({
            ...metrics,
            lastUpdated: firestore.FieldValue.serverTimestamp()
        }, { merge: true });
    } catch (e) {
        console.error("Error saving health metrics:", e);
    }
};

export const getUserHealthMetrics = async () => {
    const userId = getCurrentUserId();
    if (!userId) return null;
    
    try {
        const doc = await db.collection('user_health').doc(userId).get();
        const exists = typeof doc.exists === 'function' ? doc.exists() : doc.exists;
        return exists ? doc.data() : null;
    } catch (e) {
        console.error("Error fetching health metrics:", e);
        return null;
    }
};


// 2.  MISSIONS (Dashboard Cards)

export const createMission = async (title: string, topics: Topic[], subtitle: string) => {
  const userId = getCurrentUserId();
  if (!userId) throw new Error("User not logged in");

  try {
    await db.collection('missions').add({
      userId,
      title,
      subtitle,
      topics, 
      createdAt: Date.now(),
    });
    console.log(`[DB] Created new clean mission: ${title}`);
    
  } catch (error) {
    console.error("Error in createMission:", error);
    throw error; 
  }
};

export const getMissions = async (): Promise<Mission[]> => {
  const userId = getCurrentUserId();
  if (!userId) return [];

  try {
    const snapshot = await db.collection('missions')
      .where('userId', '==', userId)
      .orderBy('createdAt', 'desc')
      .get();

    return snapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data(),
    })) as Mission[];
  } catch (error: any) {
    console.warn("⚠️ Error getting missions (Possible Missing Index):", error.message);
    return [];
  }
};

export const deleteMission = async (missionId: string) => {
  const userId = getCurrentUserId();
  if (!userId) return;
  
  try {
      await db.collection('missions').doc(missionId).delete();
      console.log(`[DB] Mission ${missionId} deleted successfully.`);
  } catch (error) {
      console.error("Error deleting mission:", error);
      throw error; 
  }
};

// 3.  SESSIONS (History & Stats)

export const saveSession = async (
  missionName: string,
  topicName: string,
  duration: number, // in minutes
  score: number,
  decision: string = 'COMPLETE',
  sessionType: string = 'STANDARD', 
  moodBefore?: string,              
  moodAfter?: string,               
  comprehensionScore?: number 
) => {
  const userId = getCurrentUserId();
  if (!userId) return;

  // Ghost Mission Filter
  if (duration < 1 && decision === 'ABORT') {
      console.log("[DB] Session aborted under 1 min. Discarded to protect efficiency stats.");
      return;
  }

  //  If duration is greater than 0 but less than 1, save as 1.
  const safeDuration = (duration > 0 && duration < 1) ? 1 : Math.round(duration);

  try {
    // 1. Save to History (With Aggressive Fallbacks to prevent Undefined crashes)
    await db.collection('sessions').add({
      userId: userId || 'unknown',
      mission_name: missionName || 'General',
      topic_name: topicName || 'Focus Session',
      actual_duration: safeDuration || 0,
      rhythm_score: score || 1,
      user_decision: decision || 'COMPLETE',
      session_type: sessionType || 'STANDARD', 
      mood_before: moodBefore || null,
      mood_after: moodAfter || null,
      comprehension_score: comprehensionScore || null, 
      start_time: new Date().toISOString(),
      timestamp: firestore.FieldValue.serverTimestamp(),
    });

    // 2. Update AI Brain
    await saveTopicStats(topicName || 'Focus Session', safeDuration || 0);
    
    // 3. Gamification XP Calculation
    let xpEarned = safeDuration; // Base XP: 1 XP per minute studied
    
    if (decision === 'COMPLETE') {
        xpEarned += 15; // +15 XP Completion Bonus
    }
    if (score >= 1) {
        xpEarned = xpEarned * 1.2; // 1.2x Flow State Multiplier
    }
    if (sessionType === 'ZEN_MODE' && decision === 'COMPLETE') {
        xpEarned += 10; // +10 XP Hardcore Zen Bonus
    }

    // 4. Write the XP, Total Minutes, and Missions to the User Profile
    await updateUserXPAndStreak(Math.round(xpEarned), safeDuration, decision === 'COMPLETE');
    
    console.log(`Session saved perfectly. Awarded ${Math.round(xpEarned)} XP.`);
  } catch (error) {
    console.error("Error saving session:", error);
  }
};

// GET SESSION HISTORY
export const getSessionHistory = async () => {
  const userId = getCurrentUserId();
  if (!userId) return [];

  try {
    const snapshot = await db.collection('sessions')
      .where('userId', '==', userId)
      .get();

    const rawData = snapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data(),
    }));

    const sortedData = rawData.sort((a: any, b: any) => {
        const timeA = a.start_time ? new Date(a.start_time).getTime() : 0;
        const timeB = b.start_time ? new Date(b.start_time).getTime() : 0;
        return timeB - timeA; 
    });

    return sortedData.slice(0, 50);

  } catch (error) {
    console.log("Error getting history:", error);
    return [];
  }
};

// 4.  GAMIFICATION & PROFILE STATS 

const calculateLevel = (xp: number) => {
    if (xp < 1000) return 'Novice';
    if (xp < 2500) return 'Scholar';
    if (xp < 5000) return 'Commander';
    if (xp < 10000) return 'Master';
    return 'Grandmaster';
};

export const getUserProfileStats = async () => {
    const userId = getCurrentUserId();
    if (!userId) return { xp: 0, level: 'Novice', streak: 0 };

    try {
        const doc = await db.collection('user_stats').doc(userId).get();
        if (doc.exists()) {
            return doc.data();
        }
        return { xp: 0, level: 'Novice', streak: 0 };
    } catch (e) {
        console.error("Error fetching user stats:", e);
        return { xp: 0, level: 'Novice', streak: 0 };
    }
};

export const updateUserXPAndStreak = async (xpEarned: number, durationMinutes: number = 0, isComplete: boolean = false) => {
    const userId = getCurrentUserId();
    if (!userId || xpEarned <= 0) return;

    const statsRef = db.collection('user_stats').doc(userId);

    try {
        const doc = await statsRef.get();
        const now = new Date();
        const todayStr = now.toISOString().split('T')[0]; 
        
        let newXp = xpEarned;
        let newStreak = 1;
        let newTotalMins = durationMinutes;
        let newTotalMissions = isComplete ? 1 : 0;

        if (doc.exists()) {
            const data = doc.data();
            newXp += (data?.xp || 0);
            newTotalMins += (data?.totalMinutes || 0);
            newTotalMissions += (data?.totalMissions || 0);
            
            const lastSessionDate = data?.lastSessionDate;
            
            if (lastSessionDate === todayStr) {
                newStreak = data?.streak || 1;
            } else {
                const yesterday = new Date(now);
                yesterday.setDate(yesterday.getDate() - 1);
                const yesterdayStr = yesterday.toISOString().split('T')[0];
                
                if (lastSessionDate === yesterdayStr) {
                    newStreak = (data?.streak || 0) + 1; 
                } else {
                    newStreak = 1; 
                }
            }
        }

        const newLevel = calculateLevel(newXp);

        await statsRef.set({
            xp: Math.round(newXp),
            level: newLevel,
            streak: newStreak,
            totalMinutes: newTotalMins,
            totalMissions: newTotalMissions,
            lastSessionDate: todayStr,
            updatedAt: firestore.FieldValue.serverTimestamp()
        }, { merge: true });

        console.log(`[Gamification] Saved! Total XP: ${Math.round(newXp)}, Streak: ${newStreak}`);
    } catch (e) {
        console.error("Error updating XP and Streak:", e);
    }
};