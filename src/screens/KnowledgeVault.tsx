import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, StatusBar, ActivityIndicator, Alert, ScrollView, TextInput } from 'react-native';
import RNFS from 'react-native-fs';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import AIEngine, { QuizMistake } from '../services/AIEngine';

// @ts-ignore
import { pick, types } from '@react-native-documents/picker';

const THEME = {
  bg: '#16202b',       
  accent: '#720f32',   
  success: '#4ADE80',
  error: '#FF6B6B',
  textMain: '#ffffff', 
  textSub: '#d1d1d6',
  glass: 'rgba(255, 255, 255, 0.05)',
  glassBorder: 'rgba(255, 255, 255, 0.1)',
  cardBg: '#1c252e',
  codeBg: '#0d1117'
};

interface Props {
  onBack: () => void;
}

const KnowledgeVault = ({ onBack }: Props) => {
  const [status, setStatus] = useState<'idle' | 'processing' | 'quiz' | 'results' | 'review'>('idle');
  const [fileName, setFileName] = useState<string | null>(null);
  
  // Standard Quiz State
  const [quizData, setQuizData] = useState<any[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedAnswer, setSelectedAnswer] = useState<string | null>(null);
  const [score, setScore] = useState(0);

  // Text Inputs
  const [textAnswer, setTextAnswer] = useState('');
  const [isRevealed, setIsRevealed] = useState(false);

  //  Redemption Vault State
  const [savedMistakes, setSavedMistakes] = useState<QuizMistake[]>([]);
  const [aiExplanation, setAiExplanation] = useState<string | null>(null);
  const [isLoadingExplanation, setIsLoadingExplanation] = useState(false);

  // Load mistakes when the screen opens or returns to idle
  useEffect(() => {
      if (status === 'idle') {
          loadMistakes();
      }
  }, [status]);

  const loadMistakes = async () => {
      const m = await AIEngine.getMistakes();
      setSavedMistakes(m);
  };

  const handleUploadPDF = async () => {
    try {
      const result = await pick({ type: [types.pdf] });
      if (!result || result.length === 0 || !result[0].uri) return;

      const file = result[0];
      setFileName(file.name || "Document.pdf");
      setStatus('processing');

      const base64File = await RNFS.readFile(file.uri, 'base64');
      const generatedQuiz = await AIEngine.generateQuizFromPDF(base64File);
      
      if (generatedQuiz && generatedQuiz.length > 0) {
          setQuizData(generatedQuiz);
          setStatus('quiz');
      } else {
          throw new Error("Quiz generation returned empty.");
      }

    } catch (err: any) {
      const errorMessage = String(err?.message || err || "Unknown error occurred.");
      if (errorMessage.toLowerCase().includes('cancel')) {
          setStatus('idle');
          return;
      }
      Alert.alert("Analysis Failed", errorMessage);
      setStatus('idle');
    }
  };

  //  Saves to vault if wrong
  const handleOptionSelect = (option: string) => {
    setSelectedAnswer(option);
    
    setTimeout(() => {
        const isCorrect = option === currentQ.answer;
        if (isCorrect) {
            setScore(prev => prev + 1);
        } else {
            // SIlent Capture
            AIEngine.saveMistake({
                id: Date.now().toString(),
                type: currentQ.type || 'mcq',
                question: currentQ.question,
                options: currentQ.options,
                answer: currentQ.answer,
                userWrongAnswer: option,
                timestamp: Date.now()
            });
        }
        moveToNextQuestion();
    }, 1000);
  };

  //  Saves to vault if wrong
  const handleSelfGrade = (isCorrect: boolean) => {
      if (isCorrect) {
          setScore(prev => prev + 1);
      } else {
           // Silent Capture
           AIEngine.saveMistake({
            id: Date.now().toString(),
            type: currentQ.type || 'qa',
            question: currentQ.question,
            answer: currentQ.answer,
            userWrongAnswer: textAnswer || "Blank",
            timestamp: Date.now()
        });
      }
      moveToNextQuestion();
  };

  const moveToNextQuestion = () => {
      if (currentIndex < quizData.length - 1) {
          setCurrentIndex(prev => prev + 1);
          setSelectedAnswer(null);
          setTextAnswer('');
          setIsRevealed(false);
          setAiExplanation(null);
      } else {
          setStatus('results');
      }
  };

  const resetVault = () => {
      setStatus('idle');
      setQuizData([]);
      setCurrentIndex(0);
      setScore(0);
      setSelectedAnswer(null);
      setTextAnswer('');
      setIsRevealed(false);
      setAiExplanation(null);
      setFileName(null);
  };

  // REVIEW PROTOCOLS
  const startReviewMode = () => {
      if (savedMistakes.length === 0) return;
      setQuizData(savedMistakes);
      setCurrentIndex(0);
      setScore(0);
      setStatus('review');
  };

  const handleReviewGrade = async (isCorrect: boolean) => {
      if (isCorrect) {
          await AIEngine.removeMistake(currentQ.id); // Redeemed! Remove from vault.
      }
      moveToNextQuestion(); // Moves to next mistake or results screen
  };

  const getExplanation = async () => {
      setIsLoadingExplanation(true);
      const explanation = await AIEngine.explainMistake(currentQ.question, currentQ.answer, currentQ.userWrongAnswer || "Wrong option");
      setAiExplanation(explanation);
      setIsLoadingExplanation(false);
  };

  const currentQ = quizData[currentIndex];

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={THEME.bg} />
      
      <View style={styles.header}>
        <TouchableOpacity onPress={onBack} style={styles.backBtn}>
          <Icon name="arrow-left" size={28} color="#FFF" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{status === 'review' ? 'Redemption Vault' : 'Knowledge Vault'}</Text>
        <View style={{ width: 44 }} />
      </View>

      <View style={styles.content}>
        
        {/* STATE 1: IDLE */}
        {status === 'idle' && (
            <View style={styles.centerStage}>
                <View style={styles.iconRing}>
                    <Icon name="file-pdf-box" size={60} color={THEME.accent} />
                </View>
                <Text style={styles.title}>AI Document Parser</Text>
                <Text style={styles.subtitle}>Upload your lecture notes or syllabus. The AI will extract the core concepts and generate a dynamic active-recall quiz.</Text>
                
                <TouchableOpacity style={styles.uploadBtn} onPress={handleUploadPDF}>
                    <Icon name="upload" size={24} color="#FFF" style={{marginRight: 10}} />
                    <Text style={styles.uploadBtnText}>UPLOAD MATERIAL</Text>
                </TouchableOpacity>

                {/* NEW: Review Mistakes Button */}
                {savedMistakes.length > 0 && (
                    <TouchableOpacity style={styles.reviewBtn} onPress={startReviewMode}>
                        <Icon name="brain" size={20} color={THEME.error} style={{marginRight: 10}} />
                        <Text style={styles.reviewBtnText}>REVIEW {savedMistakes.length} WEAKNESSES</Text>
                    </TouchableOpacity>
                )}
            </View>
        )}

        {/* STATE 2: PROCESSING */}
        {status === 'processing' && (
            <View style={styles.centerStage}>
                <ActivityIndicator size="large" color={THEME.accent} style={{ marginBottom: 20, transform: [{ scale: 1.5 }] }} />
                <Text style={styles.title}>Extracting Data...</Text>
                <Text style={styles.subtitle}>Parsing {fileName}. Generating neural pathways and formulating assessment parameters.</Text>
            </View>
        )}

        {/* STATE 3 & REVIEW: RENDER QUIZ/REVIEW CARD */}
        {(status === 'quiz' || status === 'review') && currentQ && (
            <View style={styles.quizContainer}>
                <View style={styles.progressRow}>
                    <Text style={styles.progressText}>
                        {status === 'review' ? 'MISTAKE RECOVERY' : `QUESTION ${currentIndex + 1} OF ${quizData.length}`}
                    </Text>
                    <View style={styles.typeBadge}>
                        <Text style={styles.typeBadgeText}>
                            {currentQ.type === 'code' ? '💻 CODING' : currentQ.type === 'qa' ? '📝 WRITTEN' : '🔘 MULTIPLE CHOICE'}
                        </Text>
                    </View>
                </View>

                {/* If in review mode, show what they originally guessed */}
                {status === 'review' && currentQ.userWrongAnswer && (
                    <View style={styles.pastMistakeTag}>
                        <Text style={styles.pastMistakeText}>Your Past Guess: {currentQ.userWrongAnswer}</Text>
                    </View>
                )}

                <View style={styles.questionCard}>
                    <Text style={styles.questionText}>{currentQ.question}</Text>
                </View>

                <ScrollView showsVerticalScrollIndicator={false}>
                    
                    {/* TYPE A: Multiple Choice or True/False */}
                    {(currentQ.type === 'mcq' || currentQ.type === 'tf' || !currentQ.type) && currentQ.options?.map((option: string, index: number) => {
                        const isSelected = selectedAnswer === option;
                        const isCorrect = option === currentQ.answer;

                        return (
                            <TouchableOpacity 
                                key={index} 
                                style={[
                                    styles.optionCard,
                                    selectedAnswer && isCorrect ? { backgroundColor: 'rgba(74, 222, 128, 0.2)', borderColor: THEME.success } : {},
                                    selectedAnswer && isSelected && !isCorrect ? { backgroundColor: 'rgba(255, 107, 107, 0.2)', borderColor: THEME.error } : {}
                                ]} 
                                onPress={() => {
                                    if(selectedAnswer) return;
                                    if(status === 'review') {
                                        setSelectedAnswer(option);
                                        setTimeout(() => handleReviewGrade(option === currentQ.answer), 1200);
                                    } else {
                                        handleOptionSelect(option);
                                    }
                                }}
                                activeOpacity={0.7}
                            >
                                <Text style={[
                                    styles.optionText,
                                    selectedAnswer && isCorrect ? { color: THEME.success } : {},
                                    selectedAnswer && isSelected && !isCorrect ? { color: THEME.error } : {}
                                ]}>
                                    {option}
                                </Text>
                                {selectedAnswer && isCorrect && <Icon name="check-circle" size={24} color={THEME.success} />}
                                {selectedAnswer && isSelected && !isCorrect && <Icon name="close-circle" size={24} color={THEME.error} />}
                            </TouchableOpacity>
                        );
                    })}

                    {/* TYPE B: Short Answer or Coding Challenge */}
                    {(currentQ.type === 'qa' || currentQ.type === 'code') && (
                        <View>
                            <TextInput
                                style={[styles.textInputArea, currentQ.type === 'code' && styles.codeInputArea]}
                                multiline
                                placeholder={currentQ.type === 'code' ? "// Try writing the code again..." : "Type your answer here..."}
                                placeholderTextColor="#666"
                                value={textAnswer}
                                onChangeText={setTextAnswer}
                                editable={!isRevealed}
                            />

                            {!isRevealed ? (
                                <TouchableOpacity style={styles.actionBtn} onPress={() => setIsRevealed(true)}>
                                    <Icon name="eye-outline" size={20} color="#FFF" style={{marginRight: 8}} />
                                    <Text style={styles.actionBtnText}>REVEAL SOLUTION</Text>
                                </TouchableOpacity>
                            ) : (
                                <View style={styles.revealContainer}>
                                    <Text style={styles.revealHeader}>AI Correct Answer:</Text>
                                    <View style={[styles.aiAnswerBox, currentQ.type === 'code' && styles.codeInputArea]}>
                                        <Text style={[styles.aiAnswerText, currentQ.type === 'code' && { fontFamily: 'monospace', color: THEME.success }]}>
                                            {currentQ.answer}
                                        </Text>
                                    </View>

                                    {/*  NEW: AI Tutor Button in Review Mode */}
                                    {status === 'review' && !aiExplanation && (
                                        <TouchableOpacity style={styles.tutorBtn} onPress={getExplanation} disabled={isLoadingExplanation}>
                                            {isLoadingExplanation ? <ActivityIndicator color={THEME.accent} /> : (
                                                <>
                                                    <Icon name="robot" size={18} color={THEME.accent} style={{marginRight: 6}} />
                                                    <Text style={styles.tutorBtnText}>EXPLAIN WHY I WAS WRONG</Text>
                                                </>
                                            )}
                                        </TouchableOpacity>
                                    )}

                                    {aiExplanation && (
                                        <View style={styles.explanationBox}>
                                            <Text style={styles.explanationText}>{aiExplanation}</Text>
                                        </View>
                                    )}

                                    <Text style={styles.selfGradeHeader}>{status === 'review' ? 'Did you learn it this time?' : 'Did you get it right?'}</Text>
                                    <View style={styles.gradeRow}>
                                        <TouchableOpacity style={[styles.gradeBtn, { backgroundColor: 'rgba(255, 107, 107, 0.1)', borderColor: THEME.error }]} 
                                            onPress={() => status === 'review' ? handleReviewGrade(false) : handleSelfGrade(false)}>
                                            <Icon name="close" size={20} color={THEME.error} />
                                            <Text style={[styles.gradeBtnText, { color: THEME.error }]}>STILL WRONG</Text>
                                        </TouchableOpacity>
                                        
                                        <TouchableOpacity style={[styles.gradeBtn, { backgroundColor: 'rgba(74, 222, 128, 0.1)', borderColor: THEME.success }]} 
                                            onPress={() => status === 'review' ? handleReviewGrade(true) : handleSelfGrade(true)}>
                                            <Icon name="check" size={20} color={THEME.success} />
                                            <Text style={[styles.gradeBtnText, { color: THEME.success }]}>GOT IT</Text>
                                        </TouchableOpacity>
                                    </View>
                                </View>
                            )}
                        </View>
                    )}
                </ScrollView>
            </View>
        )}

        {/* STATE 4: RESULTS */}
        {status === 'results' && (
            <View style={styles.centerStage}>
                <Icon name="shield-check" size={80} color={THEME.success} style={{marginBottom: 20}} />
                <Text style={styles.title}>Operation Complete</Text>
                <Text style={styles.subtitle}>Your neural pathways have been updated.</Text>

                <TouchableOpacity style={styles.uploadBtn} onPress={resetVault}>
                    <Icon name="home" size={24} color="#FFF" style={{marginRight: 10}} />
                    <Text style={styles.uploadBtnText}>RETURN TO VAULT</Text>
                </TouchableOpacity>
            </View>
        )}

      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: THEME.bg },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: 60, paddingHorizontal: 20, paddingBottom: 20 },
  backBtn: { width: 44, height: 44, backgroundColor: THEME.glass, borderRadius: 12, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: THEME.glassBorder },
  headerTitle: { fontSize: 20, fontWeight: 'bold', color: '#FFF', letterSpacing: 1 },
  content: { flex: 1, paddingHorizontal: 20 },
  
  centerStage: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingBottom: 50 },
  iconRing: { width: 120, height: 120, borderRadius: 60, backgroundColor: 'rgba(114, 15, 50, 0.1)', borderWidth: 2, borderColor: THEME.accent, justifyContent: 'center', alignItems: 'center', marginBottom: 30 },
  title: { fontSize: 24, fontWeight: 'bold', color: '#FFF', marginBottom: 15, textAlign: 'center' },
  subtitle: { fontSize: 15, color: THEME.textSub, textAlign: 'center', lineHeight: 24, paddingHorizontal: 20, marginBottom: 40 },
  
  uploadBtn: { flexDirection: 'row', backgroundColor: THEME.accent, paddingVertical: 18, paddingHorizontal: 30, borderRadius: 16, alignItems: 'center', shadowColor: THEME.accent, shadowOpacity: 0.4, shadowRadius: 15, elevation: 8 },
  uploadBtnText: { color: '#FFF', fontSize: 14, fontWeight: 'bold', letterSpacing: 1 },

  reviewBtn: { flexDirection: 'row', backgroundColor: 'transparent', paddingVertical: 15, paddingHorizontal: 20, borderRadius: 12, alignItems: 'center', marginTop: 20, borderWidth: 1, borderColor: THEME.error },
  reviewBtnText: { color: THEME.error, fontSize: 13, fontWeight: 'bold', letterSpacing: 1 },

  quizContainer: { flex: 1, paddingTop: 20 },
  progressRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  progressText: { color: THEME.textSub, fontSize: 14, fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: 2 },
  typeBadge: { backgroundColor: THEME.glass, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8, borderWidth: 1, borderColor: THEME.glassBorder },
  typeBadgeText: { color: THEME.accent, fontSize: 10, fontWeight: 'bold', letterSpacing: 1 },
  
  pastMistakeTag: { backgroundColor: 'rgba(255, 107, 107, 0.1)', padding: 12, borderRadius: 8, marginBottom: 15, borderWidth: 1, borderColor: 'rgba(255, 107, 107, 0.3)' },
  pastMistakeText: { color: THEME.error, fontSize: 13, fontWeight: '600' },

  questionCard: { backgroundColor: THEME.cardBg, padding: 25, borderRadius: 20, borderWidth: 1, borderColor: THEME.glassBorder, marginBottom: 20, shadowColor: '#000', shadowOpacity: 0.3, shadowRadius: 10, elevation: 5 },
  questionText: { color: '#FFF', fontSize: 18, fontWeight: '600', lineHeight: 28 },
  
  optionCard: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: THEME.glass, padding: 20, borderRadius: 16, borderWidth: 1, borderColor: THEME.glassBorder, marginBottom: 15 },
  optionText: { color: '#FFF', fontSize: 15, fontWeight: '500', flex: 1, paddingRight: 10, lineHeight: 22 },

  textInputArea: { backgroundColor: THEME.glass, color: '#FFF', minHeight: 120, padding: 20, borderRadius: 16, borderWidth: 1, borderColor: THEME.glassBorder, fontSize: 16, textAlignVertical: 'top', marginBottom: 20 },
  codeInputArea: { backgroundColor: THEME.codeBg, fontFamily: 'monospace', color: THEME.success },
  actionBtn: { flexDirection: 'row', backgroundColor: THEME.accent, paddingVertical: 16, borderRadius: 12, justifyContent: 'center', alignItems: 'center', marginBottom: 30 },
  actionBtnText: { color: '#FFF', fontSize: 14, fontWeight: 'bold', letterSpacing: 1 },
  
  revealContainer: { marginTop: 10, marginBottom: 40 },
  revealHeader: { color: THEME.success, fontSize: 14, fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 10 },
  aiAnswerBox: { backgroundColor: 'rgba(74, 222, 128, 0.05)', padding: 20, borderRadius: 16, borderWidth: 1, borderColor: 'rgba(74, 222, 128, 0.3)', marginBottom: 15 },
  aiAnswerText: { color: '#FFF', fontSize: 16, lineHeight: 24 },
  
  tutorBtn: { flexDirection: 'row', backgroundColor: 'rgba(114, 15, 50, 0.1)', paddingVertical: 12, borderRadius: 10, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: THEME.accent, marginBottom: 20 },
  tutorBtnText: { color: THEME.accent, fontSize: 12, fontWeight: 'bold', letterSpacing: 1 },
  
  explanationBox: { backgroundColor: THEME.glass, padding: 20, borderRadius: 12, borderLeftWidth: 4, borderLeftColor: THEME.accent, marginBottom: 25 },
  explanationText: { color: '#FFF', fontSize: 14, lineHeight: 22, fontStyle: 'italic' },

  selfGradeHeader: { color: THEME.textSub, fontSize: 14, fontWeight: 'bold', textAlign: 'center', marginBottom: 15, letterSpacing: 1 },
  gradeRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 15 },
  gradeBtn: { flex: 1, flexDirection: 'row', paddingVertical: 16, borderRadius: 12, borderWidth: 1, justifyContent: 'center', alignItems: 'center', gap: 8 },
  gradeBtnText: { fontSize: 14, fontWeight: 'bold', letterSpacing: 1 }
});

export default KnowledgeVault;