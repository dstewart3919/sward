import * as THREE from "three";
import { fieldHalf, heightAt } from "@/grass/height";
import { useField, type FieldSettings } from "@/grass/field-store";
import { grassFrag, grassVert, groundFrag, groundVert, shellFrag, shellVert, skyFrag, skyVert, volumeFrag, volumeVert } from "@/grass/shaders";
import { maskFor, stepGuides } from "@/grass/pipeline";

const BLADES = 5;
const INITIAL_PHI = 1.22;
const INITIAL_RADIUS = 7.4;

import { registerCameraReset } from "@/grass/camera-reset";

function rand(i: number, salt: number) {
  const x = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453;
  return x - Math.floor(x);
}

function rendererIsSoftware() {
  const probe = document.createElement("canvas");
  const gl = probe.getContext("webgl", { failIfMajorPerformanceCaveat: false });
  if (!gl) return false;
  const ext = gl.getExtension("WEBGL_debug_renderer_info");
  const name = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || "") : "";
  gl.getExtension("WEBGL_lose_context")?.loseContext();
  return /swiftshader|llvmpipe|softpipe/i.test(name);
}

function instanceBudget(density: number, software: boolean) {
  const coarse =
    window.matchMedia("(pointer: coarse)").matches || window.innerWidth < 840;
  const cores = navigator.hardwareConcurrency || 4;
  const base = software ? (coarse ? 1000 : 2200) : coarse ? 1800 : cores <= 4 ? 4200 : 5200;
  const tuftBase = software ? (coarse ? 700 : 1200) : coarse ? 1800 : 4200;
  const d = Math.min(1.4, Math.max(0.35, density));
  return {
    clumps: Math.round(base * d),
    tufts: Math.round(tuftBase * d),
    cards: Math.round((software ? 40 : coarse ? 70 : 120) * d),
    fins: Math.round((software ? 400 : coarse ? 800 : 1400) * d),
    coarse,
  };
}

function makeClump(): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const blade: number[] = [];
  const indices: number[] = [];

  for (let b = 0; b < BLADES; b++) {
    const yaw = (b / BLADES) * Math.PI + (b % 2) * 0.45;
    const c = Math.cos(yaw);
    const s = Math.sin(yaw);
    const rad = 0.025 + (b % 3) * 0.04;
    const ox = Math.cos(yaw * 1.7) * rad;
    const oz = Math.sin(yaw * 1.3) * rad;
    const hJit = 0.74 + (b % 5) * 0.07;
    const phase = b * 1.37;
    const width = 0.064 + (b % 2) * 0.02;
    const base = positions.length / 3;
    const segs = 6;

    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const half = width * Math.pow(1 - t, 0.72);
      const curve = t * t * 0.16;
      const y = t * hJit;
      const pair: Array<[number, number]> = [
        [-half, 0],
        [half, 1],
      ];
      for (const [lx, u] of pair) {
        const rx = lx * c - curve * s;
        const rz = lx * s + curve * c;
        positions.push(ox + rx, y, oz + rz);
        normals.push(-s, 0, c);
        uvs.push(u, t);
        blade.push(phase, hJit, 0, b);
      }
    }
    for (let i = 0; i < segs; i++) {
      const v = base + i * 2;
      indices.push(v, v + 1, v + 2, v + 1, v + 3, v + 2);
    }

    const twin = positions.length / 3;
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const half = width * Math.pow(1 - t, 0.72);
      const y = t * hJit;
      const pair: Array<[number, number]> = [
        [-half, 0],
        [half, 1],
      ];
      for (const [lx, u] of pair) {
        const rx = lx * c;
        const rz = lx * s;
        positions.push(ox + rx, y, oz + rz);
        normals.push(-s, 0, c);
        uvs.push(u, t);
        blade.push(phase, hJit * 0.62, 1, b);
      }
    }
    for (let i = 0; i < segs; i++) {
      const v = twin + i * 2;
      indices.push(v, v + 1, v + 2, v + 1, v + 3, v + 2);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute("aBlade", new THREE.Float32BufferAttribute(blade, 4));
  geo.setIndex(indices);
  geo.computeBoundingSphere();
  return geo;
}

function makeTuftShape(): THREE.BufferGeometry {
  const build = () => {
    const g = new THREE.PlaneGeometry(1.15, 1, 1, 4);
    g.translate(0, 0.5, 0);
    return g;
  };
  const a = build();
  const b = build();
  b.rotateY(Math.PI / 2);

  const pa = a.getAttribute("position");
  const pb = b.getAttribute("position");
  const na = a.getAttribute("normal");
  const nb = b.getAttribute("normal");
  const ua = a.getAttribute("uv");
  const ub = b.getAttribute("uv");
  const ia = a.getIndex();
  const ib = b.getIndex();
  if (!ia || !ib) throw new Error("tuft geometry missing index");

  const positions = new Float32Array((pa.count + pb.count) * 3);
  const normals = new Float32Array((pa.count + pb.count) * 3);
  const uvs = new Float32Array((pa.count + pb.count) * 2);
  positions.set(pa.array as Float32Array, 0);
  positions.set(pb.array as Float32Array, pa.count * 3);
  normals.set(na.array as Float32Array, 0);
  normals.set(nb.array as Float32Array, pa.count * 3);
  uvs.set(ua.array as Float32Array, 0);
  uvs.set(ub.array as Float32Array, pa.count * 2);

  const index = new Uint32Array(ia.count + ib.count);
  for (let i = 0; i < ia.count; i++) index[i] = ia.getX(i);
  for (let i = 0; i < ib.count; i++) index[ia.count + i] = ib.getX(i) + pa.count;

  const zeros = new Float32Array((pa.count + pb.count) * 4);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geo.setAttribute("normal", new THREE.BufferAttribute(normals, 3));
  geo.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
  geo.setAttribute("aBlade", new THREE.BufferAttribute(zeros, 4));
  geo.setIndex(new THREE.BufferAttribute(index, 1));
  geo.computeBoundingSphere();
  a.dispose();
  b.dispose();
  return geo;
}

function makeTuftTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 256;
  const g = canvas.getContext("2d");
  if (!g) throw new Error("no 2d context");
  g.clearRect(0, 0, 128, 256);
  const paint = (x0: number, y0: number, x1: number, y1: number, w0: number) => {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const len = Math.hypot(dx, dy) || 1;
    const px = (-dy / len) * w0;
    const py = (dx / len) * w0;
    g.beginPath();
    g.moveTo(x0 + px, y0 + py);
    g.lineTo(x0 - px, y0 - py);
    g.lineTo(x1, y1);
    g.closePath();
    g.fill();
  };
  g.fillStyle = "#ffffff";
  for (let i = 0; i < 12; i++) {
    const rootX = 18 + (i / 11) * 92;
    const tipX = 64 + (i - 5.5) * 5.2;
    const tipY = 8 + (i % 4) * 14;
    const midX = rootX * 0.45 + tipX * 0.55 + (i % 2 === 0 ? 6 : -6);
    const midY = 150;
    paint(rootX, 252, midX, midY, 2.4 + (i % 3) * 0.45);
    paint(midX, midY, tipX, tipY, 1.5);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

function makeCard(): THREE.BufferGeometry {
  const g = new THREE.PlaneGeometry(1, 1, 1, 3);
  g.translate(0, 0.5, 0);
  const count = g.getAttribute("position").count;
  g.setAttribute("aBlade", new THREE.Float32BufferAttribute(new Float32Array(count * 4), 4));
  return g;
}

function makePatchTexture(kind: "impostor" | "fin") {
  const canvas = document.createElement("canvas");
  const w = kind === "fin" ? 96 : 160;
  const h = kind === "fin" ? 256 : 168;
  canvas.width = w;
  canvas.height = h;
  const g = canvas.getContext("2d");
  if (!g) throw new Error("no 2d context");
  g.clearRect(0, 0, w, h);
  g.fillStyle = "#ffffff";
  const count = kind === "fin" ? 5 : 9;
  const paint = (x0: number, y0: number, x1: number, y1: number, width: number) => {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const len = Math.hypot(dx, dy) || 1;
    const px = (-dy / len) * width;
    const py = (dx / len) * width;
    g.beginPath();
    g.moveTo(x0 + px, y0 + py);
    g.lineTo(x0 - px, y0 - py);
    g.lineTo(x1, y1);
    g.closePath();
    g.fill();
  };
  for (let i = 0; i < count; i++) {
    const n = rand(i, 11);
    const rootX = kind === "fin" ? ((i + 0.5) * w) / count : w * 0.5 + (n - 0.5) * w * 0.62;
    const tipX = rootX + (rand(i, 12) - 0.5) * (kind === "fin" ? 8 : 26);
    const tipY = kind === "fin" ? 10 + (i % 3) * 16 : 6 + rand(i, 13) * 28;
    const midX = rootX * 0.4 + tipX * 0.6;
    const midY = h * 0.48;
    paint(rootX, h - 2, midX, midY, kind === "fin" ? 2.2 : 3.1);
    paint(midX, midY, tipX, tipY, kind === "fin" ? 1.1 : 1.4);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

function repValue(rep: FieldSettings["rep"]) {
  if (rep === "blades") return 1;
  if (rep === "tufts") return 2;
  if (rep === "texture") return 3;
  if (rep === "strands") return 4;
  if (rep === "shells") return 5;
  if (rep === "impostors") return 6;
  if (rep === "fins") return 7;
  if (rep === "volume") return 8;
  return 0;
}

function studyValue(study: FieldSettings["study"]) {
  const order = ["sward", "bezier", "fbm", "coast", "tsushima", "infinite", "euler", "layers", "geo", "optimal"];
  const i = order.indexOf(study);
  return i < 0 ? 0 : i;
}

export function mountMeadow(canvas: HTMLCanvasElement) {
  const meadow = new Meadow(canvas);
  return {
    dispose() {
      meadow.dispose();
    },
  };
}

class Meadow {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera: THREE.PerspectiveCamera;
  private timer = new THREE.Timer();
  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();
  private hit = new THREE.Vector3();
  private sun = new THREE.Vector3();
  private wind = new THREE.Vector2(1, 0);
  private lean = new THREE.Vector2();
  private leanVel = new THREE.Vector2();
  private guide: Float32Array | null = null;
  private rest: Float32Array | null = null;
  private roots: Float32Array | null = null;
  private guideAttr: THREE.InstancedBufferAttribute | null = null;
  private dummy = new THREE.Object3D();
  private yAxis = new THREE.Vector3(0, 1, 0);
  private align = new THREE.Quaternion();
  private yawQ = new THREE.Quaternion();
  private nrm = new THREE.Vector3();
  private look = new THREE.Vector3();
  private eye = new THREE.Vector3();
  private uniforms: Record<string, THREE.IUniform>;
  private blades: THREE.InstancedMesh | null = null;
  private tufts: THREE.InstancedMesh | null = null;
  private impostors: THREE.InstancedMesh | null = null;
  private fins: THREE.InstancedMesh | null = null;
  private clumpBase: THREE.BufferGeometry;
  private tuftBase: THREE.BufferGeometry;
  private cardBase: THREE.BufferGeometry;
  private bladeMat: THREE.ShaderMaterial;
  private tuftMat: THREE.ShaderMaterial;
  private impostorMat: THREE.ShaderMaterial;
  private finMat: THREE.ShaderMaterial;
  private volumeMat: THREE.ShaderMaterial;
  private sky: THREE.Mesh;
  private ground: THREE.Mesh;
  private volume: THREE.Mesh;
  private shellMeshes: THREE.Mesh[] = [];
  private shellMats: THREE.ShaderMaterial[] = [];
  private tex: THREE.CanvasTexture;
  private impostorTex: THREE.CanvasTexture;
  private finTex: THREE.CanvasTexture;
  private theta: number;
  private phi = INITIAL_PHI;
  private radius = INITIAL_RADIUS;
  private velTheta = 0;
  private velPhi = 0;
  private keyTheta = 0;
  private keyPhi = 0;
  private dragging = false;
  private painting = false;
  private moved = 0;
  private lastX = 0;
  private lastY = 0;
  private pinchDist = 0;
  private pointers = new Map<number, { x: number; y: number }>();
  private touchStrength = 0;
  private disposed = false;
  private software = false;
  private drawAcc = 0;
  private stillFrames = 0;
  private frames = 0;
  private fpsAcc = 0;
  private unsub: () => void;
  private unregisterCamera: () => void;
  private onPageHide: () => void = () => {};
  private half = 16;
  private bladeTotal = 0;
  private tuftTotal = 0;

  constructor(private canvas: HTMLCanvasElement) {
    THREE.ColorManagement.enabled = false;
    const coarse =
      window.matchMedia("(pointer: coarse)").matches || window.innerWidth < 840;
    this.software = rendererIsSoftware();
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: !coarse && !this.software,
      alpha: false,
      powerPreference: this.software ? "low-power" : "high-performance",
    });
    this.renderer.setClearColor(0x101612, 1);
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
    this.renderer.setPixelRatio(this.pixelRatio(coarse));

    this.camera = new THREE.PerspectiveCamera(48, 1, 0.08, 900);
    const settings = useField.getState();
    this.theta = Math.PI + THREE.MathUtils.degToRad(settings.sunAzim);

    this.uniforms = {
      uTime: { value: 0 },
      uWindStrength: { value: settings.windStrength },
      uWindSpeed: { value: settings.windSpeed },
      uGust: { value: settings.gust },
      uWindDir: { value: this.wind },
      uTouch: { value: new THREE.Vector2(0, 0) },
      uTouchStrength: { value: 0 },
      uRadius: { value: 16 },
      uRep: { value: 0 },
      uStudy: { value: 0 },
      uPipe: { value: 0 },
      uFSim: { value: 0 },
      uFClump: { value: 0 },
      uFLod: { value: 0 },
      uFFold: { value: 0 },
      uFInf: { value: 0 },
      uFLayer: { value: 0 },
      uFThin: { value: 0 },
      uFSss: { value: 0 },
      uFSlope: { value: 0 },
      uFFace: { value: 0 },
      uOver: { value: 0 },
      uWidth: { value: 1 },
      uSpan: { value: 14 },
      uLean: { value: this.lean },
      uFollow: { value: new THREE.Vector2() },
      uBladeHeight: { value: 1 },
      uSunDir: { value: this.sun },
      uSunColor: { value: new THREE.Color(settings.sunColor) },
      uSky: { value: new THREE.Color(settings.sky) },
      uFog: { value: new THREE.Color(settings.fog) },
      uBaseA: { value: new THREE.Color(settings.baseA) },
      uBaseB: { value: new THREE.Color(settings.baseB) },
      uTipA: { value: new THREE.Color(settings.tipA) },
      uTipB: { value: new THREE.Color(settings.tipB) },
      uFlower: { value: new THREE.Color(settings.flower) },
      uSunIntensity: { value: settings.sunIntensity },
      uTranslucency: { value: settings.translucency },
      uHeadRate: { value: settings.headRate },
      uDew: { value: settings.dew },
      uShells: { value: 0 },
      uFur: { value: 0 },
      uRight: { value: new THREE.Vector3(1, 0, 0) },
      uUp: { value: new THREE.Vector3(0, 1, 0) },
      uFwd: { value: new THREE.Vector3(0, 0, -1) },
      uAspect: { value: 1 },
      uFovScale: { value: 0.45 },
    };

    this.tex = makeTuftTexture();
    this.impostorTex = makePatchTexture("impostor");
    this.finTex = makePatchTexture("fin");
    this.clumpBase = makeClump();
    this.tuftBase = makeTuftShape();
    this.cardBase = makeCard();

    const grassOpts = {
      vertexShader: grassVert,
      fragmentShader: grassFrag,
      side: THREE.DoubleSide,
      toneMapped: false,
    };
    this.bladeMat = new THREE.ShaderMaterial({
      ...grassOpts,
      uniforms: this.uniforms,
      defines: { KIND_BLADE: "" },
    });
    this.tuftMat = new THREE.ShaderMaterial({
      ...grassOpts,
      uniforms: { ...this.uniforms, uMap: { value: this.tex } },
      defines: { KIND_TUFT: "" },
    });
    this.impostorMat = new THREE.ShaderMaterial({
      ...grassOpts,
      uniforms: { ...this.uniforms, uMap: { value: this.impostorTex } },
      defines: { KIND_CARD: "" },
    });
    this.finMat = new THREE.ShaderMaterial({
      ...grassOpts,
      uniforms: { ...this.uniforms, uMap: { value: this.finTex } },
      defines: { KIND_CARD: "" },
    });

    const groundGeo = new THREE.PlaneGeometry(220, 220, 128, 128);
    groundGeo.rotateX(-Math.PI / 2);
    const gp = groundGeo.getAttribute("position");
    for (let i = 0; i < gp.count; i++) {
      const x = gp.getX(i);
      const z = gp.getZ(i);
      gp.setY(i, heightAt(x, z));
    }
    groundGeo.computeVertexNormals();
    const groundMat = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      vertexShader: groundVert,
      fragmentShader: groundFrag,
      toneMapped: false,
    });
    this.ground = new THREE.Mesh(groundGeo, groundMat);
    this.scene.add(this.ground);
    for (let i = 1; i <= 6; i++) {
      const mat = new THREE.ShaderMaterial({
        uniforms: { ...this.uniforms, uLayer: { value: i / 6 } },
        vertexShader: shellVert,
        fragmentShader: shellFrag,
        side: THREE.DoubleSide,
        toneMapped: false,
      });
      const mesh = new THREE.Mesh(groundGeo, mat);
      mesh.frustumCulled = false;
      mesh.renderOrder = i;
      mesh.visible = false;
      this.shellMats.push(mat);
      this.shellMeshes.push(mesh);
      this.scene.add(mesh);
    }

    const skyGeo = new THREE.SphereGeometry(520, 28, 16);
    const skyMat = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      vertexShader: skyVert,
      fragmentShader: skyFrag,
      side: THREE.BackSide,
      depthWrite: false,
      toneMapped: false,
    });
    this.sky = new THREE.Mesh(skyGeo, skyMat);
    this.sky.frustumCulled = false;
    this.sky.renderOrder = -1;
    this.scene.add(this.sky);

    this.volumeMat = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      vertexShader: volumeVert,
      fragmentShader: volumeFrag,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
    });
    this.volume = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.volumeMat);
    this.volume.frustumCulled = false;
    this.volume.renderOrder = 5;
    this.volume.visible = false;
    this.scene.add(this.volume);

    this.rebuild();
    this.resize();
    this.bind();

    const unregister = registerCameraReset(() => {
      const s = useField.getState();
      this.theta = Math.PI + THREE.MathUtils.degToRad(s.sunAzim);
      this.phi = INITIAL_PHI;
      this.radius = INITIAL_RADIUS;
      this.velTheta = 0;
      this.velPhi = 0;
    });

    this.unregisterCamera = unregister;
    this.onPageHide = () => {
      if (!this.disposed) this.renderer.forceContextLoss();
      this.dispose();
    };
    window.addEventListener("pagehide", this.onPageHide);
    let pending: ReturnType<typeof setTimeout> | null = null;
    let lastDensity = useField.getState().density;
    this.unsub = useField.subscribe((state, prev) => {
      const settingChanged =
        state.rep !== prev.rep ||
        state.windStrength !== prev.windStrength ||
        state.windDir !== prev.windDir ||
        state.gust !== prev.gust ||
        state.windSpeed !== prev.windSpeed ||
        state.sunElev !== prev.sunElev ||
        state.sunAzim !== prev.sunAzim ||
        state.sunIntensity !== prev.sunIntensity ||
        state.translucency !== prev.translucency ||
        state.bladeHeight !== prev.bladeHeight ||
        state.tool !== prev.tool ||
        state.species !== prev.species ||
        state.study !== prev.study ||
        state.density !== prev.density;
      if (settingChanged) this.wake();
      if (state.density === lastDensity) return;
      lastDensity = state.density;
      if (pending) clearTimeout(pending);
      pending = setTimeout(() => {
        if (!this.disposed) this.rebuild();
      }, 160);
    });

    this.renderer.setAnimationLoop(() => this.frame());
    this.frame();
    useField.setState({ ready: true, error: null });
  }

  private bind() {
    this.canvas.addEventListener("pointerdown", this.onDown);
    this.canvas.addEventListener("pointermove", this.onMove);
    this.canvas.addEventListener("pointerup", this.onUp);
    this.canvas.addEventListener("pointercancel", this.onUp);
    this.canvas.addEventListener("wheel", this.onWheel, { passive: false });
    this.canvas.addEventListener("contextmenu", this.onMenu);
    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keyup", this.onKeyUp);
    window.addEventListener("resize", this.resize);
  }

  private pixelRatio(coarse: boolean) {
    const cap = this.software || coarse ? 1 : 1.5;
    return Math.min(window.devicePixelRatio || 1, cap);
  }

  private wake = () => {
    if (this.disposed || !this.software) return;
    this.stillFrames = 0;
    this.renderer.setAnimationLoop(() => this.frame());
  };

  private resize = () => {
    const w = this.canvas.clientWidth || window.innerWidth;
    const h = this.canvas.clientHeight || window.innerHeight;
    const coarse =
      window.matchMedia("(pointer: coarse)").matches || window.innerWidth < 840;
    this.renderer.setPixelRatio(this.pixelRatio(coarse));
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / Math.max(h, 1);
    this.camera.updateProjectionMatrix();
  };

  private onMenu = (e: Event) => e.preventDefault();

  private onWheel = (e: WheelEvent) => {
    this.wake();
    e.preventDefault();
    this.radius = THREE.MathUtils.clamp(this.radius * Math.exp(e.deltaY * 0.0011), 2.6, 40);
  };

  private onDown = (e: PointerEvent) => {
    this.wake();
    this.canvas.setPointerCapture(e.pointerId);
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    this.dragging = true;
    this.moved = 0;
    this.velTheta = 0;
    this.velPhi = 0;
    this.lastX = e.clientX;
    this.lastY = e.clientY;
    if (this.pointers.size === 2) this.pinchDist = this.span();
    if (useField.getState().tool === "bend") {
      this.painting = true;
      this.paint(e.clientX, e.clientY);
    }
  };

  private onMove = (e: PointerEvent) => {
    if (!this.pointers.has(e.pointerId)) return;
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (this.pointers.size >= 2) {
      const d = this.span();
      if (this.pinchDist > 0) {
        this.radius = THREE.MathUtils.clamp(this.radius * (this.pinchDist / d), 2.6, 40);
      }
      this.pinchDist = d;
      return;
    }
    const dx = e.clientX - this.lastX;
    const dy = e.clientY - this.lastY;
    this.lastX = e.clientX;
    this.lastY = e.clientY;
    this.moved += Math.abs(dx) + Math.abs(dy);
    if (useField.getState().tool === "bend") {
      this.painting = true;
      this.paint(e.clientX, e.clientY);
      return;
    }
    this.theta -= dx * 0.005;
    this.phi = THREE.MathUtils.clamp(this.phi - dy * 0.004, 0.34, 1.28);
    this.velTheta = -dx * 0.005;
    this.velPhi = -dy * 0.004;
  };

  private onUp = (e: PointerEvent) => {
    const wasTap = this.moved < 10 && this.pointers.size <= 1;
    const x = e.clientX;
    const y = e.clientY;
    this.pointers.delete(e.pointerId);
    if (this.pointers.size < 2) this.pinchDist = 0;
    if (this.pointers.size === 0) {
      this.dragging = false;
      this.painting = false;
      if (wasTap && useField.getState().tool === "look") this.paint(x, y);
    }
  };

  private span() {
    const pts = [...this.pointers.values()];
    if (pts.length < 2) return 0;
    return Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
  }

  private onKeyDown = (e: KeyboardEvent) => {
    this.wake();
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    if (e.code === "ArrowLeft") this.keyTheta = 1;
    else if (e.code === "ArrowRight") this.keyTheta = -1;
    else if (e.code === "ArrowUp") this.keyPhi = -1;
    else if (e.code === "ArrowDown") this.keyPhi = 1;
  };

  private onKeyUp = (e: KeyboardEvent) => {
    if (e.code === "ArrowLeft" || e.code === "ArrowRight") this.keyTheta = 0;
    if (e.code === "ArrowUp" || e.code === "ArrowDown") this.keyPhi = 0;
  };

  private paint(clientX: number, clientY: number) {
    const rect = this.canvas.getBoundingClientRect();
    this.pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const origin = this.raycaster.ray.origin;
    const dir = this.raycaster.ray.direction;
    let t = 0.4;
    for (let i = 0; i < 42; i++) {
      const x = origin.x + dir.x * t;
      const y = origin.y + dir.y * t;
      const z = origin.z + dir.z * t;
      if (t > 220) return;
      const h = heightAt(x, z);
      if (y <= h) {
        this.hit.set(x, h, z);
        (this.uniforms.uTouch.value as THREE.Vector2).set(x, z);
        this.touchStrength = 1.15;
        return;
      }
      t += Math.max(0.3, (y - h) * 0.5);
    }
  }

  private normalAt(x: number, z: number) {
    const e = 0.4;
    const dx = heightAt(x + e, z) - heightAt(x - e, z);
    const dz = heightAt(x, z + e) - heightAt(x, z - e);
    return this.nrm.set(-dx, e * 2, -dz).normalize();
  }

  private scatter(mesh: THREE.InstancedMesh, count: number, half: number, kind: "blade" | "tuft" | "impostor" | "fin") {
    const params = new Float32Array(count * 4);
    const side = Math.ceil(Math.sqrt(count));
    const span = half * 2;
    const limit = half * half;
    if (kind === "blade") {
      this.guide = new Float32Array(count * 4);
      this.rest = new Float32Array(count * 2);
      this.roots = new Float32Array(count * 2);
    }
    for (let i = 0; i < count; i++) {
      const gx = i % side;
      const gz = Math.floor(i / side);
      let x = ((gx + 0.5) / side) * span - half + (rand(i, 1) - 0.5) * (span / side);
      let z = ((gz + 0.5) / side) * span - half + (rand(i, 2) - 0.5) * (span / side);
      const r2 = x * x + z * z;
      if (r2 > limit) {
        const l = Math.sqrt(r2) || 1;
        const r = half * (0.15 + 0.8 * rand(i, 3));
        x = (x / l) * r;
        z = (z / l) * r;
      }
      const n = this.normalAt(x, z);
      const yaw = rand(i, 4) * Math.PI * 2;
      this.align.setFromUnitVectors(this.yAxis, n);
      this.yawQ.setFromAxisAngle(n, yaw);
      this.dummy.quaternion.copy(this.yawQ).multiply(this.align);
      this.dummy.position.set(x, heightAt(x, z), z);
      const hs =
        kind === "impostor"
          ? 1.55 + rand(i, 8) * 0.7
          : kind === "fin"
            ? 1.35 + rand(i, 8) * 0.85
            : kind === "tuft"
              ? 1.45 + rand(i, 8) * 1.05
              : 0.68 + rand(i, 8) * 0.62;
      const ws =
        kind === "impostor"
          ? 3.1 + rand(i, 9) * 1.5
          : kind === "fin"
            ? 0.22 + rand(i, 9) * 0.16
            : kind === "tuft"
              ? 1.15 + rand(i, 9) * 0.85
              : 0.82 + rand(i, 9) * 0.4;
      this.dummy.scale.set(ws, hs, ws);
      this.dummy.updateMatrix();
      mesh.setMatrixAt(i, this.dummy.matrix);
      params[i * 4] = rand(i, 5) * Math.PI * 2;
      params[i * 4 + 1] = 0.4 + rand(i, 6) * 0.75;
      params[i * 4 + 2] = rand(i, 7);
      params[i * 4 + 3] = 0;
      if (kind === "blade" && this.guide && this.rest && this.roots) {
        const rx = (rand(i, 11) - 0.5) * 0.1;
        const rz = (rand(i, 12) - 0.5) * 0.08;
        this.roots[i * 2] = x;
        this.roots[i * 2 + 1] = z;
        this.rest[i * 2] = rx;
        this.rest[i * 2 + 1] = rz;
        this.guide[i * 4] = rx;
        this.guide[i * 4 + 1] = rz;
      }
    }
    mesh.instanceMatrix.needsUpdate = true;
    const attr = new THREE.InstancedBufferAttribute(params, 4);
    mesh.geometry.setAttribute("aParams", attr);
    if (kind === "blade" && this.guide) {
      this.guideAttr = new THREE.InstancedBufferAttribute(this.guide, 4);
      mesh.geometry.setAttribute("aGuide", this.guideAttr);
    }
    mesh.frustumCulled = false;
  }

  private clear(mesh: THREE.InstancedMesh | null) {
    if (!mesh) return;
    this.scene.remove(mesh);
    mesh.geometry.dispose();
    mesh.dispose();
  }

  private rebuild() {
    this.clear(this.blades);
    this.clear(this.tufts);
    this.clear(this.impostors);
    this.clear(this.fins);
    const { clumps, tufts, cards, fins } = instanceBudget(useField.getState().density, this.software);
    this.half = fieldHalf(clumps);
    this.uniforms.uRadius.value = this.half;
    this.blades = new THREE.InstancedMesh(this.clumpBase.clone(), this.bladeMat, clumps);
    this.tufts = new THREE.InstancedMesh(this.tuftBase.clone(), this.tuftMat, tufts);
    this.impostors = new THREE.InstancedMesh(this.cardBase.clone(), this.impostorMat, cards);
    this.fins = new THREE.InstancedMesh(this.cardBase.clone(), this.finMat, fins);
    this.scatter(this.blades, clumps, this.half, "blade");
    this.scatter(this.tufts, tufts, this.half, "tuft");
    this.scatter(this.impostors, cards, this.half, "impostor");
    this.scatter(this.fins, fins, this.half, "fin");
    this.scene.add(this.blades, this.tufts, this.impostors, this.fins);
    this.bladeTotal = clumps * BLADES;
    this.tuftTotal = tufts;
    useField.setState({ blades: this.bladeTotal, tufts: this.tuftTotal });
    this.warmGuides();
  }

  private warmGuides() {
    const s = useField.getState();
    const mask = maskFor(s.study);
    if (!mask.sim || !this.guide || !this.rest || !this.roots) return;
    const rad = THREE.MathUtils.degToRad(s.windDir);
    for (let i = 0; i < 28; i++) {
      stepGuides({
        guide: this.guide,
        rest: this.rest,
        roots: this.roots,
        dt: 0.05,
        time: i * 0.05,
        windX: Math.sin(rad),
        windZ: Math.cos(rad),
        strength: s.windStrength,
        speed: s.windSpeed,
        gust: s.gust,
        coast: mask.coast > 0.5,
        infinite: false,
        span: this.half,
        camX: 0,
        camZ: 0,
        touchX: 0,
        touchZ: 0,
        touch: 0,
      });
    }
    if (this.guideAttr) this.guideAttr.needsUpdate = true;
  }

  private apply(s: FieldSettings, delta: number) {
    this.uniforms.uTime.value = (this.uniforms.uTime.value as number) + delta;
    this.uniforms.uWindStrength.value = s.windStrength;
    this.uniforms.uWindSpeed.value = s.windSpeed;
    this.uniforms.uGust.value = s.gust;
    this.uniforms.uBladeHeight.value = s.bladeHeight;
    this.uniforms.uSunIntensity.value = s.sunIntensity;
    this.uniforms.uTranslucency.value = s.translucency;
    this.uniforms.uHeadRate.value = s.headRate;
    this.uniforms.uDew.value = s.dew;
    this.uniforms.uRep.value = repValue(s.rep);
    this.uniforms.uStudy.value = studyValue(s.study);
    const mask = maskFor(s.study);
    this.uniforms.uPipe.value = mask.pipe;
    this.uniforms.uFSim.value = mask.sim;
    this.uniforms.uFClump.value = mask.clump;
    this.uniforms.uFLod.value = mask.lod;
    this.uniforms.uFFold.value = mask.fold;
    this.uniforms.uFInf.value = mask.infinite;
    this.uniforms.uFLayer.value = mask.layers;
    this.uniforms.uFThin.value = mask.thin;
    this.uniforms.uFSss.value = mask.sss;
    this.uniforms.uFSlope.value = mask.slope;
    this.uniforms.uFFace.value = mask.face;
    this.uniforms.uWidth.value = s.bladeWidth;
    this.uniforms.uSpan.value = this.half;
    this.uniforms.uShells.value = s.rep === "texture" ? 4 : 0;
    this.uniforms.uFur.value = 0;
    const rad = THREE.MathUtils.degToRad(s.windDir);
    this.wind.set(Math.sin(rad), Math.cos(rad));
    const targetX = this.wind.x * s.windStrength * 0.95;
    const targetY = this.wind.y * s.windStrength * 0.95;
    this.leanVel.x += (targetX - this.lean.x) * 8 * delta;
    this.leanVel.y += (targetY - this.lean.y) * 8 * delta;
    this.leanVel.x *= Math.exp(-delta * 1.7);
    this.leanVel.y *= Math.exp(-delta * 1.7);
    this.lean.x += this.leanVel.x * delta;
    this.lean.y += this.leanVel.y * delta;
    (this.uniforms.uFollow.value as THREE.Vector2).set(this.camera.position.x, this.camera.position.z);
    if (!this.painting) this.touchStrength *= Math.exp(-delta * 1.7);
    this.uniforms.uTouchStrength.value = this.touchStrength;
    const elev = THREE.MathUtils.degToRad(4 + s.sunElev * 74);
    const az = THREE.MathUtils.degToRad(s.sunAzim);
    this.sun
      .set(Math.cos(elev) * Math.sin(az), Math.sin(elev), Math.cos(elev) * Math.cos(az))
      .normalize();
    const lift = 0.5 + 0.62 * s.sunElev;
    (this.uniforms.uSunColor.value as THREE.Color).set(s.sunColor);
    (this.uniforms.uSky.value as THREE.Color).set(s.sky).multiplyScalar(lift);
    (this.uniforms.uFog.value as THREE.Color).set(s.fog).multiplyScalar(0.72 + 0.32 * s.sunElev);
    (this.uniforms.uBaseA.value as THREE.Color).set(s.baseA);
    (this.uniforms.uBaseB.value as THREE.Color).set(s.baseB);
    (this.uniforms.uTipA.value as THREE.Color).set(s.tipA);
    (this.uniforms.uTipB.value as THREE.Color).set(s.tipB);
    (this.uniforms.uFlower.value as THREE.Color).set(s.flower);
    if (this.blades) this.blades.visible = s.rep === "hybrid" || s.rep === "blades" || s.rep === "strands";
    if (this.tufts) this.tufts.visible = s.rep === "hybrid" || s.rep === "tufts";
    if (this.impostors) this.impostors.visible = s.rep === "impostors";
    if (this.fins) this.fins.visible = s.rep === "fins";
    const volume = s.rep === "volume";
    this.volume.visible = volume;
    this.ground.visible = !volume;
    this.sky.visible = !volume;
    const showShells = s.rep === "shells";
    for (const mesh of this.shellMeshes) mesh.visible = showShells;
  }

  private stepSim(dt: number, s: FieldSettings) {
    const mask = maskFor(s.study);
    if (!mask.sim || !this.guide || !this.rest || !this.roots || !this.guideAttr) return;
    if (s.rep !== "blades" && s.rep !== "hybrid" && s.rep !== "strands") return;
    const touch = this.uniforms.uTouch.value as THREE.Vector2;
    stepGuides({
      guide: this.guide,
      rest: this.rest,
      roots: this.roots,
      dt,
      time: this.uniforms.uTime.value as number,
      windX: this.wind.x,
      windZ: this.wind.y,
      strength: s.windStrength,
      speed: s.windSpeed,
      gust: s.gust,
      coast: mask.coast > 0.5,
      infinite: mask.infinite > 0.5,
      span: this.half,
      camX: this.camera.position.x,
      camZ: this.camera.position.z,
      touchX: touch.x,
      touchZ: touch.y,
      touch: this.touchStrength,
    });
    this.guideAttr.needsUpdate = true;
  }

  private frame() {
    if (this.disposed) return;
    this.timer.update();
    const delta = Math.min(this.timer.getDelta(), 0.05);
    const s = useField.getState();
    this.apply(s, delta);
    this.stepSim(delta, s);

    if (!this.dragging) {
      this.theta += this.velTheta;
      this.phi += this.velPhi;
      this.velTheta *= Math.exp(-delta * 5);
      this.velPhi *= Math.exp(-delta * 5);
    }
    this.theta += this.keyTheta * delta * 0.85;
    this.phi = THREE.MathUtils.clamp(this.phi + this.keyPhi * delta * 0.55, 0.34, 1.28);

    const targetY = heightAt(0, 0) + 0.55;
    this.look.set(0, targetY, 0);
    const sp = Math.sin(this.phi);
    this.eye.set(
      this.look.x + this.radius * sp * Math.sin(this.theta),
      this.look.y + this.radius * Math.cos(this.phi),
      this.look.z + this.radius * sp * Math.cos(this.theta),
    );
    const floorY = heightAt(this.eye.x, this.eye.z) + 0.45;
    if (this.eye.y < floorY) this.eye.y = floorY;
    this.camera.position.copy(this.eye);
    this.camera.lookAt(this.look);
    this.camera.updateMatrixWorld();
    const pitch = Math.min(1, Math.max(0, (0.98 - this.phi) / 0.5));
    this.uniforms.uOver.value = pitch * pitch * (3 - 2 * pitch);
    (this.uniforms.uFollow.value as THREE.Vector2).set(this.camera.position.x, this.camera.position.z);
    this.sky.position.copy(this.camera.position);
    const basis = this.camera.matrixWorld.elements;
    (this.uniforms.uRight.value as THREE.Vector3).set(basis[0], basis[1], basis[2]);
    (this.uniforms.uUp.value as THREE.Vector3).set(basis[4], basis[5], basis[6]);
    (this.uniforms.uFwd.value as THREE.Vector3).set(-basis[8], -basis[9], -basis[10]);
    this.uniforms.uAspect.value = this.camera.aspect;
    this.uniforms.uFovScale.value = Math.tan((this.camera.fov * Math.PI) / 360);

    if (this.software && this.frames > 0) {
      this.drawAcc += delta;
      if (this.drawAcc < 0.09) return;
      this.drawAcc = 0;
    }
    this.renderer.render(this.scene, this.camera);
    if (this.software) {
      this.stillFrames += 1;
      if (this.stillFrames > 3) this.renderer.setAnimationLoop(null);
    }

    this.frames += 1;
    this.fpsAcc += delta;
    if (this.fpsAcc >= 0.45) {
      useField.setState({
        fps: Math.round(this.frames / this.fpsAcc),
        blades: this.bladeTotal,
        tufts: this.tuftTotal,
        ready: true,
      });
      this.frames = 0;
      this.fpsAcc = 0;
    }
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.renderer.setAnimationLoop(null);
    this.unsub();
    this.unregisterCamera();
    window.removeEventListener("pagehide", this.onPageHide);
    this.canvas.removeEventListener("pointerdown", this.onDown);
    this.canvas.removeEventListener("pointermove", this.onMove);
    this.canvas.removeEventListener("pointerup", this.onUp);
    this.canvas.removeEventListener("pointercancel", this.onUp);
    this.canvas.removeEventListener("wheel", this.onWheel);
    this.canvas.removeEventListener("contextmenu", this.onMenu);
    window.removeEventListener("keydown", this.onKeyDown);
    window.removeEventListener("keyup", this.onKeyUp);
    window.removeEventListener("resize", this.resize);
    this.clear(this.blades);
    this.clear(this.tufts);
    this.clear(this.impostors);
    this.clear(this.fins);
    this.clumpBase.dispose();
    this.tuftBase.dispose();
    this.cardBase.dispose();
    this.bladeMat.dispose();
    this.tuftMat.dispose();
    this.impostorMat.dispose();
    this.finMat.dispose();
    this.volumeMat.dispose();
    for (const mat of this.shellMats) mat.dispose();
    this.tex.dispose();
    this.impostorTex.dispose();
    this.finTex.dispose();
    this.scene.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.geometry) mesh.geometry.dispose();
      const mat = mesh.material as THREE.Material | THREE.Material[] | undefined;
      if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
      else mat?.dispose();
    });
    this.renderer.dispose();
  }
}
