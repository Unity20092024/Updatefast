/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/
import React, { useState, useRef, useEffect, useCallback } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { UploadCloud, Wand2, PartyPopper, AlertTriangle, X, History, Sparkles } from 'lucide-react';
import PolaroidCard from './components/PolaroidCard';
import { generateDecadeImage } from './services/geminiService';
import { fileToDataUrl, resizeImage, downloadImage } from './lib/imageUtils';
import { AlbumEntry, loadAlbumEntries, saveAlbumEntries } from './lib/albumUtils';
import { AnimatedMarqueeHero } from './components/ui/hero-3';
import ShareModal from './components/ShareModal';

const DECADES = ["1950s", "1960s", "1970s", "1980s", "1990s", "2000s"];
const MAX_IMAGE_DIMENSION = 512;

const HERO_IMAGES = [
    "https://images.unsplash.com/photo-1521146764436-56c929d59c83?q=80&w=512",
    "https://images.unsplash.com/photo-1542328523-883017a2580d?q=80&w=512",
    "https://images.unsplash.com/photo-1534528741775-53994a69daeb?q=80&w=512",
    "https://images.unsplash.com/photo-1500060932234-2a1382344aa6?q=80&w=512",
    "https://images.unsplash.com/photo-1504194957234-b2a269c139c8?q=80&w=512",
    "https://images.unsplash.com/photo-1522061079432-4b09e93a4512?q=80&w=512",
    "https://images.unsplash.com/photo-1525134479668-1bee5c7c6845?q=80&w=512",
    "https://images.unsplash.com/photo-1517841905240-472988babdf9?q=80&w=512",
    "https://images.unsplash.com/photo-1494790108377-be9c29b29330?q=80&w=512",
];

interface GenerationState {
  status: 'idle' | 'loading' | 'success' | 'error';
  imageUrl?: string;
  prompt?: string;
  id?: string;
  errorMessage?: string;
}

interface ShareModalData {
    imageUrl: string;
    decade: string;
    id: string;
}

