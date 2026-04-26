import React, { useState, useEffect, useRef } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Dimensions, Vibration } from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';

const { width } = Dimensions.get('window');

// Match your app's theme
const THEME = {
  bg: '#16202b',
  success: '#4ADE80', 
  cardBg: '#1c252e',
  glassBorder: 'rgba(255, 255, 255, 0.1)',
  textSub: '#d1d1d6',
  error: '#FF6B6B',
  accent: '#720f32'
};

// --- DYNAMIC SUDOKU GENERATOR ENGINE ---
const shuffle = (array: number[]) => array.sort(() => Math.random() - 0.5);

const isValid = (board: number[][], row: number, col: number, num: number) => {
  for (let i = 0; i < 9; i++) {
    if (board[row][i] === num) return false;
    if (board[i][col] === num) return false;
    const boxRow = Math.floor(row / 3) * 3 + Math.floor(i / 3);
    const boxCol = Math.floor(col / 3) * 3 + (i % 3);
    if (board[boxRow][boxCol] === num) return false;
  }
  return true;
};

const fillBoard = (board: number[][]): boolean => {
  for (let row = 0; row < 9; row++) {
    for (let col = 0; col < 9; col++) {
      if (board[row][col] === 0) {
        const numbers = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9]);
        for (let num of numbers) {
          if (isValid(board, row, col, num)) {
            board[row][col] = num;
            if (fillBoard(board)) return true;
            board[row][col] = 0; // Backtrack
          }
        }
        return false;
      }
    }
  }
  return true; // Board is completely filled
};

const generateSudoku = () => {
  // 1. Generate an empty 9x9 board
  const solution = Array(9).fill(null).map(() => Array(9).fill(0));
  
  // 2. Fill it completely with a valid Sudoku solution
  fillBoard(solution);

  // 3. Create the puzzle by poking holes in the solution
  const puzzle = solution.map(row => [...row]); // Deep copy
  
  // Number of empty cells (Difficulty level: ~40 is a good medium warm-up)
  let cellsToRemove = 40; 
  
  while (cellsToRemove > 0) {
    let r = Math.floor(Math.random() * 9);
    let c = Math.floor(Math.random() * 9);
    if (puzzle[r][c] !== 0) {
      puzzle[r][c] = 0;
      cellsToRemove--;
    }
  }

  return { puzzle, solution };
};
// ---------------------------------------

interface Props {
  onClose: () => void;
}

