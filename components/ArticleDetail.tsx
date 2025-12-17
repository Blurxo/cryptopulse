import React, { useEffect, useState, useRef } from 'react';
import { 
  generateFullArticle, 
  generateNewsImages, 
  generateAudioSummary,
  generateConciseSummary,
  generateViralTitles
} from '../services/geminiService';

interface ArticleDetailProps {
  title: string;
  summary: string;
  onBack: () => void;
}

const VOICES = [
  { name: 'Kore', label: 'Kore (Female)' },
  { name: 'Zephyr', label: 'Zephyr (Female)' },
  { name: 'Fenrir', label: 'Fenrir (Male)' },
  { name: 'Puck', label: 'Puck (Male)' },
];

const ASPECT_RATIOS = [
  { value: '1:1', label: 'Square (1:1)' },
  { value: '16:9', label: 'Landscape (16:9)' },
  { value: '9:16', label: 'Portrait (9:16)' },
];

const ArticleDetail: React.FC<ArticleDetailProps> = ({ title, summary, onBack }) => {
  // Content State
  const [articleContent, setArticleContent] = useState<string>('');
  const [summaryText, setSummaryText] = useState<string>('');
  const [viralTitles, setViralTitles] = useState<string[]>([]);
  const [selectedViralTitle, setSelectedViralTitle] = useState<string>(title);

  // Media State
  const [images, setImages] = useState<string[]>([]);
  const [selectedImageIndices, setSelectedImageIndices] = useState<number[]>([]);
  const [audioBase64, setAudioBase64] = useState<string | null>(null);
  const [imagePrompt, setImagePrompt] = useState(title);
  const [selectedVoice, setSelectedVoice] = useState('Kore');
  const [playbackRate, setPlaybackRate] = useState<number>(1.0);
  const [aspectRatio, setAspectRatio] = useState<string>('1:1');

  // Loading States
  const [isArticleLoading, setIsArticleLoading] = useState(true);
  const [isImagesLoading, setIsImagesLoading] = useState(false);
  const [isAudioLoading, setIsAudioLoading] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [downloadProgress, setDownloadProgress] = useState(0);

  // Copy Feedback State
  const [copiedSection, setCopiedSection] = useState<string | null>(null);

  // Slideshow State
  const [currentSlideIndex, setCurrentSlideIndex] = useState(0);
  const [showCinemaMode, setShowCinemaMode] = useState(false);
  const [slideDuration, setSlideDuration] = useState<number>(4000);
  
  const cinemaAudioRef = useRef<HTMLAudioElement>(null);
  const previewAudioRef = useRef<HTMLAudioElement>(null);

  useEffect(() => {
    // Reset state when title changes
    setImagePrompt(title);
    setSelectedViralTitle(title);
    setImages([]);
    setSelectedImageIndices([]);
    setAudioBase64(null);
    setPlaybackRate(1.0);
    setAspectRatio('1:1');
    setViralTitles([]);
    
    let mounted = true;
    const loadContent = async () => {
      setIsArticleLoading(true);
      try {
        // Parallel fetch for article, summary and viral titles
        const [fullArticle, conciseSummary, titles] = await Promise.all([
          generateFullArticle(title, summary),
          generateConciseSummary(summary + " " + title),
          generateViralTitles(title, summary)
        ]);

        if (mounted) {
          setArticleContent(fullArticle);
          setSummaryText(conciseSummary);
          setViralTitles(titles);
          setIsArticleLoading(false);
        }
      } catch (error) {
        if (mounted) {
          setArticleContent("Failed to generate the article. Please try again.");
          setIsArticleLoading(false);
        }
      }
    };
    loadContent();
    return () => { mounted = false; };
  }, [title, summary]);

  // Sync playback rate to audio elements
  useEffect(() => {
    if (cinemaAudioRef.current) {
      cinemaAudioRef.current.playbackRate = playbackRate;
    }
    if (previewAudioRef.current) {
      previewAudioRef.current.playbackRate = playbackRate;
    }
  }, [playbackRate, audioBase64, showCinemaMode]);

  const handleGenerateImages = async () => {
    if (!imagePrompt.trim()) return;
    setIsImagesLoading(true);
    try {
      const generatedImages = await generateNewsImages(imagePrompt, 5, aspectRatio);
      setImages(generatedImages);
      // Select all by default for the slideshow
      setSelectedImageIndices(generatedImages.map((_, i) => i));
    } catch (error) {
      console.error("Image generation failed", error);
      alert("Failed to generate images. Please try again.");
    } finally {
      setIsImagesLoading(false);
    }
  };

  const toggleImageSelection = (index: number) => {
    setSelectedImageIndices(prev => {
      if (prev.includes(index)) {
        return prev.filter(i => i !== index);
      }
      return [...prev, index];
    });
  };

  const handleGenerateAudio = async () => {
    const textToSpeak = summaryText || articleContent.substring(0, 300) || title;
    
    if (!textToSpeak) {
        alert("No text available to generate audio.");
        return;
    }

    setIsAudioLoading(true);
    try {
      const audioData = await generateAudioSummary(textToSpeak, selectedVoice);
      setAudioBase64(audioData);
    } catch (error) {
      console.error("Audio generation failed", error);
      alert("Failed to generate audio. Please try again.");
    } finally {
      setIsAudioLoading(false);
    }
  };

  const handleCopy = (text: string, sectionId: string) => {
    navigator.clipboard.writeText(text);
    setCopiedSection(sectionId);
    setTimeout(() => setCopiedSection(null), 2000);
  };

  // Slideshow Loop
  useEffect(() => {
    let interval: any;
    if (showCinemaMode && selectedImageIndices.length > 1) {
      interval = setInterval(() => {
        setCurrentSlideIndex((prev) => (prev + 1) % selectedImageIndices.length);
      }, slideDuration); 
    }
    return () => clearInterval(interval);
  }, [showCinemaMode, selectedImageIndices, slideDuration]);

  // Handle Playback on Open
  useEffect(() => {
    if (showCinemaMode) {
      setCurrentSlideIndex(0);
      if (cinemaAudioRef.current) {
        cinemaAudioRef.current.currentTime = 0;
        cinemaAudioRef.current.playbackRate = playbackRate;
        cinemaAudioRef.current.play().catch(e => console.log("Audio play error", e));
      }
      if (previewAudioRef.current) {
        previewAudioRef.current.pause();
      }
    } else {
      if (cinemaAudioRef.current) {
        cinemaAudioRef.current.pause();
      }
    }
  }, [showCinemaMode]);

  const handleDownloadVideo = async () => {
    if (!audioBase64 || selectedImageIndices.length === 0) return;
    setIsDownloading(true);
    setDownloadProgress(0);

    try {
      // 1. Setup Canvas based on Aspect Ratio
      const canvas = document.createElement('canvas');
      let width = 1080;
      let height = 1080;
      if (aspectRatio === '16:9') { width = 1920; height = 1080; }
      if (aspectRatio === '9:16') { width = 1080; height = 1920; }
      
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error("No canvas context");

      // Fill black initially
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, width, height);

      // 2. Load Images
      const loadedImages = await Promise.all(
        selectedImageIndices.map(i => {
            const img = new Image();
            img.crossOrigin = "anonymous";
            img.src = images[i];
            return new Promise<HTMLImageElement>((resolve, reject) => {
                img.onload = () => resolve(img);
                img.onerror = reject;
            });
        })
      );

      // 3. Setup Audio
      const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const rawAudio = atob(audioBase64);
      const audioBufferRaw = new Uint8Array(rawAudio.length);
      for(let i=0; i<rawAudio.length; i++) audioBufferRaw[i] = rawAudio.charCodeAt(i);
      
      const audioBuffer = await audioCtx.decodeAudioData(audioBufferRaw.buffer);
      const dest = audioCtx.createMediaStreamDestination();
      const source = audioCtx.createBufferSource();
      source.buffer = audioBuffer;
      source.playbackRate.value = playbackRate;
      source.connect(dest);
      // Note: We don't connect to audioCtx.destination to keep it silent during render

      // 4. Setup Recorder
      const canvasStream = canvas.captureStream(30); // 30 FPS
      const combinedStream = new MediaStream([
          ...canvasStream.getVideoTracks(),
          ...dest.stream.getAudioTracks()
      ]);
      
      // Prefer WebM, fallback if needed
      const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9') 
        ? 'video/webm;codecs=vp9' 
        : 'video/webm';
        
      const recorder = new MediaRecorder(combinedStream, { mimeType });
      const chunks: Blob[] = [];
      recorder.ondataavailable = (e) => { if(e.data.size > 0) chunks.push(e.data); };
      
      recorder.onstop = () => {
         const blob = new Blob(chunks, { type: 'video/webm' });
         const url = URL.createObjectURL(blob);
         const a = document.createElement('a');
         a.href = url;
         a.download = `${title.slice(0, 20).replace(/[^a-z0-9]/gi, '_')}_story.webm`;
         a.click();
         URL.revokeObjectURL(url);
         setIsDownloading(false);
         audioCtx.close();
      };

      // 5. Animation Loop
      const duration = audioBuffer.duration / playbackRate;
      const slideDurationSec = slideDuration / 1000;
      
      recorder.start();
      source.start();
      
      const startTime = audioCtx.currentTime;
      
      const draw = () => {
         const elapsed = (audioCtx.currentTime - startTime) * playbackRate; // Approximate elapsed relative to buffer
         
         // Update progress UI
         const progress = Math.min(100, (elapsed / (audioBuffer.duration)) * 100);
         setDownloadProgress(progress);

         if (elapsed >= audioBuffer.duration) {
             recorder.stop();
             source.stop();
             return; 
         }
         
         // Calculate current image
         const totalIndex = Math.floor(elapsed / slideDurationSec);
         const imgIndex = totalIndex % loadedImages.length;
         const img = loadedImages[imgIndex];

         // Draw image cover (mimic object-cover)
         const r = width / height;
         const ir = img.width / img.height;
         let nw = width, nh = height, ox = 0, oy = 0;
         
         if (ir > r) {
             nh = height;
             nw = height * ir;
             ox = (width - nw) / 2;
         } else {
             nw = width;
             nh = width / ir;
             oy = (height - nh) / 2;
         }
         
         ctx.fillStyle = '#000';
         ctx.fillRect(0,0, width, height);
         ctx.drawImage(img, ox, oy, nw, nh);
         
         requestAnimationFrame(draw);
      };
      
      draw();

    } catch (e) {
      console.error(e);
      setIsDownloading(false);
      alert("Failed to generate video. Please try again.");
    }
  };

  // Helper for dynamic classes
  const getAspectRatioClass = () => {
    switch (aspectRatio) {
      case '16:9': return 'w-full max-w-6xl aspect-video';
      case '9:16': return 'h-[85vh] aspect-[9/16]'; // Driven by height to fit screen
      default: return 'h-[75vh] aspect-square'; // Driven by height to fit screen
    }
  };

  return (
    <div className="animate-fade-in max-w-4xl mx-auto relative">
      
      {/* Downloading Modal */}
      {isDownloading && (
        <div className="fixed inset-0 z-[60] bg-black/90 flex flex-col items-center justify-center p-4 backdrop-blur-sm">
           <div className="bg-slate-800 border border-slate-700 p-8 rounded-2xl max-w-md w-full shadow-2xl">
             <div className="flex flex-col items-center">
                <svg className="animate-spin h-12 w-12 text-cyan-500 mb-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
                <h3 className="text-xl font-bold text-white mb-2">Rendering Video...</h3>
                <p className="text-slate-400 text-center mb-6 text-sm">Please keep this window open while we generate your video.</p>
                
                <div className="w-full bg-slate-700 rounded-full h-2.5 mb-2">
                  <div className="bg-gradient-to-r from-cyan-500 to-blue-600 h-2.5 rounded-full transition-all duration-300" style={{ width: `${downloadProgress}%` }}></div>
                </div>
                <span className="text-cyan-400 font-mono text-sm">{Math.round(downloadProgress)}%</span>
             </div>
           </div>
        </div>
      )}

      {/* Cinema Mode Modal (Custom Slideshow) */}
      {showCinemaMode && audioBase64 && selectedImageIndices.length > 0 && (
        <div className="fixed inset-0 z-50 bg-black/95 flex flex-col items-center justify-center p-4">
           {/* Top Controls */}
           <div className="absolute top-6 left-6 z-50 flex flex-col gap-2">
              <div className="flex flex-col bg-black/50 p-3 rounded-lg backdrop-blur-sm border border-white/10">
                 <label className="text-[10px] text-gray-400 uppercase tracking-wider font-bold mb-1">Image Duration</label>
                 <div className="flex items-center gap-2">
                   <input 
                      type="range" 
                      min="2000" 
                      max="10000" 
                      step="500" 
                      value={slideDuration} 
                      onChange={(e) => setSlideDuration(Number(e.target.value))}
                      className="w-32 accent-cyan-500 cursor-pointer h-1.5 bg-gray-600 rounded-lg appearance-none"
                   />
                   <span className="text-white text-xs font-mono w-8">{(slideDuration/1000).toFixed(1)}s</span>
                 </div>
              </div>

              <button
                onClick={handleDownloadVideo}
                disabled={isDownloading}
                className="bg-cyan-600 hover:bg-cyan-500 text-white p-3 rounded-lg shadow-lg flex items-center justify-center gap-2 font-bold transition-all active:scale-95"
              >
                 <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                 </svg>
                 Download Video
              </button>
           </div>

           <button 
             onClick={() => setShowCinemaMode(false)}
             className="absolute top-6 right-6 text-white hover:text-red-400 transition-colors z-50 bg-black/50 rounded-full p-2 border border-white/10"
           >
             <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
               <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
             </svg>
           </button>
           
           <div className={`
             relative bg-black rounded-xl overflow-hidden shadow-2xl shadow-cyan-900/50 border border-slate-800 group
             transition-all duration-500 ease-in-out
             ${getAspectRatioClass()}
           `}>
             
             {/* Slideshow Container */}
             <div className="absolute inset-0 flex items-center justify-center bg-gray-900">
                {selectedImageIndices.map((imgIndex, i) => (
                  <img 
                    key={imgIndex}
                    src={images[imgIndex]}
                    alt={`Slide ${i}`}
                    className={`
                      absolute w-full h-full object-cover transition-all ease-in-out
                      ${i === currentSlideIndex ? 'opacity-100 scale-110' : 'opacity-0 scale-100'}
                    `}
                    style={{ transitionDuration: `${slideDuration}ms` }}
                  />
                ))}
             </div>

             {/* Audio Player (Hidden visually, but functional) */}
             <audio 
               ref={cinemaAudioRef}
               src={`data:audio/wav;base64,${audioBase64}`}
             />
           </div>
        </div>
      )}

      {/* Main Content */}
      <button 
        onClick={onBack}
        className="mb-6 flex items-center gap-2 text-slate-400 hover:text-cyan-400 transition-colors"
      >
        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
        </svg>
        Back to News Feed
      </button>

      <article className="bg-crypto-card border border-slate-700/50 rounded-2xl p-8 md:p-12 shadow-2xl">
        <h1 className="text-3xl md:text-4xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-cyan-300 to-indigo-300 mb-6 leading-tight">
          {title}
        </h1>

        {/* --- Media Generation Suite --- */}
        <div className="mb-12 space-y-6">
            
            {/* 1. Image Generator */}
            <div className="bg-slate-900/50 rounded-xl overflow-hidden border border-slate-700/50 p-6">
                <div className="flex flex-col gap-4 mb-6">
                    <div className="flex flex-col md:flex-row gap-4">
                        <div className="flex-1 flex flex-col gap-2">
                          <input
                              type="text"
                              value={imagePrompt}
                              onChange={(e) => setImagePrompt(e.target.value)}
                              placeholder="Describe the scene..."
                              className="w-full bg-slate-900 border border-slate-700 rounded-lg px-4 py-3 text-slate-200 focus:outline-none focus:ring-2 focus:ring-cyan-500/50"
                          />
                          
                          {/* Viral Titles Suggestions */}
                          {viralTitles.length > 0 && (
                            <div className="flex flex-wrap gap-2 mt-1">
                              <span className="text-xs text-slate-500 flex items-center gap-1">
                                <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3" viewBox="0 0 20 20" fill="currentColor">
                                  <path fillRule="evenodd" d="M11.3 1.046A1 1 0 0112 2v5h4a1 1 0 01.82 1.573l-7 10A1 1 0 018 18v-5H4a1 1 0 01-.82-1.573l7-10a1 1 0 011.12-.38z" clipRule="evenodd" />
                                </svg>
                                Viral Ideas:
                              </span>
                              {viralTitles.map((vt, i) => (
                                <button
                                  key={i}
                                  onClick={() => {
                                    setImagePrompt(vt);
                                    setSelectedViralTitle(vt);
                                  }}
                                  className="text-[10px] md:text-xs px-2 py-1 rounded bg-slate-800 hover:bg-cyan-900/50 text-cyan-200 border border-slate-700 transition-colors text-left"
                                >
                                  {vt}
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                        
                        {/* Aspect Ratio Selector */}
                        <div className="w-full md:w-48 flex-shrink-0">
                           <select
                              value={aspectRatio}
                              onChange={(e) => setAspectRatio(e.target.value)}
                              disabled={images.length > 0} 
                              className="w-full h-[50px] bg-slate-800 border border-slate-700 text-slate-200 rounded-lg px-3 py-3 focus:ring-cyan-500 focus:border-cyan-500 disabled:opacity-50"
                           >
                              {ASPECT_RATIOS.map(ratio => (
                                <option key={ratio.value} value={ratio.value}>{ratio.label}</option>
                              ))}
                           </select>
                        </div>
                    </div>
                    
                    <button
                        onClick={handleGenerateImages}
                        disabled={isImagesLoading || !imagePrompt.trim()}
                        className={`w-full py-3 rounded-lg font-medium transition-all shadow-lg
                            ${isImagesLoading ? 'bg-slate-700 text-slate-400' : 'bg-gradient-to-r from-cyan-600 to-blue-600 text-white hover:from-cyan-500 hover:to-blue-500'}
                        `}
                    >
                        {isImagesLoading ? 'Generating 5 Images...' : 'Generate 5 Images'}
                    </button>
                    {images.length > 0 && (
                      <p className="text-xs text-center text-slate-500 mt-1">
                        To change aspect ratio, clear current images or refresh page.
                      </p>
                    )}
                </div>

                {/* Gallery */}
                {images.length > 0 ? (
                    <div className="mb-6">
                         <div className="flex justify-between items-end mb-2">
                           <p className="text-sm text-slate-400">Select images to include in story:</p>
                           <button 
                             onClick={() => setSelectedImageIndices(images.map((_, i) => i))}
                             className="text-xs text-cyan-400 hover:text-cyan-300"
                           >
                             Select All
                           </button>
                         </div>
                        <div className={`grid gap-2 ${aspectRatio === '9:16' ? 'grid-cols-4 md:grid-cols-5' : 'grid-cols-2 md:grid-cols-5'}`}>
                            {images.map((img, idx) => {
                                const selectionIndex = selectedImageIndices.indexOf(idx);
                                const isSelected = selectionIndex !== -1;
                                
                                // Determine thumbnail aspect class
                                let aspectClass = 'aspect-square';
                                if (aspectRatio === '16:9') aspectClass = 'aspect-video';
                                if (aspectRatio === '9:16') aspectClass = 'aspect-[9/16]';

                                return (
                                    <button
                                        key={idx}
                                        onClick={() => toggleImageSelection(idx)}
                                        className={`relative rounded-lg overflow-hidden border-2 transition-all group ${aspectClass}
                                            ${isSelected ? 'border-cyan-400 ring-2 ring-cyan-500/30' : 'border-transparent opacity-70 hover:opacity-100'}
                                        `}
                                    >
                                        <img src={img} alt={`Variant ${idx}`} className="w-full h-full object-cover" />
                                        {isSelected && (
                                            <div className="absolute top-2 right-2 h-6 w-6 rounded-full bg-cyan-500 text-white flex items-center justify-center font-bold text-xs shadow-md z-10">
                                                <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                                                  <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                                                </svg>
                                            </div>
                                        )}
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                ) : (
                   !isImagesLoading && <div className="text-center text-slate-500 py-8 border-2 border-dashed border-slate-700 rounded-lg">No images generated yet.</div>
                )}
            </div>

            {/* 2. Audio & Summary */}
            <div className="bg-slate-900/50 rounded-xl overflow-hidden border border-slate-700/50 p-6">
                <div className="flex flex-col md:flex-row gap-8">
                    <div className="flex-1">
                        <div className="flex items-center justify-between mb-2">
                           <h3 className="text-lg font-semibold text-white">AI Summary & Voice Script</h3>
                           {summaryText && (
                             <button 
                               onClick={() => handleCopy(summaryText, 'script')}
                               className="text-xs flex items-center gap-1 text-slate-400 hover:text-cyan-400 transition-colors"
                             >
                               {copiedSection === 'script' ? (
                                 <>
                                   <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3" viewBox="0 0 20 20" fill="currentColor">
                                     <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                                   </svg>
                                   Copied
                                 </>
                               ) : (
                                 <>
                                   <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                     <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                                   </svg>
                                   Copy Script
                                 </>
                               )}
                             </button>
                           )}
                        </div>
                        {summaryText ? (
                            <p className="text-slate-300 text-sm leading-relaxed p-4 bg-slate-800/50 rounded-lg border border-slate-700/50 italic">
                                "{summaryText}"
                            </p>
                        ) : (
                            <p className="text-slate-500 text-sm italic">
                                Summary loading...
                            </p>
                        )}
                    </div>
                    
                    <div className="w-full md:w-1/3 flex flex-col justify-center space-y-4">
                        {/* Voice Selector */}
                        <div>
                            <label className="block text-xs font-medium text-slate-400 mb-1">Select Voice</label>
                            <select
                                value={selectedVoice}
                                onChange={(e) => setSelectedVoice(e.target.value)}
                                className="w-full bg-slate-800 border border-slate-700 text-slate-200 text-sm rounded-lg focus:ring-cyan-500 focus:border-cyan-500 block p-2.5 transition-colors"
                            >
                                {VOICES.map(voice => (
                                    <option key={voice.name} value={voice.name}>
                                        {voice.label}
                                    </option>
                                ))}
                            </select>
                        </div>

                         {/* Speed Selector */}
                         <div>
                            <div className="flex justify-between items-center mb-1">
                                <label className="text-xs font-medium text-slate-400">Speech Rate</label>
                                <span className="text-xs text-cyan-400 font-mono">{playbackRate}x</span>
                            </div>
                            <input
                                type="range"
                                min="0.5"
                                max="2.0"
                                step="0.1"
                                value={playbackRate}
                                onChange={(e) => setPlaybackRate(parseFloat(e.target.value))}
                                className="w-full h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-cyan-500"
                            />
                        </div>

                        <button
                            onClick={handleGenerateAudio}
                            disabled={isAudioLoading}
                            className={`py-3 px-4 rounded-lg font-medium flex items-center justify-center gap-2
                                ${isAudioLoading ? 'bg-slate-700 cursor-wait' : 'bg-pink-600 hover:bg-pink-500 text-white'}
                            `}
                        >
                            {isAudioLoading ? (
                                <span className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></span>
                            ) : (
                                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
                                </svg>
                            )}
                            Generate Voice
                        </button>
                        
                        {audioBase64 && (
                            <audio 
                                ref={previewAudioRef}
                                controls 
                                src={`data:audio/wav;base64,${audioBase64}`} 
                                className="w-full h-8" 
                            />
                        )}
                    </div>
                </div>
            </div>

            {/* 3. Enhanced Video Dashboard Card */}
            {images.length > 0 && selectedImageIndices.length > 0 && audioBase64 && (
                <div className="bg-slate-900 border border-slate-700 rounded-xl overflow-hidden shadow-2xl flex flex-col md:flex-row">
                    {/* Thumbnail Section */}
                    <div className="relative md:w-1/3 bg-black flex items-center justify-center overflow-hidden group cursor-pointer" onClick={() => setShowCinemaMode(true)}>
                       {/* Blurred Background for fit */}
                       <img src={images[selectedImageIndices[0]]} className="absolute inset-0 w-full h-full object-cover opacity-50 blur-md scale-110" />
                       
                       {/* Main Thumbnail */}
                       <img 
                          src={images[selectedImageIndices[0]]} 
                          className={`relative z-10 shadow-lg ${aspectRatio === '9:16' ? 'h-full w-auto' : 'w-full h-auto'}`}
                          style={{ maxHeight: '200px' }}
                       />
                       
                       {/* Play Overlay */}
                       <div className="absolute inset-0 z-20 bg-black/30 flex items-center justify-center group-hover:bg-black/10 transition-colors">
                          <div className="w-12 h-12 rounded-full bg-white/90 text-cyan-900 flex items-center justify-center shadow-lg transform group-hover:scale-110 transition-transform">
                             <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 ml-1" viewBox="0 0 20 20" fill="currentColor">
                               <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM9.555 7.168A1 1 0 008 8v4a1 1 0 001.555.832l3-2a1 1 0 000-1.664l-3-2z" clipRule="evenodd" />
                             </svg>
                          </div>
                       </div>
                    </div>

                    {/* Content Section */}
                    <div className="p-6 md:w-2/3 flex flex-col justify-between">
                        <div>
                           <div className="flex items-center gap-2 mb-2">
                             <span className="bg-red-600 text-white text-[10px] font-bold px-2 py-0.5 rounded uppercase tracking-wider">Video Ready</span>
                             <span className="text-slate-500 text-xs">{selectedImageIndices.length} Scenes</span>
                           </div>
                           
                           {/* Title with Copy */}
                           <div className="flex items-start gap-2 group/title">
                               <h3 className="text-xl font-bold text-white mb-2 line-clamp-2 flex-1">
                                 {selectedViralTitle}
                               </h3>
                               <button 
                                 onClick={() => handleCopy(selectedViralTitle, 'card-title')}
                                 className="text-slate-500 hover:text-cyan-400 p-1 opacity-0 group-hover/title:opacity-100 transition-all"
                                 title="Copy Title"
                               >
                                 {copiedSection === 'card-title' ? (
                                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-green-500" viewBox="0 0 20 20" fill="currentColor">
                                      <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                                    </svg>
                                 ) : (
                                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                                    </svg>
                                 )}
                               </button>
                           </div>
                           
                           {/* Description with Copy */}
                           <div className="flex items-start gap-2 group/desc relative">
                               <p className="text-slate-400 text-sm line-clamp-2 mb-4 flex-1">
                                 {summaryText}
                               </p>
                               <button 
                                 onClick={() => handleCopy(summaryText, 'card-desc')}
                                 className="text-slate-500 hover:text-cyan-400 p-1 opacity-0 group-hover/desc:opacity-100 transition-all absolute top-0 right-0 bg-slate-900/80 backdrop-blur-sm rounded"
                                 title="Copy Description"
                               >
                                 {copiedSection === 'card-desc' ? (
                                    <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-green-500" viewBox="0 0 20 20" fill="currentColor">
                                      <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                                    </svg>
                                 ) : (
                                    <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                                    </svg>
                                 )}
                               </button>
                           </div>
                        </div>

                        <div className="flex gap-3 mt-2">
                           <button
                             onClick={() => setShowCinemaMode(true)}
                             className="flex-1 bg-cyan-600 hover:bg-cyan-500 text-white py-2 rounded-lg font-medium text-sm transition-colors flex items-center justify-center gap-2"
                           >
                              Play Preview
                           </button>
                           {/* The download action is typically inside the cinema mode, but we can trigger modal if we wanted. For now keeping main action as Preview. */}
                        </div>
                    </div>
                </div>
            )}
        </div>

        {/* Text Content */}
        {isArticleLoading ? (
          <div className="space-y-4 animate-pulse">
            <div className="h-4 bg-slate-800 rounded w-full"></div>
            <div className="h-4 bg-slate-800 rounded w-5/6"></div>
            <div className="h-4 bg-slate-800 rounded w-full"></div>
            <div className="h-20 bg-slate-800 rounded w-full mt-6"></div>
          </div>
        ) : (
          <>
            <div className="prose prose-invert prose-lg max-w-none prose-headings:text-cyan-100 prose-a:text-cyan-400 prose-strong:text-cyan-200">
              {articleContent.split('\n').map((paragraph, i) => (
                paragraph.trim() && <p key={i} className="mb-4">{paragraph}</p>
              ))}
            </div>

            <hr className="my-8 border-slate-700/50" />
            
            <div className="flex justify-center">
              <button 
                onClick={onBack}
                className="
                  flex items-center gap-2 px-6 py-3 rounded-full 
                  bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-white
                  border border-slate-700 hover:border-cyan-500/30
                  transition-all duration-200 shadow-lg
                "
              >
                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
                </svg>
                Return to Homepage
              </button>
            </div>
          </>
        )}
      </article>
    </div>
  );
};

export default ArticleDetail;