import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Lock,
  RotateCcw,
  Trophy,
} from 'lucide-react';
import type { GameId } from '../types/games';
import {
  TIER_META,
  type EvaluatedAchievement,
  type TrophySculptKind,
} from '../utils/achievements';
import { soundFx } from '../utils/sound';

// Pre-allocated math helpers at module scope to avoid per-frame allocations
const _pointerNdc = new THREE.Vector2();
const _desiredCamPos = new THREE.Vector3();
const _desiredTarget = new THREE.Vector3();
const _forwardDir = new THREE.Vector3();
const _radialOut = new THREE.Vector3();

function detectSoftwareGl(): boolean {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl =
      probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
    if (!gl) return true;
    const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
    if (!debugInfo) return false;
    const rendererStr = String(
      gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL) || ''
    );
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(
      rendererStr
    );
  } catch {
    return false;
  }
}

function createGalleryFloorTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Warm architectural slate-terrazzo tiles
    ctx.fillStyle = '#1b222b';
    ctx.fillRect(0, 0, size, size);

    const tile = size / 4;
    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 4; col++) {
        const isAlt = (row + col) % 2 === 0;
        ctx.fillStyle = isAlt ? '#202833' : '#192029';
        ctx.fillRect(col * tile + 2, row * tile + 2, tile - 4, tile - 4);

        // Subtle brass/stone hairline bevel inside tile
        ctx.strokeStyle = 'rgba(203, 184, 142, 0.08)';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(
          col * tile + 6,
          row * tile + 6,
          tile - 12,
          tile - 12
        );
      }
    }

    // Subtle mineral grain specks
    for (let i = 0; i < 420; i++) {
      const x = ((i * 73) % 499) + 6;
      const y = ((i * 137) % 499) + 6;
      ctx.fillStyle =
        i % 3 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(16,185,129,0.035)';
      ctx.fillRect(x, y, 2, 2);
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(9, 9);
  texture.anisotropy = anisotropy;
  return texture;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(
      size / 2,
      size / 2,
      size * 0.12,
      size / 2,
      size / 2,
      size * 0.5
    );
    grad.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
    grad.addColorStop(0.6, 'rgba(0, 0, 0, 0.28)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildSculptureParts(
  kind: TrophySculptKind,
  primaryMat: THREE.Material,
  secondaryMat: THREE.Material,
  accentMat: THREE.Material,
  unlocked: boolean
): { sculptureGroup: THREE.Group; spinnerPart: THREE.Object3D } {
  const sculptureGroup = new THREE.Group();
  sculptureGroup.name = `trophy-sculpt-${kind}`;

  if (kind === 'chalice') {
    // Part 1: Lathe Chalice Cup Profile (stepped foot + fluted bowl)
    const lathePoints = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.28, 0.0),
      new THREE.Vector2(0.26, 0.07),
      new THREE.Vector2(0.11, 0.15),
      new THREE.Vector2(0.08, 0.34),
      new THREE.Vector2(0.18, 0.43),
      new THREE.Vector2(0.32, 0.68),
      new THREE.Vector2(0.37, 0.92),
      new THREE.Vector2(0.33, 0.94),
      new THREE.Vector2(0.25, 0.66),
      new THREE.Vector2(0.0, 0.54),
    ];
    const cupGeo = new THREE.LatheGeometry(lathePoints, 28);
    const cupMesh = new THREE.Mesh(cupGeo, primaryMat);
    cupMesh.castShadow = true;
    cupMesh.receiveShadow = true;
    sculptureGroup.add(cupMesh);

    // Part 2: Mid-stem contrasting collar ring
    const collarGeo = new THREE.TorusGeometry(0.125, 0.032, 12, 24);
    collarGeo.rotateX(Math.PI / 2);
    const collarMesh = new THREE.Mesh(collarGeo, secondaryMat);
    collarMesh.position.y = 0.25;
    collarMesh.castShadow = true;
    sculptureGroup.add(collarMesh);

    // Part 3 & 4: Twin swept TubeGeometry handles
    const handleCurveRight = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.24, 0.52, 0),
      new THREE.Vector3(0.47, 0.62, 0),
      new THREE.Vector3(0.49, 0.84, 0),
      new THREE.Vector3(0.34, 0.88, 0),
    ]);
    const handleGeoRight = new THREE.TubeGeometry(
      handleCurveRight,
      16,
      0.028,
      10,
      false
    );
    const rightHandle = new THREE.Mesh(handleGeoRight, primaryMat);
    rightHandle.castShadow = true;
    sculptureGroup.add(rightHandle);

    const handleCurveLeft = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.24, 0.52, 0),
      new THREE.Vector3(-0.47, 0.62, 0),
      new THREE.Vector3(-0.49, 0.84, 0),
      new THREE.Vector3(-0.34, 0.88, 0),
    ]);
    const handleGeoLeft = new THREE.TubeGeometry(
      handleCurveLeft,
      16,
      0.028,
      10,
      false
    );
    const leftHandle = new THREE.Mesh(handleGeoLeft, primaryMat);
    leftHandle.castShadow = true;
    sculptureGroup.add(leftHandle);

    // Part 5: Suspended jewel finial core floating in chalice
    const gemGeo = new THREE.OctahedronGeometry(0.13, 0);
    const gemMesh = new THREE.Mesh(
      gemGeo,
      unlocked ? accentMat : secondaryMat
    );
    gemMesh.position.y = 0.96;
    gemMesh.castShadow = true;
    sculptureGroup.add(gemMesh);

    return { sculptureGroup, spinnerPart: gemMesh };
  }

  if (kind === 'crown') {
    // Part 1: Stepped pedestal collar base
    const baseBandGeo = new THREE.CylinderGeometry(0.32, 0.36, 0.14, 16);
    const baseBand = new THREE.Mesh(baseBandGeo, secondaryMat);
    baseBand.position.y = 0.07;
    baseBand.castShadow = true;
    sculptureGroup.add(baseBand);

    // Part 2: Royal metallic crown ring
    const crownBandGeo = new THREE.CylinderGeometry(0.36, 0.31, 0.24, 12);
    const crownBand = new THREE.Mesh(crownBandGeo, primaryMat);
    crownBand.position.y = 0.26;
    crownBand.castShadow = true;
    sculptureGroup.add(crownBand);

    // Part 3: Velvet dome cushion inside crown (matte contrast)
    const cushionGeo = new THREE.SphereGeometry(
      0.27,
      18,
      12,
      0,
      Math.PI * 2,
      0,
      Math.PI * 0.55
    );
    const cushion = new THREE.Mesh(cushionGeo, secondaryMat);
    cushion.position.y = 0.26;
    sculptureGroup.add(cushion);

    // Parts 4-9: 6 Radial crown spires with orb finials
    const spireGroup = new THREE.Group();
    const spireGeo = new THREE.ConeGeometry(0.07, 0.34, 6);
    const tipGeo = new THREE.SphereGeometry(0.042, 10, 10);
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2;
      const r = 0.3;
      const spire = new THREE.Mesh(spireGeo, primaryMat);
      spire.position.set(Math.cos(ang) * r, 0.52, Math.sin(ang) * r);
      spire.castShadow = true;
      spireGroup.add(spire);

      const tip = new THREE.Mesh(tipGeo, unlocked ? accentMat : secondaryMat);
      tip.position.set(Math.cos(ang) * r, 0.71, Math.sin(ang) * r);
      spireGroup.add(tip);
    }
    sculptureGroup.add(spireGroup);

    // Part 10: Center royal cross-crest orb
    const centerCrest = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.14, 0),
      unlocked ? accentMat : secondaryMat
    );
    centerCrest.position.y = 0.66;
    centerCrest.castShadow = true;
    sculptureGroup.add(centerCrest);

    return { sculptureGroup, spinnerPart: centerCrest };
  }

  if (kind === 'wheel') {
    // Part 1: Twin upright bracket forks
    const bracketGeo = new THREE.BoxGeometry(0.1, 0.42, 0.14);
    const leftBracket = new THREE.Mesh(bracketGeo, secondaryMat);
    leftBracket.position.set(-0.18, 0.21, 0);
    leftBracket.castShadow = true;
    sculptureGroup.add(leftBracket);

    const rightBracket = new THREE.Mesh(bracketGeo, secondaryMat);
    rightBracket.position.set(0.18, 0.21, 0);
    rightBracket.castShadow = true;
    sculptureGroup.add(rightBracket);

    // Part 2: Base mounting plate
    const footGeo = new THREE.CylinderGeometry(0.32, 0.36, 0.08, 16);
    const footMesh = new THREE.Mesh(footGeo, secondaryMat);
    footMesh.position.y = 0.04;
    sculptureGroup.add(footMesh);

    // Parts 3-6: Rotating spoked precision wheel assembly
    const wheelHub = new THREE.Group();
    wheelHub.position.y = 0.54;

    const tireGeo = new THREE.TorusGeometry(0.34, 0.068, 14, 32);
    const tireMesh = new THREE.Mesh(tireGeo, secondaryMat);
    tireMesh.castShadow = true;
    wheelHub.add(tireMesh);

    const rimGeo = new THREE.TorusGeometry(0.28, 0.032, 12, 28);
    const rimMesh = new THREE.Mesh(rimGeo, primaryMat);
    wheelHub.add(rimMesh);

    const spokeGeo = new THREE.BoxGeometry(0.045, 0.54, 0.035);
    for (let i = 0; i < 3; i++) {
      const spoke = new THREE.Mesh(spokeGeo, primaryMat);
      spoke.rotation.z = (i * Math.PI) / 3;
      wheelHub.add(spoke);
    }

    const axleCap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.085, 0.085, 0.14, 16),
      unlocked ? accentMat : primaryMat
    );
    axleCap.rotation.x = Math.PI / 2;
    wheelHub.add(axleCap);

    sculptureGroup.add(wheelHub);

    // Part 7: Extruded wing emblem atop wheel
    const wingShape = new THREE.Shape();
    wingShape.moveTo(0, 0);
    wingShape.lineTo(0.32, 0.16);
    wingShape.lineTo(0.24, 0.22);
    wingShape.lineTo(0, 0.09);
    wingShape.lineTo(-0.24, 0.22);
    wingShape.lineTo(-0.32, 0.16);
    wingShape.closePath();

    const wingGeo = new THREE.ExtrudeGeometry(wingShape, {
      depth: 0.04,
      bevelEnabled: true,
      bevelThickness: 0.012,
      bevelSize: 0.01,
      bevelSegments: 2,
    });
    wingGeo.center();
    const wingMesh = new THREE.Mesh(wingGeo, primaryMat);
    wingMesh.position.set(0, 0.98, 0);
    wingMesh.castShadow = true;
    sculptureGroup.add(wingMesh);

    return { sculptureGroup, spinnerPart: wheelHub };
  }

  // 'prism': Geometric Logic Gyroscope & Faceted Core
  // Part 1: Stepped cradle foot
  const cradleGeo = new THREE.CylinderGeometry(0.26, 0.34, 0.14, 8);
  const cradleMesh = new THREE.Mesh(cradleGeo, secondaryMat);
  cradleMesh.position.y = 0.07;
  cradleMesh.castShadow = true;
  sculptureGroup.add(cradleMesh);

  // Part 2: Support neck
  const stemGeo = new THREE.CylinderGeometry(0.075, 0.12, 0.22, 8);
  const stemMesh = new THREE.Mesh(stemGeo, primaryMat);
  stemMesh.position.y = 0.24;
  sculptureGroup.add(stemMesh);

  // Part 3: Outer gimbal ring
  const outerRingGeo = new THREE.TorusGeometry(0.35, 0.032, 12, 32);
  const outerRing = new THREE.Mesh(outerRingGeo, primaryMat);
  outerRing.position.y = 0.66;
  outerRing.rotation.y = Math.PI * 0.18;
  outerRing.castShadow = true;
  sculptureGroup.add(outerRing);

  // Part 4: Inner tilted gimbal ring
  const innerRingGeo = new THREE.TorusGeometry(0.27, 0.025, 10, 28);
  const innerRing = new THREE.Mesh(innerRingGeo, secondaryMat);
  innerRing.position.y = 0.66;
  innerRing.rotation.set(Math.PI * 0.28, Math.PI * 0.4, 0);
  sculptureGroup.add(innerRing);

  // Part 5: Faceted prism core
  const prismGeo = new THREE.OctahedronGeometry(0.19, 0);
  const prismCore = new THREE.Mesh(
    prismGeo,
    unlocked ? accentMat : primaryMat
  );
  prismCore.position.y = 0.66;
  prismCore.castShadow = true;
  sculptureGroup.add(prismCore);

  return { sculptureGroup, spinnerPart: prismCore };
}

