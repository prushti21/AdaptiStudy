import { getSessionHistory, getTopicPrediction, updateUserXPAndStreak } from '../database/firebaseManager'; 
import AsyncStorage from '@react-native-async-storage/async-storage';

export interface MissionRecommendation {
  id: string;
  title: string;
  time: number;
  confidence: 'High' | 'Medium' | 'Low' | 'New';
  breakStrategy: 'Standard' | 'Pomodoro' | 'Long Break';
  hydrationAlert: boolean; 
  breakDuration: number; 
}

export interface StudySession {
  sessionId: string;
  subject: string;
  topic?: string;
  plannedDuration: number;
  actualDuration: number;
  pauseCount?: number;      
  rhythmScore: number;
  startTime: any;           
  userDecision?: 'RESTART' | 'RESUME' | 'ABORT' | 'COMPLETED' | 'COMPLETE'; 
}

export interface QuizMistake {
  id: string;
  type: string;
  question: string;
  options?: string[];
  answer: string;
  userWrongAnswer: string;
  timestamp: number;
}

class AIEngine {

  // ==================================================
  // 1. THE MATH (Rhythm & Focus)
  // ==================================================
  
  calculateRhythmScore(planned: number, actual: number, pauses: number): number {
    if (planned === 0) return 0;
    let ratio = actual / planned;
    if (ratio > 1) ratio = 1; 
    const penalty = pauses * 0.05;
    let score = ratio - penalty;
    return Math.max(0, parseFloat(score.toFixed(2))); 
  }

  // ==================================================
  // 2. SESSION SAVER
  // ==================================================

  saveSession(sessionData: StudySession) {
      console.log(`[AI] Analyzing Session: ${sessionData.subject} - Rhythm: ${sessionData.rhythmScore}`);
  }

  // ==================================================
  // 3. THE PREDICTION (Subject Level)
  // ==================================================

  async getRecommendations(): Promise<MissionRecommendation[]> {
    try {
      const rawHistory = await getSessionHistory();
      
      const history: StudySession[] = rawHistory.map((doc: any) => ({
          sessionId: doc.id,
          subject: doc.mission_name || 'Unknown',
          topic: doc.topic_name || '',
          plannedDuration: 30, 
          actualDuration: doc.actual_duration || 0,
          rhythmScore: doc.rhythm_score || 0,
          startTime: doc.start_time,
          userDecision: doc.user_decision
      }));

      const healthStats = this.analyzeHealth(history);

      if (history.length === 0) {
        return [
          { id: '1', title: 'Mathematics', time: 30, confidence: 'New', breakStrategy: 'Standard', hydrationAlert: false, breakDuration: 5 },
          { id: '2', title: 'Physics', time: 30, confidence: 'New', breakStrategy: 'Standard', hydrationAlert: false, breakDuration: 5 },
        ];
      }

      const uniqueSubjects = Array.from(new Set(history.map(h => h.subject))).filter(s => s !== 'Unknown');
      const recommendations: MissionRecommendation[] = [];

      uniqueSubjects.forEach((subj, index) => {
        const attempts = history.filter(h => h.subject.toLowerCase() === subj.toLowerCase());
        let time = 30;
        let confidence: 'High' | 'Medium' | 'Low' | 'New' = 'New';

        if (attempts.length >= 3) {
            time = this.calculateOptimalTime(attempts);
            confidence = 'High';
        } else if (attempts.length > 0) {
            time = this.calculateOptimalTime(attempts);
            confidence = 'Medium';
        } else {
             confidence = 'Low';
        }

        if (healthStats.fatigueLevel === 'Critical') {
            time = Math.min(time, 25); 
            confidence = 'High'; 
        } else if (healthStats.fatigueLevel === 'Moderate') {
            time = Math.min(time, 45); 
        }

        recommendations.push({
          id: String(index),
          title: subj,
          time: time,
          confidence: confidence,
          breakStrategy: healthStats.fatigueLevel === 'Critical' ? 'Pomodoro' : 'Standard',
          hydrationAlert: healthStats.needsHydration,
          breakDuration: healthStats.suggestedBreak
        });
      });

      return recommendations;

    } catch (e) {
      console.error('AI Prediction Error', e);
      return [];
    }
  }

