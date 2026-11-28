import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Eye, EyeOff, RotateCcw } from 'lucide-react';
import { RotorLoadEntry, RunState } from '../../data/dashboardData';
import { Language } from '../../data/platformData';

interface MotorRig3DProps {
  velocityRadS: number;
  desiredVelocityRadS: number;
  rotorPositionDeg: number;
  rotorLoads: RotorLoadEntry[];
  bearingCondition?: 'good' | 'broken';
  runState: RunState;
  isDetached: boolean;
  isDark: boolean;
  language: Language;
  selectedSlotId: number;
  onSetPositionTarget?: (targetDeg: number, silent?: boolean) => void;
}

const _bgTarget = new THREE.Color();
const _mouseNdc = new THREE.Vector2();
const _planeHit = new THREE.Vector3();
const _rotorPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0.72);

function createDialFaceTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const cx = size / 2;
    const cy = size / 2;

    const grad = ctx.createRadialGradient(cx, cy, 28, cx, cy, 246);
    grad.addColorStop(0, '#cbd5e1');
    grad.addColorStop(0.6, '#e2e8f0');
    grad.addColorStop(0.92, '#94a3b8');
    grad.addColorStop(1, '#64748b');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, 250, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(15, 23, 42, 0.12)';
    ctx.lineWidth = 1;
    for (let r = 64; r < 240; r += 10) {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.save();
    ctx.translate(cx, cy);
    for (let i = 0; i < 36; i++) {
      // Counter-clockwise placement in canvas so clockwise rotation (+angle) aligns slot i*30 to top pointer
      const angle = -Math.PI / 2 - (i * Math.PI * 2) / 36;
      const isMajor = i % 3 === 0;
      const rIn = isMajor ? 204 : 216;
      const rOut = 232;
      ctx.strokeStyle = i === 0 ? '#0891b2' : isMajor ? '#0f172a' : '#475569';
      ctx.lineWidth = isMajor ? 3 : 1.5;
      ctx.beginPath();
      ctx.moveTo(Math.cos(angle) * rIn, Math.sin(angle) * rIn);
      ctx.lineTo(Math.cos(angle) * rOut, Math.sin(angle) * rOut);
      ctx.stroke();

      if (isMajor) {
        const slotIdx = i / 3;
        const labelR = 178;
        ctx.fillStyle = slotIdx === 0 ? '#0891b2' : '#0f172a';
        ctx.font = '700 18px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(
          `${slotIdx * 30}°`,
          Math.cos(angle) * labelR,
          Math.sin(angle) * labelR
        );
      }
    }
    ctx.restore();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBenchGridTexture(dark: boolean): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = dark ? '#0f172a' : '#e2e8f0';
    ctx.fillRect(0, 0, size, size);
    ctx.strokeStyle = dark ? 'rgba(51, 65, 85, 0.42)' : 'rgba(148, 163, 184, 0.35)';
    ctx.lineWidth = 1;
    const step = 32;
    for (let i = 0; i <= size; i += step) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, size);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(size, i);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 6);
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(128, 128, 18, 128, 128, 124);
    grad.addColorStop(0, 'rgba(2, 6, 23, 0.52)');
    grad.addColorStop(0.6, 'rgba(2, 6, 23, 0.2)');
    grad.addColorStop(1, 'rgba(2, 6, 23, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createPerforatedMetalTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, size, size);
    grad.addColorStop(0, '#d1d5db');
    grad.addColorStop(0.5, '#e5e7eb');
    grad.addColorStop(1, '#9ca3af');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    ctx.fillStyle = '#1f2937';
    const cols = 8;
    const rows = 10;
    const padX = 28;
    const padY = 26;
    const stepX = (size - padX * 2) / (cols - 1);
    const stepY = (size - padY * 2) / (rows - 1);
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const cx = padX + c * stepX + (r % 2 === 1 ? stepX * 0.25 : 0);
        const cy = padY + r * stepY;
        ctx.beginPath();
        ctx.arc(cx, cy, 8.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createPerfboardTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#15803d';
    ctx.fillRect(0, 0, size, size);
    ctx.strokeStyle = '#166534';
    ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, size - 8, size - 8);

    const step = 18;
    for (let y = 20; y <= size - 20; y += step) {
      for (let x = 20; x <= size - 20; x += step) {
        ctx.fillStyle = '#d1d5db';
        ctx.beginPath();
        ctx.arc(x, y, 4.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.arc(x, y, 2.0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBuckDisplayTexture(reading = '11.9'): THREE.CanvasTexture {
  const w = 256;
  const h = 112;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#090d16';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 6;
    ctx.strokeRect(3, 3, w - 6, h - 6);

    ctx.fillStyle = '#450a0a';
    ctx.font = '700 72px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('88.8', w / 2, h / 2 + 3);

    ctx.shadowColor = '#ef4444';
    ctx.shadowBlur = 14;
    ctx.fillStyle = '#ff2e2e';
    ctx.fillText(reading, w / 2, h / 2 + 3);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBraidedCordTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#f1f5f9';
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = '#1e293b';
    for (let y = 0; y < size; y += 24) {
      for (let x = 0; x < size; x += 24) {
        ctx.fillRect(x, y, 10, 10);
        ctx.fillRect(x + 12, y + 12, 10, 10);
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 2);
  return tex;
}

// Procedural 2020 T-Slot Extruded Aluminum Geometry
function createTSlotProfileGeometry(length: number, halfW = 0.052): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  const g = halfW * 0.36; // slot opening half-width
  const d = halfW * 0.42; // slot depth
  const c = halfW * 0.14; // corner chamfer

  s.moveTo(-halfW + c, -halfW);
  s.lineTo(-g, -halfW);
  s.lineTo(-g, -halfW + d);
  s.lineTo(g, -halfW + d);
  s.lineTo(g, -halfW);
  s.lineTo(halfW - c, -halfW);
  s.lineTo(halfW, -halfW + c);

  s.lineTo(halfW, -g);
  s.lineTo(halfW - d, -g);
  s.lineTo(halfW - d, g);
  s.lineTo(halfW, g);
  s.lineTo(halfW, halfW - c);
  s.lineTo(halfW - c, halfW);

  s.lineTo(g, halfW);
  s.lineTo(g, halfW - d);
  s.lineTo(-g, halfW - d);
  s.lineTo(-g, halfW);
  s.lineTo(-halfW + c, halfW);
  s.lineTo(-halfW, halfW - c);

  s.lineTo(-halfW, g);
  s.lineTo(-halfW + d, g);
  s.lineTo(-halfW + d, -g);
  s.lineTo(-halfW, -g);
  s.lineTo(-halfW, -halfW + c);

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: length,
    bevelEnabled: false,
    steps: 1,
  });
  geo.translate(0, 0, -length / 2);
  return geo;
}

// Procedural KFL08 Diamond Flange Bearing Plate
function createDiamondFlangeGeometry(): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  s.moveTo(-0.14, -0.05);
  s.quadraticCurveTo(-0.17, 0, -0.14, 0.05);
  s.lineTo(-0.04, 0.11);
  s.quadraticCurveTo(0, 0.125, 0.04, 0.11);
  s.lineTo(0.14, 0.05);
  s.quadraticCurveTo(0.17, 0, 0.14, -0.05);
  s.lineTo(0.04, -0.11);
  s.quadraticCurveTo(0, -0.125, -0.04, -0.11);
  s.closePath();

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.032,
    bevelEnabled: true,
    bevelThickness: 0.006,
    bevelSize: 0.006,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -0.016);
  return geo;
}

export const MotorRig3D: React.FC<MotorRig3DProps> = ({
  velocityRadS,
  desiredVelocityRadS,
  rotorPositionDeg,
  rotorLoads,
  bearingCondition = 'good',
  runState,
  isDetached,
  isDark,
  language,
  selectedSlotId,
  onSetPositionTarget,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const velocityRef = useRef(velocityRadS);
  const rotorPosDegRef = useRef(rotorPositionDeg);
  const rotorLoadsRef = useRef(rotorLoads);
  const bearingRef = useRef(bearingCondition);
  const runStateRef = useRef(runState);
  const isDetachedRef = useRef(isDetached);
  const isDarkRef = useRef(isDark);
  const selectedSlotRef = useRef(selectedSlotId);
  const onSetPosRef = useRef(onSetPositionTarget);
  const resetCameraFnRef = useRef<(() => void) | null>(null);
  const [lidOpen, setLidOpen] = useState(false);
  const lidOpenRef = useRef(false);
  lidOpenRef.current = lidOpen;

  velocityRef.current = velocityRadS;
  rotorPosDegRef.current = rotorPositionDeg;
  rotorLoadsRef.current = rotorLoads;
  bearingRef.current = bearingCondition;
  runStateRef.current = runState;
  isDetachedRef.current = isDetached;
  isDarkRef.current = isDark;
  selectedSlotRef.current = selectedSlotId;
  onSetPosRef.current = onSetPositionTarget;

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      try {
        const probeCanvas = document.createElement('canvas');
        const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    const width = Math.max(300, container.clientWidth);
    const height = Math.max(260, container.clientHeight);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const initialBg = isDarkRef.current ? 0x0f172a : 0xf1f5f9;
    scene.background = new THREE.Color(initialBg);
    scene.fog = new THREE.Fog(initialBg, 9.0, 22);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTex = pmremGenerator.fromScene(roomEnv, 0.04).texture;
    scene.environment = envTex;
    roomEnv.dispose();
    pmremGenerator.dispose();

    // Camera perspective matching the real bench overview photo (front-left elevated view: motor in front, control box behind)
    const camera = new THREE.PerspectiveCamera(35, width / height, 0.1, 45);
    const defaultCamPos = new THREE.Vector3(-0.68, 2.15, 2.78);
    const defaultTarget = new THREE.Vector3(-0.02, 0.30, -0.34);
    camera.position.copy(defaultCamPos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.copy(defaultTarget);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.minDistance = 1.8;
    controls.maxDistance = 8.0;
    controls.minPolarAngle = 0.2;
    controls.maxPolarAngle = Math.PI * 0.48;
    controls.update();

    resetCameraFnRef.current = () => {
      camera.position.copy(defaultCamPos);
      controls.target.copy(defaultTarget);
      controls.update();
    };

    // 3-Point Warm/Cool Studio Lighting Rig
    const hemiLight = new THREE.HemisphereLight(0xe0f2fe, 0x334155, 0.9);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff7ed, 2.25);
    keyLight.position.set(4.0, 6.5, 4.5);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.width = 1024;
    keyLight.shadow.mapSize.height = 1024;
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 16;
    const d = 3.5;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.95);
    rimLight.position.set(-4.0, 3.2, -3.5);
    scene.add(rimLight);

    const disposables: { dispose: () => void }[] = [envTex];
    const track = <T extends { dispose: () => void }>(res: T): T => {
      disposables.push(res);
      return res;
    };
    const maxAniso = renderer.capabilities.getMaxAnisotropy();

    // Floor + Contact Shadow + Black Desk Mat (from photo)
    const lightFloorTex = track(createBenchGridTexture(false));
    const darkFloorTex = track(createBenchGridTexture(true));
    lightFloorTex.anisotropy = maxAniso;
    darkFloorTex.anisotropy = maxAniso;

    const floorMat = track(
      new THREE.MeshStandardMaterial({
        map: isDarkRef.current ? darkFloorTex : lightFloorTex,
        roughness: 0.9,
        metalness: 0.06,
      })
    );
    const floor = new THREE.Mesh(track(new THREE.PlaneGeometry(26, 26)), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    const deskMat = new THREE.Mesh(
      track(new THREE.BoxGeometry(3.40, 0.025, 3.30)),
      track(new THREE.MeshStandardMaterial({ color: 0x16191f, roughness: 0.88, metalness: 0.05 }))
    );
    track(deskMat.material);
    deskMat.position.set(-0.05, 0.0125, -0.58);
    deskMat.receiveShadow = true;
    scene.add(deskMat);

    const shadowTex = track(createContactShadowTexture());
    const contactShadow = new THREE.Mesh(
      track(new THREE.PlaneGeometry(2.9, 2.8)),
      track(
        new THREE.MeshBasicMaterial({
          map: shadowTex,
          transparent: true,
          opacity: 0.42,
          depthWrite: false,
        })
      )
    );
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.set(0.02, 0.028, -0.35);
    scene.add(contactShadow);

    // Hardware PBR Materials matching the photo
    const extrusionAlumMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xd1d5db,
        roughness: 0.28,
        metalness: 0.86,
      })
    );
    const bracketSteelMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xe5e7eb,
        roughness: 0.22,
        metalness: 0.92,
      })
    );
    const whitePlaMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xe6e8ec,
        roughness: 0.72,
        metalness: 0.04,
      })
    );
    const motorCanMat = track(
      new THREE.MeshPhysicalMaterial({
        color: 0x9ca3af,
        roughness: 0.28,
        metalness: 0.88,
        anisotropy: 0.5,
      })
    );
    const blackMountMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x18181b,
        roughness: 0.65,
        metalness: 0.28,
      })
    );
    const pcbBlackMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x111827,
        roughness: 0.55,
        metalness: 0.12,
      })
    );
    const jstWhiteMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xf1f5f9,
        roughness: 0.45,
        metalness: 0.05,
      })
    );
    const stainlessMat = track(
      new THREE.MeshPhysicalMaterial({
        color: 0xe2e8f0,
        roughness: 0.16,
        metalness: 0.96,
        anisotropy: 0.75,
      })
    );
    const brassWeightMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        roughness: 0.22,
        metalness: 0.92,
      })
    );
    const selectedWeightMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x22d3ee,
        emissive: 0x0891b2,
        emissiveIntensity: 0.45,
        roughness: 0.2,
        metalness: 0.85,
      })
    );
    const bearingRingMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x64748b,
        roughness: 0.25,
        metalness: 0.88,
      })
    );
    const statusLedMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x22c55e,
        emissive: 0x22c55e,
        emissiveIntensity: 1.8,
        roughness: 0.2,
        metalness: 0.1,
      })
    );
    const armedHaloMat = track(
      new THREE.MeshBasicMaterial({
        color: 0xf97316,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
      })
    );

    const rigGroup = new THREE.Group();
    scene.add(rigGroup);

    // =========================================================================
    // 1. 2020 T-Slot Extruded Aluminum Frame Bed (grounded on desk mat y=0.025)
    // =========================================================================
    const railY = 0.078;
    const frameWidth = 1.96; // along X
    const frameDepth = 1.56; // along Z

    // Outer Left & Right longitudinal rails (along Z)
    const sideRailGeo = track(createTSlotProfileGeometry(frameDepth, 0.052));
    for (const sx of [-0.94, 0.94]) {
      const sideRail = new THREE.Mesh(sideRailGeo, extrusionAlumMat);
      sideRail.position.set(sx, railY, 0.08);
      sideRail.castShadow = true;
      sideRail.receiveShadow = true;
      rigGroup.add(sideRail);
    }

    // 5 Horizontal Cross-Rails (front, 3 inner mounting rails, rear — along X)
    const crossRailGeo = track(createTSlotProfileGeometry(frameWidth - 0.1, 0.052));
    const crossZs = [0.76, 0.42, 0.10, -0.22, -0.58];
    for (const cz of crossZs) {
      const rail = new THREE.Mesh(crossRailGeo, extrusionAlumMat);
      rail.rotation.y = Math.PI / 2;
      rail.position.set(0, railY, cz);
      rail.castShadow = true;
      rail.receiveShadow = true;
      rigGroup.add(rail);
    }

    // Corner L-brackets connecting rails
    const bracketGeo = track(new THREE.BoxGeometry(0.085, 0.06, 0.085));
    for (const cz of crossZs) {
      for (const sx of [-0.84, 0.84]) {
        const br = new THREE.Mesh(bracketGeo, bracketSteelMat);
        br.position.set(sx, railY + 0.005, cz);
        rigGroup.add(br);
      }
    }

    // =========================================================================
    // 2. Left-Side 3D-Printed Plate + Twin Knurled GX16 Aviation Plugs & Cables
    // =========================================================================
    const gxPlate = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.04, 0.24, 0.56)),
      whitePlaMat
    );
    gxPlate.position.set(-1.01, 0.19, 0.22);
    gxPlate.castShadow = true;
    rigGroup.add(gxPlate);

    const gxBodyGeo = track(new THREE.CylinderGeometry(0.055, 0.055, 0.18, 20));
    const gxKnurlGeo = track(new THREE.CylinderGeometry(0.064, 0.064, 0.08, 16));
    for (const gz of [0.10, 0.34]) {
      const gxBody = new THREE.Mesh(gxBodyGeo, stainlessMat);
      gxBody.rotation.z = Math.PI / 2;
      gxBody.position.set(-1.07, 0.21, gz);
      gxBody.castShadow = true;
      rigGroup.add(gxBody);

      const gxKnurl = new THREE.Mesh(gxKnurlGeo, extrusionAlumMat);
      gxKnurl.rotation.z = Math.PI / 2;
      gxKnurl.position.set(-1.14, 0.21, gz);
      rigGroup.add(gxKnurl);

      // Black cable sweeping from left GX16 plugs to the rear control enclosure
      const cableCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-1.18, 0.21, gz),
        new THREE.Vector3(-1.38, 0.14, gz - 0.14),
        new THREE.Vector3(-1.26, 0.07, -0.58),
        new THREE.Vector3(-0.42, 0.16, -0.82),
      ]);
      const cableGeo = track(new THREE.TubeGeometry(cableCurve, 24, 0.022, 10, false));
      const cableMesh = new THREE.Mesh(cableGeo, blackMountMat);
      cableMesh.castShadow = true;
      rigGroup.add(cableMesh);
    }

    // Spiral-wrapped encoder/motor harness sweeping from GX16 plate to rear encoder PCB
    const harnessCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.96, 0.22, 0.34),
      new THREE.Vector3(-0.82, 0.15, 0.68),
      new THREE.Vector3(-0.35, 0.14, 0.84),
      new THREE.Vector3(0.18, 0.22, 0.78),
      new THREE.Vector3(0.32, 0.34, 0.67),
    ]);
    const harnessMesh = new THREE.Mesh(
      track(new THREE.TubeGeometry(harnessCurve, 32, 0.024, 10, false)),
      blackMountMat
    );
    harnessMesh.castShadow = true;
    rigGroup.add(harnessMesh);

    // =========================================================================
    // 3. White 3D-Printed Hall Sensor Bridge Bar + Sensor PCB
    // =========================================================================
    const hallBar = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.14, 0.045, 0.66)),
      whitePlaMat
    );
    hallBar.position.set(-0.08, railY + 0.072, 0.26);
    hallBar.castShadow = true;
    hallBar.receiveShadow = true;
    rigGroup.add(hallBar);

    const hallSensorPcb = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.09, 0.02, 0.11)),
      pcbBlackMat
    );
    hallSensorPcb.position.set(0.06, railY + 0.068, 0.22);
    rigGroup.add(hallSensorPcb);

    // =========================================================================
    // 4. Drivetrain along Z-Axis at shaftX = 0.28, shaftY = 0.345
    // =========================================================================
    const shaftX = 0.28;
    const shaftY = 0.345;

    // 4A. Black L-Bracket & Motor Strap Collar + Brushed Steel DC Motor (Foreground +Z)
    const motorBaseBracket = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.34, 0.04, 0.16)),
      blackMountMat
    );
    motorBaseBracket.position.set(shaftX, railY + 0.065, 0.56);
    motorBaseBracket.castShadow = true;
    rigGroup.add(motorBaseBracket);

    const motorFrontPlate = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.28, 0.28, 0.03)),
      blackMountMat
    );
    motorFrontPlate.position.set(shaftX, 0.27, 0.34);
    motorFrontPlate.castShadow = true;
    rigGroup.add(motorFrontPlate);

    const motorBody = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.17, 0.17, 0.34, 36)),
      motorCanMat
    );
    motorBody.rotation.x = Math.PI / 2;
    motorBody.position.set(shaftX, shaftY, 0.48);
    motorBody.castShadow = true;
    motorBody.receiveShadow = true;
    rigGroup.add(motorBody);

    // Black Rubber/Plastic Motor Clamp Collar
    const motorCollar = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.185, 0.185, 0.055, 36)),
      blackMountMat
    );
    motorCollar.rotation.x = Math.PI / 2;
    motorCollar.position.set(shaftX, shaftY, 0.38);
    rigGroup.add(motorCollar);

    // Stepped Gearbox Boss at Front of Motor
    const gearboxBoss = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.075, 0.09, 0.06, 24)),
      extrusionAlumMat
    );
    gearboxBoss.rotation.x = Math.PI / 2;
    gearboxBoss.position.set(shaftX, shaftY, 0.29);
    rigGroup.add(gearboxBoss);

    // Exposed Round Black Encoder PCB on Back (+Z) of Motor + JST Header + Green/State LED
    const encoderPcb = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.168, 0.168, 0.022, 32)),
      pcbBlackMat
    );
    encoderPcb.rotation.x = Math.PI / 2;
    encoderPcb.position.set(shaftX, shaftY, 0.66);
    encoderPcb.castShadow = true;
    rigGroup.add(encoderPcb);

    const encoderCap = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.055, 0.062, 0.048, 24)),
      blackMountMat
    );
    encoderCap.rotation.x = Math.PI / 2;
    encoderCap.position.set(shaftX, shaftY, 0.69);
    rigGroup.add(encoderCap);

    const jstHeader = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.065, 0.09, 0.04)),
      jstWhiteMat
    );
    jstHeader.position.set(shaftX - 0.085, shaftY - 0.05, 0.68);
    rigGroup.add(jstHeader);

    const pcbLed = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.018, 12, 12)),
      statusLedMat
    );
    pcbLed.position.set(shaftX + 0.065, shaftY - 0.11, 0.676);
    rigGroup.add(pcbLed);

    // 4B. Two 3D-Printed White Pillow-Block Bearing Housings + Diamond Flanges (z = 0.10, z = -0.34)
    const pillowGeo = track(new THREE.BoxGeometry(0.36, 0.36, 0.19));
    const flangeGeo = track(createDiamondFlangeGeometry());
    const screwGeo = track(new THREE.CylinderGeometry(0.014, 0.014, 0.025, 12));

    const bearingInnerRings: THREE.Mesh[] = [];
    for (const pz of [0.10, -0.34]) {
      const pillow = new THREE.Mesh(pillowGeo, whitePlaMat);
      pillow.position.set(shaftX, 0.31, pz);
      pillow.castShadow = true;
      pillow.receiveShadow = true;
      rigGroup.add(pillow);

      const flange = new THREE.Mesh(flangeGeo, extrusionAlumMat);
      flange.position.set(shaftX, shaftY, pz + 0.102);
      flange.rotation.z = Math.PI / 5;
      flange.castShadow = true;
      rigGroup.add(flange);

      for (const side of [-1, 1]) {
        const s = new THREE.Mesh(screwGeo, stainlessMat);
        s.rotation.x = Math.PI / 2;
        s.position.set(
          shaftX + side * 0.105 * Math.cos(Math.PI / 5),
          shaftY + side * 0.105 * Math.sin(Math.PI / 5),
          pz + 0.12
        );
        rigGroup.add(s);
      }

      const bRing = new THREE.Mesh(
        track(new THREE.TorusGeometry(0.068, 0.02, 14, 28)),
        bearingRingMat
      );
      bRing.position.set(shaftX, shaftY, pz + 0.118);
      rigGroup.add(bRing);
      bearingInnerRings.push(bRing);
    }

    // =========================================================================
    // 5. Rotating Shaft + Jaw Coupler + 12-Slot Rotor Disc + Dynamic Brass Weights
    // =========================================================================
    const rotorAssembly = new THREE.Group();
    rotorAssembly.position.set(shaftX, shaftY, 0);
    rigGroup.add(rotorAssembly);

    // Stainless Steel Drive Shaft running from Motor (z=0.28) to Rotor Disc (z=-0.72)
    const mainShaft = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.036, 0.036, 1.04, 24)),
      stainlessMat
    );
    mainShaft.rotation.x = Math.PI / 2;
    mainShaft.position.z = -0.22;
    mainShaft.castShadow = true;
    rotorAssembly.add(mainShaft);

    // Aluminum Clamp Jaw Coupler between the 2 white pillow blocks (z = -0.12)
    const couplerBody = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.095, 0.095, 0.16, 28)),
      extrusionAlumMat
    );
    couplerBody.rotation.x = Math.PI / 2;
    couplerBody.position.z = -0.12;
    couplerBody.castShadow = true;
    rotorAssembly.add(couplerBody);

    const couplerSlotRing = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.098, 0.098, 0.032, 28)),
      blackMountMat
    );
    couplerSlotRing.rotation.x = Math.PI / 2;
    couplerSlotRing.position.z = -0.12;
    rotorAssembly.add(couplerSlotRing);

    // 12-Slot Rotor Flywheel Disc at far end of shaft (z = -0.68)
    const rotorDiscRadius = 0.36;
    const rotorDiscZ = -0.68;
    const rotorDisc = new THREE.Mesh(
      track(new THREE.CylinderGeometry(rotorDiscRadius, rotorDiscRadius, 0.065, 48)),
      extrusionAlumMat
    );
    rotorDisc.rotation.x = Math.PI / 2;
    rotorDisc.position.z = rotorDiscZ;
    rotorDisc.castShadow = true;
    rotorDisc.receiveShadow = true;
    rotorAssembly.add(rotorDisc);

    // Engraved Dial Face facing +Z toward the camera
    const dialTex = track(createDialFaceTexture());
    dialTex.anisotropy = maxAniso;
    const dialFaceMat = track(
      new THREE.MeshStandardMaterial({
        map: dialTex,
        roughness: 0.32,
        metalness: 0.68,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      })
    );
    const dialFace = new THREE.Mesh(
      track(new THREE.CircleGeometry(rotorDiscRadius - 0.01, 48)),
      dialFaceMat
    );
    dialFace.position.z = rotorDiscZ + 0.035;
    rotorAssembly.add(dialFace);

    // Zero-Index Cyan Pointer Flag (aligns to 0° top)
    const zeroIndexFlag = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.032, 0.16, 0.035)),
      selectedWeightMat
    );
    zeroIndexFlag.position.set(0, 0.21, rotorDiscZ + 0.042);
    rotorAssembly.add(zeroIndexFlag);

    // 12 Dynamic Brass Balance Weights on the Rotor Disc
    const slotEmptyGeo = track(new THREE.CylinderGeometry(0.034, 0.034, 0.02, 16));
    const slotEmptyMat = track(
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.7, metalness: 0.3 })
    );
    const weightGeo = track(new THREE.CylinderGeometry(0.036, 0.036, 0.085, 18));
    const weightMeshes: THREE.Mesh[] = [];
    const slotRadius = 0.265;

    for (let i = 0; i < 12; i++) {
      const theta = (i * Math.PI * 2) / 12;
      const xPos = -Math.sin(theta) * slotRadius;
      const yPos = Math.cos(theta) * slotRadius;

      const socket = new THREE.Mesh(slotEmptyGeo, slotEmptyMat);
      socket.rotation.x = Math.PI / 2;
      socket.position.set(xPos, yPos, rotorDiscZ + 0.03);
      rotorAssembly.add(socket);

      const weight = new THREE.Mesh(weightGeo, brassWeightMat);
      weight.rotation.x = Math.PI / 2;
      weight.position.set(xPos, yPos, rotorDiscZ + 0.055);
      weight.castShadow = true;
      weight.visible = false;
      rotorAssembly.add(weight);
      weightMeshes.push(weight);
    }

    // Armed Halo Ring & Fixed Top Reference Pointer for Rotor Disc
    const armedHalo = new THREE.Mesh(
      track(new THREE.RingGeometry(rotorDiscRadius + 0.015, rotorDiscRadius + 0.048, 48)),
      armedHaloMat
    );
    armedHalo.position.set(shaftX, shaftY, rotorDiscZ + 0.04);
    rigGroup.add(armedHalo);

    const topPointer = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.035, 0.09, 0.035)),
      selectedWeightMat
    );
    topPointer.position.set(shaftX, shaftY + rotorDiscRadius + 0.06, rotorDiscZ + 0.03);
    rigGroup.add(topPointer);

    // =========================================================================
    // 6. Background Grey Waterproof Control Box (aligned behind motor & drivetrain)
    // =========================================================================
    const boxGroup = new THREE.Group();
    boxGroup.position.set(0.12, 0.025, -1.42);
    rigGroup.add(boxGroup);

    const enclosureGreyMat = track(
      new THREE.MeshStandardMaterial({ color: 0xa1a5ab, roughness: 0.56, metalness: 0.08 })
    );
    const innerPlateMat = track(
      new THREE.MeshStandardMaterial({ color: 0xcbd0d6, roughness: 0.52, metalness: 0.08 })
    );
    const greenTermMat = track(
      new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.45, metalness: 0.08 })
    );
    const pcbGreenMat = track(
      new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.45, metalness: 0.14 })
    );
    const pcbBlueMat = track(
      new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.42, metalness: 0.16 })
    );
    const pcbRedMat = track(
      new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.42, metalness: 0.16 })
    );
    const blueWireMat = track(
      new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.5, metalness: 0.05 })
    );
    const redWireMat = track(
      new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.5, metalness: 0.05 })
    );
    const orangeLeverMat = track(
      new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.45, metalness: 0.05 })
    );

    // 6A. Recessed Grey Enclosure Tub (Bottom + 4 Perimeter Walls + Inner Mounting Plate)
    const boxW = 1.68;
    const boxD = 1.24;
    const wallH = 0.48;
    const wallT = 0.055;

    const tubFloor = new THREE.Mesh(
      track(new THREE.BoxGeometry(boxW, 0.12, boxD)),
      enclosureGreyMat
    );
    tubFloor.position.y = 0.06;
    tubFloor.castShadow = true;
    tubFloor.receiveShadow = true;
    boxGroup.add(tubFloor);

    const frontWall = new THREE.Mesh(
      track(new THREE.BoxGeometry(boxW, wallH, wallT)),
      enclosureGreyMat
    );
    frontWall.position.set(0, wallH / 2, boxD / 2 - wallT / 2);
    frontWall.castShadow = true;
    frontWall.receiveShadow = true;
    boxGroup.add(frontWall);

    const backWall = new THREE.Mesh(
      track(new THREE.BoxGeometry(boxW, wallH, wallT)),
      enclosureGreyMat
    );
    backWall.position.set(0, wallH / 2, -boxD / 2 + wallT / 2);
    backWall.castShadow = true;
    backWall.receiveShadow = true;
    boxGroup.add(backWall);

    const sideWallGeo = track(new THREE.BoxGeometry(wallT, wallH, boxD - wallT * 2));
    for (const sx of [-boxW / 2 + wallT / 2, boxW / 2 - wallT / 2]) {
      const sw = new THREE.Mesh(sideWallGeo, enclosureGreyMat);
      sw.position.set(sx, wallH / 2, 0);
      sw.castShadow = true;
      sw.receiveShadow = true;
      boxGroup.add(sw);
    }

    // Front latch clasp tab + left/right wall mounting ears
    const frontLatch = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.18, 0.14, 0.04)),
      enclosureGreyMat
    );
    frontLatch.position.set(0, 0.36, boxD / 2 + 0.015);
    boxGroup.add(frontLatch);

    // Inner removable mounting plate (y = 0.145) + keyhole slot
    const plateY = 0.145;
    const innerPlate = new THREE.Mesh(
      track(new THREE.BoxGeometry(1.40, 0.025, 1.00)),
      innerPlateMat
    );
    innerPlate.position.set(0, plateY - 0.012, 0);
    innerPlate.receiveShadow = true;
    boxGroup.add(innerPlate);

    const keyholeDot = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.024, 0.024, 0.008, 16)),
      pcbBlackMat
    );
    keyholeDot.position.set(-0.04, plateY + 0.002, -0.39);
    boxGroup.add(keyholeDot);

    // 6 Translucent White 3D-Printed Riser Blocks around inner walls (from photo)
    const riserGeo = track(new THREE.BoxGeometry(0.085, 0.24, 0.085));
    const riserCoords: [number, number][] = [
      [-0.73, -0.18],
      [-0.73, 0.16],
      [-0.42, 0.52],
      [0.44, 0.52],
      [0.73, -0.22],
      [0.73, 0.24],
    ];
    for (const [rx, rz] of riserCoords) {
      const riser = new THREE.Mesh(riserGeo, whitePlaMat);
      riser.position.set(rx, plateY + 0.12, rz);
      boxGroup.add(riser);
    }

    // Top-perimeter black spiral-wrapped cable + zip-tie mounts
    const topHarnessCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.74, plateY + 0.16, 0.05),
      new THREE.Vector3(-0.74, plateY + 0.22, -0.36),
      new THREE.Vector3(-0.48, plateY + 0.23, -0.49),
      new THREE.Vector3(0.02, plateY + 0.23, -0.49),
      new THREE.Vector3(0.68, plateY + 0.23, -0.48),
    ]);
    const topHarness = new THREE.Mesh(
      track(new THREE.TubeGeometry(topHarnessCurve, 28, 0.018, 8, false)),
      blackMountMat
    );
    boxGroup.add(topHarness);

    // 2 Black Cable Glands on front wall (x = -0.52 braided AC cord, x = +0.34 black USB cable)
    const glandGeo = track(new THREE.CylinderGeometry(0.042, 0.048, 0.08, 16));
    for (const gx of [-0.52, 0.34]) {
      const gland = new THREE.Mesh(glandGeo, blackMountMat);
      gland.rotation.x = Math.PI / 2;
      gland.position.set(gx, 0.18, boxD / 2 + 0.02);
      boxGroup.add(gland);
    }

    // White patterned power cord entering from bottom-left gland to PSU/splice
    const braidedTex = track(createBraidedCordTexture());
    const braidedCordMat = track(
      new THREE.MeshStandardMaterial({ map: braidedTex, roughness: 0.72, metalness: 0.04 })
    );
    const acCordCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.52, 0.18, boxD / 2),
      new THREE.Vector3(-0.56, 0.17, 0.42),
      new THREE.Vector3(-0.62, 0.17, 0.24),
    ]);
    const acCord = new THREE.Mesh(
      track(new THREE.TubeGeometry(acCordCurve, 14, 0.018, 8, false)),
      braidedCordMat
    );
    boxGroup.add(acCord);

    // Right sidewall twin silver GX16 panel connectors
    for (const gz of [-0.08, 0.09]) {
      const wallGx = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.036, 0.036, 0.08, 16)),
        stainlessMat
      );
      wallGx.rotation.z = Math.PI / 2;
      wallGx.position.set(boxW / 2 - 0.02, 0.26, gz);
      boxGroup.add(wallGx);
    }

    // 6B. Top-Left: Perforated Silver 24V/12V PSU Cage + Terminal Strip + Green LED
    const perfMetalTex = track(createPerforatedMetalTexture());
    const psuTopMat = track(
      new THREE.MeshStandardMaterial({
        map: perfMetalTex,
        roughness: 0.3,
        metalness: 0.85,
      })
    );
    const psuBox = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.36, 0.14, 0.42)),
      extrusionAlumMat
    );
    psuBox.position.set(-0.46, plateY + 0.07, -0.08);
    psuBox.castShadow = true;
    boxGroup.add(psuBox);

    const psuPerforatedLid = new THREE.Mesh(
      track(new THREE.PlaneGeometry(0.34, 0.36)),
      psuTopMat
    );
    psuPerforatedLid.rotation.x = -Math.PI / 2;
    psuPerforatedLid.position.set(-0.46, plateY + 0.142, -0.10);
    boxGroup.add(psuPerforatedLid);

    const psuTermStrip = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.34, 0.055, 0.07)),
      pcbBlackMat
    );
    psuTermStrip.position.set(-0.46, plateY + 0.035, 0.14);
    boxGroup.add(psuTermStrip);

    const psuPowerLed = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.012, 8, 8)),
      track(
        new THREE.MeshStandardMaterial({
          color: 0x22c55e,
          emissive: 0x22c55e,
          emissiveIntensity: 2.0,
        })
      )
    );
    track(psuPowerLed.material);
    psuPowerLed.position.set(-0.31, plateY + 0.055, 0.14);
    boxGroup.add(psuPowerLed);

    // 6C. Bottom-Left & Mid-Center: Orange/Blue Lever Splice Terminal Blocks
    const addLeverSplice = (x: number, z: number, poles: number) => {
      const w = poles * 0.048;
      const body = new THREE.Mesh(
        track(new THREE.BoxGeometry(w, 0.048, 0.075)),
        innerPlateMat
      );
      body.position.set(x, plateY + 0.024, z);
      boxGroup.add(body);
      for (let i = 0; i < poles; i++) {
        const lx = x - w / 2 + 0.024 + i * 0.048;
        const lever = new THREE.Mesh(
          track(new THREE.BoxGeometry(0.032, 0.025, 0.028)),
          i % 2 === 0 ? orangeLeverMat : blueWireMat
        );
        lever.position.set(lx, plateY + 0.052, z - 0.012);
        boxGroup.add(lever);
      }
    };
    addLeverSplice(-0.46, 0.31, 3);
    addLeverSplice(-0.08, -0.02, 4);

    // 6D. Top-Center: Blue XL4015 Buck Converter + Red 7-Segment Voltmeter Display ("11.9")
    const buckGroup = new THREE.Group();
    buckGroup.position.set(-0.06, plateY + 0.016, -0.24);
    boxGroup.add(buckGroup);

    const buckPcb = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.36, 0.018, 0.17)),
      pcbBlueMat
    );
    buckPcb.castShadow = true;
    buckGroup.add(buckPcb);

    const buckDisplayTex = track(createBuckDisplayTexture('11.9'));
    const buckDisplayMat = track(
      new THREE.MeshBasicMaterial({ map: buckDisplayTex })
    );
    const buckScreen = new THREE.Mesh(
      track(new THREE.PlaneGeometry(0.16, 0.07)),
      buckDisplayMat
    );
    buckScreen.rotation.x = -Math.PI / 2;
    buckScreen.position.set(0, 0.024, 0.032);
    buckGroup.add(buckScreen);

    // Toroidal copper inductor, silver heatsink, and 2 electrolytic capacitors on buck board
    const buckCoil = new THREE.Mesh(
      track(new THREE.TorusGeometry(0.028, 0.012, 10, 18)),
      track(new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.35, metalness: 0.78 }))
    );
    track(buckCoil.material);
    buckCoil.rotation.x = Math.PI / 2;
    buckCoil.position.set(0.035, 0.03, -0.038);
    buckGroup.add(buckCoil);

    const buckHeatsink = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.075, 0.048, 0.045)),
      stainlessMat
    );
    buckHeatsink.position.set(-0.04, 0.03, -0.038);
    buckGroup.add(buckHeatsink);

    const buckCapGeo = track(new THREE.CylinderGeometry(0.024, 0.024, 0.048, 14));
    for (const cx of [-0.115, 0.11]) {
      const cap = new THREE.Mesh(buckCapGeo, stainlessMat);
      cap.position.set(cx, 0.03, -0.035);
      buckGroup.add(cap);
    }

    const blueTermGeo = track(new THREE.BoxGeometry(0.045, 0.042, 0.08));
    for (const tx of [-0.155, 0.155]) {
      const bt = new THREE.Mesh(blueTermGeo, pcbBlueMat);
      bt.position.set(tx, 0.028, 0);
      buckGroup.add(bt);
    }

    // 6E. Bottom-Center: Custom Green Perfboard (24V->5V Buck + Sensor Conditioning + 9 Green Screw Terminals)
    const perfTex = track(createPerfboardTexture());
    const perfBoardMat = track(
      new THREE.MeshStandardMaterial({ map: perfTex, roughness: 0.55, metalness: 0.12 })
    );
    const perfGroup = new THREE.Group();
    perfGroup.position.set(-0.09, plateY + 0.024, 0.23);
    boxGroup.add(perfGroup);

    const perfBase = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.28, 0.02, 0.31)),
      perfBoardMat
    );
    perfBase.castShadow = true;
    perfGroup.add(perfBase);

    // Top mini black buck module with square "100" inductor
    const miniBuck = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.14, 0.016, 0.085)),
      pcbBlackMat
    );
    miniBuck.position.set(0, 0.018, -0.085);
    perfGroup.add(miniBuck);

    const ind100 = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.038, 0.024, 0.038)),
      innerPlateMat
    );
    ind100.position.set(0.038, 0.03, -0.085);
    perfGroup.add(ind100);

    // Ceramic disc capacitors & blue resistors on perfboard
    const ceramicCapGeo = track(new THREE.CylinderGeometry(0.014, 0.014, 0.018, 10));
    const ceramicMat = track(
      new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.5, metalness: 0.08 })
    );
    for (const [cx, cz] of [[-0.045, -0.005], [0.03, 0.065]]) {
      const c = new THREE.Mesh(ceramicCapGeo, ceramicMat);
      c.position.set(cx, 0.02, cz);
      perfGroup.add(c);
    }

    // Left (4) & Right (5) green screw terminal blocks along perfboard edges
    const perfTermGeo = track(new THREE.BoxGeometry(0.036, 0.032, 0.048));
    for (let i = 0; i < 4; i++) {
      const lt = new THREE.Mesh(perfTermGeo, greenTermMat);
      lt.position.set(-0.125, 0.024, -0.105 + i * 0.07);
      perfGroup.add(lt);
    }
    for (let i = 0; i < 5; i++) {
      const rt = new THREE.Mesh(perfTermGeo, greenTermMat);
      rt.position.set(0.125, 0.024, -0.115 + i * 0.058);
      perfGroup.add(rt);
    }

    // 6F. Front-Center: 4-LED Square WS2812B Status Module (wired live to statusLedMat!)
    const wsGroup = new THREE.Group();
    wsGroup.position.set(-0.09, plateY + 0.018, 0.45);
    boxGroup.add(wsGroup);

    const wsPcb = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.14, 0.016, 0.11)),
      pcbGreenMat
    );
    wsGroup.add(wsPcb);

    const wsTerm = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.032, 0.028, 0.07)),
      greenTermMat
    );
    wsTerm.position.set(0.055, 0.018, 0);
    wsGroup.add(wsTerm);

    const wsLedGeo = track(new THREE.BoxGeometry(0.026, 0.018, 0.026));
    for (const lx of [-0.035, 0.005]) {
      for (const lz of [-0.026, 0.026]) {
        const wsLed = new THREE.Mesh(wsLedGeo, statusLedMat);
        wsLed.position.set(lx, 0.016, lz);
        wsGroup.add(wsLed);
      }
    }
    const wsCenterHex = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.024, 0.024, 0.016, 6)),
      statusLedMat
    );
    wsCenterHex.position.set(-0.015, 0.016, 0);
    wsGroup.add(wsCenterHex);

    // 6G. Top-Right: Red VNH2SP30 Motor Driver Board (IC + 470uF Cap + Green Terminals + Red LEDs)
    const vnhGroup = new THREE.Group();
    vnhGroup.position.set(0.39, plateY + 0.02, -0.18);
    boxGroup.add(vnhGroup);

    const vnhPcb = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.18, 0.02, 0.28)),
      pcbRedMat
    );
    vnhPcb.castShadow = true;
    vnhGroup.add(vnhPcb);

    const vnhIc = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.085, 0.022, 0.085)),
      pcbBlackMat
    );
    vnhIc.position.set(-0.01, 0.018, -0.02);
    vnhGroup.add(vnhIc);

    const vnhCap = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.034, 0.034, 0.068, 16)),
      stainlessMat
    );
    vnhCap.position.set(0.035, 0.04, 0.065);
    vnhGroup.add(vnhCap);

    // Green terminals on VNH2SP30 (top, bottom, right)
    const vnhTermTB = track(new THREE.BoxGeometry(0.08, 0.038, 0.04));
    for (const tz of [-0.125, 0.125]) {
      const vt = new THREE.Mesh(vnhTermTB, greenTermMat);
      vt.position.set(0, 0.026, tz);
      vnhGroup.add(vt);
    }
    const vnhRightTerm = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.038, 0.036, 0.12)),
      greenTermMat
    );
    vnhRightTerm.position.set(0.072, 0.025, -0.02);
    vnhGroup.add(vnhRightTerm);

    // Twin bright red LEDs on VNH2SP30 bottom-left
    const vnhRedLedMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xef4444,
        emissive: 0xef4444,
        emissiveIntensity: 2.2,
      })
    );
    for (const lz of [0.06, 0.092]) {
      const vLed = new THREE.Mesh(track(new THREE.SphereGeometry(0.014, 10, 10)), vnhRedLedMat);
      vLed.position.set(-0.055, 0.022, lz);
      vnhGroup.add(vLed);
    }

    // 6H. Bottom-Right: Green ESP32 Screw-Terminal Breakout + Black ESP32 DevKit + RF Shield + USB Cable
    const espGroup = new THREE.Group();
    espGroup.position.set(0.41, plateY + 0.02, 0.22);
    boxGroup.add(espGroup);

    const espCarrier = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.36, 0.02, 0.34)),
      pcbGreenMat
    );
    espCarrier.castShadow = true;
    espGroup.add(espCarrier);

    // Left & right full-length green screw-terminal rails
    const espTermRailGeo = track(new THREE.BoxGeometry(0.048, 0.042, 0.30));
    for (const ex of [-0.15, 0.15]) {
      const rail = new THREE.Mesh(espTermRailGeo, greenTermMat);
      rail.position.set(ex, 0.028, 0);
      espGroup.add(rail);
    }

    // Black ESP32 DevKit board + silver ESP-WROOM-32 RF shield
    const espDevkit = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.16, 0.026, 0.27)),
      pcbBlackMat
    );
    espDevkit.position.set(0, 0.032, 0);
    espGroup.add(espDevkit);

    const espShield = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.095, 0.024, 0.105)),
      stainlessMat
    );
    espShield.position.set(0, 0.052, -0.04);
    espGroup.add(espShield);

    const espLed = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.011, 8, 8)),
      vnhRedLedMat
    );
    espLed.position.set(-0.042, 0.052, 0.068);
    espGroup.add(espLed);

    // Black USB plug & cable going straight down to front-right cable gland
    const usbPlug = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.045, 0.03, 0.065)),
      blackMountMat
    );
    usbPlug.position.set(0, 0.035, 0.16);
    espGroup.add(usbPlug);

    const usbCableCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.41, plateY + 0.055, 0.40),
      new THREE.Vector3(0.38, plateY + 0.045, 0.49),
      new THREE.Vector3(0.34, 0.18, boxD / 2),
    ]);
    const usbCable = new THREE.Mesh(
      track(new THREE.TubeGeometry(usbCableCurve, 12, 0.015, 8, false)),
      blackMountMat
    );
    boxGroup.add(usbCable);

    // 6I. Signature Interconnecting Red/Blue/Black Wire Looms between Modules
    const wireSpecs: [THREE.Vector3[], THREE.Material][] = [
      // Blue control wires: ESP32 <-> VNH2SP30
      [
        [
          new THREE.Vector3(0.28, plateY + 0.05, 0.14),
          new THREE.Vector3(0.20, plateY + 0.08, 0.02),
          new THREE.Vector3(0.46, plateY + 0.07, -0.18),
        ],
        blueWireMat,
      ],
      [
        [
          new THREE.Vector3(0.55, plateY + 0.05, 0.10),
          new THREE.Vector3(0.62, plateY + 0.07, -0.05),
          new THREE.Vector3(0.46, plateY + 0.06, -0.16),
        ],
        blueWireMat,
      ],
      // Blue sensor wires: Perfboard <-> ESP32
      [
        [
          new THREE.Vector3(0.05, plateY + 0.05, 0.18),
          new THREE.Vector3(0.14, plateY + 0.09, 0.16),
          new THREE.Vector3(0.25, plateY + 0.05, 0.22),
        ],
        blueWireMat,
      ],
      // Red +24V / +5V bus wires: PSU -> Splice -> Buck -> Perfboard -> VNH2SP30
      [
        [
          new THREE.Vector3(-0.38, plateY + 0.05, 0.16),
          new THREE.Vector3(-0.32, plateY + 0.07, 0.26),
          new THREE.Vector3(-0.44, plateY + 0.06, 0.31),
        ],
        redWireMat,
      ],
      [
        [
          new THREE.Vector3(-0.42, plateY + 0.06, 0.30),
          new THREE.Vector3(-0.26, plateY + 0.08, 0.04),
          new THREE.Vector3(-0.22, plateY + 0.06, -0.24),
        ],
        redWireMat,
      ],
      [
        [
          new THREE.Vector3(0.10, plateY + 0.06, -0.24),
          new THREE.Vector3(0.22, plateY + 0.09, -0.12),
          new THREE.Vector3(0.39, plateY + 0.06, -0.06),
        ],
        redWireMat,
      ],
      // Black GND return wires
      [
        [
          new THREE.Vector3(-0.22, plateY + 0.06, -0.22),
          new THREE.Vector3(-0.28, plateY + 0.07, 0.08),
          new THREE.Vector3(-0.22, plateY + 0.05, 0.14),
        ],
        blackMountMat,
      ],
    ];
    for (const [pts, mat] of wireSpecs) {
      const curve = new THREE.CatmullRomCurve3(pts);
      const wire = new THREE.Mesh(
        track(new THREE.TubeGeometry(curve, 16, 0.011, 6, false)),
        mat
      );
      boxGroup.add(wire);
    }

    // 6J. Hinged Clear Polycarbonate Lid + Red Mushroom E-Stop (hinges open to +X like photo)
    const lidPivot = new THREE.Group();
    lidPivot.position.set(boxW / 2, wallH, 0);
    boxGroup.add(lidPivot);

    const clearLidMat = track(
      new THREE.MeshPhysicalMaterial({
        color: 0xe2e8f0,
        roughness: 0.1,
        metalness: 0.04,
        transparent: true,
        opacity: 0.14,
        depthWrite: false,
      })
    );
    const clearLid = new THREE.Mesh(
      track(new THREE.BoxGeometry(boxW + 0.04, 0.12, boxD + 0.04)),
      clearLidMat
    );
    clearLid.position.set(-boxW / 2, 0.06, 0);
    clearLid.renderOrder = 2;
    lidPivot.add(clearLid);

    // Subtle clear acrylic lid rim frame so the lid outline is crisp without obscuring electronics
    const lidRimMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xcbd5e1,
        roughness: 0.2,
        metalness: 0.15,
        transparent: true,
        opacity: 0.35,
      })
    );
    const lidRimFront = new THREE.Mesh(
      track(new THREE.BoxGeometry(boxW + 0.04, 0.03, 0.03)),
      lidRimMat
    );
    lidRimFront.position.set(-boxW / 2, 0.015, boxD / 2 + 0.01);
    lidPivot.add(lidRimFront);

    // Red Mushroom E-Stop Button mounted on top-left corner of clear lid
    const estopCollar = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.075, 0.08, 0.055, 20)),
      extrusionAlumMat
    );
    estopCollar.position.set(-boxW + 0.24, 0.145, 0.36);
    lidPivot.add(estopCollar);

    const estopCap = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.11, 0.09, 0.065, 24)),
      track(new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.32, metalness: 0.1 }))
    );
    track(estopCap.material);
    estopCap.position.set(-boxW + 0.24, 0.20, 0.36);
    estopCap.castShadow = true;
    lidPivot.add(estopCap);

    // =========================================================================
    // 7. Layer-1 Raycast Hit Proxies for ARMED Rotor & Shaft Control
    // =========================================================================
    const rotorHitMat = track(new THREE.MeshBasicMaterial({ visible: false }));
    const rotorHitProxy = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.42, 0.42, 0.22, 24)),
      rotorHitMat
    );
    rotorHitProxy.rotation.x = Math.PI / 2;
    rotorHitProxy.position.set(shaftX, shaftY, rotorDiscZ);
    rotorHitProxy.layers.set(1);
    rigGroup.add(rotorHitProxy);

    const couplerHitProxy = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.22, 0.22, 0.95, 18)),
      rotorHitMat
    );
    couplerHitProxy.rotation.x = Math.PI / 2;
    couplerHitProxy.position.set(shaftX, shaftY, 0.08);
    couplerHitProxy.layers.set(1);
    rigGroup.add(couplerHitProxy);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Raycasting & Interactive Click/Drag-to-Turn Rotor (Active when ARMED)
    const raycaster = new THREE.Raycaster();
    raycaster.layers.set(1);

    let isDraggingRotor = false;
    let dragMoved = false;
    let dragStartPointerDeg = 0;
    let dragCurrentTargetDeg = 0;
    let lastHoverCheckMs = 0;

    const getPointerRotorAngleDeg = (clientX: number, clientY: number): number | null => {
      const rect = renderer.domElement.getBoundingClientRect();
      _mouseNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      _mouseNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(_mouseNdc, camera);
      const hit = raycaster.ray.intersectPlane(_rotorPlane, _planeHit);
      if (!hit) return null;
      const dx = _planeHit.x - shaftX;
      const dy = _planeHit.y - shaftY;
      return ((Math.atan2(dx, dy) * 180) / Math.PI + 360) % 360;
    };

    const hitsRotorOrShaft = (clientX: number, clientY: number): boolean => {
      const rect = renderer.domElement.getBoundingClientRect();
      _mouseNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      _mouseNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(_mouseNdc, camera);
      return (
        raycaster.intersectObjects([rotorHitProxy, couplerHitProxy], false).length > 0
      );
    };

    const handlePointerDown = (e: PointerEvent) => {
      if (runStateRef.current !== 'ARMED' || isDetachedRef.current) return;
      if (!hitsRotorOrShaft(e.clientX, e.clientY)) return;
      const angleDeg = getPointerRotorAngleDeg(e.clientX, e.clientY);
      if (angleDeg === null) return;

      isDraggingRotor = true;
      dragMoved = false;
      dragStartPointerDeg = angleDeg;
      dragCurrentTargetDeg = rotorPosDegRef.current;
      controls.enabled = false;
      renderer.domElement.style.cursor = 'grabbing';
      renderer.domElement.setPointerCapture?.(e.pointerId);
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (isDraggingRotor) {
        const curDeg = getPointerRotorAngleDeg(e.clientX, e.clientY);
        if (curDeg === null) return;
        const deltaDeg = ((curDeg - dragStartPointerDeg + 540) % 360) - 180;
        if (Math.abs(deltaDeg) > 1.2) {
          dragMoved = true;
        }
        dragCurrentTargetDeg = ((dragCurrentTargetDeg + deltaDeg) % 360 + 360) % 360;
        dragStartPointerDeg = curDeg;
        onSetPosRef.current?.(dragCurrentTargetDeg, true);
        return;
      }

      const now = performance.now();
      if (now - lastHoverCheckMs < 50) return;
      lastHoverCheckMs = now;
      if (
        runStateRef.current === 'ARMED' &&
        !isDetachedRef.current &&
        hitsRotorOrShaft(e.clientX, e.clientY)
      ) {
        renderer.domElement.style.cursor = 'grab';
      } else {
        renderer.domElement.style.cursor = '';
      }
    };

    const finishRotorDrag = (e: PointerEvent) => {
      if (!isDraggingRotor) return;
      isDraggingRotor = false;
      controls.enabled = true;
      renderer.domElement.style.cursor =
        runStateRef.current === 'ARMED' && hitsRotorOrShaft(e.clientX, e.clientY) ? 'grab' : '';
      renderer.domElement.releasePointerCapture?.(e.pointerId);

      if (!dragMoved) {
        const clickAngle = getPointerRotorAngleDeg(e.clientX, e.clientY);
        if (clickAngle !== null) {
          onSetPosRef.current?.(clickAngle, false);
        }
      } else {
        onSetPosRef.current?.(dragCurrentTargetDeg, false);
      }
    };

    const domEl = renderer.domElement;
    domEl.addEventListener('pointerdown', handlePointerDown, { capture: true });
    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', finishRotorDrag);
    window.addEventListener('pointercancel', finishRotorDrag);

    // Animation Loop (steady, zero jiggle)
    let frameId = 0;
    let disposed = false;
    let lastTimeMs = performance.now();
    let rotorAngle = (rotorPosDegRef.current * Math.PI) / 180;

    const afterDraw = (cb: () => void) => {
      if (disposed) return;
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || typeof gl.fenceSync !== 'function') {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const tick = (nowMs: number) => {
      if (disposed) return;
      const dt = Math.min(0.08, Math.max(0.001, (nowMs - lastTimeMs) / 1000));
      lastTimeMs = nowMs;

      const dark = isDarkRef.current;
      _bgTarget.setHex(dark ? 0x0f172a : 0xf1f5f9);
      if (scene.background instanceof THREE.Color) {
        scene.background.lerp(_bgTarget, Math.min(1, dt * 8));
      }
      if (scene.fog instanceof THREE.Fog) {
        scene.fog.color.copy(scene.background as THREE.Color);
      }
      const targetFloorTex = dark ? darkFloorTex : lightFloorTex;
      if (floorMat.map !== targetFloorTex) {
        floorMat.map = targetFloorTex;
        floorMat.needsUpdate = true;
      }

      // Spin or track rotor angle smoothly around Z axis (clockwise = positive rad)
      const vel = velocityRef.current;
      const targetPosRad = (rotorPosDegRef.current * Math.PI) / 180;
      if (Math.abs(vel) > 2.5) {
        const rawStep = vel * dt;
        const clampedStep = Math.sign(rawStep) * Math.min(Math.abs(rawStep), 2.35);
        rotorAngle += clampedStep;
      } else {
        const diff = ((targetPosRad - rotorAngle + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
        rotorAngle += diff * Math.min(1, dt * 16);
      }
      rotorAssembly.rotation.z = -rotorAngle;

      // Dynamic rotor slot weights
      const loads = rotorLoadsRef.current;
      for (let i = 0; i < 12; i++) {
        const entry = loads[i];
        const strength = entry ? entry.strength : 0;
        const wMesh = weightMeshes[i];
        if (strength > 0) {
          wMesh.visible = true;
          const heightScale = 0.45 + strength * 0.14;
          wMesh.scale.set(1, heightScale, 1);
          wMesh.position.z = rotorDiscZ + 0.035 + heightScale * 0.032;
          wMesh.material = i === selectedSlotRef.current ? selectedWeightMat : brassWeightMat;
        } else {
          wMesh.visible = false;
        }
      }

      // Encoder PCB status LED & armed halo
      const state = runStateRef.current;
      if (isDetachedRef.current) {
        statusLedMat.color.setHex(0x64748b);
        statusLedMat.emissive.setHex(0x334155);
        statusLedMat.emissiveIntensity = 0.4;
        armedHaloMat.opacity = 0;
      } else if (state === 'FAULT') {
        statusLedMat.color.setHex(0xf43f5e);
        statusLedMat.emissive.setHex(0xf43f5e);
        statusLedMat.emissiveIntensity = 2.0;
        armedHaloMat.opacity = 0;
      } else if (state === 'RUNNING') {
        statusLedMat.color.setHex(0x22d3ee);
        statusLedMat.emissive.setHex(0x06b6d4);
        statusLedMat.emissiveIntensity = 2.0;
        armedHaloMat.opacity = 0;
      } else if (state === 'ARMED') {
        statusLedMat.color.setHex(0xf97316);
        statusLedMat.emissive.setHex(0xea580c);
        statusLedMat.emissiveIntensity = 1.8;
        armedHaloMat.opacity = 0.6;
      } else {
        statusLedMat.color.setHex(0x22c55e);
        statusLedMat.emissive.setHex(0x16a34a);
        statusLedMat.emissiveIntensity = 1.6;
        armedHaloMat.opacity = 0;
      }

      const isBroken = bearingRef.current === 'broken';
      bearingRingMat.color.setHex(isBroken ? 0xf59e0b : 0x64748b);
      bearingRingMat.emissive.setHex(isBroken ? 0xb45309 : 0x000000);
      bearingRingMat.emissiveIntensity = isBroken ? 0.55 : 0;

      // Smoothly hinge clear polycarbonate enclosure lid open/closed to the right (+X)
      const targetLidRotZ = lidOpenRef.current ? -Math.PI * 0.68 : 0;
      lidPivot.rotation.z += (targetLidRotZ - lidPivot.rotation.z) * Math.min(1, dt * 8);

      controls.update();
      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(() => tick(performance.now()));
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    frameId = requestAnimationFrame(tick);

    const resizeObserver = new ResizeObserver(() => {
      if (disposed || !container) return;
      const w = Math.max(300, container.clientWidth);
      const h = Math.max(260, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      domEl.removeEventListener('pointerdown', handlePointerDown, { capture: true });
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', finishRotorDrag);
      window.removeEventListener('pointercancel', finishRotorDrag);
      resizeObserver.disconnect();
      controls.dispose();
      for (const res of disposables) {
        res.dispose();
      }
      renderer.dispose();
    };
  }, []);

  const rpm = Math.round((velocityRadS * 60) / (2 * Math.PI));
  const rotorRad = ((rotorPositionDeg * Math.PI) / 180).toFixed(2);
  const spinning = Math.abs(velocityRadS) > 0.5;

  return (
    <div className="relative w-full h-[360px] sm:h-[420px] xl:h-[460px] rounded-lg overflow-hidden border border-[#CBD5E1] dark:border-[#334155] bg-[#F1F5F9] dark:bg-[#0F172A]">
      <div
        ref={mountRef}
        className="w-full h-full cursor-grab active:cursor-grabbing"
        aria-label="Interactive 3D Industrial Motor Test Rig"
      />

      {/* Minimal Top-Left Spec Badge (solid rgba surface, no backdrop-blur over WebGL) */}
      <div className="pointer-events-none absolute top-3 left-3 flex flex-wrap items-center gap-2">
        <div className="px-2.5 py-1.5 rounded-md border border-[#CBD5E1] dark:border-[#334155] bg-white/95 dark:bg-[#111827]/95 text-[11px] font-mono tabular-nums text-[#0F172A] dark:text-[#F8FAFC] shadow-xs flex items-center gap-2 whitespace-nowrap">
          <span
            className={`font-semibold ${
              isDetached
                ? 'text-slate-500'
                : runState === 'FAULT'
                ? 'text-rose-600 dark:text-rose-400'
                : runState === 'RUNNING'
                ? 'text-[#0891B2] dark:text-[#22D3EE]'
                : runState === 'ARMED'
                ? 'text-amber-600 dark:text-amber-400'
                : 'text-emerald-700 dark:text-emerald-400'
            }`}
          >
            {isDetached ? 'DETACHED' : runState}
          </span>
          <span className="text-[#CBD5E1] dark:text-[#475569]">|</span>
          <span>{rpm >= 0 ? `+${rpm}` : rpm} RPM</span>
          <span className="text-[#CBD5E1] dark:text-[#475569]">|</span>
          <span>
            {rotorRad} rad ({rotorPositionDeg.toFixed(0)}°)
          </span>
          <span className="hidden sm:inline text-[#CBD5E1] dark:text-[#475569]">|</span>
          <span className="hidden sm:inline text-[#475569] dark:text-[#94A3B8]">
            Target {desiredVelocityRadS >= 0 ? `+${desiredVelocityRadS.toFixed(0)}` : desiredVelocityRadS.toFixed(0)} rad/s
          </span>
        </div>
      </div>

      {/* Top-Right Lid & Reset Camera Controls */}
      <div className="absolute top-3 right-3 flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => setLidOpen((prev) => !prev)}
          title={
            language === 'th'
              ? lidOpen
                ? 'ปิดฝาครอบกล่องควบคุม'
                : 'เปิดฝาครอบกล่องควบคุม'
              : lidOpen
              ? 'Close Control Box Lid'
              : 'Open Control Box Lid'
          }
          className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border text-[11px] font-medium transition-colors cursor-pointer shadow-xs ${
            lidOpen
              ? 'border-[#0891B2] bg-[#0891B2] text-white'
              : 'border-[#CBD5E1] dark:border-[#334155] bg-white/95 dark:bg-[#111827]/95 text-[#475569] dark:text-[#CBD5E1] hover:text-[#0891B2] dark:hover:text-[#22D3EE] hover:border-[#0891B2]'
          }`}
        >
          {lidOpen ? (
            <EyeOff className="w-3 h-3" aria-hidden="true" />
          ) : (
            <Eye className="w-3 h-3" aria-hidden="true" />
          )}
          <span>
            {language === 'th'
              ? lidOpen
                ? 'ปิดฝากล่อง'
                : 'เปิดฝากล่อง'
              : lidOpen
              ? 'Close Lid'
              : 'Open Lid'}
          </span>
        </button>

        <button
          type="button"
          onClick={() => resetCameraFnRef.current?.()}
          title={language === 'th' ? 'รีเซ็ตมุมกล้อง 3D' : 'Reset 3D Camera'}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-[#CBD5E1] dark:border-[#334155] bg-white/95 dark:bg-[#111827]/95 text-[11px] font-medium text-[#475569] dark:text-[#CBD5E1] hover:text-[#0891B2] dark:hover:text-[#22D3EE] hover:border-[#0891B2] transition-colors cursor-pointer shadow-xs"
        >
          <RotateCcw className="w-3 h-3" aria-hidden="true" />
          <span>{language === 'th' ? 'รีเซ็ตมุมมอง' : 'Reset View'}</span>
        </button>
      </div>

      {/* Bottom-Left Interaction Hint */}
      <div className="pointer-events-none absolute bottom-2.5 left-3 px-2.5 py-1 rounded bg-white/95 dark:bg-[#111827]/95 border border-[#CBD5E1] dark:border-[#334155] text-[10px] font-mono text-[#475569] dark:text-[#94A3B8]">
        {runState === 'ARMED' && !isDetached
          ? language === 'th'
            ? 'ARMED: ลากเพื่อหมุนดูแท่นทดสอบ 3D · ซูมด้วยล้อเมาส์'
            : 'ARMED: Drag to orbit 3D rig · Scroll to zoom'
          : spinning
          ? language === 'th'
            ? 'ลากเพื่อหมุนดูแท่นทดสอบ 3D ขณะกำลังทำงาน · ซูมด้วยล้อเมาส์'
            : 'Drag background to orbit 3D test rig while spinning · Scroll to zoom'
          : language === 'th'
          ? 'ลากเพื่อหมุนดูแท่นทดสอบ 3D · ซูมด้วยล้อเมาส์'
          : 'Drag to orbit 3D rig · Scroll to zoom'}
      </div>
    </div>
  );
};
