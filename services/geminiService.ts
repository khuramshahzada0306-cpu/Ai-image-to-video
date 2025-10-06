import { GoogleGenAI, Modality } from "@google/genai";

if (!process.env.API_KEY) {
  throw new Error("API_KEY environment variable not set");
}

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

/**
 * Handles the core video generation and polling process. This is a private helper.
 * @param prompt - The text prompt describing the desired video motion.
 * @param image - The source image data (bytes and mimeType).
 * @param onProgress - Callback to report progress updates.
 * @returns A promise that resolves to a data URL of the generated MP4 video.
 */
async function _videoGenerationAndPolling(
  prompt: string,
  image: { imageBytes: string; mimeType: string; },
  onProgress: (message: string) => void
): Promise<string> {
  onProgress("Converting image to a cinematic video... This can take a few minutes.");
  console.log("Starting video generation process...");
  
  const videoPrompt = `${prompt}, cinematic video clip (5-15 seconds), 1080p high resolution, 30fps, smooth motion, photorealistic, with natural camera effects like panning or slow zoom. The background should feel alive. Apply realistic motion and professional color grading.`;

  let operation = await ai.models.generateVideos({
    model: 'veo-2.0-generate-001',
    prompt: videoPrompt,
    image: image,
    config: {
      numberOfVideos: 1,
    }
  });

  onProgress("Processing video... Your patience is appreciated.");
  console.log("Polling for video operation status...");
  while (!operation.done) {
    await new Promise(resolve => setTimeout(resolve, 10000)); // Poll every 10 seconds
    operation = await ai.operations.getVideosOperation({ operation });
    console.log(`Polling... Operation status: ${operation.done ? 'Done' : 'In Progress'}`);
  }

  if (operation.error) {
    throw new Error(`Video generation failed: ${operation.error.message}`);
  }

  const downloadLink = operation.response?.generatedVideos?.[0]?.video?.uri;
  if (!downloadLink) {
    throw new Error("Video generation completed, but no download link was found.");
  }
  console.log("Video generation complete. Download link received.");

  onProgress("Finalizing and loading your video...");
  const videoResponse = await fetch(`${downloadLink}&key=${process.env.API_KEY}`);
  if (!videoResponse.ok) {
    throw new Error(`Failed to download the generated video. Status: ${videoResponse.statusText}`);
  }
  
  const videoBlob = await videoResponse.blob();
  const videoDataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsDataURL(videoBlob);
  });

  console.log("Video successfully fetched and converted to Data URL.");
  return videoDataUrl;
}

/**
 * Generates an image from a text prompt.
 * @param prompt - The main text prompt for generation.
 * @param negativePrompt - Optional text prompt for elements to exclude from the image.
 * @returns A promise that resolves to a data URL of the generated JPEG image.
 */
export async function generateImageOnly(
  prompt: string,
  negativePrompt?: string
): Promise<string> {
  try {
    console.log(`Generating image for prompt: "${prompt}"`);
    if (negativePrompt) console.log(`With negative prompt: "${negativePrompt}"`);
    
    const imageConfig: {
      numberOfImages: number;
      outputMimeType: string;
      aspectRatio: '16:9';
      negativePrompt?: string;
    } = {
      numberOfImages: 1,
      outputMimeType: 'image/jpeg',
      aspectRatio: '16:9',
    };

    if (negativePrompt && negativePrompt.trim()) {
      imageConfig.negativePrompt = negativePrompt.trim();
    }

    const imageResponse = await ai.models.generateImages({
      model: 'imagen-4.0-generate-001',
      prompt: `ultra-realistic photo, sharp focus, natural lighting, high detail, 8k, ${prompt}`,
      config: imageConfig,
    });
    
    const base64ImageBytes = imageResponse.generatedImages?.[0]?.image.imageBytes;
    if (!base64ImageBytes) {
      throw new Error("Failed to generate the image data from the API.");
    }
    console.log("Image generated successfully.");
    return `data:image/jpeg;base64,${base64ImageBytes}`;
  } catch (error) {
    console.error("Error during text-to-image generation:", error);
    if (error instanceof Error) {
        throw new Error(`Gemini API Error: ${error.message}`);
    }
    throw new Error("An unexpected error occurred while calling the Gemini API.");
  }
}

