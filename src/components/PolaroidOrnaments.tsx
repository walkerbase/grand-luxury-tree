import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { randomChaosPosition, randomTreePosition, type TreeState } from '../utils/treeMath';

interface PolaroidOrnamentsProps {
  treeState: TreeState;
  customImages?: string[];
}

interface PolaroidSpec {
  id: number;
  chaosPos: THREE.Vector3;
  targetPos: THREE.Vector3;
  targetQuat: THREE.Quaternion;
  chaosQuat: THREE.Quaternion;
  caption: string;
  palette: [string, string, string];
  phase: number;
}

const CAPTIONS = [
  'GRAND LUXURY 2026',
  'EMERALD & GOLD',
  'WINTER GALA NIGHT',
  'GOLDEN WISHES',
  'FIFTH AVE LIGHTS',
  'MIDNIGHT CHAMPAGNE',
  'STARLIGHT EVE',
  'ROYAL EVERGREEN',
  'VELVET NOEL',
  'RADIANT SEASON',
  'CROWN & PINE',
  'MERRY & BRIGHT',
  'TIMELESS SPARKLE',
  'GILDED MEMORIES',
  'WINTER PALACE',
  'ETERNAL GLOW',
  'SOIRÉE DORÉE',
  'HOLIDAY MAGIC',
];

const PHOTO_PALETTES: [string, string, string][] = [
  ['#043927', '#fbbf24', '#fef3c7'],
  ['#1e1b4b', '#f59e0b', '#fde68a'],
  ['#450a0a', '#fbbf24', '#fca5a5'],
  ['#064e3b', '#34d399', '#fde68a'],
  ['#172554', '#60a5fa', '#fef08a'],
  ['#27272a', '#d4af37', '#fafafa'],
];

