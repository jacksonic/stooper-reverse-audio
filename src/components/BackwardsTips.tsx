import React, { useState } from 'react';
import { HelpCircle, ChevronDown, ChevronUp, Sparkles, Wand2 } from 'lucide-react';

interface BackwardsTipsProps {
  onSuggestChallenge?: (phrase: string) => void;
}

export const BackwardsTips: React.FC<BackwardsTipsProps> = ({ onSuggestChallenge }) => {
  const [isOpen, setIsOpen] = useState(false);

  const funPhrases = [
    { forward: 'Hello', sayBackwards: 'ol-leH' },
    { forward: 'Good Morning', sayBackwards: 'gnin-rom dooG' },
    { forward: 'Superstar', sayBackwards: 'rats-repuS' },
    { forward: 'I love you', sayBackwards: 'ooy vol I' },
    { forward: 'Magic Wand', sayBackwards: 'dnaw cig-aM' },
    { forward: 'Racecar', sayBackwards: 'racecar (palindrome!)' },
  ];

  return (
    <div className="w-full bg-neutral-900 border border-neutral-800 rounded-2xl p-5 shadow-lg">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="w-full flex items-center justify-between text-left cursor-pointer focus:outline-none"
      >
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400">
            <Wand2 className="w-4 h-4" />
          </div>
          <div>
            <h4 className="text-sm font-semibold text-neutral-100 flex items-center gap-1.5">
              The Backwards Speech Game & Tips
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 font-normal">
                Fun Experiment
              </span>
            </h4>
            <p className="text-xs text-neutral-400">
              Can you speak backwards so your reversed audio sounds normal?
            </p>
          </div>
        </div>
        <div className="text-neutral-400 hover:text-neutral-200 p-1">
          {isOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </div>
      </button>

      {isOpen && (
        <div className="mt-4 pt-4 border-t border-neutral-800 space-y-4 text-xs text-neutral-300">
          <p>
            When audio is played backwards, speech vowels and consonants invert their attack and decay envelopes.
            Try recording these phonetic phrases and hit <strong className="text-amber-400">Play Backwards</strong> to see how close you sound:
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {funPhrases.map((item, idx) => (
              <div
                key={idx}
                className="p-2.5 rounded-xl bg-neutral-950 border border-neutral-800 flex items-center justify-between"
              >
                <div>
                  <div className="text-neutral-400 text-[11px]">Intended: <span className="font-semibold text-neutral-200">{item.forward}</span></div>
                  <div className="font-mono text-amber-400 font-medium mt-0.5">Say: "{item.sayBackwards}"</div>
                </div>
              </div>
            ))}
          </div>

          <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-neutral-300 flex items-start gap-2">
            <Sparkles className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <p className="leading-relaxed text-[11px]">
              <strong>Backmasking Trivia:</strong> Famous musicians like The Beatles, Jimi Hendrix, and Pink Floyd pioneered reverse tape loops ("backmasking") in studios by physically flipping reel-to-reel audio tapes upside down!
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
