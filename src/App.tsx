import React, { useState, useMemo, useEffect } from 'react';
import { wordList, Word } from './data/words';
import { playKoreanTTS, preloadKoreanTTS } from './services/tts';
import { 
  BookOpen, 
  Brain, 
  Filter, 
  ChevronLeft, 
  ChevronRight, 
  Volume2, 
  RotateCcw,
  CheckCircle2,
  XCircle,
  Table as TableIcon,
  ChevronDown,
  Check
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

type Mode = 'selection' | 'recitation' | 'practice';

export default function App() {
  const [mode, setMode] = useState<Mode>('selection');
  
  // Recitation state
  const [currentIndex, setCurrentIndex] = useState(0);
  
  // Practice state
  const [practiceWords, setPracticeWords] = useState<Word[]>([]);
  const [practiceIndex, setPracticeIndex] = useState(0);
  const [options, setOptions] = useState<string[]>([]);
  const [feedback, setFeedback] = useState<'correct' | 'wrong' | null>(null);
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [score, setScore] = useState(0);

  const units = useMemo(() => [...new Set(wordList.map(w => w.unit))].sort((a, b) => {
    // Sort units like 1-1, 1-2, 2-1...
    const [aMajor, aMinor] = a.split('-').map(Number);
    const [bMajor, bMinor] = b.split('-').map(Number);
    if (aMajor !== bMajor) return aMajor - bMajor;
    return aMinor - bMinor;
  }), []);
  
  const poses = useMemo(() => [...new Set(wordList.map(w => w.pos))].sort(), []);

  const [selectedUnits, setSelectedUnits] = useState<string[]>([]);
  const [selectedPoses, setSelectedPoses] = useState<string[]>([]);
  const [selectedWordIds, setSelectedWordIds] = useState<Set<string>>(new Set());
  
  // Initialize filters and selection
  useEffect(() => {
    setSelectedUnits(units);
    setSelectedPoses(poses);
  }, [units, poses]);

  const filteredWords = useMemo(() => {
    return wordList.filter(w => 
      (selectedUnits.length === 0 || selectedUnits.includes(w.unit)) &&
      (selectedPoses.length === 0 || selectedPoses.includes(w.pos))
    );
  }, [selectedUnits, selectedPoses]);

  // Sync selection with filters in real-time
  useEffect(() => {
    setSelectedWordIds(new Set(filteredWords.map(w => w.id)));
  }, [filteredWords]);

  const activeWords = useMemo(() => {
    return wordList.filter(w => selectedWordIds.has(w.id));
  }, [selectedWordIds]);

  // Preload audio for recitation
  useEffect(() => {
    if (mode === 'recitation' && activeWords.length > 0) {
      const currentWord = activeWords[currentIndex];
      const nextWord = activeWords[currentIndex + 1];
      
      if (currentWord) preloadKoreanTTS(currentWord.korean);
      if (nextWord) preloadKoreanTTS(nextWord.korean);
    }
  }, [mode, currentIndex, activeWords]);

  // Preload audio for practice
  useEffect(() => {
    if (mode === 'practice' && practiceWords.length > 0) {
      const currentWord = practiceWords[practiceIndex];
      const nextWord = practiceWords[practiceIndex + 1];
      
      if (currentWord) preloadKoreanTTS(currentWord.korean);
      if (nextWord) preloadKoreanTTS(nextWord.korean);
    }
  }, [mode, practiceIndex, practiceWords]);

  // Auto-play audio when word changes
  useEffect(() => {
    if (mode === 'recitation' && activeWords.length > 0) {
      const currentWord = activeWords[currentIndex];
      if (currentWord) playKoreanTTS(currentWord.korean);
    } else if (mode === 'practice' && practiceWords.length > 0) {
      const currentWord = practiceWords[practiceIndex];
      if (currentWord) playKoreanTTS(currentWord.korean);
    }
  }, [mode, currentIndex, practiceIndex, activeWords, practiceWords]);

  const toggleWord = (id: string) => {
    const newIds = new Set(selectedWordIds);
    if (newIds.has(id)) newIds.delete(id);
    else newIds.add(id);
    setSelectedWordIds(newIds);
  };

  const toggleAllFiltered = () => {
    const newIds = new Set(selectedWordIds);
    const allFilteredSelected = filteredWords.every(w => newIds.has(w.id));
    
    if (allFilteredSelected) {
      filteredWords.forEach(w => newIds.delete(w.id));
    } else {
      filteredWords.forEach(w => newIds.add(w.id));
    }
    setSelectedWordIds(newIds);
  };

  const startRecitation = () => {
    if (activeWords.length === 0) return;
    setCurrentIndex(0);
    setMode('recitation');
  };

  const startPractice = () => {
    if (activeWords.length === 0) return;
    const shuffled = [...activeWords].sort(() => Math.random() - 0.5);
    setPracticeWords(shuffled);
    setPracticeIndex(0);
    setScore(0);
    generateOptions(shuffled[0], activeWords);
    setMode('practice');
  };

  const generateOptions = (currentWord: Word, pool: Word[]) => {
    const correct = currentWord.chinese;
    const others = pool
      .filter(w => w.chinese !== correct)
      .map(w => w.chinese);
    
    // Use unique Chinese meanings for options
    const uniqueOthers = Array.from(new Set(others));
    const shuffledOthers = uniqueOthers.sort(() => Math.random() - 0.5).slice(0, 3);
    const finalOptions = [correct, ...shuffledOthers].sort(() => Math.random() - 0.5);
    
    // Fill if pool is too small
    const placeholders = ["待补充", "未知", "无数据", "空"];
    let pIdx = 0;
    while (finalOptions.length < 4) {
      finalOptions.push(placeholders[pIdx++] || `选项 ${finalOptions.length + 1}`);
    }
    
    setOptions(finalOptions);
    setFeedback(null);
  };

  const nextQuestion = () => {
    if (practiceIndex < practiceWords.length - 1) {
      const nextIndex = practiceIndex + 1;
      setPracticeIndex(nextIndex);
      generateOptions(practiceWords[nextIndex], activeWords);
      setFeedback(null);
      setSelectedOption(null);
    } else {
      setMode('selection');
    }
  };

  const handleOptionClick = (option: string) => {
    if (feedback) return;
    
    setSelectedOption(option);
    if (option === practiceWords[practiceIndex].chinese) {
      setFeedback('correct');
      setScore(s => s + 1);
      // Correct answer: auto-advance after 1s
      setTimeout(nextQuestion, 1000);
    } else {
      setFeedback('wrong');
      // Wrong answer: do nothing, wait for manual click
    }
  };

  return (
    <div className="min-h-screen bg-[#F5F5F0] text-[#141414] font-sans selection:bg-[#5A5A40] selection:text-white">
      {/* Header */}
      <header className="border-b border-[#141414]/10 bg-white/50 backdrop-blur-md sticky top-0 z-10">
        <div className="max-w-5xl mx-auto px-6 py-4 flex justify-between items-center">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-[#5A5A40] rounded-full flex items-center justify-center text-white">
              <BookOpen size={20} />
            </div>
            <h1 className="text-xl font-serif italic font-semibold tracking-tight">韩语单词助手</h1>
          </div>
          {mode !== 'selection' && (
            <button 
              onClick={() => setMode('selection')}
              className="flex items-center gap-2 text-sm font-medium hover:text-[#5A5A40] transition-colors"
            >
              <RotateCcw size={16} />
              返回选择
            </button>
          )}
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-6 py-8">
        <AnimatePresence mode="wait">
          {mode === 'selection' && (
            <motion.div 
              key="selection"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="space-y-8"
            >
              {/* Filters */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 bg-white p-6 rounded-3xl shadow-sm border border-[#141414]/5">
                <MultiSelect 
                  label="单元筛选"
                  options={units}
                  selected={selectedUnits}
                  onChange={setSelectedUnits}
                  icon={Filter}
                />
                <MultiSelect 
                  label="词性过滤"
                  options={poses}
                  selected={selectedPoses}
                  onChange={setSelectedPoses}
                  icon={Filter}
                />
                <div className="flex items-end">
                  <div className="w-full bg-[#5A5A40] text-white p-4 rounded-2xl flex justify-between items-center shadow-lg shadow-[#5A5A40]/20">
                    <div>
                      <p className="text-[10px] uppercase tracking-widest opacity-70">已选中单词</p>
                      <p className="text-2xl font-serif italic">{activeWords.length}</p>
                    </div>
                    <div className="flex gap-2">
                      <button 
                        onClick={startRecitation}
                        disabled={activeWords.length === 0}
                        className="p-2 bg-white/20 hover:bg-white/30 rounded-lg transition-colors disabled:opacity-50"
                        title="开始背诵"
                      >
                        <BookOpen size={20} />
                      </button>
                      <button 
                        onClick={startPractice}
                        disabled={activeWords.length === 0}
                        className="p-2 bg-white/20 hover:bg-white/30 rounded-lg transition-colors disabled:opacity-50"
                        title="开始练习"
                      >
                        <Brain size={20} />
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Table */}
              <div className="bg-white rounded-3xl shadow-sm border border-[#141414]/5 overflow-hidden">
                <div className="p-6 border-b border-[#141414]/5 flex justify-between items-center">
                  <h2 className="font-serif italic text-lg flex items-center gap-2">
                    <TableIcon size={18} /> 单词列表
                  </h2>
                  <button 
                    onClick={toggleAllFiltered}
                    className="text-xs font-medium text-[#5A5A40] hover:underline"
                  >
                    {filteredWords.every(w => selectedWordIds.has(w.id)) ? '取消全选' : '全选当前'}
                  </button>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-[#F5F5F0]/50">
                        <th className="px-6 py-4 text-[11px] uppercase tracking-wider opacity-50 font-semibold">选择</th>
                        <th className="px-6 py-4 text-[11px] uppercase tracking-wider opacity-50 font-semibold">韩语</th>
                        <th className="px-6 py-4 text-[11px] uppercase tracking-wider opacity-50 font-semibold">罗马音</th>
                        <th className="px-6 py-4 text-[11px] uppercase tracking-wider opacity-50 font-semibold">汉语</th>
                        <th className="px-6 py-4 text-[11px] uppercase tracking-wider opacity-50 font-semibold">词性</th>
                        <th className="px-6 py-4 text-[11px] uppercase tracking-wider opacity-50 font-semibold">单元</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#141414]/5">
                      {filteredWords.map(word => (
                        <tr 
                          key={word.id} 
                          className={`hover:bg-[#F5F5F0]/30 transition-colors cursor-pointer ${selectedWordIds.has(word.id) ? 'bg-[#5A5A40]/5' : ''}`}
                          onClick={() => toggleWord(word.id)}
                        >
                          <td className="px-6 py-4">
                            <div className={`w-5 h-5 rounded border-2 flex items-center justify-center transition-all ${selectedWordIds.has(word.id) ? 'bg-[#5A5A40] border-[#5A5A40]' : 'border-[#141414]/20'}`}>
                              {selectedWordIds.has(word.id) && <CheckCircle2 size={12} className="text-white" />}
                            </div>
                          </td>
                          <td className="px-6 py-4 font-medium text-lg">{word.korean}</td>
                          <td className="px-6 py-4 font-mono text-xs opacity-60">{word.romanization}</td>
                          <td className="px-6 py-4">{word.chinese}</td>
                          <td className="px-6 py-4">
                            <span className="px-2 py-1 bg-[#141414]/5 rounded text-[10px] font-medium">{word.pos}</span>
                          </td>
                          <td className="px-6 py-4 text-sm opacity-50">{word.unit}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </motion.div>
          )}

          {mode === 'recitation' && (
            <motion.div 
              key="recitation"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 1.05 }}
              className="max-w-2xl mx-auto space-y-8"
            >
              <div className="bg-white rounded-[40px] shadow-xl border border-[#141414]/5 p-12 text-center space-y-12 relative overflow-hidden">
                <div className="absolute top-6 left-1/2 -translate-x-1/2 text-[10px] uppercase tracking-[0.2em] font-bold opacity-30">
                  背诵模式 · {currentIndex + 1} / {activeWords.length}
                </div>
                
                <div className="space-y-4">
                  <motion.h2 
                    key={`korean-${currentIndex}`}
                    initial={{ y: 20, opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    className="text-7xl font-bold tracking-tight"
                  >
                    {activeWords[currentIndex].korean}
                  </motion.h2>
                  <motion.p 
                    key={`roman-${currentIndex}`}
                    initial={{ y: 10, opacity: 0 }}
                    animate={{ y: 0, opacity: 0.6 }}
                    onClick={() => playKoreanTTS(activeWords[currentIndex].korean)}
                    className="text-xl font-mono cursor-pointer hover:text-[#5A5A40] transition-colors flex items-center justify-center gap-2 group"
                  >
                    {activeWords[currentIndex].romanization}
                    <Volume2 size={18} className="group-hover:scale-110 transition-transform" />
                  </motion.p>
                </div>

                <motion.div 
                  key={`chinese-${currentIndex}`}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: 0.3 }}
                  className="py-8 border-y border-[#141414]/5"
                >
                  <p className="text-3xl font-serif italic text-[#5A5A40]">{activeWords[currentIndex].chinese}</p>
                  <p className="text-[11px] uppercase tracking-widest opacity-40 mt-2">{activeWords[currentIndex].pos}</p>
                </motion.div>

                <div className="flex justify-between items-center pt-4">
                  <button 
                    onClick={() => setCurrentIndex(i => Math.max(0, i - 1))}
                    disabled={currentIndex === 0}
                    className="w-14 h-14 rounded-full border border-[#141414]/10 flex items-center justify-center hover:bg-[#141414]/5 transition-all disabled:opacity-20"
                  >
                    <ChevronLeft size={24} />
                  </button>
                  
                  <button 
                    onClick={() => setCurrentIndex(i => Math.min(activeWords.length - 1, i + 1))}
                    disabled={currentIndex === activeWords.length - 1}
                    className="w-14 h-14 rounded-full border border-[#141414]/10 flex items-center justify-center hover:bg-[#141414]/5 transition-all disabled:opacity-20"
                  >
                    <ChevronRight size={24} />
                  </button>
                </div>
              </div>
              
              {/* Progress Bar */}
              <div className="w-full h-1.5 bg-[#141414]/5 rounded-full overflow-hidden">
                <motion.div 
                  className="h-full bg-[#5A5A40]"
                  initial={{ width: 0 }}
                  animate={{ width: `${((currentIndex + 1) / activeWords.length) * 100}%` }}
                />
              </div>
            </motion.div>
          )}

          {mode === 'practice' && (
            <motion.div 
              key="practice"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="max-w-2xl mx-auto space-y-8"
            >
              <div className="bg-white rounded-[40px] shadow-xl border border-[#141414]/5 p-12 space-y-12 relative">
                <div className="absolute top-6 left-6 flex items-center gap-2 text-[10px] uppercase tracking-widest font-bold opacity-30">
                  练习模式 · {practiceIndex + 1} / {practiceWords.length}
                </div>
                <div className="absolute top-6 right-6 text-[10px] uppercase tracking-widest font-bold text-[#5A5A40]">
                  得分: {score}
                </div>

                <div className="text-center space-y-4 pt-4">
                  <h2 className="text-6xl font-bold tracking-tight">{practiceWords[practiceIndex].korean}</h2>
                  <p 
                    onClick={() => playKoreanTTS(practiceWords[practiceIndex].korean)}
                    className="text-lg font-mono opacity-50 cursor-pointer hover:text-[#5A5A40] transition-colors inline-flex items-center gap-2"
                  >
                    {practiceWords[practiceIndex].romanization}
                    <Volume2 size={16} />
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {options.map((option, idx) => {
                    const isCorrect = option === practiceWords[practiceIndex].chinese;
                    const isSelected = option === selectedOption;
                    
                    let btnClass = "p-6 rounded-2xl border-2 text-lg font-medium transition-all text-center ";
                    
                    if (!feedback) {
                      btnClass += "border-[#141414]/5 hover:border-[#5A5A40] hover:bg-[#5A5A40]/5";
                    } else {
                      if (isCorrect) {
                        // Always show correct answer in green if feedback exists
                        btnClass += "border-emerald-500 bg-emerald-50 text-emerald-700";
                      } else if (isSelected && !isCorrect) {
                        // Show selected wrong answer in red
                        btnClass += "border-rose-500 bg-rose-50 text-rose-700";
                      } else {
                        // Other options fade out
                        btnClass += "border-[#141414]/5 opacity-30";
                      }
                    }

                    return (
                      <button
                        key={idx}
                        onClick={() => handleOptionClick(option)}
                        disabled={!!feedback}
                        className={btnClass}
                      >
                        {option}
                      </button>
                    );
                  })}
                </div>

                <div className="h-16 flex items-center justify-center">
                  <AnimatePresence>
                    {feedback === 'wrong' && (
                      <motion.button
                        initial={{ opacity: 0, scale: 0.9, y: 10 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.9, y: 10 }}
                        onClick={nextQuestion}
                        className="px-10 py-3 bg-[#5A5A40] text-white rounded-full font-medium shadow-lg shadow-[#5A5A40]/30 hover:bg-[#4A4A35] transition-all flex items-center gap-2"
                      >
                        下一题 <ChevronRight size={18} />
                      </motion.button>
                    )}
                  </AnimatePresence>
                </div>
              </div>

              {/* Progress Bar */}
              <div className="w-full h-1.5 bg-[#141414]/5 rounded-full overflow-hidden">
                <motion.div 
                  className="h-full bg-[#5A5A40]"
                  initial={{ width: 0 }}
                  animate={{ width: `${((practiceIndex + 1) / practiceWords.length) * 100}%` }}
                />
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Footer info */}
      <footer className="max-w-5xl mx-auto px-6 py-12 text-center">
        <p className="text-[11px] uppercase tracking-[0.3em] opacity-30 font-bold">
          Korean Vocabulary Learning Assistant · Powered by Gemini
        </p>
      </footer>
    </div>
  );
}

const MultiSelect = ({ 
  label, 
  options, 
  selected, 
  onChange, 
  icon: Icon 
}: { 
  label: string, 
  options: string[], 
  selected: string[], 
  onChange: (val: string[]) => void,
  icon: any
}) => {
  const [isOpen, setIsOpen] = useState(false);
  
  const toggleOption = (option: string) => {
    if (selected.includes(option)) {
      onChange(selected.filter(o => o !== option));
    } else {
      onChange([...selected, option]);
    }
  };

  const isAllSelected = selected.length === options.length;

  const toggleAll = () => {
    if (isAllSelected) {
      onChange([]);
    } else {
      onChange([...options]);
    }
  };

  return (
    <div className="relative space-y-2">
      <label className="text-[11px] uppercase tracking-wider opacity-50 font-semibold flex items-center gap-2">
        <Icon size={12} /> {label}
      </label>
      <div 
        onClick={() => setIsOpen(!isOpen)}
        className="w-full bg-[#F5F5F0] rounded-xl px-4 py-2.5 text-sm flex justify-between items-center cursor-pointer hover:bg-[#F5F5F0]/80 transition-all"
      >
        <span className="truncate max-w-[150px]">
          {selected.length === 0 ? '未选择' : 
           selected.length === options.length ? '全部' : 
           selected.join(', ')}
        </span>
        <ChevronDown size={14} className={`transition-transform ${isOpen ? 'rotate-180' : ''}`} />
      </div>
      
      {isOpen && (
        <>
          <div className="fixed inset-0 z-20" onClick={() => setIsOpen(false)} />
          <div className="absolute top-full left-0 right-0 mt-2 bg-white rounded-2xl shadow-xl border border-[#141414]/5 z-30 max-h-60 overflow-y-auto p-2 space-y-1">
            <div 
              onClick={toggleAll}
              className="flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-[#F5F5F0] cursor-pointer transition-colors"
            >
              <div className={`w-4 h-4 rounded border flex items-center justify-center ${isAllSelected ? 'bg-[#5A5A40] border-[#5A5A40]' : 'border-[#141414]/20'}`}>
                {isAllSelected && <Check size={10} className="text-white" />}
              </div>
              <span className="text-sm font-medium">全选</span>
            </div>
            <div className="h-px bg-[#141414]/5 my-1" />
            {options.map(option => (
              <div 
                key={option}
                onClick={() => toggleOption(option)}
                className="flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-[#F5F5F0] cursor-pointer transition-colors"
              >
                <div className={`w-4 h-4 rounded border flex items-center justify-center ${selected.includes(option) ? 'bg-[#5A5A40] border-[#5A5A40]' : 'border-[#141414]/20'}`}>
                  {selected.includes(option) && <Check size={10} className="text-white" />}
                </div>
                <span className="text-sm">{option}</span>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
};
