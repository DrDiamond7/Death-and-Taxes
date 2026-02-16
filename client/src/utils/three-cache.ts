import * as THREE from "three";

/**
 * Cache for loaded 3D models to avoid reloading
 */
export class ModelCache {
  private cache: Map<string, { gltf: any; timestamp: number }> = new Map();
  private readonly maxAge = 5 * 60 * 1000; // 5 minutes
  private readonly maxSize = 10; // Max models to keep in cache

  /**
   * Get a cached model
   */
  get(url: string): any | null {
    const entry = this.cache.get(url);
    if (!entry) return null;

    const age = Date.now() - entry.timestamp;
    if (age > this.maxAge) {
      this.remove(url);
      return null;
    }

    return entry.gltf;
  }

  /**
   * Set a model in the cache
   */
  set(url: string, gltf: any): void {
    // Remove oldest entry if cache is full
    if (this.cache.size >= this.maxSize) {
      const oldestUrl = Array.from(this.cache.entries()).sort(
        ([, a], [, b]) => a.timestamp - b.timestamp
      )[0][0];
      this.remove(oldestUrl);
    }

    this.cache.set(url, {
      gltf,
      timestamp: Date.now(),
    });
  }

  /**
   * Remove a model from cache
   */
  remove(url: string): void {
    const entry = this.cache.get(url);
    if (entry) {
      // Dispose resources
      if (entry.gltf.scene) {
        disposeScene(entry.gltf.scene);
      }
      this.cache.delete(url);
    }
  }

  /**
   * Clear entire cache
   */
  clear(): void {
    for (const [url] of this.cache) {
      this.remove(url);
    }
    this.cache.clear();
  }

  /**
   * Get cache statistics
   */
  getStats(): {
    size: number;
    entries: number;
    memory: number;
  } {
    let memory = 0;
    for (const entry of this.cache.values()) {
      memory += estimateCacheEntrySize(entry.gltf);
    }

    return {
      size: this.cache.size,
      entries: this.cache.size,
      memory: Math.round(memory / 1024),
    };
  }
}

/**
 * Global model cache instance
 */
export const globalModelCache = new ModelCache();

/**
 * Dispose of a Three.js scene
 */
export function disposeScene(scene: THREE.Scene | THREE.Group): void {
  scene.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      if (obj.geometry) {
        obj.geometry.dispose();
      }

      const materials = Array.isArray(obj.material)
        ? obj.material
        : [obj.material];
      materials.forEach((material) => {
        disposeMaterial(material);
      });
    }
  });
}

/**
 * Dispose of a Three.js material
 */
function disposeMaterial(material: THREE.Material): void {
  if (!material) return;

  // Dispose textures
  const textureProperties = [
    "map",
    "normalMap",
    "roughnessMap",
    "metalnessMap",
    "aoMap",
    "envMap",
    "emissiveMap",
    "alphaMap",
  ];

  textureProperties.forEach((prop) => {
    const texture = (material as any)[prop];
    if (texture && texture instanceof THREE.Texture) {
      texture.dispose();
    }
  });

  material.dispose();
}

/**
 * Estimate memory used by cache entry
 */
function estimateCacheEntrySize(gltf: any): number {
  let size = 0;

  if (gltf.scene) {
    gltf.scene.traverse((obj: any) => {
      if (obj instanceof THREE.Mesh) {
        if (obj.geometry) {
          const posAttr = obj.geometry.getAttribute("position");
          if (posAttr) size += posAttr.array.byteLength;
          const indexAttr = obj.geometry.index;
          if (indexAttr) size += indexAttr.array.byteLength;
        }
      }
    });
  }

  return size;
}

/**
 * Clone a GLTF scene for independent manipulation
 */
export function cloneGLTFScene(gltf: any): THREE.Group {
  return gltf.scene.clone();
}

/**
 * Preload a model into cache
 */
export async function preloadModel(
  url: string,
  loader: any
): Promise<any> {
  const cached = globalModelCache.get(url);
  if (cached) return cached;

  try {
    const gltf = await loader(url);
    globalModelCache.set(url, gltf);
    return gltf;
  } catch (error) {
    console.error(`Failed to preload model: ${url}`, error);
    throw error;
  }
}
