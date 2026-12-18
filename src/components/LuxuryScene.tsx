import { Environment, Lightformer, OrbitControls, Sparkles } from '@react-three/drei';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Bloom, EffectComposer } from '@react-three/postprocessing';
import { useRef } from 'react';
import * as THREE from 'three';
import type { TreeState } from '../utils/treeMath';
import { Foliage } from './Foliage';
import { Ornaments } from './Ornaments';
import { PolaroidOrnaments } from './PolaroidOrnaments';

interface HandViewTarget {
  x: number;
  y: number;
  active: boolean;
}

interface LuxurySceneProps {
  treeState: TreeState;
  handTarget: HandViewTarget;
  customImages: string[];
}

function CameraRig({ handTarget }: { handTarget: HandViewTarget }) {
  const { camera } = useThree();
  const azimuthRef = useRef(0);
  const polarElevRef = useRef(0.13);
  const radiusRef = useRef(20.2);
  const wasActiveRef = useRef(false);

  useFrame((_, delta) => {
    const targetCenter = new THREE.Vector3(0, 1.4, 0);

    if (!handTarget.active) {
      wasActiveRef.current = false;
      return;
    }

    // Initialize spherical coords from current camera position on activation so there is no zoom jump
    if (!wasActiveRef.current) {
      wasActiveRef.current = true;
      const offset = camera.position.clone().sub(targetCenter);
      radiusRef.current = Math.max(12, offset.length());
      azimuthRef.current = Math.atan2(offset.x, offset.z);
      polarElevRef.current = Math.asin(
        THREE.MathUtils.clamp(offset.y / radiusRef.current, -0.6, 0.7)
      );
    }

    // Map mirrored hand x [0..1] -> azimuth, hand y [0..1] -> elevation angle (constant radius!)
    const targetAzimuth = (handTarget.x - 0.5) * 2.1;
    const targetElevAngle = -0.05 + (1 - handTarget.y) * 0.45;

    const alpha = 1 - Math.exp(-4.5 * delta);
    azimuthRef.current = THREE.MathUtils.lerp(azimuthRef.current, targetAzimuth, alpha);
    polarElevRef.current = THREE.MathUtils.lerp(polarElevRef.current, targetElevAngle, alpha);

    const r = radiusRef.current;
    const cosElev = Math.cos(polarElevRef.current);
    camera.position.x = targetCenter.x + r * cosElev * Math.sin(azimuthRef.current);
    camera.position.z = targetCenter.z + r * cosElev * Math.cos(azimuthRef.current);
    camera.position.y = targetCenter.y + r * Math.sin(polarElevRef.current);
    camera.lookAt(targetCenter);
  });

  return null;
}

function LuxuryPedestal() {
  return (
    <group position={[0, -4.55, 0]}>
      <mesh receiveShadow>
        <cylinderGeometry args={[4.6, 5.1, 0.45, 64]} />
        <meshStandardMaterial color="#052e20" metalness={0.65} roughness={0.25} />
      </mesh>
      <mesh position={[0, 0.24, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[4.62, 0.06, 16, 96]} />
        <meshStandardMaterial
          color="#ffd700"
          emissive="#f59e0b"
          emissiveIntensity={0.9}
          metalness={0.95}
          roughness={0.1}
        />
      </mesh>
    </group>
  );
}

export function LuxuryScene({ treeState, handTarget, customImages }: LuxurySceneProps) {
  return (
    <Canvas
      camera={{ position: [0, 4, 20], fov: 45 }}
      dpr={[1, 2]}
      gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.1 }}
      className="w-full h-full"
    >
      <color attach="background" args={['#030b07']} />
      <fog attach="fog" args={['#030b07', 24, 52]} />

      {/* Procedural Offline Luxury Lobby Environment (no external HDRI network request) */}
      <Environment resolution={256} frames={1}>
        <Lightformer
          form="ring"
          intensity={2.4}
          color="#fde68a"
          position={[0, 10, 0]}
          rotation={[Math.PI / 2, 0, 0]}
          scale={12}
        />
        <Lightformer
          form="rect"
          intensity={2.2}
          color="#fef3c7"
          position={[12, 4, 8]}
          rotation={[0, -Math.PI / 3, 0]}
          scale={[10, 8, 1]}
        />
        <Lightformer
          form="rect"
          intensity={1.6}
          color="#fbbf24"
          position={[-12, 3, -6]}
          rotation={[0, (Math.PI * 2) / 3, 0]}
          scale={[10, 6, 1]}
        />
        <Lightformer
          form="rect"
          intensity={1.1}
          color="#10b981"
          position={[0, -6, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          scale={[18, 18, 1]}
        />
        <Lightformer
          form="circle"
          intensity={1.8}
          color="#fffbeb"
          position={[0, 2, 14]}
          rotation={[0, Math.PI, 0]}
          scale={6}
        />
      </Environment>

      {/* Dramatic Trump-style Warm Gold & Emerald Key Lights */}
      <ambientLight intensity={0.25} color="#064e3b" />
      <spotLight
        position={[10, 18, 12]}
        angle={0.45}
        penumbra={0.8}
        intensity={2.4}
        color="#fde68a"
      />
      <pointLight position={[-10, 6, -10]} intensity={1.4} color="#10b981" />
      <pointLight position={[0, 2, 8]} intensity={1.1} color="#fbbf24" />

      {/* Luxury Christmas Tree Systems */}
      <group position={[0, 0, 0]}>
        <Foliage treeState={treeState} />
        <Ornaments treeState={treeState} />
        <PolaroidOrnaments treeState={treeState} customImages={customImages} />
        <LuxuryPedestal />
      </group>

      {/* Ambient Floating Gold Dust */}
      <Sparkles count={160} scale={[18, 15, 18]} size={2.4} speed={0.35} color="#ffd700" />

      {/* Camera Control: Hand movement overrides smoothly, mouse OrbitControls always available */}
      <CameraRig handTarget={handTarget} />
      <OrbitControls
        enabled={!handTarget.active}
        enablePan={false}
        minDistance={10}
        maxDistance={34}
        maxPolarAngle={Math.PI * 0.62}
        target={[0, 1.4, 0]}
        autoRotate={!handTarget.active && treeState === 'FORMED'}
        autoRotateSpeed={0.55}
      />

      {/* Cinematic Postprocessing Bloom (Threshold 0.8, Intensity 1.2) */}
      <EffectComposer>
        <Bloom luminanceThreshold={0.8} intensity={1.2} mipmapBlur />
      </EffectComposer>
    </Canvas>
  );
}
