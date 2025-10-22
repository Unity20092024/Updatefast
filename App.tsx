/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/
import React, { useState, useRef, useEffect, useCallback } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { UploadCloud, Wand2, PartyPopper, AlertTriangle, X, History } from 'lucide-react';
import PolaroidCard from './components/PolaroidCard';
import { generateDecadeImage } from './services/geminiService';
import { fileToDataUrl, resizeImage, downloadImage } from './lib/imageUtils';
import { AlbumEntry, loadAlbumEntries, saveAlbumEntries } from './lib/albumUtils';
import { AnimatedMarqueeHero } from './components/ui/hero-3';
import LiquidLoading from './components/ui/liquid-loader';
import ShareModal from './components/ShareModal';

const DECADES = ["1950s", "1960s", "1970s", "1980s", "1990s", "2000s"];
const MAX_IMAGE_DIMENSION = 512;

const HERO_IMAGES = [
    "https://images.unsplash.com/photo-1521146764736-56c929d59c83?q=80&w=512",
    "https://images.unsplash.com/photo-1542328523-883017a2580d?q=80&w=512",
    "https://images.unsplash.com/photo-1534528741775-53994a69daeb?q=80&w=512",
    "https://images.unsplash.com/photo-1500060932234-2a1382344aa6?q=80&w=512",
    "https://images.unsplash.com/photo-1504194957234-b2a269c139c8?q=80&w=512",
    "https://images.unsplash.com/photo-1522061079432-4b09e93a4512?q=80&w=512",
    "https://images.unsplash.com/photo-1525134479668-1bee5c7c6845?q=80&w=512",
    "https://images.unsplash.com/photo-1517841905240-472988babdf9?q=80&w=512",
    "https://images.unsplash.com/photo-1494790108377-be9c29b29330?q=80&w=512",
];

interface GeneratedImage {
    decade: string;
    imageUrl: string;
    prompt: string;
    id: string;
}

interface ShareModalData {
    imageUrl: string;
    decade: string;
    id: string;
}

