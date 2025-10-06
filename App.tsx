import React, { useState, useCallback, useEffect } from 'react';
import { generateImageAndVideo, generateVideoFromImage, generateImageOnly, editImage } from './services/geminiService';

const VideoCameraIcon: React.FC<{ className?: string }> = ({ className }) => (
  <svg xmlns="http://www.w3.org/2000/svg" className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M15 10l4.55a2 2 0 010 3.1l-4.55 2.6M4 6h10a2 2 0 012 2v8a2 2 0 01-2 2H4a2 2 0 01-2-2V8a2 2 0 012-2z" />
  </svg>
);

const PhotoIcon: React.FC<{ className?: string }> = ({ className }) => (
    <svg xmlns="http://www.w3.org/2000/svg" className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
    </svg>
);

const SparklesIcon: React.FC<{ className?: string }> = ({ className }) => (
  <svg xmlns="http://www.w3.org/2000/svg" className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z" />
  </svg>
);

const DownloadIcon: React.FC<{ className?: string }> = ({ className }) => (
  <svg xmlns="http://www.w3.org/2000/svg" className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
  </svg>
);

const UploadIcon: React.FC<{ className?: string }> = ({ className }) => (
  <svg xmlns="http://www.w3.org/2000/svg" className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
  </svg>
);

const stylePresets = [
  { name: 'Photorealistic', keywords: 'ultra-realistic photo, sharp focus, natural lighting, high detail, 8k' },
  { name: 'Cinematic', keywords: 'cinematic film still, dramatic lighting, moody atmosphere, wide-angle, high contrast' },
  { name: 'Vintage', keywords: 'vintage photograph, 1960s, sepia tone, grainy texture, faded colors' },
  { name: 'Abstract', keywords: 'abstract art, vibrant colors, geometric patterns, surreal, non-representational' },
];

type GenerationMode = 'text-to-image' | 'text-to-video' | 'image-to-video';
type GeneratedMedia = { url: string; type: 'image' | 'video' };
type UploadedImage = { data: string; name: string; type: string };

