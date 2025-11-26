import React, { useState, useRef, useEffect } from 'react';
import { generateStoryStructure, generateSceneImage, generateSpeech } from './services/geminiService';
import { InputForm } from './components/InputForm';
import { BookViewer } from './components/BookViewer';
import { Story, StoryPage, GenerationStatus } from './types';
import { Loader2, AlertCircle, Book, Music, VolumeX, Volume2 } from 'lucide-react';

const App: React.FC = () => {
  const [status, setStatus] = useState<GenerationStatus>(GenerationStatus.IDLE);
  const [story, setStory] = useState<Story | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isMusicPlaying, setIsMusicPlaying] = useState(false);
  
  const audioRef = useRef<HTMLAudioElement | null>(null);

  // Background Music Toggle
  const toggleMusic = () => {
    if (!audioRef.current) return;
    if (isMusicPlaying) {
      audioRef.current.pause();
    } else {
      audioRef.current.volume = 0.2; // Softer volume
      audioRef.current.play().catch(e => console.log("Audio play failed:", e));
    }
    setIsMusicPlaying(!isMusicPlaying);
  };

  const handleGenerate = async (prompt: string) => {
    try {
      setError(null);
      setStatus(GenerationStatus.GENERATING_STORY);
      
      // Auto-start music on generation start if user hasn't interacted yet
      if (!isMusicPlaying && audioRef.current) {
          toggleMusic();
      }

      // Step 1: Generate Story Structure
      const structure = await generateStoryStructure(prompt);
      
      const initialStory: Story = {
        title: structure.title,
        pages: structure.pages.map(p => ({
          ...p,
          imageData: null,
          isLoadingImage: true,
          audioData: null,
          isGeneratingAudio: false
        }))
      };
      
      setStory(initialStory);
      setStatus(GenerationStatus.GENERATING_IMAGES);

      // Step 2: Generate Images (Parallel)
      const imagePromises = initialStory.pages.map(async (page, index) => {
        try {
          const base64Image = await generateSceneImage(page.imagePrompt);
          
          setStory(prev => {
             if (!prev) return null;
             const newPages = [...prev.pages];
             newPages[index] = { ...newPages[index], imageData: base64Image, isLoadingImage: false };
             return { ...prev, pages: newPages };
          });
        } catch (err) {
          console.error(`Failed to generate image for page ${index + 1}`, err);
           setStory(prev => {
             if (!prev) return null;
             const newPages = [...prev.pages];
             newPages[index] = { ...newPages[index], isLoadingImage: false }; // Stop loading
             return { ...prev, pages: newPages };
          });
        }
      });

      await Promise.all(imagePromises);
      setStatus(GenerationStatus.COMPLETE);

    } catch (e: any) {
      console.error(e);
      setError(e.message || "Something went wrong. Please try again.");
      setStatus(GenerationStatus.ERROR);
    }
  };

  const handleGenerateAudio = async (pageIndex: number) => {
    if (!story) return;

    // Set loading state
    setStory(prev => {
        if (!prev) return null;
        const newPages = [...prev.pages];
        newPages[pageIndex] = { ...newPages[pageIndex], isGeneratingAudio: true };
        return { ...prev, pages: newPages };
    });

    try {
        const audioBase64 = await generateSpeech(story.pages[pageIndex].text);
        
        setStory(prev => {
            if (!prev) return null;
            const newPages = [...prev.pages];
            newPages[pageIndex] = { ...newPages[pageIndex], audioData: audioBase64, isGeneratingAudio: false };
            return { ...prev, pages: newPages };
        });
    } catch (err) {
        console.error("Audio generation failed", err);
        setStory(prev => {
            if (!prev) return null;
            const newPages = [...prev.pages];
            newPages[pageIndex] = { ...newPages[pageIndex], isGeneratingAudio: false };
            return { ...prev, pages: newPages };
        });
    }
  };

  const handleReset = () => {
    setStory(null);
    setStatus(GenerationStatus.IDLE);
    setError(null);
  };

  return (
    <div className="min-h-screen bg-[#0a0c16] text-white relative overflow-hidden font-sans selection:bg-indigo-500/30">
      {/* Background Music */}
      <audio 
        ref={audioRef} 
        loop 
        src="https://cdn.pixabay.com/download/audio/2022/05/27/audio_1808fbf07a.mp3?filename=relaxing-mountains-rivers-108153.mp3" 
      />

      {/* Deep Royal Gradient Background */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_30%,_#1e233d_0%,_#0a0c16_80%)] z-0"></div>
      
      {/* Subtle floating lights */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <div className="absolute top-[20%] left-[20%] w-96 h-96 bg-indigo-600/10 rounded-full blur-3xl animate-[pulse_6s_infinite]"></div>
          <div className="absolute bottom-[20%] right-[20%] w-64 h-64 bg-amber-600/10 rounded-full blur-3xl animate-[pulse_8s_infinite_reverse]"></div>
      </div>

      {/* Music Control */}
      <div className="fixed top-6 right-6 z-50">
        <button 
            onClick={toggleMusic}
            className="bg-[#1e233d]/80 hover:bg-[#2a3055] backdrop-blur border border-indigo-300/20 text-indigo-100 p-3 rounded-full transition-all shadow-lg hover:shadow-indigo-500/20 group"
            title={isMusicPlaying ? "Mute Music" : "Play Music"}
        >
            {isMusicPlaying ? (
                <Volume2 size={24} className="group-hover:text-amber-200 transition-colors" />
            ) : (
                <VolumeX size={24} className="opacity-50" />
            )}
        </button>
      </div>

      <main className="relative z-10 w-full h-screen flex flex-col items-center justify-center">
        
        {/* Error Message */}
        {error && (
          <div className="absolute top-24 left-1/2 transform -translate-x-1/2 bg-red-900/90 border border-red-500/50 text-red-50 px-6 py-4 rounded-lg flex items-center gap-3 backdrop-blur-md animate-slideIn z-50 shadow-2xl">
            <AlertCircle size={20} />
            <span>{error}</span>
            <button onClick={() => setError(null)} className="ml-2 hover:text-white opacity-70 hover:opacity-100">✕</button>
          </div>
        )}

        {/* View Switching */}
        {!story && status !== GenerationStatus.GENERATING_STORY ? (
           <InputForm onGenerate={handleGenerate} isGenerating={false} />
        ) : null}

        {status === GenerationStatus.GENERATING_STORY && (
          <div className="flex flex-col items-center justify-center text-center p-12 bg-[#1e233d]/40 rounded-2xl backdrop-blur-md border border-indigo-500/20 shadow-2xl">
             <div className="relative mb-8">
               <div className="absolute inset-0 bg-indigo-500 blur-2xl opacity-30 rounded-full animate-pulse"></div>
               <Book size={64} className="text-indigo-200 animate-bounce relative z-10" />
             </div>
             <h3 className="text-3xl font-story text-indigo-100 mb-2">Weaving the Tapestry...</h3>
             <p className="text-indigo-300/70 font-story text-sm tracking-[0.2em] uppercase">Consulting the Archives</p>
          </div>
        )}

        {(status === GenerationStatus.GENERATING_IMAGES || status === GenerationStatus.COMPLETE) && story && (
           <BookViewer 
                story={story} 
                onReset={handleReset} 
                onGenerateAudio={handleGenerateAudio}
            />
        )}

        {status === GenerationStatus.GENERATING_IMAGES && (
           <div className="fixed bottom-8 right-8 bg-[#1e233d]/90 border border-indigo-400/30 pl-4 pr-6 py-3 rounded-full flex items-center gap-4 shadow-xl z-50 backdrop-blur">
              <div className="relative flex items-center justify-center w-8 h-8">
                  <div className="absolute inset-0 border-2 border-indigo-400 border-t-transparent rounded-full animate-spin"></div>
              </div>
              <div>
                <p className="text-xs font-bold text-indigo-100 font-story tracking-wider uppercase">Illustrating</p>
              </div>
           </div>
        )}
      </main>
    </div>
  );
};

export default App;