  // ==================================================
  // 4.  TRUE AI: COGNITIVE LOAD PREDICTION (LLM)
  // ==================================================

  private roundToCleanBlock(minutes: number): number {
      const blocks = [5, 10, 15, 20, 25, 30, 45, 60, 90, 120];
      return blocks.reduce((prev, curr) => Math.abs(curr - minutes) < Math.abs(prev - minutes) ? curr : prev);
  }

  async predictTopicDuration(topicName: string): Promise<number> {
      try {
          const GEMINI_API_KEY: string = "AIzaSyDFvXrJD4pjXVhujzZOI83Bw8OemDHClIM"; 
          let baselineTime = 25; // Default fallback

          // TIER 1: The Gemini NLP Cognitive Load Scan
          try {
              const prompt = `You are an AI study optimization engine. 
              Evaluate the cognitive load and academic complexity of this specific topic: "${topicName}".
              Based on standard cognitive science, how many minutes should a university student focus on this exact topic before taking a break? 
              Return ONLY a single integer between 15 and 90 representing the minutes. Do not return any words, punctuation, or explanations.`;

              const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${GEMINI_API_KEY}`;
              
              const response = await fetch(url, {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({
                      contents: [{ parts: [{ text: prompt }] }]
                  })
              });

              const data = await response.json();
              if (data && data.candidates && data.candidates.length > 0) {
                  const aiResponseText = data.candidates[0].content.parts[0].text.trim();
                  const parsedNumber = parseInt(aiResponseText, 10);
                  if (!isNaN(parsedNumber) && parsedNumber >= 15 && parsedNumber <= 90) {
                      baselineTime = parsedNumber;
                      console.log(`[AI Engine] Gemini assessed "${topicName}" cognitive load at: ${baselineTime} mins.`);
                  }
              }
          } catch (apiError) {
              console.log("[AI Engine] Gemini API timeout, falling back to historical analysis.");
          }

          const currentHour = new Date().getHours();
          const isLateNight = currentHour >= 22 || currentHour <= 5; 
          if (isLateNight && baselineTime > 30) {
              baselineTime = baselineTime * 0.8; 
          }

          // TIER 2: Historical Collaborative Filtering
          const historicalPace = await getTopicPrediction(topicName);
          let suggestedTime = historicalPace ? ((historicalPace + baselineTime) / 2) : baselineTime;

          // TIER 3: Real-Time Bio-Feedback (Fatigue Modifier)
          const rawHistory = await getSessionHistory();
          const history: StudySession[] = rawHistory.map((doc: any) => ({
              actualDuration: doc.actual_duration || 0,
              rhythmScore: doc.rhythm_score || 0,
              startTime: doc.start_time,
          })) as StudySession[];

          const healthStats = this.analyzeHealth(history);

          if (healthStats.fatigueLevel === 'Critical') {
              suggestedTime = Math.min(suggestedTime, 20); 
              console.log(`[AI Engine] Fatigue CRITICAL. Reducing ${topicName} time to ${suggestedTime} mins.`);
          } else if (healthStats.fatigueLevel === 'Moderate') {
              suggestedTime = Math.min(suggestedTime, 40); 
          }

          return Math.max(5, this.roundToCleanBlock(suggestedTime));

      } catch (e) {
          console.error("AI Topic Prediction Failed entirely", e);
          return 25; 
      }
  }

  // ==================================================
  // 5. ACTIVE SESSION INTELLIGENCE (Breaks & Water)
  // ==================================================

  async getHydrationIntervals(topicName: string, durationMinutes: number): Promise<number[]> {
      const text = topicName.toLowerCase();
      const heavyKeywords = ['math', 'physics', 'calculus', 'programming', 'code', 'exam'];
      const isHeavyLoad = heavyKeywords.some(word => text.includes(word));

      const durationSeconds = durationMinutes * 60;
      const intervals: number[] = [];

      if (durationMinutes < 15) {
          return [];
      }

      if (isHeavyLoad) {
          let currentInterval = durationSeconds - 1200;
          while (currentInterval > 0) {
              intervals.push(currentInterval);
              currentInterval -= 1200;
          }
      } else {
          intervals.push(Math.floor(durationSeconds / 2));
      }

      return intervals;
  }

  async calculateBreakTime(topicName: string, studySeconds: number): Promise<number> {
      if (studySeconds <= 180) { 
          return 0; 
      }
      
      try {
          const studyMinutes = Math.ceil(studySeconds / 60);

          if (studyMinutes < 10) return 1; 

          const rawHistory = await getSessionHistory();
          const history: StudySession[] = rawHistory.map((doc: any) => ({
              actualDuration: doc.actual_duration || 0,
              rhythmScore: doc.rhythm_score || 0,
              startTime: doc.start_time,
          })) as StudySession[];

          const healthStats = this.analyzeHealth(history);
          let suggestedBreak = Math.floor(studyMinutes / 5); 

          if (healthStats.fatigueLevel === 'Critical') {
              suggestedBreak += 10; 
          } else if (healthStats.fatigueLevel === 'Low' && studyMinutes < 25) {
              suggestedBreak = 3; 
          }

          return Math.max(3, Math.min(30, suggestedBreak));

      } catch (e) {
          const fallbackMins = Math.ceil(studySeconds / 60);
          if (fallbackMins < 10) return 1;
          return Math.max(3, Math.floor(fallbackMins / 5)); 
      }
  }

  // ==================================================
  // 6. INTERNAL ANALYSIS (Stamina & Pattern Recognition)
  // ==================================================

  private calculateOptimalTime(attempts: StudySession[]): number {
      if (attempts.length === 0) return 30;

      const recentAttempts = attempts.slice(0, 5); 
      const totalScore = recentAttempts.reduce((sum, s) => sum + s.rhythmScore, 0);
      const avgScore = totalScore / recentAttempts.length;
      const avgDuration = recentAttempts.reduce((sum, s) => sum + s.actualDuration, 0) / recentAttempts.length;

      const restartCount = recentAttempts.filter(a => a.userDecision === 'RESTART').length;
      const abortCount = recentAttempts.filter(a => a.userDecision === 'ABORT').length;

      let recommendedTime = avgDuration; 

      if (restartCount >= 2 || abortCount >= 2) return 15; 
      if (avgScore > 0.8) return Math.min(90, Math.ceil(recommendedTime * 1.1)); 
      else if (avgScore < 0.4) return Math.max(10, Math.floor(recommendedTime * 0.8));

      return Math.round(recommendedTime);
  }

  // ==================================================
  // 7. HEALTH ENGINE (The Bio-Feedback Logic)
  // ==================================================

  private analyzeHealth(history: StudySession[]) {
      const now = new Date();
      
      const recentSessions = history.filter(h => {
          if (!h.startTime) return false;
          const sessionDate = (h.startTime.toDate) ? h.startTime.toDate() : new Date(h.startTime);
          const diffHours = (now.getTime() - sessionDate.getTime()) / (1000 * 60 * 60);
          return diffHours <= 4;
      });

      let totalMinutesRecent = 0;
      let totalRhythmScore = 0;

      recentSessions.forEach(s => {
          totalMinutesRecent += s.actualDuration;
          totalRhythmScore += s.rhythmScore;
      });

      const avgRecentRhythm = recentSessions.length > 0 ? totalRhythmScore / recentSessions.length : 1.0;

      let fatigueLevel: 'Low' | 'Moderate' | 'Critical' = 'Low';
      let suggestedBreak = 5; 

      if (totalMinutesRecent > 120) {
          fatigueLevel = 'Moderate';
          suggestedBreak = 15;
      }
      if (avgRecentRhythm < 0.5 && recentSessions.length >= 2) {
          fatigueLevel = 'Critical';
          suggestedBreak = 25; 
      }
      if (totalMinutesRecent > 180) {
          fatigueLevel = 'Critical';
          suggestedBreak = 30;
      }

      const needsHydration = totalMinutesRecent > 45;

      return {
          fatigueLevel,
          suggestedBreak,
          needsHydration
      };
  }

  // ==================================================
  // 8. HYDRATION TRACKER (Daily Reset Logic)
  // ==================================================

  private getTodayKey(): string {
      const today = new Date();
      return `water_intake_${today.getFullYear()}-${today.getMonth() + 1}-${today.getDate()}`;
  }

  async getDailyWaterIntake(): Promise<number> {
      try {
          const key = this.getTodayKey();
          const saved = await AsyncStorage.getItem(key);
          return saved ? parseInt(saved, 10) : 0;
      } catch (e) {
          return 0;
      }
  }

  async logWaterIntake(): Promise<number> {
      try {
          const key = this.getTodayKey();
          let current = await this.getDailyWaterIntake();
          const newAmount = Math.min(current + 1, 8); 
          
          await AsyncStorage.setItem(key, newAmount.toString());
          console.log(`[AI] Hydration Logged. Daily Total: ${newAmount}/8`);
          return newAmount;
      } catch (e) {
          console.error("Failed to log water intake", e);
          return 0;
      }
  }

  // ==================================================
  // 10.  AI PEAK TIME PREDICTOR 
  // ==================================================

  async calculatePeakFocusTime(): Promise<string> {
      try {
          const rawHistory = await getSessionHistory();
          if (!rawHistory || rawHistory.length < 5) return "Need more data (Do 5+ sessions)";

          const hourPerformance: { [key: number]: { totalScore: number, count: number } } = {};

          rawHistory.forEach((doc: any) => {
              if (doc.start_time && doc.rhythm_score) {
                  const date = new Date(doc.start_time);
                  const hour = date.getHours(); // 0 - 23
                  
                  if (!hourPerformance[hour]) {
                      hourPerformance[hour] = { totalScore: 0, count: 0 };
                  }
                  hourPerformance[hour].totalScore += doc.rhythm_score;
                  hourPerformance[hour].count += 1;
              }
          });

          let bestHour = -1;
          let highestAvg = -1;

          Object.keys(hourPerformance).forEach(hourStr => {
              const hour = parseInt(hourStr);
              const stats = hourPerformance[hour];
              if (stats.count >= 2) {
                  const avg = stats.totalScore / stats.count;
                  if (avg > highestAvg) {
                      highestAvg = avg;
                      bestHour = hour;
                  }
              }
          });

          if (bestHour === -1) return "Gathering baseline data...";

          const formatHour = (h: number) => {
              const period = h >= 12 ? 'PM' : 'AM';
              const displayH = h % 12 || 12;
              return `${displayH}:00 ${period}`;
          };

          return `${formatHour(bestHour)} - ${formatHour((bestHour + 1) % 24)}`;

      } catch (e) {
          console.error("Error calculating peak time:", e);
          return "Calculating...";
      }
  }

  // ==================================================
  // 11.  THE EBBINGHAUS PROTOCOL (Memory Decay)
  // ==================================================

  async getMemoryDecayList(): Promise<{ subject: string, retention: number, daysSince: number }[]> {
      try {
          const rawHistory = await getSessionHistory();
          if (!rawHistory || rawHistory.length === 0) return [];

          const subjectStats: { [key: string]: { lastDate: Date, studyCount: number } } = {};

          rawHistory.forEach((doc: any) => {
              const subject = doc.mission_name || 'Unknown';
              const decision = doc.user_decision;
              
              if (subject !== 'Unknown' && doc.start_time && (decision === 'COMPLETE' || decision === 'COMPLETED')) {
                  const date = new Date(doc.start_time);
                  
                  if (!subjectStats[subject]) {
                      subjectStats[subject] = { lastDate: date, studyCount: 1 };
                  } else {
                      subjectStats[subject].studyCount += 1;
                      if (date > subjectStats[subject].lastDate) {
                          subjectStats[subject].lastDate = date;
                      }
                  }
              }
          });

          const now = new Date();
          const memoryList: { subject: string, retention: number, daysSince: number }[] = [];

          Object.keys(subjectStats).forEach(subject => {
              const stats = subjectStats[subject];
              const diffTime = Math.abs(now.getTime() - stats.lastDate.getTime());
              const diffDays = diffTime / (1000 * 60 * 60 * 24);

              const memoryStrength = 1.5 + (stats.studyCount * 0.5); 
              const retention = Math.round(100 * Math.exp(-diffDays / memoryStrength));

              memoryList.push({
                  subject: subject,
                  retention: Math.max(0, Math.min(100, retention)),
                  daysSince: Math.floor(diffDays)
              });
          });

          return memoryList;
      } catch (e) {
          console.error("Error calculating memory decay:", e);
          return [];
      }
  }

  // ==================================================
  // 12. THE RAG PIPELINE (Dynamic Quiz Generator)
  // ==================================================

  async generateQuizFromPDF(base64Data: string): Promise<any[]> {
      const GEMINI_API_KEY: string = "AIzaSyDFvXrJD4pjXVhujzZOI83Bw8OemDHClIM"; 

      if (GEMINI_API_KEY === "YOUR_GEMINI_API_KEY_HERE" || GEMINI_API_KEY.trim() === "") {
          throw new Error("API KEY MISSING!");
      }

      const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${GEMINI_API_KEY}`;
      
      const prompt = `You are an elite academic professor. Read the attached PDF and generate a rigorous 10-question assessment based strictly on its contents. 
      Analyze the subject matter to intelligently mix the following question types:
      1. "mcq" - Multiple Choice (requires 'question', array of exactly 4 'options', and 'answer')
      2. "tf" - True or False (requires 'question', 'options': ["True", "False"], and 'answer')
      3. "qa" - Short Answer (requires 'question', and 'answer' as a brief, 1-2 sentence grading key)
      4. "code" - Coding Challenge (ONLY if the PDF contains programming concepts. requires 'question', and 'answer' as the exact code solution)

      Return ONLY a valid JSON array. Do not include markdown formatting like \`\`\`json. The JSON structure MUST exactly match this format:
      [
        { "type": "mcq", "question": "...", "options": ["...", "...", "...", "..."], "answer": "..." },
        { "type": "tf", "question": "...", "options": ["True", "False"], "answer": "..." },
        { "type": "qa", "question": "...", "answer": "..." },
        { "type": "code", "question": "...", "answer": "..." }
      ]`;

      try {
          const response = await fetch(url, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                  contents: [{
                      parts: [
                          { text: prompt },
                          { inline_data: { mime_type: "application/pdf", data: base64Data } }
                      ]
                  }]
              })
          });

          const data = await response.json();
          if (data.error) throw new Error(`Gemini API Error: ${data.error.message}`);
          if (!data.candidates || data.candidates.length === 0) throw new Error("Gemini returned an empty response.");

          let jsonString = data.candidates[0].content.parts[0].text;
          jsonString = jsonString.replace(/```json/g, '').replace(/```/g, '').trim();
          
          return JSON.parse(jsonString);
      } catch (error: any) {
          throw new Error(error?.message || "Failed to generate quiz from PDF.");
      }
  }

  // ==================================================
  // 13.  THE MISTAKE VAULT (Redemption Protocol)
  // ==================================================

  async saveMistake(mistake: QuizMistake): Promise<void> {
      try {
          const stored = await AsyncStorage.getItem('user_mistakes');
          let mistakes: QuizMistake[] = stored ? JSON.parse(stored) : [];
          
          const exists = mistakes.some(m => m.question === mistake.question);
          if (!exists) {
              mistakes.push(mistake);
              await AsyncStorage.setItem('user_mistakes', JSON.stringify(mistakes));
              console.log("[AI] Mistake securely saved to Redemption Vault.");
          }
      } catch (error) {
          console.error("Failed to save mistake:", error);
      }
  }

  async getMistakes(): Promise<QuizMistake[]> {
      try {
          const stored = await AsyncStorage.getItem('user_mistakes');
          return stored ? JSON.parse(stored) : [];
      } catch (error) {
          return [];
      }
  }

  async removeMistake(id: string): Promise<void> {
      try {
          const stored = await AsyncStorage.getItem('user_mistakes');
          if (stored) {
              let mistakes: QuizMistake[] = JSON.parse(stored);
              mistakes = mistakes.filter(m => m.id !== id);
              await AsyncStorage.setItem('user_mistakes', JSON.stringify(mistakes));
              console.log("[AI] Mistake redeemed and purged from vault.");
          }
      } catch (error) {
          console.error("Failed to remove mistake:", error);
      }
  }

  async explainMistake(question: string, correct: string, userWrong: string): Promise<string> {
      const GEMINI_API_KEY: string = "AIzaSyDFvXrJD4pjXVhujzZOI83Bw8OemDHClIM"; 
      const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${GEMINI_API_KEY}`;
      
      const prompt = `You are a supportive tutor. The user got a question wrong.
      Question: "${question}"
      Correct Answer: "${correct}"
      User's Guess: "${userWrong}"
      
      Explain in exactly two short, simple sentences WHY the user's guess is wrong and why the correct answer is right. Do not use formatting.`;

      try {
          const response = await fetch(url, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                  contents: [{ parts: [{ text: prompt }] }]
              })
          });

          const data = await response.json();
          if (data.error) throw new Error();
          return data.candidates[0].content.parts[0].text.trim();
      } catch (error) {
          return "I'm having trouble connecting to my tutor database right now, but review the correct answer closely!";
      }
  }

  // ==================================================
  // 14. THE AI SYLLABUS ARCHITECT (Course Generator)
  // ==================================================

  async generateSyllabus(subject: string, days: number): Promise<any[]> {
      const GEMINI_API_KEY: string = "AIzaSyDFvXrJD4pjXVhujzZOI83Bw8OemDHClIM"; 

      if (GEMINI_API_KEY === "YOUR_GEMINI_API_KEY_HERE" || GEMINI_API_KEY.trim() === "") {
          throw new Error("API KEY MISSING!");
      }

      const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${GEMINI_API_KEY}`;
      
      const prompt = `You are an elite academic architect. The user needs to learn "${subject}" from scratch in exactly ${days} days.
      Break this subject down into a day-by-day syllabus. 
      For each day, provide a 'title' (the main topic for that day) and exactly 3 sub-'topics'. 
      For each sub-topic, assign a logical study 'duration' in minutes (between 15 and 45 minutes based on complexity).

      Return ONLY a valid JSON array. Do not include markdown formatting like \`\`\`json. The JSON structure MUST exactly match this format:
      [
        {
          "day": 1,
          "title": "Day 1: Basics of [Subject]",
          "topics": [
            { "text": "Sub-topic 1", "duration": 25 },
            { "text": "Sub-topic 2", "duration": 30 },
            { "text": "Sub-topic 3", "duration": 20 }
          ]
        },
        ... (continue for all ${days} days)
      ]`;

      try {
          const response = await fetch(url, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                  contents: [{ parts: [{ text: prompt }] }]
              })
          });

          const data = await response.json();
          if (data.error) throw new Error(`Gemini API Error: ${data.error.message}`);
          if (!data.candidates || data.candidates.length === 0) throw new Error("Gemini returned an empty response.");

          let jsonString = data.candidates[0].content.parts[0].text;
          jsonString = jsonString.replace(/```json/g, '').replace(/```/g, '').trim();
          
          return JSON.parse(jsonString);
      } catch (error: any) {
          throw new Error(error?.message || "Failed to generate syllabus.");
      }
  }
}

export default new AIEngine();