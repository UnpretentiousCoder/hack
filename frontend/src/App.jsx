import React, { useState, useRef, useEffect } from 'react';
import { 
  CloudArrowUpIcon, 
  SpeakerWaveIcon, 
  DocumentTextIcon, 
  ArrowDownTrayIcon, 
  PlayIcon, 
  SparklesIcon,
  MicrophoneIcon,
  HandRaisedIcon,
  Bars3Icon,
  XMarkIcon,
  TrashIcon,
  AcademicCapIcon, 
  EyeSlashIcon,
  CheckCircleIcon,
  ArrowRightIcon, 
  HomeIcon        
} from '@heroicons/react/24/outline';

function App() {
  // --- STATE MANAGEMENT ---
  const [showLanding, setShowLanding] = useState(true);
  const [currentPage, setCurrentPage] = useState('text-to-audio');
  const [sidebarOpen, setSidebarOpen] = useState(true);
  
  // Text-to-Audio State
  const [status, setStatus] = useState("idle"); 
  const [audioUrl, setAudioUrl] = useState(null);
  const [errorMessage, setErrorMessage] = useState("");
  const [duplicateFileName, setDuplicateFileName] = useState("");
  const audioRef = useRef(null);
  
  // Visual Quiz State
  const [quizStatus, setQuizStatus] = useState("idle"); 
  const [quizData, setQuizData] = useState(null);
  const [showQuiz, setShowQuiz] = useState(false);

  // Blind Mode State
  const [blindModeStatus, setBlindModeStatus] = useState("idle");
  const [blindQuizResults, setBlindQuizResults] = useState(null);

  // History State
  const [uploadHistory, setUploadHistory] = useState([]);

  // --- [FIXED] HELPER FUNCTION ---
  // We added a timeout to ensure the browser audio engine doesn't get stuck
  const speakUI = (text) => {
    if ('speechSynthesis' in window) {
      // 1. Stop whatever is currently talking
      window.speechSynthesis.cancel(); 

      const utterance = new SpeechSynthesisUtterance(text);
      
      // 2. Small delay to ensure the 'cancel' finished processing before we speak again
      setTimeout(() => {
        window.speechSynthesis.speak(utterance);
      }, 50);
    }
  };

  // --- WELCOME MESSAGE EFFECT ---
  // This runs every time 'showLanding' changes to true
  useEffect(() => {
    if (showLanding) {
      // Delay slightly so the page appears before the voice starts
      const timer = setTimeout(() => {
        speakUI(
          "Hi there! Want to learn with sound and voice guidance? Double-tap anywhere to jump to Audio mode. Happy exploring visually? Just keep going to the Visual Learning section."
        );
      }, 800);

      // Cleanup: Stop speaking if the user leaves the page quickly
      return () => {
        clearTimeout(timer);
        window.speechSynthesis.cancel(); 
      };
    }
  }, [showLanding]);

  // --- HANDLERS ---

  const enterVisualMode = () => {
    setShowLanding(false);
    setCurrentPage('text-to-audio'); 
  };

  const enterAudioMode = () => {
    setShowLanding(false);
    setCurrentPage('blind-mode'); 
    speakUI("Welcome to Audio Mode. You are now on the Blind Mode Quiz page.");
  };

  const goHome = () => {
    setShowLanding(true);
    setBlindModeStatus("idle");
    setBlindQuizResults(null);
    // Note: The useEffect above will trigger automatically when showLanding becomes true
  };

  // File Upload Handler
  const handleFileUpload = async (file) => {
    if (!file || file.type !== "application/pdf") {
      alert("Please upload a valid PDF file.");
      return;
    }

    const isDuplicate = uploadHistory.some(item => item.fileName === file.name);
    if (isDuplicate) {
      setStatus("duplicate");
      setDuplicateFileName(file.name);
      setTimeout(() => {
        setStatus("idle");
        setDuplicateFileName("");
      }, 5000);
      return;
    }

    setStatus("uploading");
    setErrorMessage("");
    setAudioUrl(null);
    setQuizData(null); 
    setShowQuiz(false);

    const formData = new FormData();
    formData.append('file', file);

    try {
      setStatus("processing"); 
      const response = await fetch('http://localhost:8000/api/process-notes', {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) throw new Error("Processing failed.");

      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      setAudioUrl(url);
      setStatus("success");
      
      const pdfUrl = URL.createObjectURL(file);
      
      const newEntry = {
        id: Date.now(),
        fileName: file.name,
        uploadDate: new Date().toLocaleString(),
        audioUrl: url,
        pdfUrl: pdfUrl,
        size: (file.size / 1024).toFixed(2) + ' KB'
      };
      setUploadHistory(prev => [newEntry, ...prev]);
      
      setTimeout(() => {
        if (audioRef.current) audioRef.current.play().catch(e => console.log(e));
      }, 500);

      setTimeout(() => setStatus("idle"), 3000);

    } catch (error) {
      console.error(error);
      setStatus("error");
      setErrorMessage(error.message);
    }
  };

  const handleGenerateQuiz = async () => {
    setQuizStatus("loading");
    try {
      const res = await fetch('http://localhost:8000/api/generate-quiz');
      if (!res.ok) throw new Error("Failed to generate quiz");
      
      const data = await res.json();
      setQuizData(data);
      setQuizStatus("success");
      setShowQuiz(true);
    } catch (e) {
      console.error(e);
      setQuizStatus("error");
      alert("Could not generate quiz. Make sure you uploaded a PDF first!");
    }
  };

  const handleStartBlindMode = async () => {
    setBlindModeStatus("running");
    setBlindQuizResults(null); 
    
    speakUI("Starting Voice Quiz. Please listen to your speakers.");

    try {
      const res = await fetch('http://localhost:8000/api/start-blind-quiz', {
        method: 'POST'
      });
      
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.detail || "Failed to start");
      }

      const data = await res.json();
      setBlindQuizResults(data);
      setBlindModeStatus("success");
      speakUI("Quiz finished. Your results are on the screen.");

    } catch (e) {
      console.error(e);
      setBlindModeStatus("error");
      speakUI("An error occurred. Please check your connection.");
    }
  };

  const deleteHistoryItem = (id) => {
    setUploadHistory(prev => prev.filter(item => item.id !== id));
  };

  const navItems = [
    { id: 'text-to-audio', label: 'Visual Learning', icon: SpeakerWaveIcon, description: 'Read & Listen' },
    { id: 'blind-mode', label: 'Audio Learning', icon: EyeSlashIcon, description: 'Voice-only Quiz' }, 
    { id: 'audio-to-text', label: 'Transcribe', icon: MicrophoneIcon, description: 'Audio to Text' },
    { id: 'sign-language', label: 'Sign Language', icon: HandRaisedIcon, description: 'Interpreter' },
  ];

  // =========================================================================
  // VIEW 1: LANDING PAGE (WELCOME SCREEN)
  // =========================================================================
  if (showLanding) {
    return (
      <div 
        // Double-Click Anywhere Handler
        onDoubleClick={enterAudioMode}
        className="min-h-screen bg-slate-900 relative overflow-hidden flex items-center justify-center p-6 cursor-pointer select-none"
        title="Double-click anywhere to start Audio Mode"
      >
        {/* Animated Background */}
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
           <div className="absolute top-0 left-0 w-full h-full bg-[url('https://grainy-gradients.vercel.app/noise.svg')] opacity-20"></div>
           <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-purple-600/30 rounded-full blur-[100px] animate-pulse"></div>
           <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-emerald-600/30 rounded-full blur-[100px] animate-pulse delay-1000"></div>
        </div>

        <div className="relative z-10 max-w-6xl w-full">
           <div className="text-center mb-16 animate-in fade-in slide-in-from-bottom-10 duration-1000">
              
              {/* Main Title */}
              <h1 className="text-7xl md:text-8xl font-black text-white mb-6 tracking-tight">
                Audio<span className="text-transparent bg-clip-text bg-gradient-to-r from-purple-400 to-emerald-400">Scholar</span>
              </h1>
              <p className="text-xl text-slate-300 max-w-2xl mx-auto leading-relaxed">
                An inclusive learning platform designed for everyone.
              </p>
              
              {/* Instructions Text */}
              <div className="mt-6 text-sm font-mono text-purple-200 bg-white/5 inline-block px-4 py-2 rounded-lg border border-white/10">
                 💡 Tip: Double-tap anywhere for Audio Mode
              </div>
           </div>

           <div className="grid md:grid-cols-2 gap-8 max-w-4xl mx-auto">
              {/* VISUAL CARD */}
              <button 
                onClick={(e) => { e.stopPropagation(); enterVisualMode(); }}
                className="group relative h-80 bg-gradient-to-br from-purple-900/50 to-slate-900/50 hover:from-purple-800/80 hover:to-slate-900/80 backdrop-blur-xl border border-white/10 rounded-3xl p-8 text-left transition-all hover:-translate-y-2 hover:shadow-2xl hover:shadow-purple-500/20 flex flex-col justify-between overflow-hidden"
              >
                 <div className="absolute top-0 right-0 p-32 bg-purple-500/10 blur-3xl rounded-full group-hover:bg-purple-500/20 transition-all"></div>
                 
                 <div className="w-16 h-16 bg-purple-500/20 rounded-2xl flex items-center justify-center border border-purple-500/30 mb-6 group-hover:scale-110 transition-transform">
                    <DocumentTextIcon className="w-8 h-8 text-purple-300" />
                 </div>
                 
                 <div>
                    <h2 className="text-3xl font-bold text-white mb-2">Visual Learning</h2>
                    <p className="text-purple-200">Convert PDFs to Audio, read summaries, and take visual quizzes.</p>
                 </div>
                 
                 <div className="flex items-center gap-2 text-white font-bold mt-6 group-hover:gap-4 transition-all">
                    Enter Portal <ArrowRightIcon className="w-5 h-5" />
                 </div>
              </button>

              {/* AUDIO CARD */}
              <button 
                onClick={(e) => { e.stopPropagation(); enterAudioMode(); }}
                className="group relative h-80 bg-gradient-to-br from-emerald-900/50 to-slate-900/50 hover:from-emerald-800/80 hover:to-slate-900/80 backdrop-blur-xl border border-white/10 rounded-3xl p-8 text-left transition-all hover:-translate-y-2 hover:shadow-2xl hover:shadow-emerald-500/20 flex flex-col justify-between overflow-hidden"
              >
                 <div className="absolute top-0 right-0 p-32 bg-emerald-500/10 blur-3xl rounded-full group-hover:bg-emerald-500/20 transition-all"></div>
                 
                 <div className="w-16 h-16 bg-emerald-500/20 rounded-2xl flex items-center justify-center border border-emerald-500/30 mb-6 group-hover:scale-110 transition-transform">
                    <EyeSlashIcon className="w-8 h-8 text-emerald-300" />
                 </div>
                 
                 <div>
                    <h2 className="text-3xl font-bold text-white mb-2">Audio Learning</h2>
                    <p className="text-emerald-200">Fully accessible Blind Mode. Voice-controlled quizzes and navigation.</p>
                 </div>
                 
                 <div className="flex items-center gap-2 text-white font-bold mt-6 group-hover:gap-4 transition-all">
                    Enter Portal <ArrowRightIcon className="w-5 h-5" />
                 </div>
              </button>
           </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // VIEW 2: MAIN DASHBOARD
  // =========================================================================
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900 relative overflow-hidden">
      {/* Background Effects */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-purple-500/20 rounded-full blur-3xl animate-pulse"></div>
        <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-blue-500/20 rounded-full blur-3xl animate-pulse delay-700"></div>
      </div>

      <div className="relative z-10 flex min-h-screen">
        
        {/* SIDEBAR */}
        <aside 
          className={`${sidebarOpen ? 'w-72' : 'w-0'} transition-all duration-300 bg-white/10 backdrop-blur-xl border-r border-white/20 flex-shrink-0 overflow-hidden flex flex-col`}
        >
          <div className="p-6 h-full flex flex-col">
            <div className="mb-8">
              <h2 className="text-2xl font-black text-white flex items-center gap-2">
                <SparklesIcon className="w-7 h-7 text-purple-300" />
                AudioScholar
              </h2>
              <p className="text-xs text-slate-400 mt-1">Accessibility Suite</p>
            </div>

            <nav className="flex-1">
              <ul className="space-y-2">
                {/* Home Button */}
                <li>
                  <button onClick={goHome} className="w-full text-left p-4 rounded-xl text-slate-300 hover:bg-white/10 hover:text-white transition-all flex items-center gap-3">
                     <HomeIcon className="w-6 h-6 text-slate-400" />
                     <div className="font-semibold">Back to Home</div>
                  </button>
                </li>
                
                <div className="my-2 border-t border-white/10"></div>

                {navItems.map((item) => {
                  const Icon = item.icon;
                  const isActive = currentPage === item.id;
                  return (
                    <li key={item.id}>
                      <button
                        onClick={() => setCurrentPage(item.id)}
                        className={`w-full text-left p-4 rounded-xl transition-all group ${
                          isActive 
                            ? 'bg-white/20 text-white shadow-lg' 
                            : 'text-slate-300 hover:bg-white/10 hover:text-white'
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <Icon className={`w-6 h-6 ${isActive ? 'text-purple-300' : 'text-slate-400 group-hover:text-purple-300'}`} />
                          <div className="flex-1">
                            <div className="font-semibold">{item.label}</div>
                            <div className="text-xs opacity-70">{item.description}</div>
                          </div>
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </nav>
            
            <div className="mt-auto pt-6 border-t border-white/10">
              <div className="flex items-center gap-2 text-xs text-slate-400">
                <div className="w-2 h-2 bg-green-400 rounded-full animate-pulse"></div>
                <span>System Online</span>
              </div>
            </div>
          </div>
        </aside>

        {/* MAIN CONTENT AREA */}
        <main className="flex-1 overflow-auto">
          <button
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="fixed top-6 left-6 z-50 lg:hidden bg-white/10 backdrop-blur-xl p-3 rounded-xl border border-white/20 text-white hover:bg-white/20 transition-all"
          >
            {sidebarOpen ? <XMarkIcon className="w-6 h-6" /> : <Bars3Icon className="w-6 h-6" />}
          </button>

          <div className="p-6 lg:p-12">
            
            {/* PAGE 1: TEXT TO AUDIO (Visual Learning) */}
            {currentPage === 'text-to-audio' && (
              <div className="max-w-5xl mx-auto animate-in fade-in zoom-in duration-500">
                <div className="text-center mb-12 space-y-4">
                  <div className="inline-flex items-center gap-2 bg-white/10 backdrop-blur-sm px-4 py-2 rounded-full border border-white/20 mb-4">
                    <SpeakerWaveIcon className="w-4 h-4 text-purple-300" />
                    <span className="text-sm text-purple-200 font-medium">Visual Learning Mode</span>
                  </div>
                  <h1 className="text-5xl lg:text-6xl font-black tracking-tight mb-3 bg-clip-text text-transparent bg-gradient-to-r from-white via-purple-200 to-white">
                    PDF to Podcast
                  </h1>
                </div>

                <div className="grid lg:grid-cols-1 gap-8 mb-8">
                  <div className="bg-white/95 backdrop-blur-xl rounded-3xl shadow-2xl p-10 border border-white/20">
                    
                    {/* UPLOAD ZONE */}
                    <div 
                      className={`relative border-3 border-dashed rounded-2xl h-72 flex flex-col items-center justify-center text-center cursor-pointer transition-all duration-500 group overflow-hidden
                        ${status === "processing" ? "border-purple-400 bg-gradient-to-br from-purple-50 to-blue-50 scale-[1.02]" : 
                          status === "error" ? "border-red-400 bg-red-50 shake" :
                          status === "duplicate" ? "border-yellow-400 bg-yellow-50 shake" :
                          status === "success" ? "border-green-400 bg-gradient-to-br from-green-50 to-emerald-50" :
                          "border-slate-300 hover:border-purple-400 hover:bg-gradient-to-br hover:from-purple-50 hover:to-blue-50 hover:scale-[1.02] hover:shadow-lg"}`}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={(e) => {
                        e.preventDefault();
                        handleFileUpload(e.dataTransfer.files[0]);
                      }}
                    >
                      <label className="cursor-pointer w-full h-full flex flex-col items-center justify-center z-10 p-8 relative">
                        {status === "idle" && (
                          <div className="space-y-4">
                            <CloudArrowUpIcon className="h-24 w-24 text-purple-400 mx-auto group-hover:text-purple-600 transition-all group-hover:scale-110" />
                            <div>
                              <span className="text-2xl font-bold text-slate-700 group-hover:text-purple-700 block transition-colors">Drop your PDF here</span>
                              <span className="text-sm text-slate-500 mt-2 block">or click to browse files</span>
                            </div>
                          </div>
                        )}
                        {status === "processing" && (
                          <div className="flex flex-col items-center gap-6">
                            <div className="w-16 h-16 border-4 border-purple-600 border-t-transparent rounded-full animate-spin"></div>
                            <div className="text-center">
                              <span className="text-xl text-purple-900 font-bold block mb-1">AI is working its magic</span>
                              <span className="text-sm text-purple-600">Reading, processing, and converting to audio...</span>
                            </div>
                          </div>
                        )}
                        {status === "success" && (
                          <div className="animate-in fade-in zoom-in duration-500">
                             <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
                              <SpeakerWaveIcon className="h-10 w-10 text-green-600" />
                            </div>
                            <span className="text-xl text-green-900 font-bold block">Audio Ready!</span>
                          </div>
                        )}
                        <input type="file" className="hidden" accept=".pdf" onChange={(e) => handleFileUpload(e.target.files[0])} disabled={status === "processing"} />
                      </label>
                    </div>

                    {/* AUDIO PLAYER */}
                    {audioUrl && (
                      <div className="mt-8 bg-gradient-to-br from-green-50 via-emerald-50 to-teal-50 rounded-2xl p-8 border-2 border-green-200 animate-in fade-in slide-in-from-bottom-6 duration-700 shadow-lg">
                        <div className="flex items-center gap-3 mb-6">
                          <div className="w-12 h-12 bg-green-500 rounded-xl flex items-center justify-center"><PlayIcon className="w-6 h-6 text-white" /></div>
                          <div><h3 className="text-green-900 font-bold text-xl">Now Playing</h3><p className="text-green-700 text-sm">Listen or create a quiz from this file</p></div>
                        </div>
                        <audio ref={audioRef} controls src={audioUrl} className="w-full mb-5 rounded-lg shadow-md accent-green-600" />
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <a href={audioUrl} download="lecture_audio.mp3" className="flex items-center justify-center gap-3 bg-white text-green-700 font-bold py-4 px-6 rounded-xl shadow-md hover:bg-green-50 transition-all border border-green-200">
                            <ArrowDownTrayIcon className="h-5 w-5" /> Download MP3
                          </a>
                          <button onClick={handleGenerateQuiz} disabled={quizStatus === 'loading'} className="flex items-center justify-center gap-3 bg-gradient-to-r from-purple-600 to-indigo-600 text-white font-bold py-4 px-6 rounded-xl shadow-md hover:shadow-lg transition-all active:scale-95 disabled:opacity-70 disabled:cursor-not-allowed">
                            {quizStatus === 'loading' ? <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div> : <AcademicCapIcon className="h-5 w-5" />}
                            {quizStatus === 'loading' ? "Generating..." : "Generate Quiz & Summary"}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* VISUAL QUIZ */}
                {showQuiz && quizData && (
                  <div className="animate-in fade-in slide-in-from-bottom-10 duration-700 mb-12">
                    <div className="bg-white/95 backdrop-blur-xl rounded-3xl shadow-2xl overflow-hidden border border-purple-200">
                      <div className="bg-gradient-to-r from-indigo-600 to-purple-600 p-8 text-white">
                        <h2 className="text-3xl font-bold flex items-center gap-3"><SparklesIcon className="w-8 h-8 text-yellow-300" /> Lecture Summary</h2>
                        <p className="text-purple-100 mt-2">Key takeaways generated by AI</p>
                      </div>
                      <div className="p-8 border-b border-slate-100">
                        <div className="prose prose-lg text-slate-700 leading-relaxed bg-indigo-50 p-6 rounded-2xl border border-indigo-100">{quizData.summary}</div>
                      </div>
                      <div className="p-8 bg-slate-50">
                        <h3 className="text-2xl font-bold text-slate-800 mb-6 flex items-center gap-2"><AcademicCapIcon className="w-7 h-7 text-indigo-600" /> Knowledge Check</h3>
                        <div className="space-y-6">
                          {quizData.quiz.map((q, idx) => (
                            <div key={idx} className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
                              <p className="font-bold text-lg text-slate-800 mb-4"><span className="text-indigo-600 mr-2">{idx + 1}.</span>{q.question}</p>
                              <div className="grid grid-cols-1 gap-3">
                                {q.options.map((opt, i) => (
                                  <button key={i} onClick={(e) => {
                                      const isCorrect = opt === q.answer;
                                      const btn = e.currentTarget;
                                      btn.parentElement.childNodes.forEach(child => child.classList.remove('ring-2', 'ring-green-500', 'bg-green-50', 'ring-red-500', 'bg-red-50'));
                                      if(isCorrect) { btn.classList.add('ring-2', 'ring-green-500', 'bg-green-50'); } 
                                      else { btn.classList.add('ring-2', 'ring-red-500', 'bg-red-50'); }
                                    }}
                                    className="text-left p-4 rounded-xl border border-slate-200 hover:bg-indigo-50 hover:border-indigo-300 transition-all flex items-center justify-between group"
                                  >
                                    <span className="font-medium text-slate-600 group-hover:text-indigo-900">{opt}</span>
                                  </button>
                                ))}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* PAGE 2: BLIND MODE (Audio Learning) */}
            {currentPage === 'blind-mode' && (
               <div className="max-w-4xl mx-auto text-center py-10 animate-in fade-in zoom-in duration-500">
                 <div className="inline-flex items-center gap-2 bg-white/10 backdrop-blur-sm px-4 py-2 rounded-full border border-white/20 mb-8">
                    <EyeSlashIcon className="w-4 h-4 text-emerald-300" />
                    <span className="text-sm text-emerald-200 font-medium">Audio Learning Mode</span>
                  </div>
                  
                  <h1 className="text-5xl font-black text-white mb-6">Blind Mode Quiz</h1>
                  <p className="text-xl text-slate-300 mb-12 max-w-2xl mx-auto">
                    Interact with your study material using only your voice. 
                    The AI will read questions aloud and listen for your answers.
                  </p>

                  {/* Start Card */}
                  <div className="bg-white/95 backdrop-blur-xl rounded-3xl p-12 shadow-2xl border border-white/20">
                     <div className="mb-8">
                        <div className={`w-32 h-32 rounded-full flex items-center justify-center mx-auto mb-6 transition-all duration-500 ${blindModeStatus === 'running' ? 'bg-emerald-100 animate-pulse ring-4 ring-emerald-300' : 'bg-slate-100'}`}>
                           {blindModeStatus === 'running' ? (
                             <SpeakerWaveIcon className="w-16 h-16 text-emerald-600" />
                           ) : (
                             <MicrophoneIcon className="w-16 h-16 text-slate-400" />
                           )}
                        </div>
                        <h3 className="text-2xl font-bold text-slate-800">
                          {blindModeStatus === 'running' ? "Quiz is Running..." : "Ready to Start"}
                        </h3>
                        <p className="text-slate-500 mt-2">
                          {blindModeStatus === 'running' 
                            ? "Listen to your computer speakers and speak clearly." 
                            : "Make sure you have uploaded a PDF in the 'Visual Learning' tab first."}
                        </p>
                     </div>

                     <button 
                       onClick={handleStartBlindMode}
                       disabled={blindModeStatus === 'running'}
                       className={`w-full max-w-md mx-auto py-5 px-8 rounded-2xl text-xl font-bold text-white transition-all shadow-xl hover:scale-105 active:scale-95
                         ${blindModeStatus === 'running' 
                           ? 'bg-slate-400 cursor-not-allowed' 
                           : 'bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 shadow-emerald-500/20'}`}
                     >
                       {blindModeStatus === 'running' ? "Quiz in Progress" : "Start Voice Quiz"}
                     </button>
                  </div>

                  {/* Results Card */}
                  {blindQuizResults && (
                    <div className="mt-12 animate-in fade-in slide-in-from-bottom-10 duration-1000 text-left">
                        <div className="bg-white/95 backdrop-blur-xl rounded-3xl overflow-hidden shadow-2xl border border-emerald-200">
                          <div className="bg-gradient-to-r from-emerald-600 to-teal-600 p-8 text-center text-white">
                              <h2 className="text-3xl font-black mb-2 flex items-center justify-center gap-3">
                                <AcademicCapIcon className="w-8 h-8 text-emerald-200"/> 
                                Quiz Results
                              </h2>
                              <div className="text-6xl font-black tracking-tighter my-4 bg-white/10 inline-block px-8 py-2 rounded-2xl border border-white/20">
                                {blindQuizResults.score} / {blindQuizResults.total}
                              </div>
                              <p className="text-emerald-100 text-lg font-medium">Great effort! Here is the breakdown:</p>
                          </div>

                          <div className="p-8 bg-slate-50 space-y-6">
                              {blindQuizResults.questions.map((q, idx) => (
                                <div key={idx} className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
                                    <div className="flex gap-4">
                                      <div className="flex-shrink-0 w-8 h-8 bg-emerald-100 text-emerald-700 rounded-full flex items-center justify-center font-bold">
                                          {idx + 1}
                                      </div>
                                      <div className="flex-1">
                                          <h4 className="text-lg font-bold text-slate-800 mb-4">{q.q}</h4>
                                          <div className="grid gap-2">
                                            {q.options.map((opt, i) => {
                                                const letters = ["A", "B", "C", "D"];
                                                const letter = letters[i];
                                                const isCorrect = letter === q.correct;
                                                return (
                                                  <div key={i} className={`p-3 rounded-xl border flex items-center gap-3 transition-colors
                                                      ${isCorrect 
                                                        ? 'bg-emerald-50 border-emerald-200 text-emerald-900 font-bold shadow-sm' 
                                                        : 'bg-white border-slate-100 text-slate-500'
                                                      }`}>
                                                      <span className={`w-8 h-8 rounded-lg flex items-center justify-center text-sm font-bold border
                                                        ${isCorrect ? 'bg-emerald-500 text-white border-emerald-500' : 'bg-slate-50 border-slate-200 text-slate-400'}`}>
                                                        {letter}
                                                      </span>
                                                      <span className="flex-1">{opt}</span>
                                                      {isCorrect && <CheckCircleIcon className="w-6 h-6 text-emerald-500 ml-auto" />}
                                                  </div>
                                                )
                                            })}
                                          </div>
                                      </div>
                                    </div>
                                </div>
                              ))}
                          </div>
                        </div>
                    </div>
                  )}
               </div>
            )}

            {/* PLACEHOLDERS */}
            {currentPage === 'audio-to-text' && (
              <div className="max-w-4xl mx-auto text-center py-20">
                <MicrophoneIcon className="w-24 h-24 text-blue-400 mx-auto mb-6 opacity-50" />
                <h1 className="text-4xl font-bold text-white mb-4">Coming Soon</h1>
                <p className="text-blue-200">Audio transcription is under development.</p>
              </div>
            )}

            {currentPage === 'sign-language' && (
              <div className="max-w-4xl mx-auto text-center py-20">
                 <HandRaisedIcon className="w-24 h-24 text-orange-400 mx-auto mb-6 opacity-50" />
                 <h1 className="text-4xl font-bold text-white mb-4">Coming Soon</h1>
                 <p className="text-orange-200">Sign language interpretation is under development.</p>
              </div>
            )}

          </div>
        </main>
      </div>

      <style jsx>{`
        @keyframes shake {
          0%, 100% { transform: translateX(0); }
          25% { transform: translateX(-10px); }
          75% { transform: translateX(10px); }
        }
        .shake {
          animation: shake 0.5s ease-in-out;
        }
      `}</style>
    </div>
  );
}

export default App;