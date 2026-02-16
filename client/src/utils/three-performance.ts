import * as THREE from "three";

/**
 * Performance monitoring for Three.js rendering
 */
export class PerformanceMonitor {
  private frameCount = 0;
  private lastTime = performance.now();
  private fps = 60;
  private frameTime = 0;
  private samples: number[] = [];
  private readonly sampleSize = 60;

  update(): void {
    const now = performance.now();
    const delta = now - this.lastTime;
    this.lastTime = now;

    if (delta > 0) {
      const currentFps = 1000 / delta;
      this.samples.push(currentFps);
      if (this.samples.length > this.sampleSize) {
        this.samples.shift();
      }
      this.fps = this.samples.reduce((a, b) => a + b, 0) / this.samples.length;
    }

    this.frameTime = delta;
    this.frameCount++;
  }

  getFPS(): number {
    return Math.round(this.fps);
  }

  getFrameTime(): number {
    return parseFloat(this.frameTime.toFixed(2));
  }

  getFrameCount(): number {
    return this.frameCount;
  }

  reset(): void {
    this.frameCount = 0;
    this.samples = [];
    this.lastTime = performance.now();
  }
}

/**
 * Estimates memory usage of a Three.js scene
 */
export function estimateSceneMemory(scene: THREE.Scene): {
  geometries: number;
  textures: number;
  total: number;
} {
  let geometriesMemory = 0;
  let texturesMemory = 0;

  scene.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      const geometry = obj.geometry;
      if (geometry) {
        // Rough estimation: position + normal + uv + index
        const positionSize = geometry.getAttribute("position")?.array.byteLength || 0;
        const normalSize = geometry.getAttribute("normal")?.array.byteLength || 0;
        const uvSize = geometry.getAttribute("uv")?.array.byteLength || 0;
        const indexSize = geometry.index?.array.byteLength || 0;
        geometriesMemory += positionSize + normalSize + uvSize + indexSize;
      }

      // Check materials for textures
      const materials = Array.isArray(obj.material) ? obj.material : [obj.material];
      materials.forEach((material) => {
        if (material instanceof THREE.MeshStandardMaterial) {
          if (material.map) texturesMemory += estimateTextureSize(material.map);
          if (material.normalMap) texturesMemory += estimateTextureSize(material.normalMap);
          if (material.roughnessMap)
            texturesMemory += estimateTextureSize(material.roughnessMap);
          if (material.metalnessMap)
            texturesMemory += estimateTextureSize(material.metalnessMap);
        }
      });
    }
  });

  return {
    geometries: Math.round(geometriesMemory / 1024),
    textures: Math.round(texturesMemory / 1024),
    total: Math.round((geometriesMemory + texturesMemory) / 1024),
  };
}

function estimateTextureSize(texture: THREE.Texture): number {
  if (!texture.image) return 0;
  let width = 1;
  let height = 1;

  if (texture.image instanceof HTMLImageElement) {
    width = texture.image.width;
    height = texture.image.height;
  } else if (texture.image instanceof ImageData) {
    width = texture.image.width;
    height = texture.image.height;
  }

  // RGBA = 4 bytes per pixel
  return width * height * 4;
}

/**
 * Optimize a Three.js scene for performance
 */
export function optimizeScene(scene: THREE.Scene): void {
  // Reduce shadow quality for distant objects
  let meshCount = 0;
  let shadowCasters = 0;

  scene.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      meshCount++;

      // Only important meshes cast shadows
      obj.castShadow = shadowCasters < 10 && meshCount < 100;
      obj.receiveShadow = true;

      if (obj.castShadow) shadowCasters++;

      // Optimize frustum culling
      obj.frustumCulled = true;

      // Geometry optimization
      const geometry = obj.geometry;
      if (geometry && !geometry.boundingBox) {
        geometry.computeBoundingBox();
      }
      if (geometry && !geometry.boundingSphere) {
        geometry.computeBoundingSphere();
      }
    }

    // Optimize materials
    if (obj instanceof THREE.Mesh) {
      const materials = Array.isArray(obj.material)
        ? obj.material
        : [obj.material];
      materials.forEach((mat) => {
        if (mat instanceof THREE.Material) {
          mat.side = THREE.FrontSide;
        }
      });
    }
  });
}

/**
 * Dispose of Three.js resources to prevent memory leaks
 */
export function disposeScene(scene: THREE.Scene): void {
  scene.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      // Dispose geometry
      if (obj.geometry) {
        obj.geometry.dispose();
      }

      // Dispose materials
      const materials = Array.isArray(obj.material)
        ? obj.material
        : [obj.material];
      materials.forEach((material) => {
        disposeMaterial(material);
      });
    }
  });
}

function disposeMaterial(material: THREE.Material): void {
  if (!material) return;

  // Dispose textures
  const textureProperties = ["map", "normalMap", "roughnessMap", "metalnessMap", "aoMap", "envMap"];
  textureProperties.forEach((prop) => {
    const texture = (material as any)[prop];
    if (texture && texture instanceof THREE.Texture) {
      texture.dispose();
    }
  });

  material.dispose();
}

/**
 * Create a simple LOD system for geometry or materials
 */
export class SimpleLOD {
  private levels: Map<number, THREE.Object3D> = new Map();
  private currentDistance = Infinity;
  private currentLevel = 0;
  private camera: THREE.Camera;

  constructor(camera: THREE.Camera) {
    this.camera = camera;
  }

  /**
   * Add a LOD level at a specific distance
   */
  addLevel(distance: number, object: THREE.Object3D): void {
    this.levels.set(distance, object);
  }

  /**
   * Update LOD based on camera distance
   */
  update(position: THREE.Vector3): void {
    const distance = this.camera.position.distanceTo(position);
    this.currentDistance = distance;

    // Find appropriate LOD level
    const distances = Array.from(this.levels.keys()).sort((a, b) => a - b);
    let newLevel = 0;

    for (let i = 0; i < distances.length; i++) {
      if (distance > distances[i]) {
        newLevel = i;
      }
    }

    if (newLevel !== this.currentLevel) {
      this.setLevel(newLevel);
    }
  }

  private setLevel(level: number): void {
    const distances = Array.from(this.levels.keys()).sort((a, b) => a - b);
    const objects = Array.from(this.levels.values());

    for (let i = 0; i < objects.length; i++) {
      objects[i].visible = i === level;
    }

    this.currentLevel = level;
  }
}
