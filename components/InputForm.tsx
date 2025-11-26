import React, { useState } from 'react';
import { Sparkles } from 'lucide-react';

interface InputFormProps {
  onGenerate: (prompt: string) => void;
  isGenerating: boolean;
}

export const InputForm: React.FC<InputFormProps> = ({ onGenerate, isGenerating }) => {
  const [prompt, setPrompt] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (prompt.trim() && !isGenerating) {
      onGenerate(prompt);
    }
  };

  return (
    <div className="w-full max-w-2xl mx-auto p-8 md:p-12 relative group">
      {/* Decorative background glow */}
      <div className="absolute inset-0 bg-gradient-to-tr from-indigo-500/10 via-purple-500/5 to-amber-500/5 blur-3xl rounded-full opacity-60 group-hover:opacity-80 transition-opacity duration-1000"></div>
      
      <div className="relative z-10 text-center mb-16">
        <h1 className="font-story text-7xl md:text-8xl text-transparent bg-clip-text bg-gradient-to-b from-indigo-100 to-indigo-300 mb-6 drop-shadow-[0_0_25px_rgba(99,102,241,0.3)] tracking-tight">
          AniTale
        </h1>
        <div className="flex items-center justify-center gap-4 opacity-70">
            <div className="h-px w-12 bg-gradient-to-r from-transparent to-amber-200/50"></div>
            <p className="text-indigo-200 text-lg font-story tracking-[0.15em] uppercase">
            The AI Grimoire
            </p>
            <div className="h-px w-12 bg-gradient-to-l from-transparent to-amber-200/50"></div>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="relative z-10">
        <div className="relative group/input">
          <div className="absolute -inset-0.5 bg-gradient-to-r from-indigo-500 to-amber-600 rounded-lg blur opacity-30 group-hover/input:opacity-70 transition duration-500"></div>
          <div className="relative flex items-center bg-[#151725] rounded-lg border border-indigo-500/20 p-1">
            <input
              type="text"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="What legend shall we weave today?"
              className="w-full bg-transparent text-indigo-50 placeholder-indigo-400/30 px-6 py-5 focus:outline-none text-xl font-body italic"
              disabled={isGenerating}
            />
            <button
              type="submit"
              disabled={!prompt.trim() || isGenerating}
              className={`mr-1 px-8 py-4 rounded-md font-story font-bold tracking-widest text-sm flex items-center gap-2 transition-all transform ${
                !prompt.trim() || isGenerating
                  ? 'bg-[#1e233d] text-indigo-400/30 cursor-not-allowed'
                  : 'bg-gradient-to-r from-indigo-600 to-indigo-500 text-white hover:shadow-[0_0_20px_rgba(99,102,241,0.4)] hover:scale-[1.02] active:scale-[0.98]'
              }`}
            >
              {isGenerating ? (
                <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              ) : (
                <>
                  <Sparkles size={16} />
                  <span>INSCRIBE</span>
                </>
              )}
            </button>
          </div>
        </div>
      </form>
      
      <div className="mt-12 flex flex-wrap justify-center gap-4 text-sm text-indigo-300/40 font-story tracking-wide">
        <button onClick={() => setPrompt("A clockwork girl in a city of steam")} className="hover:text-amber-200 transition-colors hover:underline decoration-amber-500/30 underline-offset-4">Clockwork Steam City</button>
        <span>✦</span>
        <button onClick={() => setPrompt("The last dragon keeper in a sky temple")} className="hover:text-amber-200 transition-colors hover:underline decoration-amber-500/30 underline-offset-4">Sky Temple Dragon</button>
        <span>✦</span>
        <button onClick={() => setPrompt("Samurai defending a cherry blossom shrine")} className="hover:text-amber-200 transition-colors hover:underline decoration-amber-500/30 underline-offset-4">Sakura Samurai</button>
      </div>
    </div>
  );
};