/**
 * Edits an existing image based on a text prompt.
 * @param base64Image The base64-encoded string of the source image.
 * @param mimeType The MIME type of the source image.
 * @param prompt The text prompt describing the desired edits.
 * @returns A promise that resolves to a data URL of the edited image.
 */
export async function editImage(
  base64Image: string,
  mimeType: string,
  prompt: string
): Promise<string> {
  try {
    console.log(`Editing image with prompt: "${prompt}"`);
    
    const imagePart = {
      inlineData: {
        data: base64Image,
        mimeType: mimeType,
      },
    };
    const textPart = { text: prompt };

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash-image-preview',
      contents: {
        parts: [imagePart, textPart],
      },
      config: {
        responseModalities: [Modality.IMAGE, Modality.TEXT],
      },
    });

    for (const part of response.candidates[0].content.parts) {
      if (part.inlineData) {
        const base64EditedImage = part.inlineData.data;
        const imageMimeType = part.inlineData.mimeType;
        console.log("Image edited successfully.");
        return `data:${imageMimeType};base64,${base64EditedImage}`;
      }
    }

    throw new Error("The model did not return an edited image.");

  } catch (error) {
    console.error("Error during image editing:", error);
    if (error instanceof Error) {
        throw new Error(`Gemini API Error: ${error.message}`);
    }
    throw new Error("An unexpected error occurred while calling the Gemini API for image editing.");
  }
}

/**
 * Generates an image from a text prompt and then converts it into a short video.
 * @param prompt - The main text prompt for generation.
 * @param negativePrompt - Optional text prompt for elements to exclude from the image.
 * @param onProgress - A callback function to report progress updates.
 * @returns A promise that resolves to a data URL of the generated MP4 video.
 */
export async function generateImageAndVideo(
  prompt: string, 
  negativePrompt?: string,
  onProgress: (message: string) => void = () => {}
): Promise<string> {
  try {
    // --- Step 1: Generate the initial image ---
    onProgress("Generating a high-quality image...");
    console.log(`Generating image for prompt: "${prompt}"`);
    if (negativePrompt) console.log(`With negative prompt: "${negativePrompt}"`);
    
    const imageConfig: {
      numberOfImages: number;
      outputMimeType: string;
      aspectRatio: '16:9';
      negativePrompt?: string;
    } = {
      numberOfImages: 1,
      outputMimeType: 'image/jpeg',
      aspectRatio: '16:9',
    };

    if (negativePrompt && negativePrompt.trim()) {
      imageConfig.negativePrompt = negativePrompt.trim();
    }

    const imageResponse = await ai.models.generateImages({
      model: 'imagen-4.0-generate-001',
      prompt: `ultra-realistic photo, sharp focus, natural lighting, high detail, 8k, ${prompt}`,
      config: imageConfig,
    });
    
    const base64ImageBytes = imageResponse.generatedImages?.[0]?.image.imageBytes;
    if (!base64ImageBytes) {
      throw new Error("Failed to generate the initial image data from the API.");
    }
    console.log("Image generated successfully.");

    // --- Step 2: Generate video using the helper ---
    return await _videoGenerationAndPolling(
      prompt,
      { imageBytes: base64ImageBytes, mimeType: 'image/jpeg' },
      onProgress
    );
  } catch (error) {
    console.error("Error during text-to-video generation pipeline:", error);
    if (error instanceof Error) {
        throw new Error(`Gemini API Error: ${error.message}`);
    }
    throw new Error("An unexpected error occurred while calling the Gemini API.");
  }
}

/**
 * Generates a short video from a user-provided image and a text prompt.
 * @param base64Image - The base64-encoded string of the user's image.
 * @param mimeType - The MIME type of the user's image (e.g., 'image/jpeg').
 * @param prompt - The text prompt describing desired video motion.
 * @param onProgress - A callback function to report progress updates.
 * @returns A promise that resolves to a data URL of the generated MP4 video.
 */
export async function generateVideoFromImage(
  base64Image: string,
  mimeType: string,
  prompt: string,
  onProgress: (message: string) => void = () => {}
): Promise<string> {
  try {
    return await _videoGenerationAndPolling(
      prompt,
      { imageBytes: base64Image, mimeType: mimeType },
      onProgress
    );
  } catch (error) {
    console.error("Error during image-to-video generation pipeline:", error);
    if (error instanceof Error) {
        throw new Error(`Gemini API Error: ${error.message}`);
    }
    throw new Error("An unexpected error occurred while calling the Gemini API.");
  }
}