const App: React.FC = () => {
    const [error, setError] = useState<string | null>(null);
    const [album, setAlbum] = useState<AlbumEntry[]>([]);
    const [sourceImage, setSourceImage] = useState<string | null>(null);
    const [generationStates, setGenerationStates] = useState<Record<string, GenerationState>>({});
    const [isGeneratingAll, setIsGeneratingAll] = useState(false);
    const [isShareApiSupported, setIsShareApiSupported] = useState(false);
    const [shareModalData, setShareModalData] = useState<ShareModalData | null>(null);

    const mainAppRef = useRef<HTMLElement>(null);

    useEffect(() => {
        setAlbum(loadAlbumEntries());
        if (navigator.share) {
            setIsShareApiSupported(true);
        }
        
        const params = new URLSearchParams(window.location.search);
        const viewId = params.get('view');
        if (viewId) {
            const entries = loadAlbumEntries();
            const entryToShow = entries.find(e => e.id === viewId);
            if (entryToShow) {
                setShareModalData({
                    imageUrl: entryToShow.generatedImage,
                    decade: entryToShow.decade,
                    id: entryToShow.id
                });
                const url = new URL(window.location.href);
                url.searchParams.delete('view');
                window.history.replaceState({}, document.title, url.toString());
            }
        }
    }, []);
    
    const handleGetStartedClick = () => {
        mainAppRef.current?.scrollIntoView({ behavior: 'smooth' });
    };

    const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (file) {
            try {
                const dataUrl = await fileToDataUrl(file);
                const resizedDataUrl = await resizeImage(dataUrl, MAX_IMAGE_DIMENSION);
                setSourceImage(resizedDataUrl);
                const initialStates: Record<string, GenerationState> = {};
                DECADES.forEach(decade => {
                  initialStates[decade] = { status: 'idle' };
                });
                setGenerationStates(initialStates);
                setError(null);
            } catch (err) {
                console.error("Error processing file:", err);
                setError("Could not load the image. Please try a different one.");
                setSourceImage(null);
            }
        }
    };

    const handleGenerateDecade = async (decade: string, imageToGenerate: string) => {
        if (!imageToGenerate) return;

        setGenerationStates(prev => ({ ...prev, [decade]: { status: 'loading' } }));
        setError(null);

        try {
            const prompt = `A photograph of the person in the image, reimagined in the style of the ${decade}. Capture the fashion, hair, and photo quality of the era.`;
            const generatedImage = await generateDecadeImage(imageToGenerate, prompt);
            
            const id = `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
            const newEntry: AlbumEntry = {
                id,
                generatedImage,
                prompt,
                decade,
                createdAt: new Date().toISOString(),
            };
            
            setGenerationStates(prev => ({
                ...prev,
                [decade]: { status: 'success', imageUrl: generatedImage, prompt, id }
            }));
            
            const currentAlbum = loadAlbumEntries();
            saveAlbumEntries([newEntry, ...currentAlbum]);
            setAlbum(loadAlbumEntries());

        } catch (err) {
            console.error(`Error generating image for ${decade}:`, err);
            const errorMessage = err instanceof Error ? err.message : "An unknown error occurred.";
            setGenerationStates(prev => ({
                ...prev,
                [decade]: { status: 'error', errorMessage: 'Generation failed. Please try again.' }
            }));
        }
    };
    
    const handleGenerateAll = async () => {
        if (!sourceImage) return;
        setIsGeneratingAll(true);
        const decadesToGenerate = DECADES.filter(decade => generationStates[decade]?.status === 'idle' || generationStates[decade]?.status === 'error');
        const generationPromises = decadesToGenerate.map(decade => handleGenerateDecade(decade, sourceImage));
        await Promise.all(generationPromises);
        setIsGeneratingAll(false);
    };

    const handleShare = useCallback(async (imageUrl: string, decade: string) => {
        if (!navigator.share) {
          alert("Sharing is not supported on your browser.");
          return;
        }
    
        try {
          const response = await fetch(imageUrl);
          const blob = await response.blob();
          const file = new File([blob], `yearbook-photo-${decade}.jpg`, { type: blob.type });
    
          await navigator.share({
            title: `My ${decade} Yearbook Photo`,
            text: `I traveled back to the ${decade} with Yearbook.ai! Check out my photo.`,
            files: [file],
            url: window.location.origin,
          });
        } catch (error) {
          console.error('Error sharing:', error);
          if ((error as DOMException).name !== 'AbortError') {
              setError("Something went wrong while trying to share.");
          }
        }
    }, []);

    const handleCopyLink = useCallback((id: string) => {
        const url = new URL(window.location.href);
        url.searchParams.set('view', id);
        url.hash = '';
        navigator.clipboard.writeText(url.toString()).then(() => {
          alert('Shareable link copied to clipboard!');
        }, () => {
          alert('Failed to copy link.');
        });
    }, []);

    const handleDownload = useCallback((imageUrl: string, decade: string) => {
        downloadImage(imageUrl, `yearbook-photo-${decade}.jpg`);
    }, []);
    
    const handleStartOver = () => {
        setSourceImage(null);
        setGenerationStates({});
        setError(null);
    };

    const hasGeneratedAtLeastOne = Object.values(generationStates).some(s => s.status === 'success');
    const areAllIdle = Object.values(generationStates).every(s => s.status === 'idle');

    return (
        <div className="relative min-h-screen w-full bg-black text-white font-sans overflow-x-hidden">
            <div className="stars"></div>
            <div className="twinkling"></div>
            
            <AnimatePresence>
                {!sourceImage && (
                    <motion.div
                        key="hero"
                        exit={{ opacity: 0 }}
                    >
                        <AnimatedMarqueeHero
                            tagline="Your Personal Time Machine"
                            title={<><span>Yearbook</span><span className="text-yellow-400">.ai</span></>}
                            description="Upload a selfie and watch Gemini transport you through the decades in a single click."
                            ctaText="Get Started"
                            images={HERO_IMAGES}
                            onCtaClick={handleGetStartedClick}
                        />
                    </motion.div>
                )}
            </AnimatePresence>

            <main ref={mainAppRef} className="relative z-10 flex flex-col items-center justify-center min-h-screen p-4 sm:p-8 bg-black">
                <header className="text-center mb-8 pt-16">
                    <h1 className="font-permanent-marker text-5xl sm:text-7xl text-yellow-400 drop-shadow-[0_2px_2px_rgba(0,0,0,0.5)]">
                        Yearbook.ai
                    </h1>
                    <p className="text-neutral-300 mt-2 text-base sm:text-lg max-w-2xl">
                        {!sourceImage ? "Upload a selfie to see your vintage-style yearbook photos, powered by Gemini." : "Click a decade to generate your photo, or generate them all at once!"}
                    </p>
                </header>

                <div className="flex flex-col items-center justify-center flex-grow w-full">
                    <AnimatePresence mode="wait">
                        {!sourceImage ? (
                            <motion.div
                                key="upload"
                                initial={{ opacity: 0, scale: 0.9 }}
                                animate={{ opacity: 1, scale: 1 }}
                                exit={{ opacity: 0, scale: 0.9 }}
                                className="flex flex-col items-center text-center"
                            >
                                <label htmlFor="image-upload" className="group cursor-pointer">
                                    <div className="flex flex-col items-center justify-center w-64 h-64 sm:w-80 sm:h-80 border-4 border-dashed border-neutral-500 rounded-lg group-hover:border-yellow-400 group-hover:bg-neutral-800/50 transition-colors duration-300 p-8">
                                        <UploadCloud className="w-16 h-16 sm:w-20 sm:h-20 text-neutral-400 group-hover:text-yellow-400 transition-colors duration-300" />
                                        <p className="mt-4 text-lg sm:text-xl font-semibold text-neutral-300">Click to Upload</p>
                                        <p className="text-xs sm:text-sm text-neutral-500">PNG, JPG, WEBP</p>
                                    </div>
                                    <input id="image-upload" type="file" className="hidden" accept="image/png, image/jpeg, image/webp" onChange={handleFileChange} />
                                </label>
                            </motion.div>
                        ) : (
                             <motion.div
                                key="results"
                                initial={{ opacity: 0, y: 20 }}
                                animate={{ opacity: 1, y: 0 }}
                                className="w-full flex flex-col items-center"
                            >
                                <div className="text-center mb-6">
                                     <h2 className="font-permanent-marker text-3xl sm:text-4xl text-yellow-400 flex items-center justify-center gap-3">
                                        {hasGeneratedAtLeastOne ? <PartyPopper /> : <Wand2 />}
                                        {hasGeneratedAtLeastOne ? "Your Trip Through Time" : "Choose Your Decade"}
                                    </h2>
                                </div>
                                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 w-full max-w-screen-lg mb-8">
                                    {DECADES.map((decade) => {
                                        const state = generationStates[decade] || { status: 'idle' };
                                        
                                        if (state.status === 'success' && state.imageUrl) {
                                            return (
                                                <motion.div key={decade} layout>
                                                    <PolaroidCard
                                                        imageUrl={state.imageUrl}
                                                        caption={decade}
                                                        onShare={isShareApiSupported ? () => setShareModalData({ imageUrl: state.imageUrl!, decade, id: state.id! }) : undefined}
                                                        onDownload={() => handleDownload(state.imageUrl!, decade)}
                                                    />
                                                </motion.div>
                                            );
                                        }

                                        if (state.status === 'loading') {
                                            return <PolaroidCard key={decade} isLoading caption={decade} imageUrl="" />;
                                        }

                                        // Idle or Error state
                                        const isError = state.status === 'error';
                                        return (
                                            <motion.div
                                                key={decade}
                                                layout
                                                initial={{ opacity: 0, scale: 0.8 }}
                                                animate={{ opacity: 1, scale: 1 }}
                                                className="w-full"
                                            >
                                                <div className="relative w-full flex flex-col items-center justify-center bg-white p-2 sm:p-4 rounded-sm shadow-inner aspect-[0.82/1]">
                                                    <div
                                                        onClick={() => !isGeneratingAll && handleGenerateDecade(decade, sourceImage)}
                                                        className={`w-full h-full flex flex-col items-center justify-center p-4 rounded-sm shadow-inner transition-all duration-300 group ${isGeneratingAll ? 'cursor-not-allowed' : 'cursor-pointer'}
                                                            ${isError ? 'bg-red-900/50 border-2 border-dashed border-red-500 hover:border-red-400' : 'bg-neutral-800/50 border-2 border-dashed border-neutral-600 hover:border-yellow-400 hover:bg-neutral-800'}`}
                                                    >
                                                        {isError ? (
                                                            <>
                                                                <AlertTriangle className="w-8 h-8 text-red-400 mb-2"/>
                                                                <p className="text-xs text-red-300 text-center mt-1">Retry</p>
                                                            </>
                                                        ) : (
                                                            <>
                                                                <Wand2 className="w-8 h-8 text-neutral-400 group-hover:text-yellow-400 transition-colors mb-2"/>
                                                                <p className="text-xs text-neutral-400 group-hover:text-white">Generate</p>
                                                            </>
                                                        )}
                                                    </div>
                                                    <p className="font-permanent-marker text-lg sm:text-xl mt-2 sm:mt-4 text-black text-center">{decade}</p>
                                                </div>
                                            </motion.div>
                                        );
                                    })}
                                </div>
                                <div className="flex items-center gap-4 mt-4">
                                    <button
                                        onClick={handleStartOver}
                                        className="px-6 py-2 rounded-full bg-neutral-700 text-white font-semibold shadow-lg transition-all hover:bg-neutral-600 hover:scale-105 focus:outline-none focus:ring-2 focus:ring-neutral-500 focus:ring-opacity-75"
                                    >
                                        Start Over
                                    </button>
                                    <button
                                        onClick={handleGenerateAll}
                                        disabled={isGeneratingAll || !areAllIdle}
                                        className="flex items-center gap-2 px-6 py-2 rounded-full bg-yellow-400 text-black font-semibold shadow-lg transition-all hover:bg-yellow-300 hover:scale-105 focus:outline-none focus:ring-2 focus:ring-yellow-400 focus:ring-opacity-75 disabled:bg-neutral-600 disabled:text-neutral-400 disabled:cursor-not-allowed disabled:scale-100"
                                    >
                                        {isGeneratingAll ? <><Wand2 className="w-5 h-5 animate-pulse" /> Generating...</> : <><Sparkles className="w-5 h-5"/> Generate All</>}
                                    </button>
                                </div>
                            </motion.div>
                        )}
                    </AnimatePresence>

                    {error && (
                        <motion.div
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            className="mt-6 flex items-center gap-3 bg-red-500/20 border border-red-500 text-red-300 px-4 py-3 rounded-md max-w-md text-sm"
                        >
                            <AlertTriangle className="h-5 w-5 flex-shrink-0" />
                            <span>{error}</span>
                            <button onClick={() => setError(null)} className="ml-auto">
                                <X className="h-5 w-5" />
                            </button>
                        </motion.div>
                    )}
                </div>

                <AnimatePresence>
                    {album.length > 0 && !sourceImage && (
                        <motion.div
                            initial={{ opacity: 0, y: 50 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: 0.7, delay: 0.5, ease: 'easeOut' }}
                            className="w-full mt-24"
                        >
                            <div className="text-center mb-6">
                                <h2 className="font-permanent-marker text-3xl sm:text-4xl text-yellow-400 flex items-center justify-center gap-3">
                                    <History />
                                    Your Album
                                </h2>
                                <p className="text-neutral-400 mt-1">Your past generations. They are saved in your browser.</p>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6 max-w-screen-xl mx-auto">
                                {album.map((entry) => (
                                    <motion.div
                                        key={entry.id}
                                        layout
                                        initial={{ opacity: 0, scale: 0.8 }}
                                        animate={{ opacity: 1, scale: 1 }}
                                        exit={{ opacity: 0, scale: 0.8 }}
                                        transition={{ duration: 0.4 }}
                                    >
                                        <PolaroidCard
                                          imageUrl={entry.generatedImage}
                                          caption={entry.decade}
                                          onShare={isShareApiSupported ? () => setShareModalData({ imageUrl: entry.generatedImage, decade: entry.decade, id: entry.id }) : undefined}
                                          onDownload={() => handleDownload(entry.generatedImage, entry.decade)}
                                        />
                                    </motion.div>
                                ))}
                            </div>
                        </motion.div>
                    )}
                </AnimatePresence>
            </main>

            <ShareModal
                isOpen={!!shareModalData}
                onClose={() => setShareModalData(null)}
                imageUrl={shareModalData?.imageUrl ?? ''}
                decade={shareModalData?.decade ?? ''}
                imageId={shareModalData?.id ?? ''}
                onShare={handleShare}
                onCopyLink={handleCopyLink}
            />
        </div>
    );
};

export default App;