const App: React.FC = () => {
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [album, setAlbum] = useState<AlbumEntry[]>([]);
    const [generatedImages, setGeneratedImages] = useState<GeneratedImage[] | null>(null);
    const [sourceImageForGeneration, setSourceImageForGeneration] = useState<string | null>(null);
    const [isShareApiSupported, setIsShareApiSupported] = useState(false);
    const [shareModalData, setShareModalData] = useState<ShareModalData | null>(null);

    const mainAppRef = useRef<HTMLElement>(null);

    useEffect(() => {
        setAlbum(loadAlbumEntries());
        if (navigator.share) {
            setIsShareApiSupported(true);
        }
        
        // Handle shared link on initial load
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
                // Clean the URL so refreshing doesn't re-open it.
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
                // Don't set global loading true yet, just for the resize
                const dataUrl = await fileToDataUrl(file);
                const resizedDataUrl = await resizeImage(dataUrl, MAX_IMAGE_DIMENSION);
                setSourceImageForGeneration(resizedDataUrl);
                handleGenerateAllDecades(resizedDataUrl); // Trigger generation immediately
            } catch (err) {
                console.error("Error processing file:", err);
                setError("Could not load the image. Please try a different one.");
            }
        }
    };

    const handleGenerateAllDecades = async (sourceImage: string) => {
        if (!sourceImage) return;

        setIsLoading(true);
        setError(null);
        setGeneratedImages(null);

        try {
            const generationPromises = DECADES.map(decade => {
                const prompt = `A photograph of the person in the image, reimagined in the style of the ${decade}. Capture the fashion, hair, and photo quality of the era.`;
                return generateDecadeImage(sourceImage, prompt).then(generatedImage => ({
                    decade,
                    imageUrl: generatedImage,
                    prompt
                }));
            });

            const results = await Promise.all(generationPromises);
            
            const newAlbumEntries: AlbumEntry[] = [];
            const generatedImagesWithIds: GeneratedImage[] = results.map(result => {
                const id = `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
                const newEntry: AlbumEntry = {
                    id,
                    generatedImage: result.imageUrl,
                    prompt: result.prompt,
                    decade: result.decade,
                    createdAt: new Date().toISOString(),
                };
                newAlbumEntries.push(newEntry);
                return { ...result, id };
            });
            
            const currentAlbum = loadAlbumEntries();
            saveAlbumEntries([...newAlbumEntries, ...currentAlbum]);

            setGeneratedImages(generatedImagesWithIds);
            setAlbum(loadAlbumEntries());

        } catch (err) {
            console.error("Error generating images:", err);
            const errorMessage = err instanceof Error ? err.message : "An unknown error occurred.";
            setError(`Generation failed for one or more decades. ${errorMessage}`);
        } finally {
            setIsLoading(false);
            setSourceImageForGeneration(null); // Clear the source image after generation
        }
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
        url.hash = ''; // Clear any existing hash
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
        setGeneratedImages(null);
        setError(null);
    };

    return (
        <div
            className="relative min-h-screen w-full bg-black text-white font-sans overflow-x-hidden"
        >
            <div className="stars"></div>
            <div className="twinkling"></div>
            
            <AnimatedMarqueeHero
                tagline="Your Personal Time Machine"
                title={<><span>Yearbook</span><span className="text-yellow-400">.ai</span></>}
                description="Upload a selfie and watch Gemini transport you through the decades in a single click."
                ctaText="Get Started"
                images={HERO_IMAGES}
                onCtaClick={handleGetStartedClick}
            />

            <main ref={mainAppRef} className="relative z-10 flex flex-col items-center justify-center min-h-screen p-4 sm:p-8 bg-black">
                <header className="text-center mb-8 pt-16">
                    <h1 className="font-permanent-marker text-5xl sm:text-7xl text-yellow-400 drop-shadow-[0_2px_2px_rgba(0,0,0,0.5)]">
                        Yearbook.ai
                    </h1>
                    <p className="text-neutral-300 mt-2 text-base sm:text-lg max-w-2xl">
                        Upload a selfie to see your vintage-style yearbook photos, powered by Gemini.
                    </p>
                </header>

                <div className="flex flex-col items-center justify-center flex-grow w-full">
                    <AnimatePresence mode="wait">
                        {isLoading ? (
                            <motion.div
                                key="loading"
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                exit={{ opacity: 0 }}
                                className="flex flex-col items-center text-center w-full max-w-screen-lg"
                            >
                                <div className="flex items-center gap-3 mb-6">
                                    <Wand2 className="w-8 h-8 text-yellow-400 animate-pulse" />
                                    <p className="text-2xl font-semibold text-neutral-300">Generating your journey through time...</p>
                                </div>
                                <LiquidLoading />
                            </motion.div>
                        ) : generatedImages ? (
                             <motion.div
                                key="results"
                                initial={{ opacity: 0, y: 20 }}
                                animate={{ opacity: 1, y: 0 }}
                                className="w-full flex flex-col items-center"
                            >
                                <div className="text-center mb-6">
                                     <h2 className="font-permanent-marker text-3xl sm:text-4xl text-yellow-400 flex items-center justify-center gap-3">
                                        <PartyPopper />
                                        Your Trip Through Time
                                    </h2>
                                </div>
                               <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 w-full max-w-screen-lg mb-8">
                                    {generatedImages.map(({ decade, imageUrl, id }) => (
                                        <motion.div
                                            key={decade}
                                            initial={{ opacity: 0, scale: 0.8 }}
                                            animate={{ opacity: 1, scale: 1 }}
                                            transition={{ duration: 0.5, ease: "easeOut" }}
                                        >
                                            <PolaroidCard
                                                imageUrl={imageUrl}
                                                caption={decade}
                                                onShare={isShareApiSupported ? () => setShareModalData({ imageUrl, decade, id }) : undefined}
                                                onDownload={() => handleDownload(imageUrl, decade)}
                                            />
                                        </motion.div>
                                    ))}
                                </div>
                                <button
                                    onClick={handleStartOver}
                                    className="mt-4 px-6 py-2 rounded-full bg-yellow-400 text-black font-semibold shadow-lg transition-all hover:bg-yellow-300 hover:scale-105 focus:outline-none focus:ring-2 focus:ring-yellow-400 focus:ring-opacity-75"
                                >
                                    Start Over
                                </button>
                            </motion.div>
                        ) : (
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
                    {album.length > 0 && !generatedImages && !isLoading && (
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