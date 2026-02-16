/**
 * Integration guide for Three.js optimizations
 * 
 * This file demonstrates how to use the optimization utilities
 * with your existing Three.js components.
 */

import { useEffect, useRef } from "react";
import * as THREE from "three";
import {
  PerformanceMonitor,
  estimateSceneMemory,
  optimizeScene,
} from "@/utils/three-performance";
import { TextureOptimizer, GeometryOptimizer } from "@/utils/three-optimizer";
import { globalModelCache } from "@/utils/three-cache";

/**
 * Hook for monitoring scene performance
 */
export function useScenePerformance(scene: THREE.Scene | null) {
  const monitorRef = useRef(new PerformanceMonitor());

  useEffect(() => {
    if (!scene) return;

    const monitor = monitorRef.current;
    let animationId: number;

    function animate() {
      monitor.update();
      animationId = requestAnimationFrame(animate);
    }

    animationId = requestAnimationFrame(animate);

    return () => cancelAnimationFrame(animationId);
  }, [scene]);

  return {
    getFPS: () => monitorRef.current.getFPS(),
    getFrameTime: () => monitorRef.current.getFrameTime(),
    reset: () => monitorRef.current.reset(),
  };
}

/**
 * Hook for optimizing a loaded scene
 */
export function useSceneOptimization(scene: THREE.Scene | null) {
  useEffect(() => {
    if (!scene) return;

    // Apply all optimizations
    optimizeScene(scene);
    TextureOptimizer.optimizeScene(scene);

    // Log optimization results
    const memory = estimateSceneMemory(scene);
    console.log("Scene optimized:", {
      geometries: `${memory.geometries}KB`,
      textures: `${memory.textures}KB`,
      total: `${memory.total}KB`,
    });

    // Log geometry statistics
    let totalVertices = 0;
    let totalTriangles = 0;

    scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh && obj.geometry) {
        const stats = GeometryOptimizer.getGeometryStats(obj.geometry);
        totalVertices += stats.vertices;
        totalTriangles += stats.triangles;
      }
    });

    console.log("Geometry info:", {
      vertices: totalVertices.toLocaleString(),
      triangles: totalTriangles.toLocaleString(),
    });
  }, [scene]);
}

/**
 * Hook for managing model cache
 */
export function useModelCache() {
  return {
    getStats: () => globalModelCache.getStats(),
    clear: () => globalModelCache.clear(),
    getCache: () => globalModelCache,
  };
}

/**
 * Example integration with useThree hook from React Three Fiber
 */
export function useThreeOptimizations() {
  return {
    optimizeScene,
    TextureOptimizer,
    GeometryOptimizer,
    PerformanceMonitor,
    estimateSceneMemory,
  };
}

/**
 * Validation function to check if a model is suitable for loading
 */
export async function validateModelBeforeLoading(
  urlOrFile: string | File,
  maxSizeBytes: number = 50 * 1024 * 1024 // 50MB default
): Promise<{
  valid: boolean;
  message: string;
  size?: number;
  sizeReadable?: string;
}> {
  try {
    let sizeBytes: number;

    if (typeof urlOrFile === "string") {
      // Get file size from HTTP HEAD request
      const response = await fetch(urlOrFile, { method: "HEAD" });
      const sizeHeader = response.headers.get("Content-Length");

      if (!sizeHeader) {
        return {
          valid: true,
          message: "Size unknown, proceeding with caution",
        };
      }

      sizeBytes = parseInt(sizeHeader, 10);
    } else {
      // File object
      sizeBytes = urlOrFile.size;
    }

    const sizeReadable = formatBytes(sizeBytes);

    if (sizeBytes > maxSizeBytes) {
      return {
        valid: false,
        message: `File too large: ${sizeReadable} (max: ${formatBytes(maxSizeBytes)})`,
        size: sizeBytes,
        sizeReadable,
      };
    }

    return {
      valid: true,
      message: `File size: ${sizeReadable}`,
      size: sizeBytes,
      sizeReadable,
    };
  } catch (error) {
    return {
      valid: true,
      message: "Could not validate file size, proceeding",
    };
  }
}

/**
 * Utility to format bytes to human readable format
 */
export function formatBytes(bytes: number): string {
  if (bytes === 0) return "0 Bytes";
  const k = 1024;
  const sizes = ["Bytes", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return Math.round((bytes / Math.pow(k, i)) * 100) / 100 + " " + sizes[i];
}

/**
 * Configuration recommendations for different device types
 */
export const DEVICE_CONFIGS = {
  high: {
    // Desktop with powerful GPU
    dpr: [1, 2],
    maxShadows: 20,
    shadowMapSize: 2048,
    textureAnisotropy: 16,
    maxModelSize: 100 * 1024 * 1024, // 100MB
  },
  medium: {
    // Desktop/Tablet
    dpr: [1, 1.5],
    maxShadows: 10,
    shadowMapSize: 1024,
    textureAnisotropy: 8,
    maxModelSize: 50 * 1024 * 1024, // 50MB
  },
  low: {
    // Mobile/low-end device
    dpr: [1],
    maxShadows: 5,
    shadowMapSize: 512,
    textureAnisotropy: 4,
    maxModelSize: 20 * 1024 * 1024, // 20MB
  },
};

/**
 * Detect device capability and return appropriate config
 */
export function getDeviceConfig(): typeof DEVICE_CONFIGS.medium {
  // Check for WebGL capabilities
  const canvas = document.createElement("canvas");
  const gl = canvas.getContext("webgl2") ||
    canvas.getContext("webgl") || {
      getParameter: () => null,
    };

  // Check for high-end GPU features
  const hasHighEndGPU =
    (gl?.getParameter && gl.getParameter(gl.MAX_TEXTURE_IMAGE_UNITS) > 16) ||
    false;
  const isHighDPI =
    typeof globalThis !== "undefined" &&
    globalThis.devicePixelRatio > 1.5;
  const memoryGb =
    typeof (navigator as any)?.deviceMemory !== "undefined"
      ? (navigator as any).deviceMemory
      : null;

  // Determine device capability
  if (
    hasHighEndGPU &&
    isHighDPI &&
    (memoryGb === null || memoryGb >= 8)
  ) {
    return DEVICE_CONFIGS.high;
  } else if (
    memoryGb === null ||
    memoryGb >= 4 ||
    !navigator.maxTouchPoints
  ) {
    return DEVICE_CONFIGS.medium;
  } else {
    return DEVICE_CONFIGS.low;
  }
}

/**
 * Example usage:
 * 
 * ```tsx
 * function MyScene() {
 *   const { scene } = useThree();
 *   useSceneOptimization(scene);
 *   const perf = useScenePerformance(scene);
 *   const cache = useModelCache();
 *   
 *   useEffect(() => {
 *     console.log(`FPS: ${perf.getFPS()}`);
 *     console.log(`Cache: ${cache.getStats().entries} models`);
 *   }, [perf, cache]);
 *   
 *   return null;
 * }
 * ```
 */
