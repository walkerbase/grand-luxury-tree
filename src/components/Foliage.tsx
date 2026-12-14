import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { randomChaosPosition, randomTreePosition, type TreeState } from '../utils/treeMath';

interface FoliageProps {
  treeState: TreeState;
  count?: number;
}

const VERTEX_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uProgress;
  uniform float uPixelRatio;

  attribute vec3 aChaosPos;
  attribute vec3 aTargetPos;
  attribute float aSize;
  attribute vec3 aColor;
  attribute float aPhase;

  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vColor = aColor;

    // Smooth cubic ease
    float p = clamp(uProgress, 0.0, 1.0);
    float ease = p < 0.5 ? 4.0 * p * p * p : 1.0 - pow(-2.0 * p + 2.0, 3.0) / 2.0;

    // Swirl arc during transition
    float swirlAngle = (1.0 - ease) * sin(p * 3.1415926) * 1.4;
    vec3 pos = mix(aChaosPos, aTargetPos, ease);

    float s = sin(swirlAngle);
    float c = cos(swirlAngle);
    pos.xz = mat2(c, -s, s, c) * pos.xz;

    // Gentle breathing / luxury shimmer
    float breathe = sin(uTime * 1.6 + aPhase) * 0.06;
    pos.y += breathe * (0.4 + 0.6 * ease);
    pos.x += cos(uTime * 1.2 + aPhase) * 0.04 * (1.0 - ease * 0.5);

    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPosition;

    gl_PointSize = aSize * uPixelRatio * (26.0 / max(-mvPosition.z, 1.0));
    vAlpha = 0.78 + 0.22 * sin(uTime * 2.5 + aPhase);
  }
`;

const FRAGMENT_SHADER = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vec2 uv = gl_PointCoord - vec2(0.5);
    float d = length(uv);
    if (d > 0.5) discard;

    float core = smoothstep(0.5, 0.05, d);
    float hotspot = smoothstep(0.22, 0.0, d);
    vec3 finalColor = vColor + vec3(0.45, 0.35, 0.1) * hotspot;

    gl_FragColor = vec4(finalColor, core * vAlpha);
  }
`;

export function Foliage({ treeState, count = 14000 }: FoliageProps) {
  const materialRef = useRef<THREE.ShaderMaterial | null>(null);
  const progressRef = useRef(treeState === 'FORMED' ? 1 : 0);

  const { geometry, uniforms } = useMemo(() => {
    const geo = new THREE.BufferGeometry();
    const chaosPositions = new Float32Array(count * 3);
    const targetPositions = new Float32Array(count * 3);
    const dummyPositions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    const phases = new Float32Array(count);

    const deepEmerald = new THREE.Color('#043927');
    const richEmerald = new THREE.Color('#0b6e4f');
    const forestJade = new THREE.Color('#064e3b');
    const luxuryGold = new THREE.Color('#ffd700');

    for (let i = 0; i < count; i++) {
      const chaos = randomChaosPosition(6.5, 17.5);
      const target = randomTreePosition(0.35);

      chaosPositions[i * 3] = chaos.x;
      chaosPositions[i * 3 + 1] = chaos.y;
      chaosPositions[i * 3 + 2] = chaos.z;

      targetPositions[i * 3] = target.x;
      targetPositions[i * 3 + 1] = target.y;
      targetPositions[i * 3 + 2] = target.z;

      dummyPositions[i * 3] = target.x;
      dummyPositions[i * 3 + 1] = target.y;
      dummyPositions[i * 3 + 2] = target.z;

      const r = Math.random();
      const col =
        r < 0.14
          ? luxuryGold.clone().multiplyScalar(1.35) // Gold dust sparkles (triggers Bloom)
          : r < 0.5
            ? deepEmerald
            : r < 0.8
              ? richEmerald
              : forestJade;

      colors[i * 3] = col.r;
      colors[i * 3 + 1] = col.g;
      colors[i * 3 + 2] = col.b;

      sizes[i] = r < 0.14 ? 2.2 + Math.random() * 2.0 : 1.5 + Math.random() * 1.9;
      phases[i] = Math.random() * Math.PI * 2;
    }

    geo.setAttribute('position', new THREE.BufferAttribute(dummyPositions, 3));
    geo.setAttribute('aChaosPos', new THREE.BufferAttribute(chaosPositions, 3));
    geo.setAttribute('aTargetPos', new THREE.BufferAttribute(targetPositions, 3));
    geo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));

    const uni = {
      uTime: { value: 0 },
      uProgress: { value: 1 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
    };

    return { geometry: geo, uniforms: uni };
  }, [count]);

  useFrame((state, delta) => {
    if (!materialRef.current) return;
    const targetProgress = treeState === 'FORMED' ? 1 : 0;
    progressRef.current = THREE.MathUtils.lerp(
      progressRef.current,
      targetProgress,
      1 - Math.exp(-2.6 * delta)
    );
    materialRef.current.uniforms.uTime.value = state.clock.elapsedTime;
    materialRef.current.uniforms.uProgress.value = progressRef.current;
  });

  return (
    <points geometry={geometry} frustumCulled={false}>
      <shaderMaterial
        ref={materialRef}
        vertexShader={VERTEX_SHADER}
        fragmentShader={FRAGMENT_SHADER}
        uniforms={uniforms}
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </points>
  );
}
