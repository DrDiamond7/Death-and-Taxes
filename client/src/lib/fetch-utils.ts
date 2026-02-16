/**
 * Fetch utilities for handling timeouts and large file downloads
 */

/**
 * Fetch with timeout support
 * @param url - The URL to fetch
 * @param options - Fetch options (method, headers, body, etc.)
 * @param timeoutMs - Timeout in milliseconds (default: 30 seconds)
 * @returns Promise that rejects on timeout
 */
export async function fetchWithTimeout(
  url: string,
  options: RequestInit = {},
  timeoutMs: number = 30_000
): Promise<Response> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(url, {
      ...options,
      signal: controller.signal,
    });
    return response;
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      throw new Error(
        `Request timeout after ${timeoutMs}ms. The file may be too large or the connection is too slow.`
      );
    }
    throw error;
  } finally {
    clearTimeout(timeoutId);
  }
}

/**
 * Check file size before downloading
 * @param url - The URL to check
 * @param timeoutMs - Timeout for HEAD request
 * @returns File size in bytes, or null if not available
 */
export async function getFileSizeFromUrl(
  url: string,
  timeoutMs: number = 10_000
): Promise<number | null> {
  try {
    const response = await fetchWithTimeout(url, { method: "HEAD", credentials: "include" }, timeoutMs);
    const contentLength = response.headers.get("Content-Length");
    if (!contentLength) {
      return null;
    }
    return parseInt(contentLength, 10);
  } catch (error) {
    console.error("Failed to get file size:", error);
    return null;
  }
}

/**
 * Format bytes to human-readable format
 * @param bytes - Number of bytes
 * @returns Formatted string (e.g., "12.5 MB")
 */
export function formatBytes(bytes: number): string {
  if (bytes === 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return Math.round((bytes / Math.pow(k, i)) * 10) / 10 + " " + sizes[i];
}

/**
 * Estimate available memory for models
 * @returns Estimated available memory in bytes
 */
export function getEstimatedAvailableMemory(): number {
  // Estimate: Use up to 25% of device memory for 3D models (conservative)
  if (navigator.deviceMemory) {
    return (navigator.deviceMemory * 1024 * 1024 * 1024) / 4; // 25% of device RAM
  }
  // Fallback: Conservative estimate of 500MB for models
  return 500 * 1024 * 1024;
}

/**
 * Check if a model file is likely to load successfully
 */
export interface FileLoadabilityCheck {
  canLoad: boolean;
  reason?: string;
  fileSize?: number;
  availableMemory?: number;
}

export async function checkFileLoadability(
  url: string,
  maxSizeBytes?: number
): Promise<FileLoadabilityCheck> {
  try {
    const fileSize = await getFileSizeFromUrl(url);

    if (!fileSize) {
      return {
        canLoad: true,
        reason: "Could not determine file size, proceeding with caution",
      };
    }

    const availableMemory = getEstimatedAvailableMemory();

    // Heuristic: file should be no more than 60% of estimated available memory
    // (accounting for texture atlases, materials, etc., which can expand files 2-3x)
    const maxRecommendedSize = availableMemory * 0.6;

    if (fileSize > maxRecommendedSize) {
      return {
        canLoad: false,
        fileSize,
        availableMemory,
        reason: `File is ${formatBytes(fileSize)}, estimated available memory is ${formatBytes(availableMemory)}. This may cause performance issues.`,
      };
    }

    if (maxSizeBytes && fileSize > maxSizeBytes) {
      return {
        canLoad: false,
        fileSize,
        reason: `File (${formatBytes(fileSize)}) exceeds maximum size limit (${formatBytes(maxSizeBytes)}).`,
      };
    }

    return {
      canLoad: true,
      fileSize,
      availableMemory,
    };
  } catch (error) {
    return {
      canLoad: false,
      reason: `Error checking file: ${error instanceof Error ? error.message : "Unknown error"}`,
    };
  }
}
