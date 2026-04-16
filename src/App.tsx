/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { 
  BookOpen, 
  MessageSquare, 
  Library, 
  Search, 
  Settings, 
  Plus, 
  Download, 
  FileText, 
  Users, 
  ArrowRightLeft,
  ChevronRight,
  Brain,
  Trash2,
  Loader2,
  FileCode,
  FileBarChart
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { jsPDF } from 'jspdf';
import * as XLSX from 'xlsx';

import { cn } from './lib/utils';
import { Language, LANGUAGES, GlossaryTerm, DialogueTurn } from './types';
import { generateGlossary, generateDialogue, analyzeDocument } from './services/geminiService';

type View = 'generator' | 'glossary' | 'simulation' | 'study' | 'analysis' | 'speakers';

export default function App() {
  const [activeView, setActiveView] = useState<View>('generator');
  const [sourceLang, setSourceLang] = useState<Language>('it');
  const [targetLang, setTargetLang] = useState<Language>('en');
  const [glossary, setGlossary] = useState<GlossaryTerm[]>([]);
  const [domain, setDomain] = useState('');
  const [termCount, setTermCount] = useState(10);
  const [isLoading, setIsLoading] = useState(false);
  const [dialogue, setDialogue] = useState<DialogueTurn[]>([]);
  const [analysisResult, setAnalysisResult] = useState<{ terms: string[], speakers: string[] } | null>(null);

  // Manual Term Form
  const [newTerm, setNewTerm] = useState<Partial<GlossaryTerm>>({});

  const toggleLanguages = () => {
    setSourceLang(targetLang);
    setTargetLang(sourceLang);
  };

  const handleGenerateGlossary = async () => {
    if (!domain) return;
    setIsLoading(true);
    try {
      const generated = await generateGlossary(domain, sourceLang, targetLang, termCount);
      setGlossary([...glossary, ...generated]);
      setActiveView('glossary');
    } catch (error) {
      console.error(error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleAddManualTerm = () => {
    if (!newTerm.term || !newTerm.translation) return;
    const term: GlossaryTerm = {
      id: `manual-${Date.now()}`,
      term: newTerm.term,
      translation: newTerm.translation,
      context: newTerm.context || '',
      definition: newTerm.definition || '',
      source: newTerm.source || ''
    };
    setGlossary([term, ...glossary]);
    setNewTerm({});
  };

  const handleGenerateDialogue = async () => {
    if (glossary.length === 0) return;
    setIsLoading(true);
    try {
      const result = await generateDialogue(glossary, sourceLang, targetLang);
      setDialogue(result);
    } catch (error) {
      console.error(error);
    } finally {
      setIsLoading(false);
    }
  };

  const exportToPDF = (type: 'glossary' | 'dialogue') => {
    const doc = new jsPDF();
    doc.setFontSize(20);
    doc.text(type === 'glossary' ? 'Glossario di Interpretazione' : 'Simulazione Dialogica', 10, 10);
    doc.setFontSize(12);
    
    let y = 30;
    if (type === 'glossary') {
      glossary.forEach((item, i) => {
        if (y > 270) { doc.addPage(); y = 20; }
        doc.setFont('helvetica', 'bold');
        doc.text(`${i + 1}. ${item.term}`, 10, y);
        doc.setFont('helvetica', 'normal');
        doc.text(`Traduzione: ${item.translation}`, 10, y + 5);
        doc.text(`Contesto: ${item.context}`, 10, y + 10);
        y += 25;
      });
    } else {
      dialogue.forEach((turn, i) => {
        if (y > 270) { doc.addPage(); y = 20; }
        doc.setFont('helvetica', 'bold');
        doc.text(`${turn.speaker}:`, 10, y);
        doc.setFont('helvetica', 'normal');
        const lines = doc.splitTextToSize(turn.text, 180);
        doc.text(lines, 10, y + 5);
        y += (lines.length * 5) + 10;
      });
    }
    doc.save(`${type}_interpretax.pdf`);
  };

  const exportToExcel = (type: 'glossary' | 'dialogue') => {
    const data = type === 'glossary' ? glossary : dialogue;
    const worksheet = XLSX.utils.json_to_sheet(data);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, type.toUpperCase());
    XLSX.writeFile(workbook, `${type}_interpretax.xlsx`);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    
    setIsLoading(true);
    const reader = new FileReader();
    
    reader.onload = async (event) => {
      let content = '';
      const mimeType = file.type || 'application/octet-stream';
      
      if (mimeType === 'text/plain') {
        content = event.target?.result as string;
      } else {
        // For binary files like PDF, PPTX, XLSX, we need base64
        const result = event.target?.result as string;
        content = result.split(',')[1]; // Remove data:mime/type;base64,
      }

      try {
        const result = await analyzeDocument(content, mimeType);
        setAnalysisResult(result);
      } catch (error) {
        console.error(error);
      } finally {
        setIsLoading(false);
      }
    };

    if (file.type === 'text/plain') {
      reader.readAsText(file);
    } else {
      reader.readAsDataURL(file);
    }
  };

  return (
    <div className="flex h-screen bg-[var(--color-bg)] text-[var(--color-text)] font-sans overflow-hidden">
      {/* Sidebar */}
      <aside className="w-60 bg-[var(--color-sidebar)] text-white flex flex-col shadow-2xl">
        <div className="p-6">
          <h1 className="text-xl font-black tracking-tighter text-[#38bdf8]">InterpretePro</h1>
          <p className="text-[10px] uppercase tracking-[0.3em] opacity-40 mt-1">Training Hub</p>
        </div>

        <nav className="flex-1 px-4 mt-4 space-y-2">
          <NavItem 
            icon={<Settings size={18} />} 
            label="Dashboard" 
            isActive={activeView === 'generator'} 
            onClick={() => setActiveView('generator')} 
          />
          <NavItem 
            icon={<Library size={18} />} 
            label="I Miei Glossari" 
            isActive={activeView === 'glossary'} 
            onClick={() => setActiveView('glossary')} 
          />
          <NavItem 
            icon={<MessageSquare size={18} />} 
            label="Simulazioni" 
            isActive={activeView === 'simulation'} 
            onClick={() => setActiveView('simulation')} 
          />
          <NavItem 
            icon={<Brain size={18} />} 
            label="Flashcards" 
            isActive={activeView === 'study'} 
            onClick={() => setActiveView('study')} 
          />
          <NavItem 
            icon={<Users size={18} />} 
            label="Oratori" 
            isActive={activeView === 'speakers'} 
            onClick={() => setActiveView('speakers')} 
          />
          <NavItem 
            icon={<FileBarChart size={18} />} 
            label="Analisi Documenti" 
            isActive={activeView === 'analysis'} 
            onClick={() => setActiveView('analysis')} 
          />
        </nav>

        <div className="p-6 bg-black/20">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[var(--color-primary)] flex items-center justify-center text-white shadow-lg">
              <Users size={20} />
            </div>
            <div>
              <p className="text-xs font-bold leading-none">danly16.t</p>
              <p className="text-[9px] uppercase tracking-widest opacity-40 mt-1">Interprete Senior</p>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 overflow-y-auto relative p-6">
        <AnimatePresence mode="wait">
          {isLoading && (
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 z-50 bg-white/40 backdrop-blur-md flex items-center justify-center"
            >
              <div className="flex flex-col items-center gap-4 bg-white p-8 rounded-3xl shadow-2xl border border-[var(--color-border)]">
                <Loader2 className="animate-spin text-[var(--color-primary)]" size={40} />
                <p className="text-sm font-bold tracking-tight text-[var(--color-text)]">Elaborazione in corso...</p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <header className="flex justify-between items-center mb-6">
          <div className="flex items-center gap-4 bg-white p-1.5 rounded-full border border-[var(--color-border)] shadow-sm">
            <button 
              onClick={toggleLanguages}
              className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-blue-50 text-blue-700 font-bold text-xs uppercase tracking-wider border border-blue-100 hover:bg-blue-100 transition-colors"
            >
              <span>{LANGUAGES[sourceLang].flag}</span>
              <span>DA: {sourceLang.toUpperCase()}</span>
            </button>
            <button 
              onClick={toggleLanguages}
              className="p-1.5 hover:bg-gray-100 rounded-full transition-colors text-gray-400 hover:text-[var(--color-primary)] bg-gray-50/50"
            >
              <ArrowRightLeft size={14} />
            </button>
            <button 
              onClick={toggleLanguages}
              className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-amber-50 text-amber-700 font-bold text-xs uppercase tracking-wider border border-amber-100 hover:bg-amber-100 transition-colors"
            >
              <span>{LANGUAGES[targetLang].flag}</span>
              <span>A: {targetLang.toUpperCase()}</span>
            </button>
          </div>

          <div className="flex gap-2">
            <button 
              onClick={() => exportToPDF(activeView === 'simulation' ? 'dialogue' : 'glossary')}
              className="px-4 py-2 bg-white border border-[var(--color-border)] rounded-xl text-[10px] font-black uppercase tracking-[0.2em] shadow-sm hover:border-[var(--color-primary)] hover:text-[var(--color-primary)] transition-all disabled:opacity-30"
              disabled={glossary.length === 0}
            >
              PDF
            </button>
            <button 
              onClick={() => exportToExcel(activeView === 'simulation' ? 'dialogue' : 'glossary')}
              className="px-4 py-2 bg-white border border-[var(--color-border)] rounded-xl text-[10px] font-black uppercase tracking-[0.2em] shadow-sm hover:border-[var(--color-primary)] hover:text-[var(--color-primary)] transition-all disabled:opacity-30"
              disabled={glossary.length === 0}
            >
              XLSX
            </button>
          </div>
        </header>

        <div className="grid grid-cols-4 gap-4">
          {activeView === 'generator' && (
            <>
              <motion.div 
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="col-span-4 bento-card border-none bg-gradient-to-r from-[var(--color-primary)] to-[var(--color-accent)] text-white p-10 flex flex-col justify-center items-center text-center space-y-4 shadow-xl"
              >
                <h2 className="text-4xl font-black tracking-tighter">Preparazione Sessione</h2>
                <p className="text-sm opacity-80 max-w-lg font-medium">Genera o aggiungi termini tecnici per costruire la tua base di dati prima della conferenza.</p>
              </motion.div>

              <div className="col-span-2 row-span-2 bento-card space-y-6">
                <div className="bento-title">Generatore AI</div>
                <div className="space-y-4">
                  <div className="space-y-2">
                    <label className="text-[10px] font-black uppercase tracking-widest opacity-50">Dominio / Argomento</label>
                    <input 
                      type="text" 
                      placeholder="es. Medicina / Cardiologia..."
                      className="w-full text-xl font-bold bg-gray-50 border border-[var(--color-border)] rounded-xl px-4 py-3 outline-none focus:ring-2 focus:ring-[var(--color-primary)]/20 focus:border-[var(--color-primary)] transition-all"
                      value={domain}
                      onChange={(e) => setDomain(e.target.value)}
                    />
                  </div>
                  
                  <div className="space-y-4">
                    <div className="flex justify-between items-end">
                      <label className="text-[10px] font-black uppercase tracking-widest opacity-50">Configurazione Lingue</label>
                      <button 
                        onClick={toggleLanguages}
                        className="text-[9px] font-bold text-[var(--color-primary)] hover:underline uppercase tracking-tighter"
                      >
                        Inverti
                      </button>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <p className="text-[8px] font-black uppercase opacity-30 tracking-widest">Sorgente (Da)</p>
                        <div className="flex flex-wrap gap-1.5">
                          {(Object.keys(LANGUAGES) as Language[]).map((lang) => (
                            <button
                              key={`src-${lang}`}
                              onClick={() => setSourceLang(lang)}
                              className={cn(
                                "w-8 h-8 rounded-lg flex items-center justify-center text-sm transition-all border",
                                sourceLang === lang 
                                  ? "bg-blue-50 border-blue-200 shadow-sm scale-110 z-10" 
                                  : "bg-white border-transparent hover:border-gray-200 grayscale-[0.5] hover:grayscale-0"
                              )}
                              title={LANGUAGES[lang].name}
                            >
                              {LANGUAGES[lang].flag}
                            </button>
                          ))}
                        </div>
                      </div>
                      <div className="space-y-2">
                        <p className="text-[8px] font-black uppercase opacity-30 tracking-widest">Arrivo (A)</p>
                        <div className="flex flex-wrap gap-1.5">
                          {(Object.keys(LANGUAGES) as Language[]).map((lang) => (
                            <button
                              key={`target-${lang}`}
                              onClick={() => setTargetLang(lang)}
                              className={cn(
                                "w-8 h-8 rounded-lg flex items-center justify-center text-sm transition-all border",
                                targetLang === lang 
                                  ? "bg-amber-50 border-amber-200 shadow-sm scale-110 z-10" 
                                  : "bg-white border-transparent hover:border-gray-200 grayscale-[0.5] hover:grayscale-0"
                              )}
                              title={LANGUAGES[lang].name}
                            >
                              {LANGUAGES[lang].flag}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-4">
                    <div className="flex justify-between items-center">
                      <label className="text-[10px] font-black uppercase tracking-widest opacity-50">Numero Termini: {termCount}</label>
                    </div>
                    <input 
                      type="range" 
                      min="5" 
                      max="50" 
                      step="5"
                      value={termCount}
                      onChange={(e) => setTermCount(parseInt(e.target.value))}
                      className="w-full accent-[var(--color-primary)]"
                    />
                  </div>

                  <button 
                    onClick={handleGenerateGlossary}
                    disabled={!domain || isLoading}
                    className="w-full py-4 bg-[var(--color-primary)] text-white rounded-xl font-black text-xs uppercase tracking-[0.2em] shadow-lg shadow-blue-500/20 hover:scale-[1.02] active:scale-95 transition-all disabled:opacity-50"
                  >
                    Genera Glossario
                  </button>
                </div>
              </div>

              <div className="col-span-2 bento-card">
                <div className="bento-title">Aggiunta Rapida</div>
                <div className="grid grid-cols-2 gap-3">
                  <input 
                    type="text" 
                    placeholder="Sorgente" 
                    className="col-span-1 bg-gray-50 border border-[var(--color-border)] rounded-lg px-3 py-2 text-sm outline-none focus:border-[var(--color-primary)]"
                    value={newTerm.term || ''}
                    onChange={(e) => setNewTerm({...newTerm, term: e.target.value})}
                  />
                  <input 
                    type="text" 
                    placeholder="Traduzione" 
                    className="col-span-1 bg-gray-50 border border-[var(--color-border)] rounded-lg px-3 py-2 text-sm outline-none focus:border-[var(--color-primary)]"
                    value={newTerm.translation || ''}
                    onChange={(e) => setNewTerm({...newTerm, translation: e.target.value})}
                  />
                  <input 
                    type="text" 
                    placeholder="Contesto (opzionale)" 
                    className="col-span-2 bg-gray-50 border border-[var(--color-border)] rounded-lg px-3 py-2 text-sm outline-none focus:border-[var(--color-primary)]"
                    value={newTerm.context || ''}
                    onChange={(e) => setNewTerm({...newTerm, context: e.target.value})}
                  />
                  <button 
                    onClick={handleAddManualTerm}
                    className="col-span-2 py-3 bg-[var(--color-text)] text-white rounded-lg font-bold text-xs uppercase tracking-widest hover:bg-black transition-all"
                  >
                    Salva nel Glossario
                  </button>
                </div>
              </div>

              <div className="col-span-1 bento-card bg-[var(--color-accent)] text-white border-none flex flex-col justify-between">
                <div className="bento-title text-white/60">Training Status</div>
                <div className="py-2">
                  <p className="text-3xl font-black">{glossary.length}</p>
                  <p className="text-[10px] uppercase font-bold opacity-60">Termini pronti</p>
                </div>
                <button 
                  onClick={() => setActiveView('study')}
                  className="w-full py-2 bg-white/20 hover:bg-white/30 rounded-lg text-xs font-bold transition-all"
                >
                  Studia Ora
                </button>
              </div>

              <div className="col-span-1 bento-card flex flex-col justify-between border-dashed">
                <div className="bento-title">Analisi Documento</div>
                <p className="text-[10px] text-[var(--color-text-light)]">Analizza relazioni e relatori da file TXT.</p>
                <button 
                  onClick={() => setActiveView('analysis')}
                  className="mt-4 w-full py-2 border border-[var(--color-border)] rounded-lg text-xs font-bold hover:bg-gray-50 transition-all flex items-center justify-center gap-2"
                >
                  File <Plus size={12} />
                </button>
              </div>
            </>
          )}

          {activeView === 'glossary' && (
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="col-span-4 space-y-4"
            >
              <div className="bento-card flex justify-between items-center py-4 px-6">
                <div>
                  <h3 className="text-lg font-bold">Glossario Attivo</h3>
                  <p className="text-[10px] text-[var(--color-text-light)] uppercase tracking-widest font-bold">{glossary.length} Voci Totali</p>
                </div>
                <button 
                  onClick={() => setGlossary([])}
                  className="text-xs text-red-500 font-bold hover:bg-red-50 px-3 py-1 rounded-lg transition-all"
                >
                  Svuota Archivio
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {glossary.map((item) => (
                  <div key={item.id} className="bento-card group hover:border-[var(--color-primary)]">
                    <div className="flex justify-between items-start mb-4">
                      <div className="flex-1">
                        <p className="text-[10px] font-black uppercase text-[var(--color-primary)] tracking-widest">Originale</p>
                        <p className="text-lg font-bold mt-1">{item.term}</p>
                      </div>
                      <div className="flex-1 border-l border-[var(--color-border)] pl-4">
                        <p className="text-[10px] font-black uppercase text-[var(--color-accent)] tracking-widest">Traduzione</p>
                        <p className="text-lg font-bold mt-1">{item.translation}</p>
                      </div>
                    </div>
                    
                    <div className="space-y-3 pt-3 border-t border-[var(--color-border)]">
                      <div>
                        <p className="text-[9px] font-black uppercase opacity-40 mb-1">Esempio d&apos;uso</p>
                        <p className="text-xs italic leading-relaxed text-[var(--color-text-light)]">&quot;{item.context}&quot;</p>
                      </div>
                      <div className="flex justify-between items-end">
                        {item.source && (
                          <a href={item.source} target="_blank" rel="noopener noreferrer" className="text-[9px] text-[var(--color-primary)] font-bold hover:underline">
                            Sorgente: AI Generated
                          </a>
                        )}
                        <button 
                          onClick={() => setGlossary(glossary.filter(g => g.id !== item.id))}
                          className="p-1.5 text-gray-300 hover:text-red-500 transition-all outline-none"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </motion.div>
          )}

          {activeView === 'simulation' && (
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="col-span-4 grid grid-cols-4 gap-4"
            >
              <div className="col-span-4 bento-card bg-white p-8 flex flex-col items-center justify-center space-y-6 text-center border-none shadow-lg">
                <div className="w-16 h-16 bg-blue-50 text-[var(--color-primary)] rounded-full flex items-center justify-center shadow-inner">
                  <MessageSquare size={32} />
                </div>
                <div className="space-y-2">
                  <h3 className="text-2xl font-black tracking-tight">Focus Simulazione</h3>
                  <p className="text-sm text-[var(--color-text-light)] max-w-lg mx-auto italic">Genera uno script dialogico basato sul tuo glossario per sessioni di allenamento realistiche.</p>
                </div>
                <button 
                  onClick={handleGenerateDialogue}
                  disabled={glossary.length === 0 || isLoading}
                  className="px-8 py-3 bg-[var(--color-primary)] text-white rounded-xl font-black text-xs uppercase tracking-widest shadow-xl shadow-blue-500/30 hover:shadow-2xl hover:scale-105 active:scale-95 transition-all disabled:opacity-30"
                >
                  Genera Ora
                </button>
              </div>

              {dialogue.map((turn, i) => (
                <motion.div 
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: i * 0.05 }}
                  key={i} 
                  className={cn(
                    "col-span-2 bento-card min-h-[140px]",
                    i % 2 === 0 ? "bg-white" : "bg-gray-50 border-[var(--color-primary)]/20"
                  )}
                >
                  <div className="flex items-center gap-2 mb-3">
                    <div className={cn("w-1.5 h-1.5 rounded-full", i % 2 === 0 ? "bg-blue-500" : "bg-accent")}></div>
                    <span className="text-[10px] font-black uppercase text-[var(--color-text-light)] tracking-[0.2em]">{turn.speaker}</span>
                  </div>
                  <p className="text-sm leading-relaxed font-medium">{turn.text}</p>
                </motion.div>
              ))}
            </motion.div>
          )}

          {activeView === 'study' && (
            <div className="col-span-4 h-[70vh] flex items-center justify-center">
              <Flashcards terms={glossary} />
            </div>
          )}

          {activeView === 'analysis' && (
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="col-span-4 grid grid-cols-4 gap-4"
            >
              <div className="col-span-2 bg-white p-12 rounded-[32px] border-2 border-dashed border-[#5A5A40]/20 flex flex-col items-center justify-center gap-4 group relative overflow-hidden">
                <div className="absolute inset-0 bg-blue-50 opacity-0 group-hover:opacity-100 transition-opacity"></div>
                <div className="relative z-10 space-y-4 text-center">
                  <div className="w-16 h-16 bg-white rounded-2xl shadow-md flex items-center justify-center mx-auto text-[var(--color-primary)]">
                    <FileText size={32} />
                  </div>
                  <div className="space-y-1">
                    <h3 className="font-black text-lg">Carica Documento</h3>
                    <p className="text-[10px] text-[var(--color-text-light)] font-bold uppercase tracking-widest">Supporta .TXT, .PDF, .PPTX, .XLSX</p>
                  </div>
                </div>
                <input 
                  type="file" 
                  accept=".txt,.pdf,.pptx,.xlsx" 
                  className="absolute inset-0 opacity-0 cursor-pointer z-20"
                  onChange={handleFileUpload}
                />
              </div>

              <div className="col-span-2 row-span-2 bento-card overflow-hidden flex flex-col">
                <div className="bento-title">Risultati Estrazione</div>
                <div className="flex-1 space-y-6 overflow-y-auto">
                  {analysisResult ? (
                    <>
                      <div className="space-y-3">
                        <label className="text-[9px] font-black uppercase tracking-widest text-[var(--color-text-light)]">Termini Chiave</label>
                        <div className="flex flex-wrap gap-1.5">
                          {analysisResult.terms.map((t, idx) => (
                            <span key={idx} className="px-2.5 py-1 bg-blue-50 text-blue-700 rounded-lg text-xs font-bold border border-blue-100">{t}</span>
                          ))}
                        </div>
                      </div>
                      <div className="space-y-3">
                        <label className="text-[9px] font-black uppercase tracking-widest text-[var(--color-text-light)]">Relatori Identificati</label>
                        <div className="grid grid-cols-1 gap-2">
                          {analysisResult.speakers.map((s, idx) => (
                            <div key={idx} className="flex items-center gap-3 p-3 bg-gray-50 rounded-xl border border-[var(--color-border)]">
                              <div className="w-8 h-8 bg-white rounded-full flex items-center justify-center shadow-sm text-[var(--color-primary)]">
                                <Users size={14} />
                              </div>
                              <span className="text-sm font-bold text-[var(--color-text)]">{s}</span>
                              <button 
                                onClick={() => setActiveView('speakers')}
                                className="ml-auto text-[10px] text-[var(--color-primary)] font-bold hover:underline"
                              >
                                Dettagli
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    </>
                  ) : (
                    <div className="h-full flex items-center justify-center text-center p-8 text-[var(--color-text-light)] opacity-40">
                      <div className="space-y-2">
                        <FileCode size={32} className="mx-auto" />
                        <p className="text-xs font-bold uppercase tracking-widest">Nessun dato analizzato</p>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <div className="col-span-2 bento-card bg-[var(--color-sidebar)] text-white border-none flex flex-col justify-center items-center p-8 text-center space-y-2">
                <Users size={24} className="text-[#38bdf8] mb-2" />
                <p className="text-lg font-bold">Relatori & Speaker</p>
                <p className="text-[10px] opacity-40 leading-relaxed uppercase tracking-widest font-bold">L&apos;IA estrae automaticamente i nomi dei relatori dai tuoi file di log o script.</p>
              </div>
            </motion.div>
          )}

          {activeView === 'speakers' && (
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="col-span-4 space-y-6"
            >
              <div className="bento-card py-6 px-8 flex justify-between items-center bg-white shadow-sm">
                <div>
                  <h3 className="text-2xl font-black tracking-tight">Elenco Oratori</h3>
                  <p className="text-[10px] text-[var(--color-text-light)] uppercase tracking-widest font-bold">Gestione profili relatori estratti</p>
                </div>
                {analysisResult && analysisResult.speakers.length > 0 && (
                  <div className="flex items-center gap-2 px-4 py-2 bg-blue-50 text-blue-600 rounded-xl text-xs font-bold">
                    <Users size={16} />
                    <span>{analysisResult.speakers.length} Trovati</span>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {analysisResult && analysisResult.speakers.length > 0 ? (
                  analysisResult.speakers.map((speaker, idx) => (
                    <div key={idx} className="bento-card hover:border-[var(--color-primary)] transition-all group">
                      <div className="flex items-center gap-4">
                        <div className="w-12 h-12 bg-[var(--color-bg)] rounded-2xl flex items-center justify-center text-[var(--color-primary)] shadow-inner group-hover:bg-[var(--color-primary)] group-hover:text-white transition-colors">
                          <Users size={24} />
                        </div>
                        <div>
                          <p className="font-black text-lg leading-tight">{speaker}</p>
                          <p className="text-[10px] font-bold uppercase text-[var(--color-text-light)] tracking-widest mt-1">Speaker Estratto</p>
                        </div>
                      </div>
                      <div className="mt-6 pt-4 border-t border-[var(--color-border)] space-y-3 opacity-60">
                        <p className="text-xs leading-relaxed italic">Nessuna informazione biografica aggiuntiva disponibile dall&apos;estrazione rapida.</p>
                        <button className="text-[10px] font-black uppercase text-[var(--color-primary)] tracking-widest hover:underline transition-all">Modifica Profilo</button>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="col-span-3 bento-card h-64 flex flex-col items-center justify-center text-center space-y-4 opacity-30 border-dashed">
                    <Users size={48} />
                    <div>
                      <p className="font-bold uppercase tracking-widest text-xs">Nessun oratore identificato</p>
                      <p className="text-[10px] mt-1">Esegui l&apos;analisi di un documento per popolare questo elenco.</p>
                    </div>
                  </div>
                )}
              </div>
            </motion.div>
          )}
        </div>
      </main>
    </div>
  );
}

function NavItem({ icon, label, isActive, onClick }: { icon: React.ReactNode, label: string, isActive: boolean, onClick: () => void }) {
  return (
    <button 
      onClick={onClick}
      className={cn(
        "w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-300 group relative",
        isActive 
          ? "bg-[var(--color-primary)] text-white shadow-lg shadow-blue-500/20" 
          : "hover:bg-white/5 text-white/60 hover:text-white"
      )}
    >
      <span className={cn(isActive ? "text-white" : "opacity-40 group-hover:opacity-100")}>
        {icon}
      </span>
      <span className="text-xs font-black uppercase tracking-widest">{label}</span>
      {isActive && <motion.div layoutId="activeNav" className="absolute left-0 w-1 h-6 bg-[#38bdf8] rounded-r-full" />}
    </button>
  );
}

function Flashcards({ terms }: { terms: GlossaryTerm[] }) {
  const [index, setIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);

  if (terms.length === 0) {
    return (
      <div className="text-center italic opacity-40 space-y-4">
        <Brain size={48} className="mx-auto" />
        <p className="font-bold uppercase tracking-widest text-xs">Aggiungi termini per studiare</p>
      </div>
    );
  }

  const currentTerm = terms[index];

  return (
    <div className="w-full max-w-sm space-y-8">
      <div 
        className="relative w-full h-80 perspective-1000 cursor-pointer"
        onClick={() => setIsFlipped(!isFlipped)}
      >
        <motion.div 
          animate={{ rotateY: isFlipped ? 180 : 0 }}
          transition={{ type: 'spring', stiffness: 200, damping: 20 }}
          style={{ transformStyle: 'preserve-3d' }}
          className="w-full h-full relative"
        >
          {/* Front */}
          <div className="absolute inset-0 bg-white shadow-2xl rounded-[32px] flex flex-col items-center justify-center p-10 backface-hidden border border-[var(--color-border)]">
            <span className="text-[9px] font-black uppercase tracking-[0.3em] text-[var(--color-primary)] absolute top-10">Termine Originale</span>
            <h3 className="text-4xl font-black text-center tracking-tighter leading-tight break-words">{currentTerm.term}</h3>
            <div className="absolute bottom-10 flex flex-col items-center gap-1 opacity-20">
              <p className="text-[9px] font-black uppercase tracking-widest">Clicca per scoprire</p>
              <div className="w-1 h-1 bg-black rounded-full"></div>
            </div>
          </div>
          
          {/* Back */}
          <div 
            className="absolute inset-0 bg-[var(--color-sidebar)] text-white shadow-2xl rounded-[32px] flex flex-col items-center justify-center p-10 backface-hidden border border-white/5"
            style={{ transform: 'rotateY(180deg)' }}
          >
            <span className="text-[9px] font-black uppercase tracking-[0.3em] text-[#38bdf8] absolute top-10">Traduzione</span>
            <h3 className="text-4xl font-black text-center tracking-tighter leading-tight italic break-words">{currentTerm.translation}</h3>
            <div className="mt-10 text-center space-y-2 bg-white/5 p-4 rounded-xl backdrop-blur-sm max-w-[80%]">
              <p className="text-[8px] opacity-40 uppercase font-black tracking-widest">Esempio d&apos;uso</p>
              <p className="text-xs italic opacity-80 leading-relaxed line-clamp-4">{currentTerm.context}</p>
            </div>
          </div>
        </motion.div>
      </div>

      <div className="flex justify-between items-center px-6">
        <button 
          disabled={index === 0}
          onClick={(e) => { e.stopPropagation(); setIndex(index - 1); setIsFlipped(false); }}
          className="p-4 bg-white shadow-md rounded-2xl disabled:opacity-20 transition-all hover:shadow-lg active:scale-95 border border-[var(--color-border)] text-[var(--color-text)]"
        >
          <ChevronRight className="rotate-180" size={24} />
        </button>
        <span className="font-black text-xs tracking-[0.3em] opacity-30">
          {index + 1} / {terms.length}
        </span>
        <button 
          disabled={index === terms.length - 1}
          onClick={(e) => { e.stopPropagation(); setIndex(index + 1); setIsFlipped(false); }}
          className="p-4 bg-white shadow-md rounded-2xl disabled:opacity-20 transition-all hover:shadow-lg active:scale-95 border border-[var(--color-border)] text-[var(--color-text)]"
        >
          <ChevronRight size={24} />
        </button>
      </div>
    </div>
  );
}

