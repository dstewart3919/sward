// three@0.187 ships no TypeScript declarations in this install.
declare module "three" {
  export class Color {
    constructor(color?: string | number);
    set(color: string): this;
    multiplyScalar(s: number): this;
  }
  export class Vector2 {
    constructor(x?: number, y?: number);
    x: number;
    y: number;
    set(x: number, y: number): this;
  }
  export class Vector3 {
    constructor(x?: number, y?: number, z?: number);
    x: number;
    y: number;
    z: number;
    set(x: number, y: number, z: number): this;
    copy(v: Vector3): this;
    normalize(): this;
  }
  export class Matrix4 {
    elements: number[];
  }
  export class Quaternion {
    copy(q: Quaternion): this;
    multiply(q: Quaternion): this;
    setFromUnitVectors(a: Vector3, b: Vector3): this;
    setFromAxisAngle(axis: Vector3, angle: number): this;
  }
  export class Object3D {
    position: Vector3;
    quaternion: Quaternion;
    scale: Vector3;
    matrix: Matrix4;
    updateMatrix(): void;
  }
  export class BufferAttribute {
    constructor(array: ArrayLike<number>, itemSize: number);
    array: ArrayLike<number>;
    count: number;
    getX(i: number): number;
    getZ(i: number): number;
    setY(i: number, v: number): void;
    needsUpdate: boolean;
  }
  export class Float32BufferAttribute extends BufferAttribute {
    constructor(array: ArrayLike<number>, itemSize: number);
  }
  export class InstancedBufferAttribute extends BufferAttribute {
    constructor(array: ArrayLike<number>, itemSize: number);
  }
  export class BufferGeometry {
    setAttribute(name: string, attr: BufferAttribute): this;
    getAttribute(name: string): BufferAttribute;
    getIndex(): BufferAttribute | null;
    setIndex(index: BufferAttribute | number[]): this;
    computeBoundingSphere(): void;
    computeVertexNormals(): void;
    rotateX(angle: number): this;
    rotateY(angle: number): this;
    translate(x: number, y: number, z: number): this;
    clone(): this;
    dispose(): void;
  }
  export class PlaneGeometry extends BufferGeometry {
    constructor(width?: number, height?: number, widthSegments?: number, heightSegments?: number);
  }
  export class SphereGeometry extends BufferGeometry {
    constructor(radius?: number, widthSegments?: number, heightSegments?: number);
  }
  export class Material {
    dispose(): void;
  }
  export class ShaderMaterial extends Material {
    constructor(parameters?: Record<string, unknown>);
  }
  export class Mesh {
    constructor(geometry: BufferGeometry, material: Material);
    geometry: BufferGeometry;
    material: Material | Material[];
    frustumCulled: boolean;
    renderOrder: number;
    position: Vector3;
    visible: boolean;
  }
  export class InstancedMesh extends Mesh {
    constructor(geometry: BufferGeometry, material: Material, count: number);
    instanceMatrix: BufferAttribute;
    setMatrixAt(index: number, matrix: Matrix4): void;
    dispose(): void;
  }
  export class Scene {
    add(...objects: Mesh[]): void;
    remove(object: Mesh): void;
    traverse(callback: (object: Mesh) => void): void;
  }
  export class PerspectiveCamera {
    constructor(fov: number, aspect: number, near: number, far: number);
    fov: number;
    aspect: number;
    position: Vector3;
    matrixWorld: Matrix4;
    lookAt(target: Vector3): void;
    updateProjectionMatrix(): void;
    updateMatrixWorld(): void;
  }
  export class CanvasTexture {
    constructor(canvas: HTMLCanvasElement);
    colorSpace: string;
    wrapS: number;
    wrapT: number;
    needsUpdate: boolean;
    dispose(): void;
  }
  export class WebGLRenderer {
    constructor(parameters?: Record<string, unknown>);
    setClearColor(color: number, alpha?: number): void;
    outputColorSpace: string;
    setPixelRatio(value: number): void;
    setSize(width: number, height: number, updateStyle?: boolean): void;
    setAnimationLoop(callback: (() => void) | null): void;
    render(scene: Scene, camera: PerspectiveCamera): void;
    getContext(): WebGLRenderingContext;
    forceContextLoss(): void;
    dispose(): void;
  }
  export class Timer {
    update(): void;
    getDelta(): number;
  }
  export class Raycaster {
    setFromCamera(pointer: Vector2, camera: PerspectiveCamera): void;
    ray: { origin: Vector3; direction: Vector3 };
  }
  export const ColorManagement: { enabled: boolean };
  export const DoubleSide: number;
  export const BackSide: number;
  export const LinearSRGBColorSpace: string;
  export const NoColorSpace: string;
  export const ClampToEdgeWrapping: number;
  export const MathUtils: {
    degToRad(degrees: number): number;
    clamp(value: number, min: number, max: number): number;
  };
  export interface IUniform<T = unknown> {
    value: T;
  }
}
