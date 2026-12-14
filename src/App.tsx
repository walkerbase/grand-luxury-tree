import type { HandLandmarker } from '@mediapipe/tasks-vision';
import { Camera, CameraOff, Hand, ImagePlus, Sparkles, Trees } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { LuxuryScene } from './components/LuxuryScene';
import { analyzeHand, createHandLandmarker, type HandOpenness } from './utils/handTracker';
import type { TreeState } from './utils/treeMath';

export function App() {
  const [treeState, setTreeState] = useState<TreeState>('FORMED');
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraLoading, setCameraLoading] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [handOpenness, setHandOpenness] = useState<HandOpenness>('NEUTRAL');
  const [handTarget, setHandTarget] = useState({ x: 0.5, y: 0.5, active: false });
  const [customImages, setCustomImages] = useState<string[]>([]);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const landmarkerRef = useRef<HandLandmarker | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const smoothPosRef = useRef({ x: 0.5, y: 0.5 });

  const toggleCamera = async () => {
    if (cameraActive) {
      streamRef.current?.getTracks().forEach((t) => {
        t.stop();
      });
      streamRef.current = null;
      setCameraActive(false);
      setHandOpenness('NEUTRAL');
      setHandTarget((prev) => ({ ...prev, active: false }));
      return;
    }

    setCameraLoading(true);
    setCameraError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: 640, height: 480 },
      });
      streamRef.current = stream;
      const landmarker = await createHandLandmarker();
      landmarkerRef.current = landmarker;

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraActive(true);
    } catch (err) {
      console.error(err);
      setCameraError('无法开启摄像头或加载手势模型，您仍可使用按钮与鼠标拖拽交互。');
      streamRef.current?.getTracks().forEach((t) => {
        t.stop();
      });
      streamRef.current = null;
    } finally {
      setCameraLoading(false);
    }
  };

  useEffect(() => {
    if (!cameraActive) return;
    let rafId = 0;
    let lastTime = -1;

    const loop = () => {
      const video = videoRef.current;
      const landmarker = landmarkerRef.current;
      if (video && landmarker && video.readyState >= 2) {
        if (video.currentTime !== lastTime) {
          lastTime = video.currentTime;
          const res = landmarker.detectForVideo(video, performance.now());
          const lm = res.landmarks?.[0];
          if (lm) {
            const { openness, palmPos } = analyzeHand(lm);
            setHandOpenness(openness);

            if (openness === 'OPEN') {
              setTreeState('CHAOS');
            } else if (openness === 'CLOSED') {
              setTreeState('FORMED');
            }

            // EMA smoothing for camera orbit control
            const sx = smoothPosRef.current.x * 0.65 + palmPos.x * 0.35;
            const sy = smoothPosRef.current.y * 0.65 + palmPos.y * 0.35;
            smoothPosRef.current = { x: sx, y: sy };
            setHandTarget({ x: sx, y: sy, active: true });
          } else {
            setHandOpenness('NEUTRAL');
            setHandTarget((prev) => ({ ...prev, active: false }));
          }
        }
      }
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [cameraActive]);

  useEffect(() => {
    return () => {
      streamRef.current?.getTracks().forEach((t) => {
        t.stop();
      });
    };
  }, []);

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    const readers = Array.from(files).map(
      (file) =>
        new Promise<string>((resolve) => {
          const r = new FileReader();
          r.onload = () => resolve(typeof r.result === 'string' ? r.result : '');
          r.readAsDataURL(file);
        })
    );
    void Promise.all(readers).then((urls) => {
      const valid = urls.filter(Boolean);
      if (valid.length > 0) {
        setCustomImages((prev) => [...valid, ...prev].slice(0, 20));
      }
    });
  };

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#030b07] select-none">
      {/* Full-Screen 3D Luxury Canvas */}
      <LuxuryScene treeState={treeState} handTarget={handTarget} customImages={customImages} />

      {/* Top Luxury Header Overlay */}
      <header className="pointer-events-none fixed top-0 inset-x-0 z-20 p-5 sm:p-7 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
        <div className="pointer-events-auto">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-400/40 text-amber-300 text-[11px] tracking-[0.22em] uppercase backdrop-blur-md">
            <Sparkles className="w-3.5 h-3.5" />
            GRAND LUXURY EDITION
          </div>
          <h1 className="mt-2 text-2xl sm:text-4xl font-bold tracking-wider bg-gradient-to-r from-amber-100 via-yellow-300 to-amber-500 bg-clip-text text-transparent drop-shadow-[0_2px_12px_rgba(251,191,36,0.35)]">
            豪华互动圣诞树
          </h1>
          <p className="text-xs sm:text-sm text-emerald-200/75 mt-1">
            深祖母绿 × 高光流金 · 🖐️ 张开手掌释放混沌 · ✊ 握拳聚合成树 · 移动手掌调整视角
          </p>
        </div>

        {/* Right Controls */}
        <div className="pointer-events-auto flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-medium bg-emerald-950/75 hover:bg-emerald-900/80 border border-amber-400/40 text-amber-100 backdrop-blur-md transition-all cursor-pointer"
          >
            <ImagePlus className="w-4 h-4 text-amber-300" />
            上传拍立得照片
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            multiple
            onChange={handlePhotoUpload}
            className="hidden"
          />

          <button
            type="button"
            onClick={toggleCamera}
            disabled={cameraLoading}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-medium border backdrop-blur-md transition-all cursor-pointer ${
              cameraActive
                ? 'bg-emerald-500/25 border-emerald-400/60 text-emerald-100'
                : 'bg-amber-500/20 hover:bg-amber-500/35 border-amber-400/60 text-amber-100 shadow-[0_0_20px_rgba(251,191,36,0.2)]'
            }`}
          >
            {cameraActive ? <CameraOff className="w-4 h-4" /> : <Camera className="w-4 h-4" />}
            {cameraLoading ? '正在唤醒手势识别...' : cameraActive ? '关闭手势控制' : '开启手势控制'}
          </button>
        </div>
      </header>

      {/* Camera Error Toast */}
      {cameraError && (
        <div className="fixed top-24 right-6 z-30 max-w-xs px-4 py-2.5 rounded-xl bg-rose-950/85 border border-rose-400/40 text-rose-200 text-xs backdrop-blur-md">
          {cameraError}
        </div>
      )}

      {/* Bottom Luxury Control Dock */}
      <div className="pointer-events-none fixed bottom-6 inset-x-0 z-20 flex flex-col items-center gap-3 px-4">
        {cameraActive && (
          <div className="pointer-events-auto flex items-center gap-2.5 px-4 py-1.5 rounded-full bg-black/65 border border-amber-400/40 text-xs text-amber-100 backdrop-blur-md">
            <Hand className="w-3.5 h-3.5 text-amber-300" />
            <span>
              {handTarget.active
                ? handOpenness === 'OPEN'
                  ? '🖐️ 手势张开：UNLEASH（混沌散落）'
                  : handOpenness === 'CLOSED'
                    ? '✊ 手势握拳：FORMED（聚合成树）'
                    : '👋 移动手掌中：正在调整 3D 视角'
                : '请将手掌置于摄像头前'}
            </span>
          </div>
        )}

        <div className="pointer-events-auto flex items-center gap-2 p-1.5 rounded-2xl bg-[#04150e]/85 border border-amber-400/35 backdrop-blur-md shadow-[0_10px_40px_rgba(0,0,0,0.65)]">
          <button
            type="button"
            onClick={() => setTreeState('FORMED')}
            className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold tracking-wide transition-all cursor-pointer ${
              treeState === 'FORMED'
                ? 'bg-gradient-to-r from-amber-400 to-yellow-500 text-emerald-950 shadow-[0_0_24px_rgba(251,191,36,0.5)]'
                : 'text-amber-100/80 hover:bg-white/5'
            }`}
          >
            <Trees className="w-4 h-4" />
            FORMED · 聚合成树
          </button>
          <button
            type="button"
            onClick={() => setTreeState('CHAOS')}
            className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold tracking-wide transition-all cursor-pointer ${
              treeState === 'CHAOS'
                ? 'bg-gradient-to-r from-amber-400 to-yellow-500 text-emerald-950 shadow-[0_0_24px_rgba(251,191,36,0.5)]'
                : 'text-amber-100/80 hover:bg-white/5'
            }`}
          >
            <Sparkles className="w-4 h-4" />
            CHAOS · 混沌释放
          </button>
        </div>
      </div>

      {/* Offscreen video element for MediaPipe hand tracking */}
      <video
        ref={videoRef}
        playsInline
        muted
        className="fixed -left-[9999px] top-0 w-1 h-1 opacity-0 pointer-events-none"
      />
    </div>
  );
}

export default App;
