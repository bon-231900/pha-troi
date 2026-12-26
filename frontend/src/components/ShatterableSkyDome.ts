import * as THREE from 'three';
import {
  SKY_SHATTER_DURATION_SEC,
  SKY_SHATTER_FRAGMENT_COUNT,
  createSkyShatterFragments,
  evaluateSkyShardTransform,
} from '../game/rules';

export const SKY_DOME_VERTEX_SHADER = `
  uniform float uTime;
  uniform float uCrackProgress;

  varying vec3 vUnitDir;
  varying vec3 vNormalDir;
  varying float vDisplacement;

  float hash31(vec3 p) {
    p = fract(p * 0.1031);
    p += dot(p, p.yzx + 33.33);
    return fract((p.x + p.y) * p.z);
  }

  void main() {
    vec3 unitDir = normalize(position);
    vUnitDir = unitDir;
    vNormalDir = normalize(normalMatrix * normal);

    vec3 displaced = position;
    float dispAmount = 0.0;

    // When uCrackProgress > 0.8: Vertex displacement shader jitters & warps the sky dome surface
    if (uCrackProgress > 0.8) {
      float cataclysm = clamp((uCrackProgress - 0.8) / 0.2, 0.0, 1.0);
      float cellPulse = sin(unitDir.x * 14.0 + uTime * 28.0) *
                        cos(unitDir.y * 12.0 - uTime * 32.0) *
                        sin(unitDir.z * 14.0 + uTime * 24.0);
      float highFreqJitter = (hash31(floor(unitDir * 12.0) + vec3(floor(uTime * 20.0))) - 0.5) * 2.0;
      dispAmount = (cellPulse * 0.22 + highFreqJitter * 0.18) * cataclysm;
      displaced += normal * dispAmount;
    }

    vDisplacement = dispAmount;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(displaced, 1.0);
  }
`;

export const SKY_DOME_FRAGMENT_SHADER = `
  uniform float uTime;
  uniform float uCrackProgress;

  varying vec3 vUnitDir;
  varying vec3 vNormalDir;
  varying float vDisplacement;

  // 3D Hash for Voronoi cellular feature points
  vec3 hash33(vec3 p) {
    p = vec3(
      dot(p, vec3(127.1, 311.7, 74.7)),
      dot(p, vec3(269.5, 183.3, 246.1)),
      dot(p, vec3(113.5, 271.9, 124.6))
    );
    return fract(sin(p) * 43758.5453123);
  }

  // 3D Voronoi Noise returning (F1: closest distance, F2: second closest distance, cellId)
  // F2 - F1 produces crisp polygonal cellular fracture lines across the 3D hemisphere
  vec3 voronoi3D(vec3 x) {
    vec3 n = floor(x);
    vec3 f = fract(x);

    float f1 = 8.0;
    float f2 = 8.0;
    float cellId = 0.0;

    for (int k = -1; k <= 1; k++) {
      for (int j = -1; j <= 1; j++) {
        for (int i = -1; i <= 1; i++) {
          vec3 g = vec3(float(i), float(j), float(k));
          vec3 o = hash33(n + g);
          vec3 r = g + (0.5 + 0.42 * sin(o * 6.2831)) - f;
          float d = dot(r, r);

          if (d < f1) {
            f2 = f1;
            f1 = d;
            cellId = o.x;
          } else if (d < f2) {
            f2 = d;
          }
        }
      }
    }

    return vec3(sqrt(f1), sqrt(f2), cellId);
  }

  void main() {
    vec3 dir = normalize(vUnitDir);
    float distFromZenith = length(dir.xz - vec2(0.0, 0.12));
    // Continuous stress, spreading, rupture and collapse at 100, 75, 40 and 15% HP.
    float crackPhase = 0.17 * smoothstep(0.0, 0.25, uCrackProgress)
                     + 0.30 * smoothstep(0.25, 0.60, uCrackProgress)
                     + 0.33 * smoothstep(0.60, 0.85, uCrackProgress)
                     + 0.20 * smoothstep(0.85, 1.0, uCrackProgress);
    float maxReach = mix(0.50, 1.25, crackPhase);
    float radialMask = 1.0 - smoothstep(maxReach - 0.28, maxReach, distFromZenith);
    if (radialMask <= 0.01) {
      discard;
    }

    // Single fast 3D Voronoi pass for crisp glowing fractures (saves ~60% fragment work vs dual pass)
    vec3 warp = sin(dir.yzx * 58.0 + sin(dir.zxy * 109.0)) * 0.041;
    vec3 vPrimary = voronoi3D(dir * 5.2 + warp);
    float edgePrimary = vPrimary.y - vPrimary.x;

    float cataclysm = clamp((uCrackProgress - 0.8) / 0.2, 0.0, 1.0);
    float primaryWidth = mix(0.025, 0.145, pow(crackPhase, 1.2)) + cataclysm * 0.065;

    float primaryCrack = (1.0 - smoothstep(primaryWidth * 0.12, primaryWidth, edgePrimary)) * radialMask;
    float crackHalo = exp(-edgePrimary * mix(22.0, 9.0, crackPhase)) * radialMask * (0.35 + 0.65 * crackPhase);

    vec3 deepMagmaOrange = vec3(1.0, 0.34, 0.06);
    vec3 brightDivineGold = vec3(1.0, 0.84, 0.28);
    vec3 whiteHotCore = vec3(1.0, 0.98, 0.9);
    vec3 lacquerRed = vec3(0.83, 0.32, 0.22);

    vec3 fissureColor = mix(deepMagmaOrange, brightDivineGold, primaryCrack);
    fissureColor = mix(fissureColor, whiteHotCore, pow(primaryCrack, 2.4));

    if (cataclysm > 0.0) {
      float lightningArc = step(0.62, sin(vPrimary.z * 32.0 + uTime * 22.0)) * cataclysm;
      fissureColor = mix(fissureColor, lacquerRed, lightningArc * 0.72);
    }

    vec3 outColor = deepMagmaOrange * crackHalo * (0.85 + cataclysm * 0.9) + fissureColor * primaryCrack * (1.35 + cataclysm * 0.95);
    float outAlpha = (0.16 + 0.7 * crackPhase) * clamp(primaryCrack * 0.95 + crackHalo * 0.45, 0.0, 1.0);
    if (outAlpha <= 0.02) {
      discard;
    }

    gl_FragColor = vec4(outColor, outAlpha);
  }
`;

