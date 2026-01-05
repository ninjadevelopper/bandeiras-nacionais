
import React, { useEffect, useState, useMemo, useCallback, useRef } from 'react';
import { Button } from './ui/Button';
import { Skeleton } from './ui/Skeleton';
import { cn } from '../lib/utils';
import { GoogleGenAI } from "@google/genai";
import { 
  ArrowUpDown, 
  ArrowUp, 
  ArrowDown, 
  RotateCcw, 
  Sun,
  Moon, 
  Dices, 
  Trophy,
  AlertCircle,
  Flag,
  ChevronLeft,
  Database,
  Search,
  Plus,
  Trash2,
  FileUp,
  Image as ImageIcon,
  Loader2,
  Edit2,
  Check,
  X,
  Scan,
  Gamepad2,
  Zap,
  Target,
  RefreshCcw,
  AlertTriangle,
  Wand2
} from 'lucide-react';

const TOTAL_BLOCKS = 110;
const LIGHT_DEFAULT = '#e5e7eb';
const DARK_DEFAULT = '#1e293b';
const PAINT_COLOR = '#4ade80';
const ERROR_COLOR = '#ef4444';

const STORAGE_KEYS = {
  BLOCKS: 'blockverse_data',
  THEME: 'blockverse_theme',
  ORDER: 'blockverse_order',
  GAME_MODE: 'blockverse_game_mode',
  CORRECT_PATH: 'blockverse_path',
  CURRENT_STEP: 'blockverse_step',
  ACTIVE_VIEW: 'blockverse_view',
  FLAGS_DB: 'blockverse_flags_archive',
  QUIZ_STREAK: 'blockverse_quiz_best'
};

type BlockType = {
  id: number;
  color: string;
};

type FlagAsset = {
  id: string;
  name: string;
  imageData: string; // Base64
  timestamp: number;
  status: 'IDENTIFYING' | 'SUCCESS' | 'ERROR' | 'FILE_NAME';
  errorMsg?: string;
};

type QuizState = {
  target: FlagAsset | null;
  options: string[];
  answered: boolean;
  selectedOption: string | null;
  score: number;
  bestStreak: number;
};

const StarBackground: React.FC<{ active: boolean }> = ({ active }) => {
  const stars = useMemo(() => {
    return Array.from({ length: 150 }).map((_, i) => ({
      id: i,
      top: `${Math.random() * 100}%`,
      left: `${Math.random() * 100}%`,
      size: `${Math.random() * 2 + 1}px`,
      duration: `${Math.random() * 3 + 2}s`,
      delay: `${Math.random() * 5}s`,
    }));
  }, []);

  return (
    <div className={cn("stars-container", active && "active")}>
      {stars.map((star) => (
        <div
          key={star.id}
          className="star"
          style={{
            top: star.top,
            left: star.left,
            width: star.size,
            height: star.size,
            // @ts-ignore
            '--duration': star.duration,
            animationDelay: star.delay,
          }}
        />
      ))}
    </div>
  );
};

