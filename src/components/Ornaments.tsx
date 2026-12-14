import { useFrame } from '@react-three/fiber';
import { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import {
  randomChaosPosition,
  randomTreePosition,
  TREE_BASE_Y,
  TREE_HEIGHT,
  type TreeState,
} from '../utils/treeMath';

interface OrnamentsProps {
  treeState: TreeState;
}

interface OrnamentItem {
  chaosPos: THREE.Vector3;
  targetPos: THREE.Vector3;
  currentPos: THREE.Vector3;
  scale: number;
  rotSpeed: THREE.Vector3;
  rotation: THREE.Euler;
  color: THREE.Color;
  phase: number;
}

const GIFT_PALETTE = ['#d4af37', '#991b1b', '#065f46', '#1e3a8a', '#f59e0b'];
const BAUBLE_PALETTE = ['#ffd700', '#e5e4e2', '#047857', '#dc2626', '#fbbf24'];
const LIGHT_PALETTE = ['#fde68a', '#ffd700', '#fef08a', '#34d399'];

function buildItems(
  count: number,
  palette: string[],
  minScale: number,
  maxScale: number,
  surfaceBias: number
): OrnamentItem[] {
  return Array.from({ length: count }).map((_, i) => {
    const chaosPos = randomChaosPosition(7.0, 16.0);
    const targetPos = randomTreePosition(surfaceBias);
    return {
      chaosPos,
      targetPos,
      currentPos: targetPos.clone(),
      scale: minScale + Math.random() * (maxScale - minScale),
      rotSpeed: new THREE.Vector3(
        (Math.random() - 0.5) * 0.8,
        (Math.random() - 0.5) * 1.1,
        (Math.random() - 0.5) * 0.8
      ),
      rotation: new THREE.Euler(
        Math.random() * Math.PI,
        Math.random() * Math.PI,
        Math.random() * Math.PI
      ),
      color: new THREE.Color(palette[i % palette.length]),
      phase: Math.random() * Math.PI * 2,
    };
  });
}

export function Ornaments({ treeState }: OrnamentsProps) {
  const giftRef = useRef<THREE.InstancedMesh | null>(null);
  const baubleRef = useRef<THREE.InstancedMesh | null>(null);
  const lightRef = useRef<THREE.InstancedMesh | null>(null);
  const topperRef = useRef<THREE.Group | null>(null);

  const gifts = useMemo(() => buildItems(75, GIFT_PALETTE, 0.24, 0.42, 0.82), []);
  const baubles = useMemo(() => buildItems(180, BAUBLE_PALETTE, 0.14, 0.25, 0.92), []);
  const lights = useMemo(() => buildItems(260, LIGHT_PALETTE, 0.055, 0.095, 0.96), []);

  const dummy = useMemo(() => new THREE.Object3D(), []);
  const topperChaos = useMemo(() => new THREE.Vector3(0, 11.5, 0), []);
  const topperTarget = useMemo(() => new THREE.Vector3(0, TREE_BASE_Y + TREE_HEIGHT + 0.55, 0), []);

  useLayoutEffect(() => {
    const applyColors = (mesh: THREE.InstancedMesh | null, items: OrnamentItem[]) => {
      if (!mesh) return;
      items.forEach((item, idx) => {
        mesh.setColorAt(idx, item.color);
      });
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    };
    applyColors(giftRef.current, gifts);
    applyColors(baubleRef.current, baubles);
    applyColors(lightRef.current, lights);
  }, [gifts, baubles, lights]);

  useFrame((state, delta) => {
    const isFormed = treeState === 'FORMED';
    const time = state.clock.elapsedTime;

    const updateTier = (
      mesh: THREE.InstancedMesh | null,
      items: OrnamentItem[],
      weightLerpSpeed: number,
      spinInChaos: boolean
    ) => {
      if (!mesh) return;
      const alpha = 1 - Math.exp(-weightLerpSpeed * delta);
      for (let i = 0; i < items.length; i++) {
        const it = items[i];
        const dest = isFormed ? it.targetPos : it.chaosPos;
        it.currentPos.lerp(dest, alpha);

        if (!isFormed && spinInChaos) {
          it.rotation.x += it.rotSpeed.x * delta;
          it.rotation.y += it.rotSpeed.y * delta;
        } else if (isFormed) {
          it.rotation.y += 0.25 * delta;
        }

        dummy.position.copy(it.currentPos);
        if (!isFormed) {
          dummy.position.y += Math.sin(time * 1.2 + it.phase) * 0.06;
        }
        dummy.rotation.copy(it.rotation);
        dummy.scale.setScalar(it.scale);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    };

    // Different physical weights: Heavy gifts (2.0), Light baubles (3.8), Ultra-light fairy lights (6.5)
    updateTier(giftRef.current, gifts, 2.0, true);
    updateTier(baubleRef.current, baubles, 3.8, true);
    updateTier(lightRef.current, lights, 6.5, false);

    if (topperRef.current) {
      const dest = isFormed ? topperTarget : topperChaos;
      topperRef.current.position.lerp(dest, 1 - Math.exp(-3.0 * delta));
      topperRef.current.rotation.y += 0.7 * delta;
      const pulse = 1 + Math.sin(time * 2.5) * 0.06;
      topperRef.current.scale.setScalar(pulse);
    }
  });

  return (
    <group>
      {/* Heavy Gift Boxes */}
      <instancedMesh ref={giftRef} args={[undefined, undefined, gifts.length]} castShadow>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial metalness={0.75} roughness={0.22} envMapIntensity={1.6} />
      </instancedMesh>

      {/* Light Metallic Baubles */}
      <instancedMesh ref={baubleRef} args={[undefined, undefined, baubles.length]}>
        <sphereGeometry args={[1, 20, 20]} />
        <meshStandardMaterial metalness={0.92} roughness={0.1} envMapIntensity={2.0} />
      </instancedMesh>

      {/* Ultra-Light Emissive Fairy Lights (triggers Bloom > 0.8) */}
      <instancedMesh ref={lightRef} args={[undefined, undefined, lights.length]}>
        <sphereGeometry args={[1, 12, 12]} />
        <meshStandardMaterial
          emissive="#ffd700"
          emissiveIntensity={2.8}
          roughness={0.15}
          toneMapped={false}
        />
      </instancedMesh>

      {/* Grand Luxury Gold Star Topper */}
      <group ref={topperRef} position={[0, TREE_BASE_Y + TREE_HEIGHT + 0.55, 0]}>
        <mesh>
          <octahedronGeometry args={[0.72, 0]} />
          <meshStandardMaterial
            color="#ffd700"
            emissive="#fbbf24"
            emissiveIntensity={2.2}
            metalness={0.95}
            roughness={0.1}
            toneMapped={false}
          />
        </mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.98, 0.045, 16, 48]} />
          <meshStandardMaterial
            color="#fde68a"
            emissive="#f59e0b"
            emissiveIntensity={1.6}
            metalness={1}
            roughness={0.08}
            toneMapped={false}
          />
        </mesh>
      </group>
    </group>
  );
}
