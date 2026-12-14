import * as THREE from 'three';

export type TreeState = 'CHAOS' | 'FORMED';

export const TREE_HEIGHT = 11.6;
export const TREE_BASE_Y = -4.2;
export const TREE_MAX_RADIUS = 4.5;

/**
 * Generates a random point inside a 3D spherical space for CHAOS state.
 */
export function randomChaosPosition(minRadius = 7.5, maxRadius = 16.5): THREE.Vector3 {
  const u = Math.random();
  const v = Math.random();
  const theta = u * 2.0 * Math.PI;
  const phi = Math.acos(2.0 * v - 1.0);
  const r = minRadius + Math.cbrt(Math.random()) * (maxRadius - minRadius);

  const x = r * Math.sin(phi) * Math.cos(theta);
  const y = r * Math.cos(phi) + 1.8;
  const z = r * Math.sin(phi) * Math.sin(theta);
  return new THREE.Vector3(x, y, z);
}

/**
 * Generates a point on/inside the conical Christmas tree volume for FORMED state.
 * @param surfaceBias 1.0 = strictly on outer branches, <1 = fills interior
 */
export function randomTreePosition(surfaceBias = 0.85, angleOffset?: number): THREE.Vector3 {
  // Bias height slightly toward bottom so volume distribution feels natural
  const t = 1 - Math.sqrt(Math.random());
  const y = TREE_BASE_Y + t * TREE_HEIGHT;

  // Layered pine bough silhouette
  const tierMod = 1 + 0.14 * Math.sin(t * Math.PI * 10);
  const maxRAtY = TREE_MAX_RADIUS * (1 - t * 0.96) * tierMod;

  const radialFactor = surfaceBias + (1 - surfaceBias) * Math.sqrt(Math.random());
  const r = maxRAtY * radialFactor;
  const theta = angleOffset !== undefined ? angleOffset : Math.random() * Math.PI * 2;

  return new THREE.Vector3(r * Math.cos(theta), y, r * Math.sin(theta));
}
