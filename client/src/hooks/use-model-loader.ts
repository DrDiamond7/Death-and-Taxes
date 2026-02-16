import { useState, useCallback, useEffect } from "react";
import { fetchWithTimeout, getFileSizeFromUrl, formatBytes, checkFileLoadability } from "@/lib/fetch-utils";

export interface ModelLoadStatus {
  status: "idle" | "checking" | "loading" | "ready" | "error";
  progress: number; // 0-100
  error?: string;
  size?: number;
  estimatedTime?: number; // in seconds
}

export interface UseModelLoaderOptions {
  timeoutMs?: number;
  autoStart?: boolean;
  onProgress?: (progress: number) => void;
  onStatusChange?: (status: ModelLoadStatus) => void;
}

/**
 * Hook for intelligent model loading with validation, timeouts, and progress tracking
 * 
 * @example
 * ```tsx
 * function MyComponent() {
 *   const { status, progress, error, validateAndLoad } = useModelLoader();
 * 
 *   return (
 *     <div>
 *       {status.status === 'loading' && <p>Loading: {progress}%</p>}
 *       {status.status === 'error' && <p>Error: {status.error}</p>}
 *       {status.status === 'ready' && <p>Ready!</p>}
 *     </div>
 *   );
 * }
 * ```
 */
export function useModelLoader(options: UseModelLoaderOptions = {}) {
  const { timeoutMs = 30_000, autoStart = false, onProgress, onStatusChange } = options;

  const [status, setStatus] = useState<ModelLoadStatus>({ status: "idle", progress: 0 });

  const updateStatus = useCallback((newStatus: ModelLoadStatus) => {
    setStatus(newStatus);
    onStatusChange?.(newStatus);
  }, [onStatusChange]);

  const validateAndLoad = useCallback(
    async (url: string, maxSizeBytes?: number) => {
      try {
        updateStatus({ status: "checking", progress: 0 });

        console.log(`[Model Loader] Starting validation for: ${url}`);

        // Check file loadability
        const loadabilityCheck = await checkFileLoadability(url, maxSizeBytes);

        if (!loadabilityCheck.canLoad) {
          console.error("[Model Loader] File validation failed:", loadabilityCheck.reason);
          updateStatus({
            status: "error",
            progress: 0,
            error: loadabilityCheck.reason,
          });
          return false;
        }

        console.log(
          `[Model Loader] File validation passed. Size: ${
            loadabilityCheck.fileSize ? formatBytes(loadabilityCheck.fileSize) : "unknown"
          }`
        );

        // Estimate load time based on file size (assuming 1MB/s on average connection)
        let estimatedSeconds = 10;
        if (loadabilityCheck.fileSize) {
          estimatedSeconds = Math.ceil(loadabilityCheck.fileSize / (1024 * 1024));
        }

        updateStatus({
          status: "loading",
          progress: 10,
          size: loadabilityCheck.fileSize,
          estimatedTime: estimatedSeconds,
        });

        // Pre-fetch to detect issues early
        console.log("[Model Loader] Starting file download...");
        try {
          await fetchWithTimeout(url, { credentials: "include" }, timeoutMs);
        } catch (fetchError) {
          const errorMsg = fetchError instanceof Error ? fetchError.message : "Unknown error";
          console.error("[Model Loader] Download failed:", errorMsg);
          updateStatus({
            status: "error",
            progress: 0,
            error: `Download failed: ${errorMsg}`,
          });
          return false;
        }

        updateStatus({
          status: "ready",
          progress: 100,
          size: loadabilityCheck.fileSize,
        });

        console.log("[Model Loader] Model ready to load");
        return true;
      } catch (error) {
        const errorMsg = error instanceof Error ? error.message : "Unknown error";
        console.error("[Model Loader] Unexpected error:", errorMsg);
        updateStatus({
          status: "error",
          progress: 0,
          error: errorMsg,
        });
        return false;
      }
    },
    [updateStatus, timeoutMs]
  );

  const reset = useCallback(() => {
    updateStatus({ status: "idle", progress: 0 });
  }, [updateStatus]);

  return {
    status,
    progress: status.progress,
    error: status.error,
    isLoading: status.status === "loading" || status.status === "checking",
    isReady: status.status === "ready",
    validateAndLoad,
    reset,
  };
}

/**
 * Hook for monitoring model memory usage
 */
export function useModelMemory() {
  const [memoryInfo, setMemoryInfo] = useState<{
    usedJSHeapSize?: number;
    jsHeapSizeLimit?: number;
    percentageUsed?: number;
  }>({});

  useEffect(() => {
    const checkMemory = () => {
      if ((performance as any).memory) {
        const memory = (performance as any).memory;
        setMemoryInfo({
          usedJSHeapSize: memory.usedJSHeapSize,
          jsHeapSizeLimit: memory.jsHeapSizeLimit,
          percentageUsed:
            memory.jsHeapSizeLimit > 0
              ? (memory.usedJSHeapSize / memory.jsHeapSizeLimit) * 100
              : undefined,
        });
      }
    };

    checkMemory();
    const interval = setInterval(checkMemory, 1000);
    return () => clearInterval(interval);
  }, []);

  return memoryInfo;
}