const Sudoku = ({ onClose }: Props) => {
  const [gameState, setGameState] = useState<'START' | 'PLAYING' | 'END'>('START');
  
  // Game Board States
  const [board, setBoard] = useState<number[][]>([]);
  const [initialBoard, setInitialBoard] = useState<number[][]>([]);
  const [solution, setSolution] = useState<number[][]>([]);
  const [selectedCell, setSelectedCell] = useState<{ r: number, c: number } | null>(null);
  const [errorCells, setErrorCells] = useState<string[]>([]);

  // Timer States
  const [startTime, setStartTime] = useState<number>(0);
  const [elapsedTime, setElapsedTime] = useState<number>(0);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    if (gameState === 'PLAYING' && startTime > 0) {
      timerRef.current = setInterval(() => {
        setElapsedTime(Math.floor((Date.now() - startTime) / 1000));
      }, 1000);
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [gameState, startTime]);

  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  const startGame = () => {
    // Generate a brand new, unique puzzle every time
    const { puzzle, solution: generatedSolution } = generateSudoku();
    
    // Deep copy arrays for state
    const newBoard = puzzle.map(row => [...row]);
    const initBoard = puzzle.map(row => [...row]);
    
    setBoard(newBoard);
    setInitialBoard(initBoard);
    setSolution(generatedSolution);
    setSelectedCell(null);
    setErrorCells([]);
    setElapsedTime(0);
    setStartTime(Date.now());
    setGameState('PLAYING');
  };

  const checkWinCondition = (currentBoard: number[][]) => {
    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        if (currentBoard[r][c] !== solution[r][c]) return false;
      }
    }
    return true;
  };

  const handleNumberInput = (num: number) => {
    if (!selectedCell || gameState !== 'PLAYING') return;

    const { r, c } = selectedCell;
    
    // Prevent overriding locked starting numbers
    if (initialBoard[r][c] !== 0) {
      Vibration.vibrate(50);
      return;
    }

    const cellKey = `${r}-${c}`;
    const newBoard = [...board];
    newBoard[r] = [...newBoard[r]];
    newBoard[r][c] = num;

    // Handle Eraser Tool
    if (num === 0) {
      setErrorCells(prev => prev.filter(key => key !== cellKey));
      setBoard(newBoard);
      return;
    }

    // Validation Logic
    if (num === solution[r][c]) {
      // CORRECT MOVE
      setErrorCells(prev => prev.filter(key => key !== cellKey));
      setBoard(newBoard);

      // Auto-check for win
      if (checkWinCondition(newBoard)) {
        if (timerRef.current) clearInterval(timerRef.current);
        setGameState('END');
        Vibration.vibrate([0, 100, 50, 100]); // Success pattern
      }
    } else {
      // WRONG MOVE: Collision/Logic Error
      Vibration.vibrate([0, 50, 100, 50]); // Harsh error vibration
      
      // Add 10 Second Penalty to timer
      setStartTime(prev => prev - 10000); 

      if (!errorCells.includes(cellKey)) {
        setErrorCells(prev => [...prev, cellKey]); // Mark cell as red
      }
      setBoard(newBoard);
    }
  };

  // Dimensions for rendering
  const gridPadding = 20;
  const cellSize = (width - (gridPadding * 2)) / 9;

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={onClose} style={styles.iconButton}>
          <Icon name="close" size={24} color="#FFF" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>CLASSIC SUDOKU</Text>
        <View style={{ width: 44 }} />
      </View>

      {/* START SCREEN */}
      {gameState === 'START' && (
        <View style={styles.centerContent}>
          <Icon name="checkerboard" size={60} color={THEME.success} style={{ marginBottom: 20 }} />
          <Text style={styles.title}>Logic Analysis</Text>
          <Text style={styles.instructions}>
            A full 9x9 grid to engage your problem-solving cortex. 
            {"\n\n"}Fill the board so every row, column, and 3x3 box contains the numbers 1 through 9 without repeating.
          </Text>
          <TouchableOpacity style={styles.mainBtn} onPress={startGame}>
            <Text style={styles.mainBtnText}>INITIALIZE GRID</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* PLAYING SCREEN */}
      {gameState === 'PLAYING' && (
        <View style={styles.gameContent}>
          <View style={styles.hud}>
            <Text style={styles.hudText}>Time: <Text style={{color: '#FFF'}}>{formatTime(elapsedTime)}</Text></Text>
          </View>

          {/* SUDOKU GRID */}
          <View style={styles.gridContainer}>
            {board.map((row, rIndex) => (
              <View key={`row-${rIndex}`} style={styles.row}>
                {row.map((cellValue, cIndex) => {
                  const isInitial = initialBoard[rIndex][cIndex] !== 0;
                  const isSelected = selectedCell?.r === rIndex && selectedCell?.c === cIndex;
                  const cellKey = `${rIndex}-${cIndex}`;
                  const isError = errorCells.includes(cellKey);
                  
                  const borderRightWidth = (cIndex === 2 || cIndex === 5) ? 2 : 0.5;
                  const borderBottomWidth = (rIndex === 2 || rIndex === 5) ? 2 : 0.5;
                  const borderTopWidth = rIndex === 0 ? 2 : 0.5;
                  const borderLeftWidth = cIndex === 0 ? 2 : 0.5;

                  const textColorStyle = isInitial 
                    ? styles.initialText 
                    : isError 
                      ? styles.errorText 
                      : styles.userInputText;

                  return (
                    <TouchableOpacity
                      key={`cell-${rIndex}-${cIndex}`}
                      style={[
                        styles.cell,
                        {
                          width: cellSize,
                          height: cellSize,
                          borderRightWidth,
                          borderBottomWidth,
                          borderTopWidth,
                          borderLeftWidth,
                        },
                        isSelected && styles.selectedCell
                      ]}
                      onPress={() => setSelectedCell({ r: rIndex, c: cIndex })}
                      activeOpacity={isInitial ? 1 : 0.6}
                    >
                      <Text style={[styles.cellText, textColorStyle]}>
                        {cellValue !== 0 ? cellValue : ''}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            ))}
          </View>

          {/* NUMBER PAD */}
          <View style={styles.numpadContainer}>
            <View style={styles.numRow}>
              {[1, 2, 3, 4, 5].map(num => (
                <TouchableOpacity key={num} style={styles.numKey} onPress={() => handleNumberInput(num)}>
                  <Text style={styles.numKeyText}>{num}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <View style={styles.numRow}>
              {[6, 7, 8, 9].map(num => (
                <TouchableOpacity key={num} style={styles.numKey} onPress={() => handleNumberInput(num)}>
                  <Text style={styles.numKeyText}>{num}</Text>
                </TouchableOpacity>
              ))}
              <TouchableOpacity style={styles.numKeyErase} onPress={() => handleNumberInput(0)}>
                <Icon name="eraser" size={24} color="#FFF" />
              </TouchableOpacity>
            </View>
          </View>
        </View>
      )}

      {/* END SCREEN */}
      {gameState === 'END' && (
        <View style={styles.centerContent}>
          <Text style={styles.gameOverText}>PUZZLE SOLVED</Text>
          <Text style={styles.finalScore}>{formatTime(elapsedTime)}</Text>
          <Text style={styles.instructions}>Perfect execution. Your analytical engine is operating at maximum capacity.</Text>
          <TouchableOpacity style={styles.mainBtn} onPress={startGame}>
            <Text style={styles.mainBtnText}>GENERATE NEW GRID</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: THEME.bg },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingTop: 50, paddingBottom: 20 },
  iconButton: { width: 44, height: 44, justifyContent: 'center', alignItems: 'center', backgroundColor: THEME.cardBg, borderRadius: 12, borderWidth: 1, borderColor: THEME.glassBorder },
  headerTitle: { fontSize: 14, fontWeight: 'bold', color: '#FFF', letterSpacing: 2 },
  
  centerContent: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 30 },
  title: { fontSize: 24, fontWeight: 'bold', color: '#FFF', marginBottom: 15 },
  instructions: { color: THEME.textSub, fontSize: 14, textAlign: 'center', lineHeight: 22, marginBottom: 40 },
  
  mainBtn: { backgroundColor: THEME.success, paddingVertical: 16, paddingHorizontal: 40, borderRadius: 16, shadowColor: THEME.success, shadowOpacity: 0.4, shadowRadius: 10, elevation: 5 },
  mainBtnText: { color: '#000', fontWeight: 'bold', fontSize: 14, letterSpacing: 1 },

  gameContent: { flex: 1, alignItems: 'center', paddingTop: 10 },
  hud: { width: '100%', alignItems: 'center', marginBottom: 20 },
  hudText: { color: THEME.textSub, fontSize: 18, fontWeight: 'bold', letterSpacing: 1 },

  gridContainer: { backgroundColor: '#111', borderWidth: 2, borderColor: THEME.success },
  row: { flexDirection: 'row' },
  cell: { justifyContent: 'center', alignItems: 'center', borderColor: 'rgba(255,255,255,0.2)', backgroundColor: THEME.cardBg },
  selectedCell: { backgroundColor: 'rgba(74, 222, 128, 0.2)' },
  cellText: { fontSize: 22, fontWeight: 'bold' },
  initialText: { color: THEME.textSub }, 
  userInputText: { color: THEME.success }, 
  errorText: { color: THEME.error },

  numpadContainer: { marginTop: 40, width: '100%', paddingHorizontal: 20 },
  numRow: { flexDirection: 'row', justifyContent: 'center', gap: 10, marginBottom: 15 },
  numKey: { width: 55, height: 60, backgroundColor: THEME.cardBg, borderRadius: 12, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: THEME.glassBorder },
  numKeyText: { color: '#FFF', fontSize: 24, fontWeight: 'bold' },
  numKeyErase: { width: 55, height: 60, backgroundColor: 'rgba(255, 107, 107, 0.2)', borderRadius: 12, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: 'rgba(255, 107, 107, 0.5)' },

  gameOverText: { color: THEME.textSub, fontSize: 14, fontWeight: 'bold', letterSpacing: 2, marginBottom: 10 },
  finalScore: { fontSize: 60, fontWeight: 'bold', color: THEME.success, marginBottom: 20 },
});

export default Sudoku;