interface TrophyRoom3DProps {
  achievements: EvaluatedAchievement[];
  selectedId: string;
  onSelect: (id: string) => void;
  onPlayGame: (gameId: GameId) => void;
  soundEnabled: boolean;
}

interface TrophyAnimNode {
  id: string;
  unlocked: boolean;
  pedestalGroup: THREE.Group;
  sculptGroup: THREE.Group;
  spinnerPart: THREE.Object3D;
  anchorPos: THREE.Vector3;
  facingDir: THREE.Vector3;
  baseSculptY: number;
  phaseOffset: number;
}

export function TrophyRoom3D({
  achievements,
  selectedId,
  onSelect,
  onPlayGame,
  soundEnabled,
}: TrophyRoom3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [filterMode, setFilterMode] = useState<'all' | 'earned' | 'locked'>(
    'all'
  );
  const [contextLost, setContextLost] = useState(false);

  const selectedRef = useRef(selectedId);
  selectedRef.current = selectedId;
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;
  const soundEnabledRef = useRef(soundEnabled);
  soundEnabledRef.current = soundEnabled;

  // Imperative camera focus callback stored in ref so dock / state changes can trigger fly-to
  const focusAchievementRef = useRef<(id: string | null) => void>(() => {});

  const filteredAchievements = useMemo(() => {
    if (filterMode === 'earned') {
      return achievements.filter((a) => a.unlocked);
    }
    if (filterMode === 'locked') {
      return achievements.filter((a) => !a.unlocked);
    }
    return achievements;
  }, [achievements, filterMode]);

  const selectedAchievement = useMemo(
    () =>
      achievements.find((a) => a.id === selectedId) ?? achievements[0] ?? null,
    [achievements, selectedId]
  );

  // Trigger camera focus when selectedId changes externally
  useEffect(() => {
    focusAchievementRef.current(selectedId);
  }, [selectedId]);

  // Keyboard shortcut 'H' to toggle dock visibility cleanly
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')
      ) {
        return;
      }
      if (e.key.toLowerCase() === 'h') {
        setDockCollapsed((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Build & manage Three.js scene
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareGl();
    const width = Math.max(320, container.clientWidth);
    const height = Math.max(320, container.clientHeight);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(
      isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2)
    );
    renderer.setSize(width, height);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x131920);
    scene.fog = new THREE.FogExp2(0x131920, 0.032);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envRT = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envRT.texture;
    roomEnv.dispose();
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.15, 90);
    const overviewCamPos = new THREE.Vector3(0, 6.2, 13.8);
    const overviewTarget = new THREE.Vector3(0, 1.15, -1.2);
    camera.position.copy(overviewCamPos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.copy(overviewTarget);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.minDistance = 2.4;
    controls.maxDistance = 18.5;
    controls.maxPolarAngle = Math.PI * 0.48;
    controls.update();

    // Lighting: warm key + cool hemisphere + emerald-tinted back rim + selection spot
    const keyLight = new THREE.DirectionalLight(0xfff1da, 2.4);
    keyLight.position.set(8.5, 13.5, 9.0);
    keyLight.castShadow = !isSoftwareGl;
    if (!isSoftwareGl) {
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 2;
      keyLight.shadow.camera.far = 36;
      keyLight.shadow.camera.left = -12;
      keyLight.shadow.camera.right = 12;
      keyLight.shadow.camera.top = 12;
      keyLight.shadow.camera.bottom = -12;
      keyLight.shadow.bias = -0.0005;
    }
    scene.add(keyLight);

    const hemiLight = new THREE.HemisphereLight(0xaac4e8, 0x202730, 0.95);
    scene.add(hemiLight);

    const rimLight = new THREE.DirectionalLight(0x7be0be, 0.85);
    rimLight.position.set(-9, 7, -10);
    scene.add(rimLight);

    const focusLight = new THREE.PointLight(0xffebc2, 3.2, 7.5, 1.5);
    focusLight.position.set(0, 3.4, 0);
    scene.add(focusLight);

    // Procedural floor
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const floorTex = createGalleryFloorTexture(maxAniso);
    const floorMat = new THREE.MeshStandardMaterial({
      map: floorTex,
      roughness: 0.72,
      metalness: 0.08,
    });
    const floorGeo = new THREE.PlaneGeometry(48, 48);
    floorGeo.rotateX(-Math.PI / 2);
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.receiveShadow = true;
    scene.add(floorMesh);

    // Architectural gallery ring floor inlay & subtle rear colonnade pillars
    const inlayMat = new THREE.MeshStandardMaterial({
      color: 0xc2a266,
      roughness: 0.34,
      metalness: 0.78,
    });
    const arcInlayGeo = new THREE.RingGeometry(6.65, 6.76, 80, 1, -0.35, Math.PI + 0.7);
    arcInlayGeo.rotateX(-Math.PI / 2);
    const arcInlayMesh = new THREE.Mesh(arcInlayGeo, inlayMat);
    arcInlayMesh.position.y = 0.005;
    scene.add(arcInlayMesh);

    const columnMat = new THREE.MeshStandardMaterial({
      color: 0x222b36,
      roughness: 0.82,
      metalness: 0.08,
    });
    const columnGeo = new THREE.CylinderGeometry(0.32, 0.38, 6.5, 12);
    const columnRing = new THREE.Group();
    for (let i = 0; i < 7; i++) {
      const ang = THREE.MathUtils.degToRad(-130 + (i / 6) * 260);
      const col = new THREE.Mesh(columnGeo, columnMat);
      col.position.set(Math.sin(ang) * 10.6, 3.25, -Math.cos(ang) * 10.6);
      columnRing.add(col);
    }
    scene.add(columnRing);

    // Shared pedestal & shadow assets
    const contactShadowTex = createContactShadowTexture();
    const contactShadowGeo = new THREE.PlaneGeometry(1.7, 1.7);
    contactShadowGeo.rotateX(-Math.PI / 2);
    const contactShadowMat = new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.45,
    });

    const plinthBaseGeo = new THREE.CylinderGeometry(0.56, 0.62, 0.14, 16);
    const shaftGeo = new THREE.CylinderGeometry(0.4, 0.46, 0.72, 12);
    const topCapGeo = new THREE.CylinderGeometry(0.48, 0.44, 0.1, 16);
    const collarTrimGeo = new THREE.TorusGeometry(0.44, 0.022, 10, 24);
    collarTrimGeo.rotateX(Math.PI / 2);

    const pedestalStoneMat = new THREE.MeshStandardMaterial({
      color: 0x262f3b,
      roughness: 0.76,
      metalness: 0.08,
    });
    const pedestalShaftMat = new THREE.MeshStandardMaterial({
      color: 0x1d242e,
      roughness: 0.68,
      metalness: 0.12,
    });
    const unlockedTrimMat = new THREE.MeshStandardMaterial({
      color: 0x10b981,
      roughness: 0.28,
      metalness: 0.68,
      emissive: 0x064e3b,
      emissiveIntensity: 0.6,
    });
    const lockedTrimMat = new THREE.MeshStandardMaterial({
      color: 0x475569,
      roughness: 0.65,
      metalness: 0.25,
    });
    const selectedRingMat = new THREE.MeshBasicMaterial({
      color: 0x34d399,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
    });
    const selectedRingGeo = new THREE.RingGeometry(0.66, 0.74, 32);
    selectedRingGeo.rotateX(-Math.PI / 2);
    const selectionHalo = new THREE.Mesh(selectedRingGeo, selectedRingMat);
    selectionHalo.position.y = 0.012;
    scene.add(selectionHalo);

    // Tier materials for trophies
    const tierMaterials = new Map<string, THREE.MeshStandardMaterial>();
    const getTierMat = (tierKey: string, hex: number, unlocked: boolean) => {
      const mapKey = `${tierKey}-${unlocked ? 'on' : 'off'}`;
      const existing = tierMaterials.get(mapKey);
      if (existing) return existing;
      const mat = unlocked
        ? new THREE.MeshStandardMaterial({
            color: hex,
            roughness: 0.22,
            metalness: 0.88,
          })
        : new THREE.MeshStandardMaterial({
            color: 0x4a5564,
            roughness: 0.66,
            metalness: 0.24,
          });
      tierMaterials.set(mapKey, mat);
      return mat;
    };

    const contrastSecondaryUnlocked = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.72,
      metalness: 0.18,
    });
    const contrastSecondaryLocked = new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.8,
      metalness: 0.12,
    });
    const gemEmissiveMat = new THREE.MeshStandardMaterial({
      color: 0x34d399,
      roughness: 0.18,
      metalness: 0.25,
      emissive: 0x10b981,
      emissiveIntensity: 0.8,
    });

    // Build all achievement pedestals in a semicircular gallery arc
    const trophyNodes: TrophyAnimNode[] = [];
    const total = achievements.length;
    const arcRadius = 7.4;
    const startAngle = THREE.MathUtils.degToRad(-112);
    const endAngle = THREE.MathUtils.degToRad(112);

    achievements.forEach((ach, idx) => {
      const t = total > 1 ? idx / (total - 1) : 0.5;
      const angle = THREE.MathUtils.lerp(startAngle, endAngle, t);
      const px = Math.sin(angle) * arcRadius;
      const pz = -Math.cos(angle) * arcRadius + 1.2;

      const pedestalGroup = new THREE.Group();
      pedestalGroup.position.set(px, 0, pz);

      // Face inward toward gallery focal point (0, 0, 1.6)
      const facingDir = new THREE.Vector3(-px, 0, 1.6 - pz).normalize();
      pedestalGroup.rotation.y = Math.atan2(facingDir.x, facingDir.z);

      // Ground contact shadow disc
      const shadowDisc = new THREE.Mesh(contactShadowGeo, contactShadowMat);
      shadowDisc.position.y = 0.004;
      pedestalGroup.add(shadowDisc);

      // Stepped plinth base
      const plinth = new THREE.Mesh(plinthBaseGeo, pedestalStoneMat);
      plinth.position.y = 0.07;
      plinth.castShadow = true;
      plinth.receiveShadow = true;
      pedestalGroup.add(plinth);

      // Column shaft
      const shaft = new THREE.Mesh(shaftGeo, pedestalShaftMat);
      shaft.position.y = 0.5;
      shaft.castShadow = true;
      shaft.receiveShadow = true;
      pedestalGroup.add(shaft);

      // Top pedestal platform
      const topCap = new THREE.Mesh(topCapGeo, pedestalStoneMat);
      topCap.position.y = 0.91;
      topCap.castShadow = true;
      topCap.receiveShadow = true;
      pedestalGroup.add(topCap);

      // Tier status collar ring
      const collar = new THREE.Mesh(
        collarTrimGeo,
        ach.unlocked ? unlockedTrimMat : lockedTrimMat
      );
      collar.position.y = 0.96;
      pedestalGroup.add(collar);

      // Composite sculpture positioned flush at pedestal top (y = 0.96)
      const primaryMat = getTierMat(
        ach.tier,
        TIER_META[ach.tier].accentHex,
        ach.unlocked
      );
      const secMat = ach.unlocked
        ? contrastSecondaryUnlocked
        : contrastSecondaryLocked;
      const { sculptureGroup, spinnerPart } = buildSculptureParts(
        ach.sculptKind,
        primaryMat,
        secMat,
        gemEmissiveMat,
        ach.unlocked
      );

      const baseSculptY = 0.96;
      sculptureGroup.position.y = baseSculptY;
      pedestalGroup.add(sculptureGroup);

      // Enable raycast layer 1 on all meshes belonging to this pedestal/trophy
      pedestalGroup.traverse((obj) => {
        obj.layers.enable(1);
        obj.userData.achievementId = ach.id;
      });

      scene.add(pedestalGroup);
      trophyNodes.push({
        id: ach.id,
        unlocked: ach.unlocked,
        pedestalGroup,
        sculptGroup: sculptureGroup,
        spinnerPart,
        anchorPos: new THREE.Vector3(px, 0, pz),
        facingDir,
        baseSculptY,
        phaseOffset: idx * 0.65,
      });
    });

    // Camera transition state
    let isTransitioning = false;

    const triggerFocus = (id: string | null) => {
      if (!id) {
        _desiredCamPos.copy(overviewCamPos);
        _desiredTarget.copy(overviewTarget);
        isTransitioning = true;
        return;
      }
      const node = trophyNodes.find((n) => n.id === id);
      if (!node) return;
      _radialOut.copy(node.facingDir).normalize();
      _desiredTarget.set(
        node.anchorPos.x,
        1.32,
        node.anchorPos.z
      );
      _desiredCamPos
        .copy(node.anchorPos)
        .addScaledVector(_radialOut, 3.15);
      _desiredCamPos.y = 2.15;
      isTransitioning = true;

      focusLight.position.set(
        node.anchorPos.x + _radialOut.x * 1.1,
        3.2,
        node.anchorPos.z + _radialOut.z * 1.1
      );
      selectionHalo.position.set(
        node.anchorPos.x,
        0.012,
        node.anchorPos.z
      );
    };

    focusAchievementRef.current = triggerFocus;
    triggerFocus(selectedRef.current);

    // Cancel automatic camera fly-to when user grabs OrbitControls
    const onControlStart = () => {
      isTransitioning = false;
    };
    controls.addEventListener('start', onControlStart);

    // Pointer raycasting for clicking 3D trophies directly
    const raycaster = new THREE.Raycaster();
    raycaster.layers.set(1);
    let pointerDownPos = { x: 0, y: 0 };

    const onPointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    const onPointerUp = (e: PointerEvent) => {
      const dx = e.clientX - pointerDownPos.x;
      const dy = e.clientY - pointerDownPos.y;
      if (dx * dx + dy * dy > 36) return; // Ignore orbit drag releases

      const rect = renderer.domElement.getBoundingClientRect();
      _pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      _pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      raycaster.setFromCamera(_pointerNdc, camera);
      const hits = raycaster.intersectObjects(scene.children, true);
      if (hits.length > 0) {
        const hitId = hits[0].object.userData.achievementId as
          | string
          | undefined;
        if (hitId) {
          soundFx.click(soundEnabledRef.current);
          onSelectRef.current(hitId);
          triggerFocus(hitId);
        }
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      _pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      _pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(_pointerNdc, camera);
      const hits = raycaster.intersectObjects(scene.children, true);
      renderer.domElement.style.cursor =
        hits.length > 0 && hits[0].object.userData.achievementId
          ? 'pointer'
          : 'grab';
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('pointermove', onPointerMove);

    // ResizeObserver for crisp responsive viewport
    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const nextW = Math.max(320, entry.contentRect.width);
        const nextH = Math.max(320, entry.contentRect.height);
        camera.aspect = nextW / nextH;
        camera.updateProjectionMatrix();
        renderer.setSize(nextW, nextH);
      }
    });
    resizeObserver.observe(container);

    // WebGL context resilience
    const onContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onContextRestored = () => {
      setContextLost(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener(
      'webglcontextrestored',
      onContextRestored
    );

    // Animation loop with software-GL fence pacing
    let rafId = 0;
    let timerId: number | null = null;
    let disposed = false;
    let lastTime = performance.now();

    const afterDraw = (cb: () => void) => {
      if (isSoftwareGl) {
        rafId = requestAnimationFrame(() => {
          if (disposed) return;
          timerId = window.setTimeout(cb, 80);
        });
      } else {
        rafId = requestAnimationFrame(cb);
      }
    };

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      const elapsedSec = now * 0.001;

      if (isTransitioning) {
        const dampRate = 5.5;
        camera.position.x = THREE.MathUtils.damp(
          camera.position.x,
          _desiredCamPos.x,
          dampRate,
          dt
        );
        camera.position.y = THREE.MathUtils.damp(
          camera.position.y,
          _desiredCamPos.y,
          dampRate,
          dt
        );
        camera.position.z = THREE.MathUtils.damp(
          camera.position.z,
          _desiredCamPos.z,
          dampRate,
          dt
        );
        controls.target.x = THREE.MathUtils.damp(
          controls.target.x,
          _desiredTarget.x,
          dampRate,
          dt
        );
        controls.target.y = THREE.MathUtils.damp(
          controls.target.y,
          _desiredTarget.y,
          dampRate,
          dt
        );
        controls.target.z = THREE.MathUtils.damp(
          controls.target.z,
          _desiredTarget.z,
          dampRate,
          dt
        );

        _forwardDir.subVectors(camera.position, _desiredCamPos);
        if (_forwardDir.lengthSq() < 0.0008) {
          isTransitioning = false;
        }
      }

      // Gentle motion on earned trophies + subtle pulse on selected halo
      for (const node of trophyNodes) {
        if (node.unlocked) {
          node.sculptGroup.rotation.y += dt * 0.42;
          node.spinnerPart.rotation.y -= dt * 0.9;
          node.sculptGroup.position.y =
            node.baseSculptY +
            Math.sin(elapsedSec * 1.8 + node.phaseOffset) * 0.028;
        } else {
          node.sculptGroup.position.y = node.baseSculptY;
        }
      }

      selectionHalo.scale.setScalar(1 + Math.sin(elapsedSec * 3.0) * 0.045);

      controls.update();
      renderer.render(scene, camera);
      afterDraw(tick);
    };

    afterDraw(tick);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      if (timerId !== null) window.clearTimeout(timerId);
      resizeObserver.disconnect();
      controls.removeEventListener('start', onControlStart);
      controls.dispose();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener(
        'webglcontextrestored',
        onContextRestored
      );

      // Dispose all geometries, materials, and textures
      scene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh;
          mesh.geometry.dispose();
          if (Array.isArray(mesh.material)) {
            mesh.material.forEach((m) => m.dispose());
          } else if (mesh.material) {
            mesh.material.dispose();
          }
        }
      });
      floorTex.dispose();
      contactShadowTex.dispose();
      envRT.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [achievements]);

  return (
    <div className="relative w-full h-[580px] lg:h-[calc(100vh-13rem)] min-h-[540px] rounded-2xl overflow-hidden bg-[#131920] border border-slate-800 select-none">
      {/* Isolated WebGL Mount Point */}
      <div
        ref={mountRef}
        className="w-full h-full"
        aria-label="Interactive 3D Trophy Room"
      />

      {contextLost && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#131920] text-slate-200 text-sm">
          Restoring 3D graphics context…
        </div>
      )}

      {/* Minimal Top-Left Corner Inspection Overlay (no backdrop-filter over WebGL) */}
      {selectedAchievement && (
        <div className="absolute top-4 left-4 z-10 max-w-sm rounded-xl bg-[#0F141A]/90 border border-slate-700/80 px-4 py-3 text-slate-100 pointer-events-auto">
          <div className="flex items-center justify-between gap-3 text-[11px] font-mono">
            <span
              className={
                selectedAchievement.unlocked
                  ? 'text-emerald-400 font-semibold'
                  : 'text-slate-400'
              }
            >
              {selectedAchievement.unlocked ? 'EARNED' : 'LOCKED'} ·{' '}
              {TIER_META[selectedAchievement.tier].label.toUpperCase()}
            </span>
            <span className="text-slate-400 tabular-nums">
              {selectedAchievement.current} / {selectedAchievement.target}{' '}
              {selectedAchievement.unit}
            </span>
          </div>
          <h2 className="font-display text-base sm:text-lg font-semibold text-white mt-0.5 leading-snug">
            {selectedAchievement.title}
          </h2>
          <p className="text-xs text-slate-300 mt-1 leading-relaxed">
            {selectedAchievement.description}
          </p>

          <div className="mt-2.5 flex items-center justify-between gap-3">
            <div className="flex-1 h-1.5 bg-slate-800 rounded-full overflow-hidden">
              <div
                className={`h-full transition-all duration-300 ${
                  selectedAchievement.unlocked
                    ? 'bg-emerald-400'
                    : 'bg-amber-400'
                }`}
                style={{ width: `${selectedAchievement.pct}%` }}
              />
            </div>
            {selectedAchievement.gameId !== 'hub' && (
              <button
                type="button"
                onClick={() => onPlayGame(selectedAchievement.gameId)}
                className="flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-slate-950 bg-emerald-400 hover:bg-emerald-300 rounded-md transition-colors cursor-pointer whitespace-nowrap"
              >
                Play {selectedAchievement.gameLabel}
                <ArrowRight className="w-3 h-3" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Top-Right Compact View Controls */}
      <div className="absolute top-4 right-4 z-10 flex items-center gap-2">
        <button
          type="button"
          onClick={() => {
            soundFx.click(soundEnabled);
            focusAchievementRef.current(null);
          }}
          className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-100 bg-[#0F141A]/90 hover:bg-slate-800 border border-slate-700/80 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
        >
          <RotateCcw className="w-3.5 h-3.5 text-emerald-400" />
          Hall Overview
        </button>
        <button
          type="button"
          onClick={() => {
            soundFx.click(soundEnabled);
            setDockCollapsed((prev) => !prev);
          }}
          aria-expanded={!dockCollapsed}
          className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-100 bg-[#0F141A]/90 hover:bg-slate-800 border border-slate-700/80 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
        >
          {dockCollapsed ? (
            <>
              <ChevronUp className="w-3.5 h-3.5" />
              Show Shelf (H)
            </>
          ) : (
            <>
              <ChevronDown className="w-3.5 h-3.5" />
              Hide Shelf (H)
            </>
          )}
        </button>
      </div>

      {/* Collapsible Bottom Control Dock (<= 15% viewport height, no backdrop-filter) */}
      {!dockCollapsed && (
        <div className="absolute bottom-3 left-3 right-3 z-10 rounded-xl bg-[#0F141A]/92 border border-slate-700/80 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-3">
          {/* Filter Pills */}
          <div
            role="group"
            aria-label="Filter 3D trophies"
            className="flex items-center gap-1 p-0.5 bg-slate-900 rounded-lg border border-slate-800 shrink-0"
          >
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'earned', label: 'Earned' },
                { id: 'locked', label: 'Locked' },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => {
                  soundFx.click(soundEnabled);
                  setFilterMode(f.id);
                }}
                className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  filterMode === f.id
                    ? 'bg-emerald-500 text-slate-950 font-semibold'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          {/* Horizontal Pedestal Selector Strip */}
          <div className="flex-1 flex items-center gap-1.5 overflow-x-auto py-0.5">
            {filteredAchievements.length === 0 ? (
              <span className="text-xs text-slate-400 px-2">
                No trophies match this filter yet.
              </span>
            ) : (
              filteredAchievements.map((ach, i) => {
                const active = selectedAchievement?.id === ach.id;
                return (
                  <button
                    key={ach.id}
                    type="button"
                    onClick={() => {
                      soundFx.click(soundEnabled);
                      onSelect(ach.id);
                    }}
                    className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-emerald-500/20 border-emerald-400 text-white'
                        : ach.unlocked
                          ? 'bg-slate-800/80 border-slate-700 text-slate-200 hover:border-slate-500'
                          : 'bg-slate-900/80 border-slate-800 text-slate-400 hover:border-slate-600'
                    }`}
                  >
                    {ach.unlocked ? (
                      <Trophy className="w-3 h-3 text-amber-400 shrink-0" />
                    ) : (
                      <Lock className="w-3 h-3 text-slate-500 shrink-0" />
                    )}
                    <span className="font-mono text-[10px] text-slate-400 tabular-nums">
                      {String(i + 1).padStart(2, '0')}
                    </span>
                    <span>{ach.title}</span>
                  </button>
                );
              })
            )}
          </div>

          <span className="hidden xl:inline text-[11px] text-slate-400 whitespace-nowrap">
            Drag to orbit · Scroll to zoom · Click any trophy
          </span>
        </div>
      )}
    </div>
  );
}