const App: React.FC = () => {
  // Common states
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [progressMessage, setProgressMessage] = useState<string | null>(null);
  const [generatedMedia, setGeneratedMedia] = useState<GeneratedMedia | null>(null);
  const [generationMode, setGenerationMode] = useState<GenerationMode>('text-to-image');

  // Text-based states
  const [basePrompt, setBasePrompt] = useState<string>('');
  const [activePreset, setActivePreset] = useState<string | null>(null);
  const [negativePrompt, setNegativePrompt] = useState<string>('');
  const [imageToEdit, setImageToEdit] = useState<UploadedImage | null>(null);
  
  // Image-to-Video states
  const [uploadedImage, setUploadedImage] = useState<UploadedImage | null>(null);
  const [imageToVideoPrompt, setImageToVideoPrompt] = useState<string>('');
  
  // Clear mode-specific state when the generation mode changes
  useEffect(() => {
    setBasePrompt('');
    setActivePreset(null);
    setNegativePrompt('');
    setImageToEdit(null);
    setUploadedImage(null);
    setImageToVideoPrompt('');
    setError(null);
  }, [generationMode]);

  const selectedPreset = stylePresets.find(p => p.name === activePreset);
  const presetKeywords = selectedPreset ? `${selectedPreset.keywords}, ` : '';
  const fullPrompt = `${presetKeywords}${basePrompt}`;

  const handleGenerate = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    setGeneratedMedia(null);
    setProgressMessage("Kicking things off...");

    try {
      if (generationMode === 'text-to-image') {
        if (imageToEdit) {
            if (!basePrompt.trim()) throw new Error("Please describe the edits you want to make.");
            const base64Data = imageToEdit.data.split(',')[1];
            const imageUrl = await editImage(base64Data, imageToEdit.type, basePrompt);
            setGeneratedMedia({ type: 'image', url: imageUrl });
        } else {
            if (!fullPrompt.trim()) throw new Error("Prompt cannot be empty.");
            const imageUrl = await generateImageOnly(fullPrompt, negativePrompt);
            setGeneratedMedia({ type: 'image', url: imageUrl });
        }
      } else if (generationMode === 'text-to-video') {
        if (!fullPrompt.trim()) throw new Error("Prompt cannot be empty.");
        const videoUrl = await generateImageAndVideo(fullPrompt, negativePrompt, setProgressMessage);
        setGeneratedMedia({ type: 'video', url: videoUrl });
      } else { // image-to-video
        if (!uploadedImage || !imageToVideoPrompt.trim()) {
            throw new Error("You must upload an image and provide a motion prompt.");
        }
        const base64Data = uploadedImage.data.split(',')[1];
        const videoUrl = await generateVideoFromImage(base64Data, uploadedImage.type, imageToVideoPrompt, setProgressMessage);
        setGeneratedMedia({ type: 'video', url: videoUrl });
      }
    } catch (e) {
      const errorMessage = e instanceof Error ? e.message : 'An unknown error occurred.';
      setError(`Failed to generate. ${errorMessage}`);
      console.error(e);
    } finally {
      setIsLoading(false);
      setProgressMessage(null);
    }
  }, [generationMode, fullPrompt, negativePrompt, isLoading, uploadedImage, imageToVideoPrompt, imageToEdit, basePrompt]);

  const handleDownloadMedia = useCallback(() => {
    if (!generatedMedia) return;
    const link = document.createElement('a');
    link.href = generatedMedia.url;

    let baseFilename = 'generated-creation';
    const isImage = generatedMedia.type === 'image';

    if ((generationMode === 'text-to-image' || generationMode === 'text-to-video') && fullPrompt.trim()) {
        baseFilename = fullPrompt.trim().toLowerCase()
            .replace(/[^a-z0-9\s-]/g, '').replace(/\s+/g, '-').slice(0, 50);
    } else if (generationMode === 'image-to-video' && uploadedImage) {
        const imageName = uploadedImage.name.substring(0, uploadedImage.name.lastIndexOf('.'));
        baseFilename = imageName.toLowerCase().replace(/[^a-z0-9\s-]/g, '').replace(/\s+/g, '-').slice(0, 50);
    }
    
    link.download = `${baseFilename || 'creation'}.${isImage ? 'jpeg' : 'mp4'}`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }, [generatedMedia, fullPrompt, generationMode, uploadedImage]);

  const handleFileUpload = (file: File | null, setter: (img: UploadedImage) => void) => {
    if (file) {
      if (file.size > 4 * 1024 * 1024) { // 4MB VEO limit
        setError("Image size cannot exceed 4MB.");
        return;
      }
      if (!['image/jpeg', 'image/png'].includes(file.type)) {
        setError("Please upload a JPEG or PNG image.");
        return;
      }
      const reader = new FileReader();
      reader.onloadend = () => {
        setter({ data: reader.result as string, name: file.name, type: file.type });
        setError(null);
      };
      reader.onerror = () => setError("Failed to read the image file.");
      reader.readAsDataURL(file);
    }
  };

  const isTextMode = generationMode === 'text-to-image' || generationMode === 'text-to-video';
  const isGenerateButtonDisabled = isLoading ||
    (generationMode === 'text-to-image' && !imageToEdit && !fullPrompt.trim()) ||
    (generationMode === 'text-to-image' && !!imageToEdit && !basePrompt.trim()) ||
    (generationMode === 'text-to-video' && !fullPrompt.trim()) ||
    (generationMode === 'image-to-video' && (!uploadedImage || !imageToVideoPrompt.trim()));
  
  const generateButtonText = generationMode === 'text-to-image' ? 'Generate Image' : 'Generate Video';

  return (
    <div className="min-h-screen bg-gray-900 text-gray-100 flex flex-col items-center py-10 px-4 font-sans">
      <div className="w-full max-w-4xl mx-auto">
        <header className="text-center mb-10">
          <h1 className="text-4xl md:text-5xl font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-purple-400 to-indigo-600">
            AI Image & Video Generator
          </h1>
          <p className="mt-4 text-lg text-gray-400">
            Create stunning images and videos from text, or bring your own images to life.
          </p>
        </header>

        <div className="mb-8 p-6 bg-gray-800 border border-gray-700 rounded-xl shadow-2xl">
          {/* Mode Tabs */}
          <div className="flex border-b border-gray-700 mb-6">
            <button
              onClick={() => setGenerationMode('text-to-image')}
              disabled={isLoading}
              className={`px-4 py-2 text-lg font-semibold transition-colors duration-300 border-b-2 ${generationMode === 'text-to-image' ? 'text-indigo-400 border-indigo-400' : 'text-gray-400 border-transparent hover:text-gray-200'} disabled:opacity-50`}
            >
              Text to Image
            </button>
             <button
              onClick={() => setGenerationMode('text-to-video')}
              disabled={isLoading}
              className={`px-4 py-2 text-lg font-semibold transition-colors duration-300 border-b-2 ${generationMode === 'text-to-video' ? 'text-indigo-400 border-indigo-400' : 'text-gray-400 border-transparent hover:text-gray-200'} disabled:opacity-50`}
            >
              Text to Video
            </button>
            <button
              onClick={() => setGenerationMode('image-to-video')}
              disabled={isLoading}
              className={`px-4 py-2 text-lg font-semibold transition-colors duration-300 border-b-2 ${generationMode === 'image-to-video' ? 'text-indigo-400 border-indigo-400' : 'text-gray-400 border-transparent hover:text-gray-200'} disabled:opacity-50`}
            >
              Image to Video
            </button>
          </div>

          {/* Generator Controls */}
          {generationMode === 'text-to-image' ? (
            // Text to Image UI (with optional edit)
            <>
              {imageToEdit ? (
                <div className="relative mb-4">
                  <p className="block text-lg font-medium text-gray-300 mb-3">Image to Edit</p>
                  <img src={imageToEdit.data} alt="Upload preview" className="w-full h-auto max-h-60 object-contain rounded-lg border-2 border-gray-600 bg-gray-900" />
                  <button onClick={() => setImageToEdit(null)} disabled={isLoading} className="absolute top-10 right-2 bg-gray-900/70 text-white rounded-full p-1.5 hover:bg-red-600 transition-colors disabled:opacity-50">&times;</button>
                </div>
              ) : (
                <div className="mb-6">
                  <label className="block text-md font-medium text-gray-400 mb-2">Or, upload an image to edit (optional)</label>
                  <div onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); handleFileUpload(e.dataTransfer.files[0], setImageToEdit); }}
                    className="relative w-full h-28 border-2 border-dashed border-gray-600 rounded-lg flex flex-col items-center justify-center text-gray-400 hover:border-indigo-500 hover:text-indigo-400 transition-colors"
                  >
                    <UploadIcon className="w-8 h-8 mb-1" />
                    <p className="text-sm">Drag & drop or click to upload</p>
                    <input type="file" onChange={(e) => handleFileUpload(e.target.files?.[0] || null, setImageToEdit)} accept="image/png, image/jpeg" className="absolute inset-0 w-full h-full opacity-0 cursor-pointer" />
                  </div>
                </div>
              )}
              <div className="mb-4">
                <label htmlFor="prompt-input" className="block text-lg font-medium text-gray-300 mb-3">{imageToEdit ? 'Describe your edits' : 'Enter your prompt'}</label>
                <textarea
                  id="prompt-input" value={imageToEdit ? basePrompt : fullPrompt}
                  onChange={(e) => {
                    const value = e.target.value;
                    if (imageToEdit) {
                        setBasePrompt(value);
                    } else {
                        if (activePreset && value.startsWith(presetKeywords)) { setBasePrompt(value.substring(presetKeywords.length)); } 
                        else { setActivePreset(null); setBasePrompt(value); }
                    }
                  }}
                  onKeyDown={(e) => e.key === 'Enter' && !e.shiftKey && (e.preventDefault(), handleGenerate())}
                  placeholder={imageToEdit ? "e.g., Add a wizard hat to the main subject" : "e.g., A futuristic city at night with flying cars..."}
                  className="w-full p-4 pr-40 bg-gray-900 border border-gray-600 rounded-lg text-gray-200 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-shadow duration-300 resize-none"
                  rows={3} disabled={isLoading}
                />
              </div>
              {!imageToEdit && (
                <>
                  <div className="mb-4">
                    <label className="block text-md font-medium text-gray-300 mb-2">Style Presets</label>
                    <div className="flex flex-wrap gap-2">
                      {stylePresets.map((preset) => (
                        <button key={preset.name} onClick={() => setActivePreset(prev => (prev === preset.name ? null : preset.name))} disabled={isLoading}
                          className={`px-3 py-1.5 text-sm font-semibold rounded-full transition-all duration-200 border-2 ${activePreset === preset.name ? 'bg-indigo-500 border-indigo-400 text-white' : 'bg-gray-700 border-gray-600 text-gray-300 hover:bg-gray-600 hover:border-gray-500'} disabled:opacity-50`}
                        >{preset.name}</button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label htmlFor="negative-prompt-input" className="block text-lg font-medium text-gray-300 mb-3">Enter a negative prompt (optional)</label>
                    <textarea id="negative-prompt-input" value={negativePrompt} onChange={(e) => setNegativePrompt(e.target.value)}
                      placeholder="e.g., cartoon, blurry, text, watermark, distorted hands"
                      className="w-full p-4 bg-gray-900 border border-gray-600 rounded-lg text-gray-200 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-shadow duration-300 resize-none"
                      rows={2} disabled={isLoading}
                    />
                  </div>
                </>
              )}
            </>
          ) : generationMode === 'text-to-video' ? (
             // Text to Video UI
            <>
              <div className="mb-4">
                <label htmlFor="prompt-input" className="block text-lg font-medium text-gray-300 mb-3">Enter your prompt</label>
                <textarea
                  id="prompt-input" value={fullPrompt}
                  onChange={(e) => {
                    const value = e.target.value;
                    if (activePreset && value.startsWith(presetKeywords)) { setBasePrompt(value.substring(presetKeywords.length)); } 
                    else { setActivePreset(null); setBasePrompt(value); }
                  }}
                  onKeyDown={(e) => e.key === 'Enter' && !e.shiftKey && (e.preventDefault(), handleGenerate())}
                  placeholder="e.g., A futuristic city at night with flying cars, cinematic style..."
                  className="w-full p-4 pr-40 bg-gray-900 border border-gray-600 rounded-lg text-gray-200 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-shadow duration-300 resize-none"
                  rows={3} disabled={isLoading}
                />
              </div>
              <div className="mb-4">
                <label className="block text-md font-medium text-gray-300 mb-2">Style Presets</label>
                <div className="flex flex-wrap gap-2">
                  {stylePresets.map((preset) => (
                    <button key={preset.name} onClick={() => setActivePreset(prev => (prev === preset.name ? null : preset.name))} disabled={isLoading}
                      className={`px-3 py-1.5 text-sm font-semibold rounded-full transition-all duration-200 border-2 ${activePreset === preset.name ? 'bg-indigo-500 border-indigo-400 text-white' : 'bg-gray-700 border-gray-600 text-gray-300 hover:bg-gray-600 hover:border-gray-500'} disabled:opacity-50`}
                    >{preset.name}</button>
                  ))}
                </div>
              </div>
              <div>
                <label htmlFor="negative-prompt-input" className="block text-lg font-medium text-gray-300 mb-3">Enter a negative prompt (optional)</label>
                <textarea id="negative-prompt-input" value={negativePrompt} onChange={(e) => setNegativePrompt(e.target.value)}
                  placeholder="e.g., cartoon, blurry, text, watermark, distorted hands"
                  className="w-full p-4 bg-gray-900 border border-gray-600 rounded-lg text-gray-200 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-shadow duration-300 resize-none"
                  rows={2} disabled={isLoading}
                />
              </div>
            </>
          ) : (
            // Image-to-Video UI
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
              <div>
                <label className="block text-lg font-medium text-gray-300 mb-3">Upload an image</label>
                {uploadedImage ? (
                  <div className="relative">
                    <img src={uploadedImage.data} alt="Upload preview" className="w-full h-auto rounded-lg border-2 border-gray-600" />
                    <button onClick={() => setUploadedImage(null)} className="absolute top-2 right-2 bg-gray-900/70 text-white rounded-full p-1.5 hover:bg-red-600 transition-colors">&times;</button>
                  </div>
                ) : (
                  <div onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); handleFileUpload(e.dataTransfer.files[0], setUploadedImage); }}
                    className="relative w-full h-48 border-2 border-dashed border-gray-600 rounded-lg flex flex-col items-center justify-center text-gray-400 hover:border-indigo-500 hover:text-indigo-400 transition-colors"
                  >
                    <UploadIcon className="w-10 h-10 mb-2" />
                    <p>Drag & drop or click to upload</p>
                    <p className="text-xs mt-1">PNG, JPG up to 4MB</p>
                    <input type="file" onChange={(e) => handleFileUpload(e.target.files?.[0] || null, setUploadedImage)} accept="image/png, image/jpeg" className="absolute inset-0 w-full h-full opacity-0 cursor-pointer" />
                  </div>
                )}
              </div>
              <div>
                <label htmlFor="i2v-prompt" className="block text-lg font-medium text-gray-300 mb-3">Describe the video motion</label>
                <textarea id="i2v-prompt" value={imageToVideoPrompt} onChange={(e) => setImageToVideoPrompt(e.target.value)}
                  placeholder="e.g., Slow zoom in, birds flying across the sky, camera pans left..."
                  className="w-full p-4 bg-gray-900 border border-gray-600 rounded-lg text-gray-200 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-shadow duration-300 resize-none"
                  rows={5} disabled={isLoading}
                />
              </div>
            </div>
          )}
          
          <div className="mt-6 text-center">
            <button onClick={handleGenerate} disabled={isGenerateButtonDisabled}
                className="flex w-full md:w-auto items-center justify-center px-8 py-3 bg-indigo-600 text-white font-semibold rounded-lg shadow-md hover:bg-indigo-700 disabled:bg-gray-600 disabled:cursor-not-allowed focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-gray-800 focus:ring-indigo-500 transition-all duration-300 transform hover:scale-105 disabled:scale-100"
            >
              {isLoading ? (
                <>
                  <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  Generating...
                </>
              ) : (
                <>
                  <SparklesIcon className="w-5 h-5 mr-2" />
                  {generateButtonText}
                </>
              )}
            </button>
          </div>
        </div>

        <div className="w-full aspect-video bg-gray-800 border border-gray-700 rounded-xl shadow-2xl flex items-center justify-center p-4">
          {isLoading && (
            <div className="text-center text-gray-400">
               <div role="status" className="flex flex-col items-center">
                  <svg aria-hidden="true" className="w-12 h-12 text-gray-600 animate-spin fill-indigo-500" viewBox="0 0 100 101" fill="none" xmlns="http://www.w3.org/2000/svg">
                      <path d="M100 50.5908C100 78.2051 77.6142 100.591 50 100.591C22.3858 100.591 0 78.2051 0 50.5908C0 22.9766 22.3858 0.59082 50 0.59082C77.6142 0.59082 100 22.9766 100 50.5908ZM9.08144 50.5908C9.08144 73.1895 27.4013 91.5094 50 91.5094C72.5987 91.5094 90.9186 73.1895 90.9186 50.5908C90.9186 27.9921 72.5987 9.67226 50 9.67226C27.4013 9.67226 9.08144 27.9921 9.08144 50.5908Z" fill="currentColor"/>
                      <path d="M93.9676 39.0409C96.393 38.4038 97.8624 35.9116 97.0079 33.5539C95.2932 28.8227 92.871 24.3692 89.8167 20.348C85.8452 15.1192 80.8826 10.7238 75.2124 7.41289C69.5422 4.10194 63.2754 1.94025 56.7698 1.05124C51.7666 0.367541 46.6976 0.446843 41.7345 1.27873C39.2613 1.69328 37.813 4.19778 38.4501 6.62326C39.0873 9.04874 41.5694 10.4717 44.0505 10.1071C47.8511 9.54855 51.7191 9.52689 55.5402 10.0491C60.8642 10.7766 65.9928 12.5457 70.6331 15.2552C75.2735 17.9648 79.3347 21.5619 82.5849 25.841C84.9175 28.9121 86.7997 32.2913 88.1811 35.8758C89.083 38.2158 91.5421 39.6781 93.9676 39.0409Z" fill="currentFill"/>
                  </svg>
                  <span className="sr-only">Loading...</span>
                  <p className="mt-4 text-lg font-semibold">{progressMessage || 'Generating...'}</p>
                   <p className="mt-2 text-sm text-gray-500">This can take a few minutes. Please don't close this tab.</p>
              </div>
            </div>
          )}
          {error && !isLoading && (
            <div className="text-center text-red-400 bg-red-900/20 p-4 rounded-lg">
              <h3 className="font-bold text-lg">An Error Occurred</h3>
              <p className="mt-1">{error}</p>
            </div>
          )}
          {generatedMedia && !isLoading && (
            generatedMedia.type === 'video' ? (
                <video src={generatedMedia.url} controls autoPlay loop className="w-full h-full object-contain rounded-lg shadow-lg" />
            ) : (
                <img src={generatedMedia.url} alt="Generated art" className="w-full h-full object-contain rounded-lg shadow-lg" />
            )
          )}
          {!generatedMedia && !isLoading && !error && (
            <div className="text-center text-gray-500 flex flex-col items-center">
              {generationMode === 'text-to-image' ? <PhotoIcon className="w-24 h-24 mb-4" /> : <VideoCameraIcon className="w-24 h-24 mb-4" />}
              <h2 className="text-2xl font-semibold text-gray-400">Your {generationMode === 'text-to-image' ? 'Image' : 'Video'} Will Appear Here</h2>
              <p className="mt-2">Enter a description or upload an image to begin.</p>
            </div>
          )}
        </div>
        
        {generatedMedia && !isLoading && !error && (
          <div className="mt-6 text-center">
            <button onClick={handleDownloadMedia}
              className="inline-flex items-center justify-center px-6 py-3 bg-green-600 text-white font-semibold rounded-lg shadow-md hover:bg-green-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-gray-900 focus:ring-green-500 transition-all duration-300 transform hover:scale-105"
            >
              <DownloadIcon className="w-5 h-5 mr-2" />
              Download {generatedMedia.type === 'image' ? 'Image' : 'Video'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default App;