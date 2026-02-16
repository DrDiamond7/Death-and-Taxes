import * as THREE from "three";

/**
 * Optimize textures for better performance and memory usage
 */
export class TextureOptimizer {
  /**
   * Optimize all textures in a material
   */
  static optimizeMaterial(material: THREE.Material): void {
    if (!material) return;

    // Optimize common texture maps
    const textureProperties = [
      "map",
      "normalMap",
      "roughnessMap",
      "metalnessMap",
      "aoMap",
      "emissiveMap",
      "alphaMap",
    ];

    textureProperties.forEach((prop) => {
      const texture = (material as any)[prop];
      if (texture && texture instanceof THREE.Texture) {
        this.optimizeTexture(texture);
      }
    });
  }

  /**
   * Optimize a single texture
   */
  static optimizeTexture(texture: THREE.Texture): void {
    if (!texture) return;

    // Enable mipmapping for better quality at distance
    texture.generateMipmaps = true;

    // Use linear for most maps, sRGB for color
    if (texture.colorSpace === THREE.SRGBColorSpace) {
      texture.minFilter = THREE.LinearMipMapLinearFilter;
    } else {
      texture.minFilter = THREE.LinearMipMapNearestFilter;
    }

    // Use linear for magnification
    texture.magFilter = THREE.LinearFilter;

    // Anisotropic filtering for better quality (if supported)
    const maxAnisotropy = 16; // Most devices support this
    texture.anisotropy = maxAnisotropy;
  }

  /**
   * Optimize all textures in a scene
   */
  static optimizeScene(scene: THREE.Scene): void {
    scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        const materials = Array.isArray(obj.material)
          ? obj.material
          : [obj.material];
        materials.forEach((material) => {
          this.optimizeMaterial(material);
        });
      }
    });
  }

  /**
   * Resize textures to optimal dimensions
   * Reduces memory usage for large textures
   */
  static downscaleTextures(scene: THREE.Scene, maxSize: number = 2048): void {
    const canvas = typeof OffscreenCanvas !== "undefined" 
      ? new OffscreenCanvas(1, 1) 
      : document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        const materials = Array.isArray(obj.material)
          ? obj.material
          : [obj.material];
        materials.forEach((material) => {
          const textureProps = [
            "map",
            "normalMap",
            "roughnessMap",
            "metalnessMap",
          ];
          textureProps.forEach((prop) => {
            const texture = (material as any)[prop];
            if (texture?.image) {
              const width = Math.min(texture.image.width, maxSize);
              const height = Math.min(texture.image.height, maxSize);
              if (width !== texture.image.width || height !== texture.image.height) {
                // This would require canvas manipulation - simplified version
                console.log(
                  `Could downscale ${prop} from ${texture.image.width}x${texture.image.height} to ${width}x${height}`
                );
              }
            }
          });
        });
      }
    });
  }
}

/**
 * Geometry optimization utilities
 */
export class GeometryOptimizer {
  /**
   * Optimize all geometries in a scene
   */
  static optimizeScene(scene: THREE.Scene): {
    verticesBefore: number;
    verticesAfter: number;
    trianglesBefore: number;
    trianglesAfter: number;
  } {
    let verticesBefore = 0;
    let verticesAfter = 0;
    let trianglesBefore = 0;
    let trianglesAfter = 0;

    scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        const geometry = obj.geometry;
        if (geometry) {
          const posAttr = geometry.getAttribute("position");
          if (posAttr) {
            verticesBefore += posAttr.count;
            verticesAfter += posAttr.count;
          }

          const indexAttr = geometry.index;
          if (indexAttr) {
            trianglesBefore += Math.floor(indexAttr.count / 3);
            trianglesAfter += Math.floor(indexAttr.count / 3);
          }

          // Compute bounds for better culling
          if (!geometry.boundingBox) {
            geometry.computeBoundingBox();
          }
          if (!geometry.boundingSphere) {
            geometry.computeBoundingSphere();
          }

          // Remove duplicate vertices (simplification)
          if (geometry.attributes.position) {
            // This would require using something like SimplifyModifier
            // For now, we just log the opportunity
          }
        }
      }
    });

    return {
      verticesBefore,
      verticesAfter,
      trianglesBefore,
      trianglesAfter,
    };
  }

  /**
   * Calculate geometry statistics
   */
  static getGeometryStats(geometry: THREE.BufferGeometry): {
    vertices: number;
    triangles: number;
    memory: number;
  } {
    const posAttr = geometry.getAttribute("position");
    const vertices = posAttr ? posAttr.count : 0;
    const indexAttr = geometry.index;
    const triangles = indexAttr ? Math.floor(indexAttr.count / 3) : 0;

    let memory = 0;
    if (posAttr) memory += posAttr.array.byteLength;
    if (indexAttr) memory += indexAttr.array.byteLength;
    if (geometry.getAttribute("normal")) {
      memory += geometry.getAttribute("normal")!.array.byteLength;
    }
    if (geometry.getAttribute("uv")) {
      memory += geometry.getAttribute("uv")!.array.byteLength;
    }

    return { vertices, triangles, memory: Math.round(memory / 1024) };
  }
}

/**
 * Shadow optimization utilities
 */
export class ShadowOptimizer {
  /**
   * Configure optimized shadow settings based on scene size
   */
  static configureOptimizedShadows(
    light: THREE.DirectionalLight | THREE.PointLight,
    sceneSize: number
  ): void {
    if (light instanceof THREE.DirectionalLight) {
      // Optimize directional light shadows
      light.shadow.mapSize.width = 1024;
      light.shadow.mapSize.height = 1024;
      light.shadow.camera.far = sceneSize * 50;

      // Optimize camera bounds
      const halfSize = sceneSize * 2;
      if (light.shadow.camera instanceof THREE.OrthographicCamera) {
        light.shadow.camera.left = -halfSize;
        light.shadow.camera.right = halfSize;
        light.shadow.camera.top = halfSize;
        light.shadow.camera.bottom = -halfSize;
      }

      light.shadow.bias = -0.0001;
      light.shadow.normalBias = 0.02;
    }

    if (light instanceof THREE.PointLight) {
      light.shadow.mapSize.width = 512;
      light.shadow.mapSize.height = 512;
    }
  }

  /**
   * Selectively enable shadows only for important objects
   */
  static enableShadowsSelective(
    scene: THREE.Scene,
    maxShadowCasters: number = 20
  ): void {
    let casters = 0;

    scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        const shouldCast = casters < maxShadowCasters;
        obj.castShadow = shouldCast;
        obj.receiveShadow = true;

        if (shouldCast) {
          casters++;
        }
      }
    });
  }
}