function createPolaroidTexture(
  caption: string,
  palette: [string, string, string],
  seed: number,
  imgEl?: HTMLImageElement
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 310;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Classic Polaroid warm ivory card
    ctx.fillStyle = '#faf6ee';
    ctx.fillRect(0, 0, 256, 310);

    // Subtle gold hairline outer border
    ctx.strokeStyle = '#d4af37';
    ctx.lineWidth = 3;
    ctx.strokeRect(4, 4, 248, 302);

    // Photo window
    const px = 18;
    const py = 18;
    const pw = 220;
    const ph = 220;

    if (imgEl) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(px, py, pw, ph);
      ctx.clip();
      const aspect = imgEl.width / imgEl.height;
      let dw = pw;
      let dh = ph;
      let dx = px;
      let dy = py;
      if (aspect > 1) {
        dw = ph * aspect;
        dx = px - (dw - pw) / 2;
      } else {
        dh = pw / aspect;
        dy = py - (dh - ph) / 2;
      }
      ctx.drawImage(imgEl, dx, dy, dw, dh);
      ctx.restore();
    } else {
      // Procedural luxury holiday bokeh & gold silhouette art
      const grad = ctx.createLinearGradient(px, py, px + pw, py + ph);
      grad.addColorStop(0, palette[0]);
      grad.addColorStop(1, '#090d0b');
      ctx.fillStyle = grad;
      ctx.fillRect(px, py, pw, ph);

      // Festive bokeh circles
      for (let i = 0; i < 18; i++) {
        const bx = px + (((seed * 73 + i * 47) % 100) / 100) * pw;
        const by = py + (((seed * 31 + i * 89) % 100) / 100) * ph;
        const br = 6 + ((i * 13 + seed) % 22);
        ctx.fillStyle = i % 3 === 0 ? `${palette[1]}55` : `${palette[2]}33`;
        ctx.beginPath();
        ctx.arc(bx, by, br, 0, Math.PI * 2);
        ctx.fill();
      }

      // Golden Christmas star / tree emblem in center
      ctx.strokeStyle = palette[1];
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(128, 65);
      ctx.lineTo(165, 175);
      ctx.lineTo(91, 175);
      ctx.closePath();
      ctx.stroke();

      ctx.fillStyle = palette[2];
      ctx.beginPath();
      ctx.arc(128, 60, 7, 0, Math.PI * 2);
      ctx.fill();
    }

    // Photo inner gold rim
    ctx.strokeStyle = 'rgba(212, 175, 55, 0.55)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(px, py, pw, ph);

    // Handwritten-style bottom caption
    ctx.fillStyle = '#3f2e18';
    ctx.font = 'italic 600 15px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(caption, 128, 276);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function PolaroidOrnaments({ treeState, customImages = [] }: PolaroidOrnamentsProps) {
  const groupRefs = useRef<(THREE.Group | null)[]>([]);

  const specs = useMemo<PolaroidSpec[]>(() => {
    const count = 20;
    const dummyObj = new THREE.Object3D();
    return Array.from({ length: count }).map((_, i) => {
      const angle = (i / count) * Math.PI * 2 * 2.5 + Math.random() * 0.3;
      const targetPos = randomTreePosition(1.03, angle);
      const chaosPos = randomChaosPosition(8.0, 15.5);

      // Face outward from center axis
      dummyObj.position.copy(targetPos);
      dummyObj.lookAt(targetPos.x * 2.2, targetPos.y + 0.15, targetPos.z * 2.2);
      // Slight natural hanging tilt
      dummyObj.rotateZ((Math.random() - 0.5) * 0.22);
      const targetQuat = dummyObj.quaternion.clone();

      const chaosQuat = new THREE.Quaternion().setFromEuler(
        new THREE.Euler(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI)
      );

      return {
        id: i,
        chaosPos,
        targetPos,
        targetQuat,
        chaosQuat,
        caption: CAPTIONS[i % CAPTIONS.length],
        palette: PHOTO_PALETTES[i % PHOTO_PALETTES.length],
        phase: Math.random() * Math.PI * 2,
      };
    });
  }, []);

  const textures = useMemo(() => {
    return specs.map((s) => createPolaroidTexture(s.caption, s.palette, s.id + 1));
  }, [specs]);

  // Load any user-uploaded custom images into the first N Polaroid frames
  useEffect(() => {
    if (customImages.length === 0) return;
    customImages.forEach((src, idx) => {
      const targetIdx = idx % specs.length;
      const img = new Image();
      img.onload = () => {
        const newTex = createPolaroidTexture(
          `MY MEMORY #${idx + 1}`,
          specs[targetIdx].palette,
          targetIdx + 1,
          img
        );
        const grp = groupRefs.current[targetIdx];
        if (grp) {
          const mesh = grp.children[0] as THREE.Mesh | undefined;
          if (mesh && mesh.material instanceof THREE.MeshStandardMaterial) {
            mesh.material.map = newTex;
            mesh.material.needsUpdate = true;
          }
        }
      };
      img.src = src;
    });
  }, [customImages, specs]);

  useFrame((state, delta) => {
    const isFormed = treeState === 'FORMED';
    const alpha = 1 - Math.exp(-2.8 * delta);
    const time = state.clock.elapsedTime;

    for (let i = 0; i < specs.length; i++) {
      const grp = groupRefs.current[i];
      if (!grp) continue;
      const s = specs[i];

      const destPos = isFormed ? s.targetPos : s.chaosPos;
      const destQuat = isFormed ? s.targetQuat : s.chaosQuat;

      grp.position.lerp(destPos, alpha);
      grp.quaternion.slerp(destQuat, alpha);

      if (!isFormed) {
        grp.position.y += Math.sin(time * 1.1 + s.phase) * 0.008;
        grp.rotation.y += 0.28 * delta;
      }
    }
  });

  return (
    <group>
      {specs.map((s, idx) => (
        <group
          key={s.id}
          ref={(el) => {
            groupRefs.current[idx] = el;
          }}
          position={s.targetPos}
          quaternion={s.targetQuat}
        >
          {/* Polaroid Frame */}
          <mesh>
            <boxGeometry args={[0.74, 0.9, 0.025]} />
            <meshStandardMaterial
              map={textures[idx]}
              roughness={0.35}
              metalness={0.12}
              envMapIntensity={1.1}
            />
          </mesh>
          {/* Golden Hanging Ring */}
          <mesh position={[0, 0.48, 0]}>
            <torusGeometry args={[0.055, 0.014, 10, 24]} />
            <meshStandardMaterial color="#ffd700" metalness={0.95} roughness={0.12} />
          </mesh>
        </group>
      ))}
    </group>
  );
}
