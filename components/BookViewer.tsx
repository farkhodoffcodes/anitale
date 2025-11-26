import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronLeft, ChevronRight, Book, Volume2, Loader2, Play, Pause, X } from 'lucide-react';
import { Story, StoryPage } from '../types';

interface BookViewerProps {
  story: Story;
  onReset: () => void;
  onGenerateAudio: (pageIndex: number) => Promise<void>;
}

export const BookViewer: React.FC<BookViewerProps> = ({ story, onReset, onGenerateAudio }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [currentPageIndex, setCurrentPageIndex] = useState(0);
  const [isFlipping, setIsFlipping] = useState(false);
  const [direction, setDirection] = useState(0); // 1 for next, -1 for prev
  const [isPlaying, setIsPlaying] = useState(false);
  
  const audioContextRef = useRef<AudioContext | null>(null);
  const audioSourceRef = useRef<AudioBufferSourceNode | null>(null);

  const getAudioContext = () => {
    if (!audioContextRef.current) {
        const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
        audioContextRef.current = new AudioContextClass();
    }
    if (audioContextRef.current.state === 'suspended') {
        audioContextRef.current.resume();
    }
    return audioContextRef.current;
  };

  // Realistic Paper Sound Effect
  const playFlipSound = () => {
    try {
        const ctx = getAudioContext();
        const t = ctx.currentTime;

        // Generate Pink Noise Buffer (Softer than white noise)
        const bufferSize = ctx.sampleRate * 0.6;
        const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
        const data = buffer.getChannelData(0);
        let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
        for (let i = 0; i < bufferSize; i++) {
            const white = Math.random() * 2 - 1;
            b0 = 0.99886 * b0 + white * 0.0555179;
            b1 = 0.99332 * b1 + white * 0.0750759;
            b2 = 0.96900 * b2 + white * 0.1538520;
            b3 = 0.86650 * b3 + white * 0.3104856;
            b4 = 0.55000 * b4 + white * 0.5329522;
            b5 = -0.7616 * b5 - white * 0.0168980;
            data[i] = b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362;
            data[i] *= 0.11; // Normalize roughly
            b6 = white * 0.115926;
        }

        // 1. The "Slide" (Paper friction)
        const slideSrc = ctx.createBufferSource();
        slideSrc.buffer = buffer;
        const slideFilter = ctx.createBiquadFilter();
        slideFilter.type = 'lowpass';
        slideFilter.frequency.setValueAtTime(600, t);
        slideFilter.frequency.exponentialRampToValueAtTime(100, t + 0.3);
        
        const slideGain = ctx.createGain();
        slideGain.gain.setValueAtTime(0, t);
        slideGain.gain.linearRampToValueAtTime(0.6, t + 0.05);
        slideGain.gain.exponentialRampToValueAtTime(0.01, t + 0.3);

        slideSrc.connect(slideFilter);
        slideFilter.connect(slideGain);
        slideGain.connect(ctx.destination);
        slideSrc.start(t);

        // 2. The "Crisp Turn" (Mid-High frequency snap)
        const snapSrc = ctx.createBufferSource();
        snapSrc.buffer = buffer;
        const snapFilter = ctx.createBiquadFilter();
        snapFilter.type = 'bandpass';
        snapFilter.frequency.setValueAtTime(1500, t + 0.05);
        snapFilter.Q.value = 0.7;
        
        const snapGain = ctx.createGain();
        snapGain.gain.setValueAtTime(0, t + 0.05);
        snapGain.gain.linearRampToValueAtTime(0.4, t + 0.1);
        snapGain.gain.exponentialRampToValueAtTime(0.01, t + 0.25);

        snapSrc.connect(snapFilter);
        snapFilter.connect(snapGain);
        snapGain.connect(ctx.destination);
        snapSrc.start(t + 0.05);

        // 3. The "Page Landing" (Low frequency thud)
        const thudOsc = ctx.createOscillator();
        thudOsc.type = 'sine';
        thudOsc.frequency.setValueAtTime(100, t + 0.3);
        thudOsc.frequency.exponentialRampToValueAtTime(40, t + 0.45);
        
        const thudGain = ctx.createGain();
        thudGain.gain.setValueAtTime(0, t + 0.3);
        thudGain.gain.linearRampToValueAtTime(0.2, t + 0.35);
        thudGain.gain.exponentialRampToValueAtTime(0.01, t + 0.5);

        thudOsc.connect(thudGain);
        thudGain.connect(ctx.destination);
        thudOsc.start(t + 0.3);

    } catch (e) {
        // Ignore audio errors
    }
  };

  const handleOpenBook = () => {
    playFlipSound();
    setIsOpen(true);
  };

  const flipPage = (newDirection: number) => {
    if (isFlipping) return;

    const nextIndex = currentPageIndex + newDirection;
    if (nextIndex >= 0 && nextIndex < story.pages.length) {
      playFlipSound();
      setIsFlipping(true);
      setDirection(newDirection);
      stopAudio();

      // Slightly longer delay for smoother visual sync
      setTimeout(() => {
        setCurrentPageIndex(nextIndex);
        setTimeout(() => {
          setIsFlipping(false);
        }, 600); 
      }, 300); // Wait for the page to be vertical (90deg)
    }
  };

  const stopAudio = () => {
    if (audioSourceRef.current) {
      audioSourceRef.current.stop();
      audioSourceRef.current = null;
    }
    setIsPlaying(false);
  };

  const playAudio = async () => {
    const page = story.pages[currentPageIndex];
    if (isPlaying) {
      stopAudio();
      return;
    }
    if (!page.audioData) {
        await onGenerateAudio(currentPageIndex);
        return; 
    }
    playAudioData(page.audioData);
  };

  const playAudioData = async (base64Data: string) => {
    try {
      const ctx = getAudioContext();
      const binaryString = atob(base64Data);
      const len = binaryString.length;
      const bytes = new Uint8Array(len);
      for (let i = 0; i < len; i++) {
        bytes[i] = binaryString.charCodeAt(i);
      }
      const audioBuffer = await ctx.decodeAudioData(bytes.buffer);
      if (audioSourceRef.current) audioSourceRef.current.stop();
      const source = ctx.createBufferSource();
      source.buffer = audioBuffer;
      source.connect(ctx.destination);
      source.onended = () => setIsPlaying(false);
      audioSourceRef.current = source;
      source.start();
      setIsPlaying(true);
    } catch (e) {
      console.error("Audio playback failed", e);
      setIsPlaying(false);
    }
  };

  const currentPage = story.pages[currentPageIndex];

  // Refined Paper Texture - Creamier and less dirty
  const paperTextureStyle = {
    backgroundColor: '#fffcf5', // Cream
    backgroundImage: `url("data:image/svg+xml,%3Csvg width='100' height='100' viewBox='0 0 100 100' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noise'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.5' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100' height='100' filter='url(%23noise)' opacity='0.08'/%3E%3C/svg%3E")`,
  };
  
  // Refined Shadows
  const leftPageShadow = "inset -15px 0 30px -10px rgba(0,0,0,0.15)";
  const rightPageShadow = "inset 15px 0 30px -10px rgba(0,0,0,0.15)";

  return (
    <div className="relative w-full h-full flex flex-col items-center justify-center p-0 md:p-4 overflow-hidden">
        
        {/* Top Controls */}
        <div className="absolute top-4 left-4 z-50">
            <button onClick={onReset} className="text-amber-100/70 hover:text-amber-100 hover:scale-105 transition-all flex items-center gap-2 bg-[#1a1625]/80 px-5 py-2 rounded-full backdrop-blur border border-amber-500/20 shadow-lg group">
                <X size={18} className="group-hover:rotate-90 transition-transform"/> <span className="font-story tracking-widest text-sm">CLOSE GRIMOIRE</span>
            </button>
        </div>

        {/* 3D Scene Container */}
        <div className="perspective-2000 relative w-[95vw] md:w-[90vw] max-w-7xl aspect-[1.5/1] md:aspect-[1.8/1] flex items-center justify-center transition-all duration-500">
            
            {/* The Book */}
            <motion.div 
                className="relative w-full h-full preserve-3d transition-transform duration-1000 ease-[cubic-bezier(0.25,0.1,0.25,1)]"
                animate={{ 
                    x: isOpen ? '0%' : '25%'
                }}
            >
                {!isOpen ? (
                    // CLOSED BOOK STATE (Royal Blue & Gold Design)
                    <div 
                        className="absolute inset-y-0 right-1/2 w-[48%] h-[96%] top-[2%] bg-[#1e213a] rounded-r-xl shadow-[20px_20px_60px_rgba(0,0,0,0.7)] cursor-pointer flex flex-col items-center justify-center p-8 border-l-8 border-[#111322] origin-left preserve-3d hover:-rotate-y-6 transition-transform duration-700"
                        onClick={handleOpenBook}
                    >
                        {/* Material Texture Overlay */}
                        <div className="absolute inset-0 opacity-40 mix-blend-overlay pointer-events-none bg-[url('https://www.transparenttextures.com/patterns/black-scales.png')]"></div>

                        {/* Gold Border Frame */}
                        <div className="absolute inset-6 border-[2px] border-[#c0a062] rounded-r-lg opacity-60 box-border pointer-events-none"></div>
                        <div className="absolute inset-8 border-[1px] border-[#c0a062] rounded-r-lg opacity-30 box-border pointer-events-none"></div>

                        {/* Ornate Corner Pieces */}
                        <div className="absolute top-6 right-6 w-24 h-24 border-t-4 border-r-4 border-[#c0a062] rounded-tr-3xl"></div>
                        <div className="absolute bottom-6 right-6 w-24 h-24 border-b-4 border-r-4 border-[#c0a062] rounded-br-3xl"></div>

                        <div className="z-10 text-center transform translate-z-20 relative">
                            {/* Central Gem */}
                            <div className="w-32 h-32 mx-auto mb-10 relative">
                                <div className="absolute inset-0 bg-[#0f111a] rotate-45 border-4 border-[#c0a062] shadow-inner"></div>
                                <div className="absolute inset-4 bg-gradient-to-br from-indigo-500 to-purple-900 rotate-45 border border-[#c0a062]/50 shadow-[inset_0_0_20px_rgba(0,0,0,0.8)] flex items-center justify-center overflow-hidden">
                                     <div className="w-full h-full bg-[url('https://www.transparenttextures.com/patterns/stardust.png')] opacity-50"></div>
                                     <div className="absolute top-[-50%] left-[-50%] w-[200%] h-[10px] bg-white opacity-20 rotate-45 animate-[pulse_3s_infinite]"></div>
                                </div>
                                <Book className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 text-[#c0a062] drop-shadow-lg" size={48} />
                            </div>

                            <h1 className="font-story text-5xl md:text-7xl text-[#e2d2b5] mb-4 drop-shadow-[0_4px_10px_rgba(0,0,0,1)] tracking-widest uppercase">
                                {story.title}
                            </h1>
                            <div className="w-20 h-1 bg-gradient-to-r from-transparent via-[#c0a062] to-transparent mx-auto opacity-70"></div>
                        </div>

                        {/* Spine visual */}
                        <div className="absolute left-[-20px] top-0 bottom-0 w-8 bg-[#151725] transform -translate-x-full rounded-l-md shadow-inner"></div>
                    </div>
                ) : (
                    // OPEN BOOK STATE
                    <div className="relative w-full h-full flex preserve-3d">
                         
                         {/* LEFT PAGE (Text) */}
                        <div 
                            className="relative w-1/2 h-full rounded-l-lg overflow-hidden origin-right z-10 flex flex-col border-r border-[#d4cfc3]"
                            style={{ 
                                ...paperTextureStyle,
                                boxShadow: `${leftPageShadow}, -2px 2px 5px rgba(0,0,0,0.1)` 
                            }}
                        >
                             <div className="relative z-10 p-10 md:p-16 flex flex-col h-full items-center text-center">
                                 {/* Ornamental Header */}
                                 <div className="mb-8 text-[#8b7e66]">
                                     <div className="flex items-center gap-4">
                                         <div className="h-px w-12 bg-[#8b7e66]"></div>
                                         <span className="font-story text-xs tracking-[0.3em] uppercase">Chapter {currentPage.pageNumber}</span>
                                         <div className="h-px w-12 bg-[#8b7e66]"></div>
                                     </div>
                                 </div>
                                 
                                 <motion.div
                                     key={`text-${currentPageIndex}`}
                                     initial={{ opacity: 0, y: 10 }}
                                     animate={{ opacity: 1, y: 0 }}
                                     transition={{ delay: 0.4, duration: 0.8 }}
                                     className="w-full my-auto"
                                 >
                                    <div className="font-body text-xl md:text-2xl lg:text-3xl leading-loose text-[#2a2622]">
                                        <span className="text-6xl md:text-7xl font-story text-[#1e213a] float-left mr-4 mt-[-8px] leading-[0.8]">
                                            {currentPage.text.charAt(0)}
                                        </span>
                                        {currentPage.text.slice(1)}
                                    </div>
                                 </motion.div>

                                 {/* Audio Button */}
                                 <div className="mt-auto pt-8">
                                     <button
                                        onClick={playAudio}
                                        disabled={currentPage.isGeneratingAudio}
                                        className={`flex items-center gap-3 px-6 py-3 rounded-full border transition-all duration-300 group ${
                                            isPlaying 
                                            ? 'border-indigo-400 bg-indigo-50 text-indigo-700' 
                                            : 'border-[#8b7e66]/30 hover:border-[#8b7e66] text-[#5c564b] hover:bg-[#8b7e66]/10'
                                        }`}
                                     >
                                         {currentPage.isGeneratingAudio ? (
                                             <Loader2 className="animate-spin" size={18} />
                                         ) : isPlaying ? (
                                             <Pause className="fill-current" size={18} />
                                         ) : (
                                             <Volume2 className="" size={18} />
                                         )}
                                         <span className="font-story font-bold text-sm tracking-wide uppercase">
                                            {isPlaying ? 'Pause' : 'Narrate'}
                                         </span>
                                     </button>
                                 </div>
                             </div>

                             {/* Page Number */}
                             <div className="absolute bottom-6 left-8 text-[#8b7e66]/50 font-story text-sm tracking-widest">
                                 {currentPageIndex * 2 + 1}
                             </div>
                        </div>

                        {/* RIGHT PAGE (Image) */}
                        <div 
                            className="relative w-1/2 h-full rounded-r-lg overflow-hidden origin-left z-10 border-l border-[#d4cfc3]"
                            style={{ 
                                ...paperTextureStyle,
                                boxShadow: `${rightPageShadow}, 2px 2px 5px rgba(0,0,0,0.1)` 
                            }}
                        >
                             <div className="relative h-full w-full p-8 md:p-12 flex items-center justify-center">
                                {/* Thin decorative frame */}
                                <div className="absolute inset-8 border border-[#1e213a]/10 pointer-events-none"></div>

                                <motion.div 
                                    key={`img-${currentPageIndex}`}
                                    initial={{ opacity: 0, scale: 0.95 }}
                                    animate={{ opacity: 1, scale: 1 }}
                                    transition={{ duration: 0.8, ease: "easeOut" }}
                                    className="relative w-full h-[85%] shadow-md overflow-hidden bg-[#e6e2d8]"
                                >
                                    {currentPage.imageData ? (
                                        <img 
                                            src={currentPage.imageData} 
                                            alt={currentPage.text}
                                            className="w-full h-full object-cover sepia-[0.15]"
                                        />
                                    ) : (
                                        <div className="w-full h-full flex flex-col items-center justify-center text-[#8b7e66]">
                                            <div className="w-16 h-16 border-2 border-[#8b7e66]/20 border-t-[#8b7e66] rounded-full animate-spin mb-4"></div>
                                            <span className="font-story text-sm tracking-widest uppercase opacity-70">Envisioning...</span>
                                        </div>
                                    )}
                                    
                                    {/* Paper Texture Overlay on Image */}
                                    <div className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/canvas-orange.png')] opacity-10 mix-blend-multiply pointer-events-none"></div>
                                    {/* Vignette */}
                                    <div className="absolute inset-0 shadow-[inset_0_0_50px_rgba(0,0,0,0.2)] pointer-events-none"></div>
                                </motion.div>
                             </div>

                             {/* Controls */}
                             <div className="absolute right-0 top-0 bottom-0 w-16 z-50 flex items-center justify-center group/nav">
                                <button
                                    onClick={() => flipPage(1)}
                                    disabled={currentPageIndex === story.pages.length - 1 || isFlipping}
                                    className={`w-10 h-10 rounded-full flex items-center justify-center transition-all 
                                        ${currentPageIndex === story.pages.length - 1 ? 'opacity-0' : 'opacity-0 group-hover/nav:opacity-100 bg-[#1e213a] text-[#c0a062] hover:scale-110 shadow-lg'}
                                    `}
                                >
                                    <ChevronRight size={20} />
                                </button>
                             </div>
                             
                             {/* Left Nav Area */}
                             <div className="absolute left-[-100%] top-0 bottom-0 w-16 z-50 flex items-center justify-center group/nav-left transform translate-x-full ml-[-4rem]">
                                <button
                                    onClick={() => flipPage(-1)}
                                    disabled={currentPageIndex === 0 || isFlipping}
                                    className={`w-10 h-10 rounded-full flex items-center justify-center transition-all
                                         ${currentPageIndex === 0 ? 'opacity-0' : 'opacity-0 group-hover/nav-left:opacity-100 bg-[#1e213a] text-[#c0a062] hover:scale-110 shadow-lg'}
                                    `}
                                >
                                    <ChevronLeft size={20} />
                                </button>
                             </div>

                             {/* Page Number */}
                             <div className="absolute bottom-6 right-8 text-[#8b7e66]/50 font-story text-sm tracking-widest">
                                 {currentPageIndex * 2 + 2}
                             </div>
                        </div>

                        {/* FLIPPING PAGE ANIMATION */}
                        <AnimatePresence>
                            {isFlipping && (
                                <motion.div
                                    initial={{ rotateY: direction > 0 ? 0 : -180 }}
                                    animate={{ rotateY: direction > 0 ? -180 : 0 }}
                                    exit={{ opacity: 0, transition: { duration: 0.05 } }} // Fast exit to avoid glitch
                                    transition={{ duration: 0.9, ease: [0.645, 0.045, 0.355, 1.000] }}
                                    style={{ transformStyle: 'preserve-3d', transformOrigin: 'left' }}
                                    className={`absolute top-0 right-0 w-1/2 h-full z-40 origin-left`}
                                >
                                    {/* Front (Moving - turns away from view) */}
                                    <div 
                                        className="absolute inset-0 backface-hidden rounded-r-lg border-l border-[#ccc] overflow-hidden"
                                        style={{ 
                                            ...paperTextureStyle,
                                        }}
                                    >
                                         {/* Dynamic Gradient Shadow simulates light changing as page lifts */}
                                         <motion.div 
                                            initial={{ opacity: 0 }}
                                            animate={{ opacity: 0.4 }}
                                            exit={{ opacity: 0 }}
                                            transition={{ duration: 0.45 }} // Peak at mid-flip
                                            className="absolute inset-0 bg-gradient-to-l from-black/20 to-transparent pointer-events-none"
                                         />
                                    </div>

                                    {/* Back (Moving - turns into view) */}
                                    <div 
                                        className="absolute inset-0 rotate-y-180 backface-hidden rounded-l-lg border-r border-[#ccc] overflow-hidden"
                                        style={{ 
                                            ...paperTextureStyle,
                                        }}
                                    >
                                        <motion.div 
                                            initial={{ opacity: 0.4 }}
                                            animate={{ opacity: 0 }}
                                            transition={{ duration: 0.45, delay: 0.45 }}
                                            className="absolute inset-0 bg-gradient-to-r from-black/20 to-transparent pointer-events-none"
                                        />
                                    </div>
                                </motion.div>
                            )}
                        </AnimatePresence>

                    </div>
                )}
            </motion.div>
        </div>
    </div>
  );
};
