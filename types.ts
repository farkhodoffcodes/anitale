export interface StoryPage {
  pageNumber: number;
  text: string;
  imagePrompt: string;
  imageData?: string | null; // Base64 string
  isLoadingImage?: boolean;
  audioData?: string | null; // Base64 audio string
  isGeneratingAudio?: boolean;
}

export interface Story {
  title: string;
  pages: StoryPage[];
}

export enum GenerationStatus {
  IDLE = 'IDLE',
  GENERATING_STORY = 'GENERATING_STORY',
  GENERATING_IMAGES = 'GENERATING_IMAGES',
  COMPLETE = 'COMPLETE',
  ERROR = 'ERROR'
}