const BlockVerse: React.FC = () => {
  const [isMounted, setIsMounted] = useState(false);
  const [blocks, setBlocks] = useState<BlockType[]>([]);
  const [isOrderReversed, setIsOrderReversed] = useState(false);
  const [hasScrolled, setHasScrolled] = useState(false);
  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  // View State
  const [activeView, setActiveView] = useState<'grid' | 'flags' | 'quiz'>('grid');

  // Flags Archive State
  const [flags, setFlags] = useState<FlagAsset[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [tempName, setTempName] = useState('');

  // Quiz State
  const [quiz, setQuiz] = useState<QuizState>({
    target: null,
    options: [],
    answered: false,
    selectedOption: null,
    score: 0,
    bestStreak: 0
  });

  // Game States (Grid Path)
  const [isGameMode, setIsGameMode] = useState(false);
  const [correctPath, setCorrectPath] = useState<Record<number, number>>({});
  const [currentStep, setCurrentStep] = useState(1);
  const [isVictorious, setIsVictorious] = useState(false);

  // Initialize
  useEffect(() => {
    const savedBlocks = localStorage.getItem(STORAGE_KEYS.BLOCKS);
    const savedTheme = localStorage.getItem(STORAGE_KEYS.THEME) as 'light' | 'dark' | null;
    const savedOrder = localStorage.getItem(STORAGE_KEYS.ORDER);
    const savedGameMode = localStorage.getItem(STORAGE_KEYS.GAME_MODE) === 'true';
    const savedPath = localStorage.getItem(STORAGE_KEYS.CORRECT_PATH);
    const savedStep = localStorage.getItem(STORAGE_KEYS.CURRENT_STEP);
    const savedView = localStorage.getItem(STORAGE_KEYS.ACTIVE_VIEW) as 'grid' | 'flags' | 'quiz' | null;
    const savedFlags = localStorage.getItem(STORAGE_KEYS.FLAGS_DB);
    const savedBest = localStorage.getItem(STORAGE_KEYS.QUIZ_STREAK);

    if (savedTheme) setTheme(savedTheme || 'light');
    if (savedOrder) setIsOrderReversed(savedOrder === 'true');
    if (savedGameMode) setIsGameMode(true);
    if (savedPath) setCorrectPath(JSON.parse(savedPath));
    if (savedStep) setCurrentStep(parseInt(savedStep, 10) || 1);
    if (savedView) setActiveView(savedView);
    
    if (savedFlags) {
      const parsedFlags = JSON.parse(savedFlags).map((f: any) => ({
        ...f,
        status: f.status || 'SUCCESS'
      }));
      setFlags(parsedFlags);
    }
    
    if (savedBest) setQuiz(q => ({ ...q, bestStreak: parseInt(savedBest, 10) || 0 }));

    const timer = setTimeout(() => {
      if (savedBlocks) {
        setBlocks(JSON.parse(savedBlocks));
      } else {
        const initialBlocks = Array.from({ length: TOTAL_BLOCKS }, (_, i) => ({
          id: i + 1,
          color: (savedTheme || 'light') === 'light' ? LIGHT_DEFAULT : DARK_DEFAULT,
        }));
        setBlocks(initialBlocks);
      }
      setIsMounted(true);
    }, 600);

    const handleScroll = () => setHasScrolled(window.scrollY > 100);
    window.addEventListener('scroll', handleScroll);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('scroll', handleScroll);
    };
  }, []);

  // Persistent Auto-Save
  useEffect(() => {
    if (isMounted) {
      localStorage.setItem(STORAGE_KEYS.BLOCKS, JSON.stringify(blocks));
      localStorage.setItem(STORAGE_KEYS.THEME, theme);
      localStorage.setItem(STORAGE_KEYS.ORDER, isOrderReversed.toString());
      localStorage.setItem(STORAGE_KEYS.GAME_MODE, isGameMode.toString());
      localStorage.setItem(STORAGE_KEYS.CORRECT_PATH, JSON.stringify(correctPath));
      localStorage.setItem(STORAGE_KEYS.CURRENT_STEP, currentStep.toString());
      localStorage.setItem(STORAGE_KEYS.ACTIVE_VIEW, activeView);
      localStorage.setItem(STORAGE_KEYS.FLAGS_DB, JSON.stringify(flags));
      localStorage.setItem(STORAGE_KEYS.QUIZ_STREAK, quiz.bestStreak.toString());
    }
  }, [blocks, theme, isOrderReversed, isGameMode, correctPath, currentStep, activeView, flags, isMounted, quiz.bestStreak]);

  // Quiz Logic
  const startQuizRound = useCallback(() => {
    const validFlags = flags.filter(f => f.status === 'SUCCESS' || f.status === 'FILE_NAME');
    if (validFlags.length < 4) return;

    // Pick a random target
    const randomTarget = validFlags[Math.floor(Math.random() * validFlags.length)];
    
    // Pick 3 distractors
    const otherFlags = validFlags.filter(f => f.id !== randomTarget.id);
    const shuffledOthers = [...otherFlags].sort(() => 0.5 - Math.random());
    const distractors = shuffledOthers.slice(0, 3).map(f => f.name);
    
    // Shuffle options
    const allOptions = [...distractors, randomTarget.name].sort(() => 0.5 - Math.random());
    
    setQuiz(prev => ({
      ...prev,
      target: randomTarget,
      options: allOptions,
      answered: false,
      selectedOption: null
    }));
  }, [flags]);

  const handleQuizAnswer = (option: string) => {
    if (quiz.answered || !quiz.target) return;

    const isCorrect = option === quiz.target.name;
    const newStreak = isCorrect ? quiz.score + 1 : 0;
    const newBest = Math.max(newStreak, quiz.bestStreak);

    setQuiz(prev => ({
      ...prev,
      answered: true,
      selectedOption: option,
      score: newStreak,
      bestStreak: newBest
    }));

    // Auto next round after delay
    setTimeout(() => {
      startQuizRound();
    }, 1500);
  };

  const toggleQuizView = () => {
    if (activeView === 'quiz') {
      setActiveView('flags');
    } else {
      const validFlags = flags.filter(f => f.status === 'SUCCESS' || f.status === 'FILE_NAME');
      if (validFlags.length < 4) {
        alert("Necessário pelo menos 4 bandeiras no Archive para iniciar o Quizz!");
        return;
      }
      setActiveView('quiz');
      startQuizRound();
    }
  };

  // AI Identification Function
  const identifyFlagWithAI = async (base64Data: string, assetId: string) => {
    try {
      setFlags(prev => prev.map(f => f.id === assetId ? { ...f, status: 'IDENTIFYING', errorMsg: undefined } : f));
      
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
      const imagePart = {
        inlineData: {
          mimeType: 'image/png',
          data: base64Data.split(',')[1],
        },
      };
      
      const response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: {
          parts: [
            imagePart,
            { text: "Identify the country of this flag. Respond ONLY with the name of the country in PORTUGUESE and in UPPERCASE. If you cannot identify, respond 'DESCONHECIDO'." }
          ]
        },
      });

      const countryName = response.text?.trim() || "DESCONHECIDO";
      
      setFlags(prev => prev.map(f => 
        f.id === assetId 
          ? { ...f, name: countryName, status: 'SUCCESS', errorMsg: undefined } 
          : f
      ));
    } catch (error: any) {
      console.error("AI identification failed", error);
      let errorMsg = "Erro de conexão";
      
      if (error.message?.includes('429') || error.status === 429) {
        errorMsg = "COTA EXCEDIDA (USE NOMES DE ARQUIVO)";
      } else if (error.message?.includes('403')) {
        errorMsg = "API KEY INVÁLIDA";
      }

      setFlags(prev => prev.map(f => 
        f.id === assetId 
          ? { ...f, status: 'ERROR', errorMsg } 
          : f
      ));
    }
  };

  // Fix: Added retryIdentification function to resolve the 'Cannot find name' error
  const retryIdentification = (flag: FlagAsset) => {
    identifyFlagWithAI(flag.imageData, flag.id);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files) return;

    Array.from(files).forEach((file: File) => {
      const reader = new FileReader();
      reader.onload = (event) => {
        const base64 = event.target?.result as string;
        const newId = crypto.randomUUID();
        
        // Clean filename: remove extension, replace separators with space, uppercase
        const rawName = file.name.split('.')[0]
          .replace(/[_-]/g, ' ')
          .trim();
        const cleanName = rawName.toUpperCase();

        const newFlag: FlagAsset = {
          id: newId,
          name: cleanName,
          imageData: base64,
          timestamp: Date.now(),
          status: 'FILE_NAME' // Set as SUCCESS based on filename immediately
        };
        
        setFlags(prev => [newFlag, ...prev]);
        // We don't auto-trigger AI to save quota, since user said filenames are already correct.
      };
      reader.readAsDataURL(file);
    });
  };

  const deleteFlag = (id: string) => {
    setFlags(prev => prev.filter(f => f.id !== id));
  };

  const startEditing = (flag: FlagAsset) => {
    setEditingId(flag.id);
    setTempName(flag.name);
  };

  const saveName = () => {
    if (editingId) {
      setFlags(prev => prev.map(f => f.id === editingId ? { ...f, name: tempName.toUpperCase(), status: 'SUCCESS' } : f));
      setEditingId(null);
    }
  };

  const filteredFlags = useMemo(() => {
    return flags.filter(f => f.name.toLowerCase().includes(searchQuery.toLowerCase()));
  }, [flags, searchQuery]);

  const generateNewPath = useCallback(() => {
    const path: Record<number, number> = {};
    for (let row = 1; row <= 55; row++) {
      const blockA = (row - 1) * 2 + 1;
      const blockB = (row - 1) * 2 + 2;
      path[row] = Math.random() > 0.5 ? blockA : blockB;
    }
    return path;
  }, []);

  const resetAll = useCallback(() => {
    const resetColor = theme === 'light' ? LIGHT_DEFAULT : DARK_DEFAULT;
    setBlocks(prev => prev.map(b => ({ ...b, color: resetColor })));
    setCurrentStep(1);
    setIsVictorious(false);
    setIsGameMode(false);
    localStorage.removeItem(STORAGE_KEYS.BLOCKS);
  }, [theme]);

  const toggleGameMode = useCallback(() => {
    const nextMode = !isGameMode;
    const baseColor = theme === 'light' ? LIGHT_DEFAULT : DARK_DEFAULT;

    if (nextMode) {
      setActiveView('grid'); 
      const newPath = generateNewPath();
      setCorrectPath(newPath);
      setCurrentStep(1);
      setIsVictorious(false);
      setBlocks(prev => prev.map(b => ({ ...b, color: baseColor })));
      setIsGameMode(true);
    } else {
      setIsGameMode(false);
      setIsVictorious(false);
      setCurrentStep(1);
      setCorrectPath({});
      setBlocks(prev => prev.map(b => ({ ...b, color: baseColor })));
    }
  }, [isGameMode, theme, generateNewPath]);

  const handleBlockClick = useCallback((id: number, rowIndex: number) => {
    const currentColorBase = theme === 'light' ? LIGHT_DEFAULT : DARK_DEFAULT;

    if (!isGameMode) {
      setBlocks(current =>
        current.map(block =>
          block.id === id
            ? { ...block, color: block.color === currentColorBase ? PAINT_COLOR : currentColorBase }
            : block
        )
      );
      return;
    }

    if (rowIndex !== currentStep) return;

    const isCorrect = correctPath[rowIndex] === id;

    if (isCorrect) {
      setBlocks(current => current.map(b => b.id === id ? { ...b, color: PAINT_COLOR } : b));
      if (currentStep === 55) {
        setIsVictorious(true);
      } else {
        setCurrentStep(prev => prev + 1);
      }
    } else {
      setBlocks(current => current.map(b => b.id === id ? { ...b, color: ERROR_COLOR } : b));
      setTimeout(() => {
        setBlocks(current => current.map(b => ({ ...b, color: currentColorBase })));
        setCurrentStep(1);
      }, 600);
    }
  }, [isGameMode, currentStep, correctPath, theme]);

  const toggleTheme = () => {
    setTheme(prev => prev === 'light' ? 'dark' : 'light');
  };

  const blockRows = useMemo(() => {
    const grouped: BlockType[][] = [];
    for (let i = 0; i < blocks.length; i += 2) {
      grouped.push(blocks.slice(i, i + 2));
    }

    const rows = grouped.map((pair, idx) => ({
      row: pair,
      index: idx + 1
    }));

    return isOrderReversed ? rows : rows.slice().reverse();
  }, [blocks, isOrderReversed]);

  const scrollToTop = () => window.scrollTo({ top: 0, behavior: 'smooth' });
  const scrollToBottom = () => window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' });

  if (!isMounted) {
    return <BlockGridSkeleton totalBlocks={TOTAL_BLOCKS} />;
  }

  const isDark = theme === 'dark';

  return (
    <div className={cn(
      "relative min-h-screen pb-24 transition-colors duration-500",
      isDark ? "bg-[#05060A] text-slate-100" : "bg-slate-50 text-slate-900"
    )}>
      <StarBackground active={isDark} />

      {/* SIDEBAR */}
      <div className="fixed top-6 left-6 z-40 flex flex-col gap-4">
        <Button 
          onClick={resetAll}
          title="Limpar Tudo"
          className={cn(
            "flex items-center justify-center transition-all w-12 h-12 shadow-2xl rounded-lg border-2", 
            "bg-slate-950 border-emerald-500/40 text-emerald-400 hover:border-emerald-500 hover:text-white hover:scale-105 active:scale-95 shadow-emerald-500/10"
          )}
        >
          <RotateCcw className="w-5 h-5" />
        </Button>
        <Button 
          onClick={() => setIsOrderReversed(!isOrderReversed)}
          title="Reordenar Grid"
          className={cn(
            "flex items-center justify-center transition-all w-12 h-12 shadow-2xl rounded-lg border-2", 
            "bg-slate-950 border-cyan-500/40 text-cyan-400 hover:border-cyan-500 hover:text-white hover:scale-105 active:scale-95 shadow-cyan-500/10"
          )}
        >
          <ArrowUpDown className="w-5 h-5" />
        </Button>
        <Button 
          onClick={toggleGameMode}
          title={isGameMode ? "Sair do Jogo" : "Ativar Modo Jogo"}
          className={cn(
            "flex items-center justify-center transition-all w-12 h-12 shadow-2xl rounded-lg border-2", 
            isGameMode 
              ? "bg-emerald-500 border-white text-white shadow-emerald-500/40 scale-110" 
              : "bg-slate-950 border-emerald-500/40 text-emerald-400 hover:border-emerald-500 hover:text-white hover:scale-110 shadow-emerald-500/20"
          )}
        >
          <Dices className={cn("w-5 h-5", isGameMode && "animate-pulse")} />
        </Button>
        
        <Button 
          onClick={() => setActiveView(activeView === 'grid' ? 'flags' : 'grid')}
          title="Modo Bandeiras"
          className={cn(
            "flex items-center justify-center transition-all w-12 h-12 shadow-2xl rounded-lg border-2", 
            activeView !== 'grid'
              ? "bg-orange-500 border-white text-white shadow-orange-500/40 scale-110"
              : "bg-slate-950 border-orange-500/40 text-orange-400 hover:border-orange-500 hover:text-white hover:scale-110 shadow-orange-500/20"
          )}
        >
          <Flag className={cn("w-5 h-5", activeView !== 'grid' && "animate-pulse")} />
        </Button>

        {activeView !== 'grid' && (
          <Button 
            onClick={toggleQuizView}
            title="Flag Quizz"
            className={cn(
              "flex items-center justify-center transition-all w-12 h-12 shadow-2xl rounded-lg border-2", 
              activeView === 'quiz'
                ? "bg-red-500 border-white text-white shadow-red-500/40 scale-110"
                : "bg-slate-950 border-red-500/40 text-red-400 hover:border-red-500 hover:text-white hover:scale-110 shadow-red-500/20"
            )}
          >
            <Gamepad2 className={cn("w-5 h-5", activeView === 'quiz' && "animate-bounce")} />
          </Button>
        )}
      </div>

      {/* THEME TOGGLE */}
      <div className="fixed top-6 right-6 z-40">
        <Button 
          onClick={toggleTheme} 
          className={cn(
            "transition-all duration-500 shadow-2xl w-14 h-14 rounded-full border-4 flex items-center justify-center", 
            "bg-slate-950 border-emerald-500 text-white hover:bg-black hover:scale-110 active:scale-90 shadow-[0_0_20px_rgba(16,185,129,0.3)]"
          )}
        >
          {isDark ? <Sun className="h-6 w-6 text-emerald-400" /> : <Moon className="h-6 w-6 text-white" />}
        </Button>
      </div>

      {/* MAIN CONTENT */}
      <main className="max-w-6xl mx-auto py-8 px-4 flex flex-col items-center">
        
        {/* HEADER AREA (Hidden in Quiz for focus) */}
        {activeView !== 'quiz' && (
          <header className="w-full pt-16 pb-20 flex flex-col items-center justify-center pointer-events-none select-none">
            <div className="relative flex flex-col items-center">
              <div className={cn(
                "absolute -top-10 left-1/2 -translate-x-1/2 w-[150%] h-40 blur-[80px] opacity-20 transition-all duration-1000",
                isDark ? "bg-emerald-500" : "bg-slate-300"
              )} />
              
              <div className="flex items-center gap-4 mb-4 opacity-40">
                <div className={cn("h-[1px] w-12 sm:w-24", isDark ? "bg-emerald-500/50" : "bg-slate-300")} />
                <span className="text-[8px] font-mono tracking-[0.5em] uppercase">
                  {activeView === 'grid' ? 'System.Initialize()' : 'Archive.Loading()'}
                </span>
                <div className={cn("h-[1px] w-12 sm:w-24", isDark ? "bg-emerald-500/50" : "bg-slate-300")} />
              </div>

              <div className="flex flex-col sm:flex-row items-center gap-0 sm:gap-6 relative">
                <div className="relative group">
                  <div className={cn(
                    "px-8 py-3 clip-industrial transform -skew-x-6 transition-all duration-700 animate-shine",
                    isDark 
                      ? "bg-gradient-to-br from-emerald-600 to-emerald-800 shadow-[0_0_30px_rgba(16,185,129,0.3)]" 
                      : "bg-slate-900 shadow-xl"
                  )}>
                    <h1 className="text-4xl md:text-5xl lg:text-7xl font-black italic tracking-tighter text-white uppercase drop-shadow-lg text-center">
                      BLOCK
                    </h1>
                  </div>
                </div>

                <div className="relative mt-2 sm:mt-0 px-4 text-center">
                  <h2 className={cn(
                    "text-2xl md:text-3xl lg:text-5xl font-mono font-bold tracking-[0.3em] uppercase transition-all duration-700",
                    isDark ? "text-slate-100 drop-shadow-[0_0_15px_rgba(255,255,255,0.3)]" : "text-slate-800"
                  )}>
                    VERSE
                  </h2>
                  <div className={cn(
                    "h-[2px] w-full mt-1 transition-all duration-1000",
                    isDark ? "bg-cyan-400 shadow-[0_0_10px_#22d3ee]" : "bg-slate-300"
                  )} />
                </div>
              </div>
            </div>
          </header>
        )}

        {activeView === 'grid' && (
          <div className={cn(
            "flex flex-col gap-4 sm:gap-6 transition-all duration-1000 animate-in fade-in slide-in-from-bottom-2",
            isMounted ? "opacity-100 translate-y-0" : "opacity-0 translate-y-10"
          )}>
            {blockRows.map(({ row, index: rowIndex }) => (
              <div 
                key={`row-${rowIndex}`} 
                className={cn(
                  "flex items-center gap-6 group transition-all duration-500",
                  isGameMode && rowIndex !== currentStep && "opacity-20 grayscale-[0.6] pointer-events-none scale-95",
                  isGameMode && rowIndex === currentStep && "opacity-100 scale-105"
                )}
              >
                <span className={cn(
                  "font-mono text-lg font-bold w-12 text-right pr-2 transition-colors duration-300",
                  isDark ? "text-slate-700 group-hover:text-emerald-400" : "text-slate-400 group-hover:text-slate-900",
                  isGameMode && rowIndex === currentStep && "text-emerald-500 animate-pulse"
                )}>
                  {rowIndex.toString().padStart(2, '0')}
                </span>
                <div className="grid grid-cols-2 gap-4 sm:gap-6">
                  {row.map((block) => (
                    <div
                      key={block.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => handleBlockClick(block.id, rowIndex)}
                      className={cn(
                        "w-28 h-28 sm:w-36 sm:h-36 rounded-xl shadow-sm cursor-pointer transition-all duration-300",
                        "hover:scale-[1.05] active:scale-95 border-2",
                        isDark 
                          ? block.color === PAINT_COLOR 
                            ? "border-emerald-400 shadow-[0_0_25px_rgba(74,222,128,0.5)] bg-emerald-500" 
                            : block.color === ERROR_COLOR
                              ? "border-red-500 shadow-[0_0_25px_rgba(239,68,68,0.5)] bg-red-500 animate-shake"
                              : "border-white/5 hover:border-emerald-500/40 bg-white/5"
                          : block.color === PAINT_COLOR
                            ? "border-emerald-300 ring-4 ring-emerald-50/50 bg-emerald-500 shadow-lg"
                            : block.color === ERROR_COLOR
                              ? "border-red-300 ring-4 ring-red-50/50 bg-red-500 shadow-lg"
                              : "border-transparent hover:border-slate-300 bg-slate-200 shadow-inner"
                      )}
                      style={{ backgroundColor: block.color }}
                    >
                      <div className="w-full h-full flex items-center justify-center opacity-0 hover:opacity-100 transition-opacity">
                        <span className={cn(
                          "font-mono text-[10px] px-2 py-0.5 rounded-sm backdrop-blur-md border font-bold text-center",
                          isDark ? "text-emerald-400 bg-black/60 border-emerald-500/20" : "text-slate-600 bg-white/50 border-slate-200"
                        )}>
                          ID_{block.id.toString().padStart(3, '0')}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}

        {activeView === 'flags' && (
          <div className="w-full animate-in fade-in slide-in-from-bottom-4 flex flex-col items-center">
            {/* Database Control Header */}
            <div className={cn(
              "w-full p-6 border-2 flex flex-col lg:flex-row items-center justify-between gap-6 mb-8 transition-all duration-500",
              isDark ? "bg-slate-900/50 border-orange-500/30 shadow-[0_0_30px_rgba(249,115,22,0.1)]" : "bg-white border-slate-200 shadow-sm"
            )}>
              <div className="flex items-center gap-4">
                <div className="p-3 bg-orange-500 rounded-lg text-white shadow-[0_0_15px_rgba(249,115,22,0.4)]">
                  <Database className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-xl font-black tracking-tight uppercase">FLAG_ARCHIVE</h3>
                  <p className="text-[10px] font-mono opacity-50 uppercase tracking-[0.2em]">Storage Management System // Assets Ready</p>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row items-center gap-4 w-full lg:w-auto">
                <div className={cn(
                  "flex items-center gap-2 px-4 py-2 border rounded font-mono text-xs w-full sm:w-64",
                  isDark ? "bg-black/40 border-white/10" : "bg-slate-100 border-slate-200"
                )}>
                  <Search className="w-4 h-4 opacity-40" />
                  <input 
                    type="text" 
                    placeholder="FILTER_BY_COUNTRY..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="bg-transparent border-none outline-none w-full uppercase placeholder:opacity-30"
                  />
                </div>
                
                <input type="file" ref={fileInputRef} multiple accept="image/*" className="hidden" onChange={handleFileUpload} />
                <Button 
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full sm:w-auto bg-orange-500 hover:bg-orange-600 text-white font-bold px-6 border-b-4 border-orange-700 active:border-b-0 active:translate-y-1"
                >
                  <FileUp className="w-4 h-4 mr-2" />
                  IMPORT_ASSETS
                </Button>
                
                <Button onClick={() => setActiveView('grid')} variant="outline" className={cn("w-full sm:w-auto font-bold px-6 border-2", isDark ? "border-white/10 text-white hover:bg-white/5" : "border-slate-200 text-slate-900")}>
                  <ChevronLeft className="w-4 h-4 mr-2" />
                  BACK_TO_GRID
                </Button>
              </div>
            </div>

            {/* Archive Content */}
            {filteredFlags.length > 0 ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-6 w-full">
                {filteredFlags.map((flag) => (
                  <div 
                    key={flag.id} 
                    className={cn(
                      "group relative border-2 p-3 transition-all duration-300 hover:scale-[1.03]", 
                      isDark ? "bg-slate-900 border-white/5" : "bg-white border-slate-200",
                      flag.status === 'ERROR' ? "border-red-500 shadow-[0_0_15px_rgba(239,68,68,0.3)]" : 
                      (flag.status === 'SUCCESS' || flag.status === 'FILE_NAME') ? "hover:border-orange-500/50" : "border-orange-400"
                    )}
                  >
                    <div className="aspect-[3/2] overflow-hidden bg-black/20 flex items-center justify-center relative rounded-sm">
                      <img src={flag.imageData} alt={flag.name} className={cn("w-full h-full object-cover transition-opacity", flag.status === 'IDENTIFYING' && "opacity-20")} />
                      
                      {/* Scanning Overlay */}
                      {flag.status === 'IDENTIFYING' && (
                        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2">
                           <Scan className="w-8 h-8 text-orange-500 animate-pulse" />
                           <span className="text-[8px] font-black text-orange-500 uppercase tracking-widest animate-pulse">AI_Scanning...</span>
                           <div className="absolute bottom-0 left-0 h-1 bg-orange-500 w-full animate-scan" />
                        </div>
                      )}

                      {/* Error Overlay */}
                      {flag.status === 'ERROR' && (
                        <div className="absolute inset-0 flex flex-col items-center justify-center p-4 bg-red-500/10 backdrop-blur-sm animate-in fade-in">
                           <AlertTriangle className="w-8 h-8 text-red-500 mb-2" />
                           <span className="text-[7px] font-black text-red-500 uppercase text-center leading-tight">
                             {flag.errorMsg}
                           </span>
                           <Button 
                             onClick={() => retryIdentification(flag)}
                             className="mt-3 bg-red-500 text-white h-8 w-8 p-0 rounded-full hover:bg-red-600 shadow-lg shadow-red-500/30"
                           >
                             <RefreshCcw className="w-4 h-4" />
                           </Button>
                        </div>
                      )}

                      <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                         <Button onClick={() => identifyFlagWithAI(flag.imageData, flag.id)} title="Identificar com IA" className="bg-orange-500/90 hover:bg-orange-600 text-white p-2 rounded-full backdrop-blur-md border border-white/20"><Wand2 className="w-4 h-4" /></Button>
                         <Button onClick={() => startEditing(flag)} className="bg-white/10 hover:bg-white/20 text-white p-2 rounded-full backdrop-blur-md border border-white/20"><Edit2 className="w-4 h-4" /></Button>
                         <Button onClick={() => deleteFlag(flag.id)} className="bg-red-500/80 hover:bg-red-600 text-white p-2 rounded-full backdrop-blur-md"><Trash2 className="w-4 h-4" /></Button>
                      </div>
                    </div>
                    
                    <div className="mt-4 flex flex-col gap-1">
                      {editingId === flag.id ? (
                        <div className="flex items-center gap-2 animate-in fade-in zoom-in-95">
                          <input autoFocus className={cn("w-full text-[10px] font-black uppercase bg-transparent border-b-2 outline-none px-1", isDark ? "border-orange-500 text-white" : "border-orange-400 text-slate-900")} value={tempName} onChange={(e) => setTempName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && saveName()} />
                          <button onClick={saveName} className="text-emerald-500 hover:scale-110"><Check className="w-4 h-4" /></button>
                          <button onClick={() => setEditingId(null)} className="text-red-500 hover:scale-110"><X className="w-4 h-4" /></button>
                        </div>
                      ) : (
                        <div className="flex items-center justify-between">
                          <div className="flex flex-col max-w-[80%]">
                            <p className={cn(
                              "text-[11px] font-black truncate uppercase tracking-tight", 
                              flag.status === 'IDENTIFYING' ? "text-orange-500/40" : 
                              flag.status === 'ERROR' ? "text-red-500/50" : "text-inherit"
                            )}>
                              {flag.name}
                            </p>
                            {flag.status === 'FILE_NAME' && (
                              <span className="text-[6px] font-mono opacity-30 uppercase tracking-[0.2em]">Source: File</span>
                            )}
                          </div>
                          <div className={cn(
                            "h-5 w-1 transition-all rounded-full",
                            (flag.status === 'SUCCESS' || flag.status === 'FILE_NAME') ? "bg-orange-500/20 group-hover:bg-orange-500" :
                            flag.status === 'ERROR' ? "bg-red-500" : "bg-orange-400 animate-pulse"
                          )} />
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className={cn("w-full min-h-[400px] border-2 border-dashed flex flex-col items-center justify-center p-12 transition-all duration-500", isDark ? "border-white/10 bg-white/5" : "border-slate-200 bg-slate-100")}>
                <div className="p-8 rounded-full bg-orange-500/10 mb-6">
                  {searchQuery ? <Search className="w-12 h-12 text-orange-500 animate-pulse" /> : <ImageIcon className="w-12 h-12 text-orange-500 animate-bounce" />}
                </div>
                <h4 className="text-2xl font-black uppercase italic mb-2">{searchQuery ? "Busca sem Resultados" : "Archive_Vazio"}</h4>
                <p className="text-sm opacity-60 text-center max-w-sm font-medium">Os nomes das bandeiras serão extraídos automaticamente dos seus arquivos. O Quizz funcionará imediatamente!</p>
              </div>
            )}
          </div>
        )}

        {activeView === 'quiz' && (
          <div className="w-full max-w-4xl animate-in fade-in zoom-in-95 flex flex-col items-center">
            {/* QUIZ HUD HEADER */}
            <div className={cn(
              "w-full p-4 mb-8 border-2 flex items-center justify-between transition-all duration-500",
              isDark ? "bg-slate-900/80 border-red-500/30 shadow-[0_0_40px_rgba(239,68,68,0.1)]" : "bg-white border-slate-200 shadow-md"
            )}>
              <div className="flex items-center gap-6">
                 <div className="flex flex-col">
                    <span className="text-[10px] font-black opacity-40 uppercase tracking-widest">CURRENT_STREAK</span>
                    <div className="flex items-center gap-2">
                       <Zap className={cn("w-5 h-5", quiz.score > 0 ? "text-yellow-400 fill-yellow-400" : "text-slate-500")} />
                       <span className="text-3xl font-black italic text-red-500">{quiz.score}</span>
                    </div>
                 </div>
                 <div className="h-10 w-[1px] bg-white/10 hidden sm:block" />
                 <div className="flex flex-col hidden sm:flex">
                    <span className="text-[10px] font-black opacity-40 uppercase tracking-widest">BEST_STREAK</span>
                    <span className="text-xl font-black italic opacity-60">{quiz.bestStreak}</span>
                 </div>
              </div>
              
              <div className="flex items-center gap-4">
                 <div className="hidden md:flex flex-col items-end">
                    <span className="text-[10px] font-black opacity-40 uppercase tracking-widest">SYSTEM_STATUS</span>
                    <span className="text-[10px] font-mono text-emerald-500 uppercase tracking-widest">GAME_CORE_ACTIVE</span>
                 </div>
                 <Button 
                   onClick={() => setActiveView('flags')}
                   className="bg-red-500 hover:bg-red-600 text-white font-black px-6 border-b-4 border-red-700 active:border-b-0 active:translate-y-1"
                 >
                   TERMINATE_QUIZ
                 </Button>
              </div>
            </div>

            {/* QUIZ CONTENT */}
            {quiz.target ? (
              <div className="w-full grid md:grid-cols-2 gap-10 items-center bg-black/20 p-8 rounded-2xl border border-white/5">
                {/* Target Flag Display */}
                <div className="relative group">
                   <div className="absolute -inset-4 bg-red-500/20 blur-2xl opacity-50 group-hover:opacity-100 transition-opacity" />
                   <div className={cn(
                     "relative aspect-[3/2] w-full border-4 overflow-hidden rounded-lg shadow-2xl transition-all duration-500",
                     quiz.answered ? (quiz.selectedOption === quiz.target.name ? "border-emerald-500 shadow-emerald-500/50" : "border-red-500 shadow-red-500/50 animate-shake") : "border-white/10"
                   )}>
                      <img src={quiz.target.imageData} className="w-full h-full object-cover" />
                      <div className="absolute inset-0 bg-gradient-to-b from-transparent via-white/5 to-transparent h-1/4 w-full animate-scan opacity-30" />
                   </div>
                   
                   <div className="mt-4 flex items-center justify-between px-2">
                      <span className="text-[10px] font-mono opacity-40 tracking-widest uppercase">Target_Asset // Identified</span>
                      <div className="flex gap-1">
                         <div className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
                         <div className="w-2 h-2 rounded-full bg-red-500/40" />
                         <div className="w-2 h-2 rounded-full bg-red-500/20" />
                      </div>
                   </div>
                </div>

                {/* Options Panel */}
                <div className="flex flex-col gap-4">
                  <div className="mb-2">
                     <h3 className="text-2xl font-black italic tracking-tighter uppercase mb-1">Qual é este país?</h3>
                     <p className="text-[10px] font-mono opacity-50 uppercase tracking-widest">Select one of the 04 possible matches below</p>
                  </div>

                  <div className="grid grid-cols-1 gap-3">
                    {quiz.options.map((option, idx) => (
                      <button
                        key={`${quiz.target?.id}-${idx}`}
                        disabled={quiz.answered}
                        onClick={() => handleQuizAnswer(option)}
                        className={cn(
                          "relative group flex items-center p-4 border-2 transition-all duration-300 transform rounded-none text-left overflow-hidden",
                          quiz.answered
                            ? option === quiz.target?.name
                              ? "bg-emerald-500/20 border-emerald-500 text-emerald-400 scale-105 z-10"
                              : option === quiz.selectedOption
                                ? "bg-red-500/20 border-red-500 text-red-400 opacity-100"
                                : "opacity-20 border-white/5"
                            : "bg-white/5 border-white/10 hover:bg-white/10 hover:border-red-500/40 hover:-translate-x-2"
                        )}
                      >
                         <span className="font-mono text-xs opacity-40 mr-4">0{idx + 1}_</span>
                         <span className="text-lg font-black tracking-tight uppercase">{option}</span>
                         <div className={cn(
                           "absolute right-0 top-0 bottom-0 w-1 transition-all",
                           quiz.answered && option === quiz.target?.name ? "bg-emerald-500" : "bg-red-500/10 group-hover:bg-red-500"
                         )} />
                         {quiz.answered && option === quiz.target?.name && (
                           <div className="absolute right-4">
                              <Check className="w-6 h-6 text-emerald-500" />
                           </div>
                         )}
                         {quiz.answered && option === quiz.selectedOption && option !== quiz.target?.name && (
                            <div className="absolute right-4">
                               <X className="w-6 h-6 text-red-500" />
                            </div>
                         )}
                      </button>
                    ))}
                  </div>

                  {quiz.answered && (
                    <div className="mt-4 animate-in fade-in slide-in-from-top-2 text-center md:text-left">
                       <p className={cn(
                         "text-xs font-black uppercase tracking-widest",
                         quiz.selectedOption === quiz.target.name ? "text-emerald-500" : "text-red-500"
                       )}>
                         {quiz.selectedOption === quiz.target.name ? "CORRECT_MATCH_IDENTIFIED" : "ERROR: MISIDENTIFIED_ASSET"}
                       </p>
                       <p className="text-[10px] font-mono opacity-30 mt-1 uppercase">Loading next analytical round...</p>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-20">
                <Loader2 className="w-12 h-12 text-red-500 animate-spin" />
                <span className="mt-4 font-black italic tracking-widest text-red-500 animate-pulse">GENERATING_QUIZ_ASSETS...</span>
              </div>
            )}
          </div>
        )}

      </main>

      {/* FOOTER HUD STATS */}
      <div className="fixed bottom-6 left-6 z-40 hidden sm:block">
        <div className={cn(
          "backdrop-blur-md p-5 rounded-lg border-l-4 shadow-2xl flex items-center gap-4 transition-all",
          activeView === 'flags' ? "bg-slate-950 border-orange-500 text-orange-400 shadow-orange-500/20" :
          activeView === 'quiz' ? "bg-slate-950 border-red-500 text-red-400 shadow-red-500/20 scale-105" :
          "bg-slate-950 border-emerald-500 text-emerald-400 shadow-emerald-500/20"
        )}>
          {activeView === 'quiz' ? (
             <div className="flex items-center gap-4">
                <Target className="w-6 h-6 text-red-500" />
                <div className="flex flex-col">
                  <span className="text-[10px] font-black opacity-60 uppercase tracking-widest">Active_Mission</span>
                  <p className="text-lg font-black italic tracking-tight">STREAK: {quiz.score}</p>
                </div>
             </div>
          ) : activeView === 'flags' ? (
            <div className="flex items-center gap-4">
              {flags.some(f => f.status === 'IDENTIFYING') ? (
                <Loader2 className="w-6 h-6 text-orange-500 animate-spin" />
              ) : flags.some(f => f.status === 'ERROR') ? (
                <AlertTriangle className="w-6 h-6 text-red-500 animate-pulse" />
              ) : (
                <Database className="w-6 h-6 text-orange-500" />
              )}
              <div className="flex flex-col">
                <span className="text-[10px] font-black opacity-60 uppercase tracking-widest">
                  {flags.some(f => f.status === 'ERROR') ? "Attention_Required" : "Archive_Integrity"}
                </span>
                <p className="text-lg font-black italic tracking-tight">
                  {flags.filter(f => f.status === 'SUCCESS' || f.status === 'FILE_NAME').length} / {flags.length} <span className="text-xs opacity-40">ASSETS</span>
                </p>
              </div>
            </div>
          ) : isGameMode ? (
             <div className="flex items-center gap-4">
                <AlertCircle className="w-6 h-6 text-emerald-500" />
                <div className="flex flex-col">
                  <span className="text-[10px] font-black opacity-60 uppercase tracking-widest">Progresso Desafio</span>
                  <p className="text-lg font-black italic tracking-tight">
                    {currentStep.toString().padStart(2, '0')} <span className="text-xs opacity-40">/ 55</span>
                  </p>
                </div>
             </div>
          ) : (
            <div className="flex items-center gap-4">
              <div className="flex gap-1.5">
                 <div className="w-4 h-4 bg-slate-800 border border-slate-700"></div>
                 <div className="w-4 h-4 bg-emerald-500 shadow-[0_0_10px_rgba(16,185,129,0.8)]"></div>
              </div>
              <div className="flex flex-col">
                <span className="text-[10px] font-black opacity-60 uppercase tracking-widest">Setores Pintados</span>
                <p className="text-lg font-black italic tracking-tight">
                  {blocks.filter(b => b.color === PAINT_COLOR).length} <span className="text-xs opacity-40">/ {TOTAL_BLOCKS}</span>
                </p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* VICTORY MODAL (GRID ONLY) */}
      {isVictorious && activeView === 'grid' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in">
           <div className={cn(
             "max-w-md w-full p-8 rounded-xl shadow-2xl text-center flex flex-col items-center gap-6 border-2 transform -skew-y-1",
             isDark ? "bg-slate-900 border-emerald-500 shadow-emerald-500/20" : "bg-white border-slate-900"
           )}>
              <div className="w-20 h-20 rounded-full bg-emerald-500 flex items-center justify-center text-white shadow-[0_0_40px_rgba(74,222,128,0.5)]">
                <Trophy className="w-10 h-10" />
              </div>
              <h3 className="text-4xl font-black italic tracking-tighter uppercase text-emerald-500">VITÓRIA!</h3>
              <p className="text-slate-500 font-bold uppercase text-xs tracking-widest">CAMINHO COMPLETO: 55/55 LAYERS</p>
              <Button 
                onClick={() => {
                  setIsVictorious(false);
                  toggleGameMode(); 
                }}
                className="w-full bg-emerald-500 hover:bg-emerald-600 text-white font-black h-14 rounded-none text-lg uppercase tracking-widest transition-all"
              >
                NOVO DESAFIO
              </Button>
           </div>
        </div>
      )}

      {/* SCROLL BTNS (Conditional based on view) */}
      {activeView === 'grid' && (
        <div className="fixed bottom-6 right-6 z-40 flex flex-col gap-3">
          {hasScrolled && (
            <Button 
              onClick={scrollToTop} 
              className={cn("animate-in fade-in slide-in-from-bottom-2", "w-12 h-12 rounded-lg bg-slate-950 text-emerald-400 border-2 border-emerald-500 shadow-xl")}
            >
              <ArrowUp className="h-6 w-6" />
            </Button>
          )}
          <Button 
            onClick={scrollToBottom}
            className={cn("w-12 h-12 rounded-lg bg-slate-950 text-white border-2 border-slate-700 shadow-xl")}
          >
            <ArrowDown className="h-6 w-6" />
          </Button>
        </div>
      )}
    </div>
  );
};

interface SkeletonProps {
  totalBlocks: number;
}

const BlockGridSkeleton: React.FC<SkeletonProps> = ({ totalBlocks }) => {
  const rows = Array.from({ length: Math.ceil(totalBlocks / 2) });
  return (
    <div className="min-h-screen flex flex-col items-center bg-[#05060A]">
      <div className="w-full h-20 bg-black/40 border-b border-emerald-500/20 mb-12 flex items-center px-8 justify-between">
        <Skeleton className="h-10 w-40 bg-emerald-500/10" />
        <div className="flex gap-4">
          <Skeleton className="h-10 w-24 bg-emerald-500/10" />
          <Skeleton className="h-10 w-12 bg-emerald-500/10 rounded-full" />
        </div>
      </div>
      <div className="flex flex-col gap-8">
        {rows.slice(0, 8).map((_, index) => (
          <div key={`skeleton-row-${index}`} className="flex items-center gap-8 opacity-40">
            <Skeleton className="h-8 w-12 bg-emerald-500/5" />
            <div className="grid grid-cols-2 gap-8">
              <Skeleton className="w-28 h-28 sm:w-36 sm:h-36 rounded-xl bg-emerald-500/5" />
              <Skeleton className="w-28 h-28 sm:w-36 sm:h-36 rounded-xl bg-emerald-500/5" />
            </div>
          </div>
        ))}
        <div className="text-emerald-500 text-xs font-black animate-pulse text-center py-12 tracking-[0.5em] uppercase">
          Initializing_Grid...
        </div>
      </div>
    </div>
  );
};

export default BlockVerse;