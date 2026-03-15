import React, { useState, useEffect } from 'react';
import { 
  BookOpen, 
  Calendar, 
  Brain, 
  Camera, 
  Mic, 
  Bell, 
  Send, 
  Languages, 
  Plus, 
  CheckCircle2, 
  Trash2,
  ChevronRight,
  Sparkles,
  History
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import Markdown from 'react-markdown';
import { GoogleGenAI } from "@google/genai";
import { cn } from './lib/utils';
import { Language, AppState, StudySession, Summary, Reminder } from './types';

const TRANSLATIONS = {
  en: {
    title: 'Study Mind AI',
    assistant: 'AI Assistant',
    planner: 'Study Planner',
    summaries: 'Summaries',
    exercises: 'Exercise Solver',
    reminders: 'Reminders',
    placeholder: 'Ask me anything about your studies...',
    generatePlan: 'Generate Study Plan',
    solveExercise: 'Solve Exercise',
    summarize: 'Summarize Lesson',
    language: 'العربية',
    addSubject: 'Add Subject',
    noSchedules: 'No study sessions scheduled yet.',
    noSummaries: 'No summaries saved yet.',
    noReminders: 'No reminders set.',
    memory: 'Memory & Sync',
    memoryDesc: 'Your study data is saved locally. Accept Firebase terms to sync across devices.',
    welcome: 'Welcome back! How can I help you study today?',
    recording: 'Listening...',
    camera: 'Open Camera',
    send: 'Send',
  },
  ar: {
    title: 'Study Mind AI',
    assistant: 'المساعد الذكي',
    planner: 'مخطط الدراسة',
    summaries: 'الملخصات',
    exercises: 'حل التمارين',
    reminders: 'التذكيرات',
    placeholder: 'اسألني أي شيء عن دراستك...',
    generatePlan: 'إنشاء جدول دراسي',
    solveExercise: 'حل تمرين',
    summarize: 'تلخيص درس',
    language: 'English',
    addSubject: 'إضافة مادة',
    noSchedules: 'لا توجد جلسات دراسية مجدولة بعد.',
    noSummaries: 'لا توجد ملخصات محفوظة بعد.',
    noReminders: 'لا توجد تذكيرات.',
    memory: 'الذاكرة والمزامنة',
    memoryDesc: 'بياناتك محفوظة محلياً. وافق على شروط Firebase للمزامنة.',
    welcome: 'مرحباً بك! كيف يمكنني مساعدتك في الدراسة اليوم؟',
    recording: 'جاري الاستماع...',
    camera: 'فتح الكاميرا',
    send: 'إرسال',
  }
};

export default function App() {
  const [lang, setLang] = useState<Language>('ar');
  const [activeTab, setActiveTab] = useState<'chat' | 'planner' | 'summaries' | 'exercises' | 'reminders'>('chat');
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<{ role: 'user' | 'ai', content: string }[]>([]);
  const [loading, setLoading] = useState(false);
  const [state, setState] = useState<AppState>(() => {
    const saved = localStorage.getItem('study_mind_state');
    return saved ? JSON.parse(saved) : {
      profile: { language: 'ar', subjects: [] },
      sessions: [],
      summaries: [],
      reminders: []
    };
  });

  const t = TRANSLATIONS[lang];
  const isRtl = lang === 'ar';

  useEffect(() => {
    localStorage.setItem('study_mind_state', JSON.stringify(state));
  }, [state]);

  const handleAIAction = async (prompt: string, type: 'chat' | 'plan' | 'solve' | 'summary') => {
    if (!prompt.trim() && type !== 'solve') return;
    
    setLoading(true);
    if (type === 'chat') {
      setMessages(prev => [...prev, { role: 'user', content: prompt }]);
      setInput('');
    }

    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });
      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: [
          {
            role: "user",
            parts: [{ text: `Language: ${lang}. Context: ${JSON.stringify(state.profile)}. Action: ${type}. Prompt: ${prompt}` }]
          }
        ],
        config: {
          systemInstruction: `You are Study Mind AI, a helpful study assistant. 
          If type is 'plan', return a structured study schedule for the subjects: ${state.profile.subjects.join(', ')}.
          If type is 'solve', explain the solution step-by-step for the exercise provided.
          If type is 'summary', provide a concise summary with bullet points.
          Always respond in the requested language (${lang}).`
        }
      });

      const text = response.text || "Sorry, I couldn't process that.";

      if (type === 'chat') {
        setMessages(prev => [...prev, { role: 'ai', content: text }]);
      } else if (type === 'summary') {
        const newSummary: Summary = {
          id: Date.now().toString(),
          title: prompt.slice(0, 30) + (prompt.length > 30 ? '...' : ''),
          content: text,
          date: new Date().toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-US')
        };
        setState(prev => ({ ...prev, summaries: [newSummary, ...prev.summaries] }));
        setActiveTab('summaries');
      } else if (type === 'plan') {
        const newSession: StudySession = {
          id: Date.now().toString(),
          subject: prompt || "Study Session",
          topic: 'AI Generated Topic',
          date: new Date().toISOString().split('T')[0],
          duration: 45,
          completed: false
        };
        setState(prev => ({ ...prev, sessions: [newSession, ...prev.sessions] }));
        setActiveTab('planner');
      } else if (type === 'solve') {
        setMessages(prev => [...prev, { role: 'ai', content: `### Solution:\n\n${text}` }]);
        setActiveTab('chat');
      }
    } catch (error) {
      console.error(error);
      if (type === 'chat') {
        setMessages(prev => [...prev, { role: 'ai', content: "Error connecting to AI. Please check your connection." }]);
      }
    } finally {
      setLoading(false);
    }
  };

  const addReminder = (text: string, time: string) => {
    const newReminder: Reminder = {
      id: Date.now().toString(),
      text,
      time,
      active: true
    };
    setState(prev => ({ ...prev, reminders: [...prev.reminders, newReminder] }));
  };

  const toggleReminder = (id: string) => {
    setState(prev => ({
      ...prev,
      reminders: prev.reminders.map(r => r.id === id ? { ...r, active: !r.active } : r)
    }));
  };

  const deleteReminder = (id: string) => {
    setState(prev => ({
      ...prev,
      reminders: prev.reminders.filter(r => r.id !== id)
    }));
  };

  return (
    <div className={cn(
      "min-h-screen bg-slate-50 text-slate-900 font-sans",
      isRtl ? "rtl" : "ltr"
    )}>
      {/* Header */}
      <header className="bg-blue-600 text-white p-4 shadow-lg sticky top-0 z-50">
        <div className="max-w-4xl mx-auto flex justify-between items-center">
          <div className="flex items-center gap-2">
            <div className="bg-white p-2 rounded-xl">
              <Brain className="text-blue-600 w-6 h-6" />
            </div>
            <h1 className="text-xl font-bold tracking-tight">{t.title}</h1>
          </div>
          <div className="flex items-center gap-3">
            <button 
              onClick={() => setLang(lang === 'en' ? 'ar' : 'en')}
              className="flex items-center gap-2 bg-blue-500 hover:bg-blue-400 px-3 py-1.5 rounded-lg transition-colors text-sm font-medium"
            >
              <Languages size={18} />
              {t.language}
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto p-4 pb-32">
        {/* Memory Alert */}
        <div className="mb-6 bg-blue-50 border border-blue-100 p-4 rounded-2xl flex items-start gap-3">
          <History className="text-blue-600 mt-1 shrink-0" />
          <div>
            <h3 className="font-semibold text-blue-900 text-sm">{t.memory}</h3>
            <p className="text-blue-700 text-xs mt-0.5">{t.memoryDesc}</p>
          </div>
        </div>

        {/* Tabs Content */}
        <AnimatePresence mode="wait">
          {activeTab === 'chat' && (
            <motion.div 
              key="chat"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="space-y-4"
            >
              <div className="bg-white rounded-3xl shadow-sm border border-slate-100 min-h-[400px] flex flex-col">
                <div className="p-4 border-bottom border-slate-50 flex-1 overflow-y-auto space-y-4 max-h-[500px]">
                  {messages.length === 0 && (
                    <div className="text-center py-12 space-y-4">
                      <div className="bg-blue-50 w-16 h-16 rounded-full flex items-center justify-center mx-auto">
                        <Sparkles className="text-blue-600 w-8 h-8" />
                      </div>
                      <p className="text-slate-500 font-medium">{t.welcome}</p>
                    </div>
                  )}
                  {messages.map((msg, i) => (
                    <div key={i} className={cn(
                      "flex",
                      msg.role === 'user' ? "justify-end" : "justify-start"
                    )}>
                      <div className={cn(
                        "max-w-[85%] p-4 rounded-2xl text-sm",
                        msg.role === 'user' 
                          ? "bg-blue-600 text-white rounded-br-none" 
                          : "bg-slate-100 text-slate-800 rounded-bl-none"
                      )}>
                        <div className="prose prose-sm max-w-none prose-slate">
                          <Markdown>{msg.content}</Markdown>
                        </div>
                      </div>
                    </div>
                  ))}
                  {loading && (
                    <div className="flex justify-start">
                      <div className="bg-slate-100 p-4 rounded-2xl rounded-bl-none animate-pulse">
                        <div className="flex gap-1">
                          <div className="w-2 h-2 bg-slate-400 rounded-full animate-bounce" />
                          <div className="w-2 h-2 bg-slate-400 rounded-full animate-bounce [animation-delay:0.2s]" />
                          <div className="w-2 h-2 bg-slate-400 rounded-full animate-bounce [animation-delay:0.4s]" />
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
          )}

          {activeTab === 'planner' && (
            <motion.div 
              key="planner"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="space-y-4"
            >
              <div className="flex justify-between items-center">
                <h2 className="text-xl font-bold text-slate-800">{t.planner}</h2>
                <button 
                  onClick={() => handleAIAction("Generate a study plan for today", 'plan')}
                  className="bg-blue-600 text-white p-2 rounded-full shadow-md hover:bg-blue-700 transition-transform active:scale-95"
                >
                  <Plus size={24} />
                </button>
              </div>
              {state.sessions.length === 0 ? (
                <div className="bg-white p-12 rounded-3xl text-center border border-dashed border-slate-200">
                  <Calendar className="mx-auto text-slate-300 mb-4" size={48} />
                  <p className="text-slate-500">{t.noSchedules}</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {state.sessions.map(session => (
                    <div key={session.id} className="bg-white p-4 rounded-2xl shadow-sm border border-slate-100 flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <button 
                          onClick={() => setState(prev => ({
                            ...prev,
                            sessions: prev.sessions.map(s => s.id === session.id ? { ...s, completed: !s.completed } : s)
                          }))}
                          className={cn(
                            "p-2 rounded-xl transition-colors",
                            session.completed ? "bg-green-100 text-green-600" : "bg-blue-50 text-blue-600"
                          )}
                        >
                          <CheckCircle2 size={20} />
                        </button>
                        <div>
                          <h4 className={cn("font-bold text-slate-800", session.completed && "line-through text-slate-400")}>{session.subject}</h4>
                          <p className="text-xs text-slate-500">{session.date} • {session.duration}m</p>
                        </div>
                      </div>
                      <button 
                        onClick={() => setState(prev => ({ ...prev, sessions: prev.sessions.filter(s => s.id !== session.id) }))}
                        className="text-slate-300 hover:text-red-500 transition-colors"
                      >
                        <Trash2 size={18} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </motion.div>
          )}

          {activeTab === 'summaries' && (
            <motion.div 
              key="summaries"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="grid grid-cols-1 md:grid-cols-2 gap-4"
            >
              {state.summaries.length === 0 ? (
                <div className="col-span-full bg-white p-12 rounded-3xl text-center border border-dashed border-slate-200">
                  <BookOpen className="mx-auto text-slate-300 mb-4" size={48} />
                  <p className="text-slate-500">{t.noSummaries}</p>
                </div>
              ) : (
                state.summaries.map(summary => (
                  <div key={summary.id} className="bg-white p-5 rounded-3xl shadow-sm border border-slate-100 space-y-3">
                    <div className="flex justify-between items-start">
                      <h4 className="font-bold text-slate-800 line-clamp-1">{summary.title}</h4>
                      <span className="text-[10px] bg-slate-100 px-2 py-0.5 rounded-full text-slate-500">{summary.date}</span>
                    </div>
                    <div className="text-sm text-slate-600 line-clamp-3">
                      <Markdown>{summary.content}</Markdown>
                    </div>
                    <div className="flex justify-between items-center pt-2">
                      <button className="text-blue-600 text-xs font-bold flex items-center gap-1 hover:gap-2 transition-all">
                        Read More <ChevronRight size={14} />
                      </button>
                      <button 
                        onClick={() => setState(prev => ({ ...prev, summaries: prev.summaries.filter(s => s.id !== summary.id) }))}
                        className="text-slate-300 hover:text-red-500 transition-colors"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </motion.div>
          )}

          {activeTab === 'reminders' && (
            <motion.div 
              key="reminders"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="space-y-4"
            >
              <div className="flex justify-between items-center">
                <h2 className="text-xl font-bold text-slate-800">{t.reminders}</h2>
                <button 
                  onClick={() => addReminder("Study Math", "18:00")}
                  className="bg-blue-600 text-white p-2 rounded-full shadow-md hover:bg-blue-700 transition-transform active:scale-95"
                >
                  <Plus size={24} />
                </button>
              </div>
              {state.reminders.length === 0 ? (
                <div className="bg-white p-12 rounded-3xl text-center border border-dashed border-slate-200">
                  <Bell className="mx-auto text-slate-300 mb-4" size={48} />
                  <p className="text-slate-500">{t.noReminders}</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {state.reminders.map(reminder => (
                    <div key={reminder.id} className="bg-white p-4 rounded-2xl shadow-sm border border-slate-100 flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <button 
                          onClick={() => toggleReminder(reminder.id)}
                          className={cn(
                            "p-2 rounded-xl transition-colors",
                            reminder.active ? "bg-blue-50 text-blue-600" : "bg-slate-100 text-slate-400"
                          )}
                        >
                          <Bell size={20} />
                        </button>
                        <div>
                          <h4 className={cn("font-bold text-slate-800", !reminder.active && "text-slate-400")}>{reminder.text}</h4>
                          <p className="text-xs text-slate-500">{reminder.time}</p>
                        </div>
                      </div>
                      <button 
                        onClick={() => deleteReminder(reminder.id)}
                        className="text-slate-300 hover:text-red-500 transition-colors"
                      >
                        <Trash2 size={18} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </motion.div>
          )}

          {activeTab === 'exercises' && (
            <motion.div 
              key="exercises"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="space-y-6"
            >
              <h2 className="text-xl font-bold text-slate-800">{t.exercises}</h2>
              <div className="bg-slate-900 aspect-video rounded-3xl relative overflow-hidden flex items-center justify-center group">
                <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
                <Camera className="text-white/20 w-16 h-16" />
                <div className="absolute bottom-6 left-0 right-0 flex justify-center gap-4 opacity-0 group-hover:opacity-100 transition-all translate-y-4 group-hover:translate-y-0">
                  <button 
                    onClick={() => handleAIAction("Solve this math problem: 2x + 5 = 15", 'solve')}
                    className="bg-white text-slate-900 px-6 py-2 rounded-full font-bold text-sm shadow-xl hover:bg-blue-50 transition-colors"
                  >
                    {t.solveExercise}
                  </button>
                </div>
              </div>
              <div className="bg-white p-6 rounded-3xl border border-slate-100 space-y-4">
                <h3 className="font-bold text-slate-800 flex items-center gap-2">
                  <Sparkles className="text-blue-600" size={18} />
                  How it works
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Point your camera at any exercise or paste the text below. Our AI will analyze the problem and provide a step-by-step solution immediately.
                </p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Bottom Navigation & Input */}
      <div className="fixed bottom-0 left-0 right-0 bg-white border-t border-slate-100 p-4 pb-6 z-50">
        <div className="max-w-4xl mx-auto space-y-4">
          {/* Action Bar */}
          <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-hide">
            <button 
              onClick={() => handleAIAction(input || "Create a study plan for Math", 'plan')}
              className="shrink-0 bg-blue-50 text-blue-700 px-4 py-2 rounded-full text-xs font-bold flex items-center gap-2 hover:bg-blue-100 transition-colors"
            >
              <Calendar size={14} /> {t.generatePlan}
            </button>
            <button 
              onClick={() => handleAIAction(input || "Summarize this lesson", 'summary')}
              className="shrink-0 bg-emerald-50 text-emerald-700 px-4 py-2 rounded-full text-xs font-bold flex items-center gap-2 hover:bg-emerald-100 transition-colors"
            >
              <BookOpen size={14} /> {t.summarize}
            </button>
            <button 
              onClick={() => setActiveTab('exercises')}
              className="shrink-0 bg-amber-50 text-amber-700 px-4 py-2 rounded-full text-xs font-bold flex items-center gap-2 hover:bg-amber-100 transition-colors"
            >
              <Camera size={14} /> {t.solveExercise}
            </button>
          </div>

          {/* Input Area */}
          <div className="flex items-center gap-3 bg-slate-100 p-2 rounded-2xl">
            <button className="p-2 text-slate-400 hover:text-blue-600 transition-colors">
              <Camera size={20} />
            </button>
            <button className="p-2 text-slate-400 hover:text-blue-600 transition-colors">
              <Mic size={20} />
            </button>
            <input 
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleAIAction(input, 'chat')}
              placeholder={t.placeholder}
              className="flex-1 bg-transparent border-none focus:ring-0 text-sm py-2"
            />
            <button 
              onClick={() => handleAIAction(input, 'chat')}
              disabled={loading || !input.trim()}
              className="bg-blue-600 text-white p-2 rounded-xl shadow-md disabled:opacity-50 disabled:shadow-none hover:bg-blue-700 transition-all active:scale-95"
            >
              <Send size={20} />
            </button>
          </div>

          {/* Tab Bar */}
          <div className="flex justify-around items-center pt-2">
            <TabButton active={activeTab === 'chat'} onClick={() => setActiveTab('chat')} icon={<Brain size={20} />} label={t.assistant} />
            <TabButton active={activeTab === 'planner'} onClick={() => setActiveTab('planner')} icon={<Calendar size={20} />} label={t.planner} />
            <TabButton active={activeTab === 'summaries'} onClick={() => setActiveTab('summaries')} icon={<BookOpen size={20} />} label={t.summaries} />
            <TabButton active={activeTab === 'reminders'} onClick={() => setActiveTab('reminders')} icon={<Bell size={20} />} label={t.reminders} />
          </div>
        </div>
      </div>
    </div>
  );
}

function TabButton({ active, onClick, icon, label }: { active: boolean, onClick: () => void, icon: React.ReactNode, label: string }) {
  return (
    <button 
      onClick={onClick}
      className={cn(
        "flex flex-col items-center gap-1 transition-all",
        active ? "text-blue-600 scale-110" : "text-slate-400 hover:text-slate-600"
      )}
    >
      {icon}
      <span className="text-[10px] font-bold uppercase tracking-wider">{label}</span>
    </button>
  );
}
