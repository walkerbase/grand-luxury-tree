import { FilesetResolver, HandLandmarker, type NormalizedLandmark } from '@mediapipe/tasks-vision';

export type HandOpenness = 'OPEN' | 'CLOSED' | 'NEUTRAL';

export interface HandDetectionResult {
  openness: HandOpenness;
  palmPos: { x: number; y: number };
}

function dist(a: NormalizedLandmark, b: NormalizedLandmark): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function isFingerExtended(
  landmarks: NormalizedLandmark[],
  tipIdx: number,
  pipIdx: number,
  mcpIdx: number
): boolean {
  const wrist = landmarks[0];
  return (
    dist(wrist, landmarks[tipIdx]) > dist(wrist, landmarks[pipIdx]) * 1.02 &&
    dist(wrist, landmarks[tipIdx]) > dist(wrist, landmarks[mcpIdx]) * 1.08
  );
}

export function analyzeHand(landmarks: NormalizedLandmark[]): HandDetectionResult {
  const palmCenter = landmarks[9];
  const palmPos = {
    x: Math.min(1, Math.max(0, 1 - palmCenter.x)),
    y: Math.min(1, Math.max(0, palmCenter.y)),
  };

  const extended = [
    isFingerExtended(landmarks, 8, 6, 5),
    isFingerExtended(landmarks, 12, 10, 9),
    isFingerExtended(landmarks, 16, 14, 13),
    isFingerExtended(landmarks, 20, 18, 17),
  ].filter(Boolean).length;

  let openness: HandOpenness = 'NEUTRAL';
  if (extended >= 3) {
    openness = 'OPEN';
  } else if (extended <= 1) {
    openness = 'CLOSED';
  }

  return { openness, palmPos };
}

let cachedLandmarker: HandLandmarker | null = null;

export async function createHandLandmarker(): Promise<HandLandmarker> {
  if (cachedLandmarker) return cachedLandmarker;

  const vision = await FilesetResolver.forVisionTasks(
    'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.17/wasm'
  );

  cachedLandmarker = await HandLandmarker.createFromOptions(vision, {
    baseOptions: {
      modelAssetPath:
        'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task',
      delegate: 'GPU',
    },
    runningMode: 'VIDEO',
    numHands: 1,
    minHandDetectionConfidence: 0.45,
    minHandPresenceConfidence: 0.45,
    minTrackingConfidence: 0.45,
  });

  return cachedLandmarker;
}