export interface ShatterableSkyDomeController {
  group: THREE.Group;
  domeMesh: THREE.Mesh;
  shatterInstancedMesh: THREE.InstancedMesh;
  update: (elapsedSec: number, dt: number, crackProgress: number) => void;
  triggerSkyShatter: () => void;
  resetSkyDome: () => void;
  isShattered: () => boolean;
  getFragmentCount: () => number;
  dispose: () => void;
}

/**
 * Builds the 3D VÒM TRỜI NỨT VỠ (Shatterable Sky Dome) hemisphere + 1,500 Voronoi shard InstancedMesh.
 */
export function createShatterableSkyDome(): ShatterableSkyDomeController {
  const group = new THREE.Group();

  // 1. MESH CƠ SỞ: Inverted Hemisphere (phiLength = Math.PI * 2, thetaLength = Math.PI / 2)
  // Encloses the entire upper forge stage
  const domeGeo = new THREE.SphereGeometry(
    11.5,
    64,
    36,
    0,
    Math.PI * 2,
    0,
    Math.PI / 2
  );

  const domeUniforms = {
    uTime: { value: 0 },
    uCrackProgress: { value: 0 },
  };

  const domeMat = new THREE.ShaderMaterial({
    uniforms: domeUniforms,
    vertexShader: SKY_DOME_VERTEX_SHADER,
    fragmentShader: SKY_DOME_FRAGMENT_SHADER,
    side: THREE.DoubleSide,
    transparent: true,
    depthWrite: false,
    fog: false,
  });

  const domeMesh = new THREE.Mesh(domeGeo, domeMat);
  // Tilt backward (-1.42 rad) so the hemisphere's zenith apex sits right in the upper sky above the Anvil & Hammer
  // and the hemisphere completely encloses the entire camera view behind the forge!
  domeMesh.position.set(0, 0.2, 0.5);
  domeMesh.rotation.x = -1.42;
  domeMesh.renderOrder = 0;
  group.add(domeMesh);

  // 2. SHATTER SYSTEM (HP = 0): InstancedMesh of 1,500 sharp triangular Voronoi fragments
  const shardGeo = new THREE.ConeGeometry(0.42, 0.14, 3);
  shardGeo.rotateX(Math.PI / 2);

  const shardMat = new THREE.MeshStandardMaterial({
    color: 0x392719,
    metalness: 0.88,
    roughness: 0.25,
    emissive: new THREE.Color(0xff9500),
    emissiveIntensity: 2.2,
    side: THREE.DoubleSide,
    fog: false,
  });

  const shatterInstancedMesh = new THREE.InstancedMesh(
    shardGeo,
    shardMat,
    SKY_SHATTER_FRAGMENT_COUNT
  );
  shatterInstancedMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  shatterInstancedMesh.visible = false;
  shatterInstancedMesh.frustumCulled = false;
  shatterInstancedMesh.renderOrder = 4;
  group.add(shatterInstancedMesh);

  // Color variation per Voronoi shard (Gold, Magma Orange, Cinnabar, Dark Metallic Iron)
  const shardColor = new THREE.Color();
  for (let i = 0; i < SKY_SHATTER_FRAGMENT_COUNT; i++) {
    const r = i % 5;
    if (r === 0) shardColor.setHex(0xffd23f);
    else if (r === 1) shardColor.setHex(0xff5500);
    else if (r === 2) shardColor.setHex(0xd4523b);
    else shardColor.setHex(0x4c3e32);
    shatterInstancedMesh.setColorAt(i, shardColor);
  }
  if (shatterInstancedMesh.instanceColor) {
    shatterInstancedMesh.instanceColor.needsUpdate = true;
  }

  let shatterState = createSkyShatterFragments(SKY_SHATTER_FRAGMENT_COUNT, 9.2);
  let shattered = false;
  let shatterElapsed = 0;

  const dummy = new THREE.Object3D();

  const updateShatterInstances = (elapsedShatter: number) => {
    for (let i = 0; i < SKY_SHATTER_FRAGMENT_COUNT; i++) {
      const tr = evaluateSkyShardTransform(
        shatterState,
        i,
        elapsedShatter,
        SKY_SHATTER_DURATION_SEC
      );
      dummy.position.set(tr.x, tr.y, tr.z);
      dummy.rotation.set(tr.rx, tr.ry, tr.rz);
      dummy.scale.setScalar(tr.scale);
      dummy.updateMatrix();
      shatterInstancedMesh.setMatrixAt(i, dummy.matrix);
    }
    shatterInstancedMesh.instanceMatrix.needsUpdate = true;
  };

  const triggerSkyShatter = () => {
    shatterState = createSkyShatterFragments(SKY_SHATTER_FRAGMENT_COUNT, 9.2);
    shattered = true;
    shatterElapsed = 0;
    domeMesh.visible = false;
    shatterInstancedMesh.visible = true;
    updateShatterInstances(0);
  };

  const resetSkyDome = () => {
    shattered = false;
    shatterElapsed = 0;
    domeMesh.visible = true;
    shatterInstancedMesh.visible = false;
    domeUniforms.uCrackProgress.value = 0;
  };

  const update = (elapsedSec: number, dt: number, crackProgress: number) => {
    domeUniforms.uTime.value = elapsedSec;
    const clampedCrack = Math.max(0, Math.min(1, crackProgress));
    domeUniforms.uCrackProgress.value = clampedCrack;

    // Auto-trigger sky shatter if crackProgress reaches 1.0 (Boss HP === 0)
    if (clampedCrack >= 1.0 && !shattered) {
      triggerSkyShatter();
    }

    if (shattered) {
      shatterElapsed += dt;
      updateShatterInstances(shatterElapsed);
      if (shatterElapsed >= SKY_SHATTER_DURATION_SEC) {
        shatterInstancedMesh.visible = false;
      }
    }
  };

  const dispose = () => {
    domeGeo.dispose();
    domeMat.dispose();
    shardGeo.dispose();
    shardMat.dispose();
    shatterInstancedMesh.dispose();
  };

  return {
    group,
    domeMesh,
    shatterInstancedMesh,
    update,
    triggerSkyShatter,
    resetSkyDome,
    isShattered: () => shattered,
    getFragmentCount: () => SKY_SHATTER_FRAGMENT_COUNT,
    dispose,
  };
}
