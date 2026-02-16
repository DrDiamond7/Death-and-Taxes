import { Canvas, useThree } from "@react-three/fiber";
import { useGLTF, OrbitControls, Environment, PresentationControls } from "@react-three/drei";

const DRACO_DECODER_PATH = "https://www.gstatic.com/draco/versioned/decoders/1.5.6/";
if (typeof useGLTF.setDecoderPath === "function") {
  useGLTF.setDecoderPath(DRACO_DECODER_PATH);
}

import {
  Suspense,
  useState,
  useEffect,
  useRef,
  useMemo,
  useLayoutEffect,
  useCallback,
  Component,
  type ReactNode,
} from "react";
import { Loader2, AlertTriangle } from "lucide-react";
import * as THREE from "three";
import {
  PerformanceMonitor,
  optimizeScene,
  estimateSceneMemory,
} from "@/utils/three-performance";
import {
  TextureOptimizer,
  GeometryOptimizer,
  ShadowOptimizer,
} from "@/utils/three-optimizer";
import { fetchWithTimeout, getFileSizeFromUrl, formatBytes } from "@/lib/fetch-utils";

const DEFAULT_MAX_MODEL_BYTES = 0;
const PERFORMANCE_CHECK_INTERVAL = 1000; // Check performance every 1 second

const _box = new THREE.Box3();
const _size = new THREE.Vector3();
const _center = new THREE.Vector3();

function resolveUrl(url: string): string {
  return url.startsWith("http") ? url : url.startsWith("/") ? url : `/objects/${url}`;
}

function applyEnvToGroup(group: THREE.Group, threeScene: THREE.Scene) {
  const env = threeScene.environment;
  if (!env) return;
  group.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh) || !obj.material) return;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    mats.forEach((mat: THREE.Material) => {
      if ("envMap" in mat) {
        (mat as THREE.MeshStandardMaterial).envMap = env;
        (mat as THREE.MeshStandardMaterial).envMapIntensity ??= 0.7;
      }
      if ("color" in mat && (mat as THREE.MeshStandardMaterial).color) {
        const c = (mat as THREE.MeshStandardMaterial).color;
        if (c.getHex() === 0) c.setHex(0x888888);
      }
    });
  });
}

function applyShadows(group: THREE.Group) {
  // Optimize shadow casters
  ShadowOptimizer.enableShadowsSelective(group, 10);
}

function optimizeModel(group: THREE.Group) {
  // Apply all optimizations
  optimizeScene(group);
  TextureOptimizer.optimizeScene(group);

  // Calculate geometry stats
  let totalVertices = 0;
  let totalTriangles = 0;

  group.traverse((obj) => {
    if (obj instanceof THREE.Mesh && obj.geometry) {
      const stats = GeometryOptimizer.getGeometryStats(obj.geometry);
      totalVertices += stats.vertices;
      totalTriangles += stats.triangles;
    }
  });

  console.log(
    `Model optimized: ${totalVertices.toLocaleString()} vertices, ${totalTriangles.toLocaleString()} triangles`
  );
}

interface ModelProps {
  url: string;
  onBoundsReady?: (size: THREE.Vector3) => void;
  onOptimized?: () => void;
}

function Model({ url, onBoundsReady, onOptimized }: ModelProps) {
  const resolved = resolveUrl(url);
  const { scene } = useGLTF(resolved, true);
  const clonedScene = useMemo(() => scene.clone(true), [scene]);
  const groupRef = useRef<THREE.Group>(null);
  const { scene: threeScene } = useThree();

  useLayoutEffect(() => {
    const group = groupRef.current;
    if (!group) return;

    group.scale.setScalar(1);
    group.position.set(0, 0, 0);

    _box.setFromObject(group);
    _box.getSize(_size);
    _box.getCenter(_center);

    group.position.set(-_center.x, -_center.y + _size.y * 0.1, -_center.z);

    optimizeModel(group);
    applyShadows(group);

    onBoundsReady?.(new THREE.Vector3(_size.x, _size.y, _size.z));
    onOptimized?.();
  }, [url, onBoundsReady, onOptimized]);

  useLayoutEffect(() => {
    const group = groupRef.current;
    if (!group) return;
    const apply = () => applyEnvToGroup(group, threeScene);
    apply();
    const id = requestAnimationFrame(apply);
    return () => cancelAnimationFrame(id);
  }, [url, threeScene]);

  return (
    <group ref={groupRef}>
      <primitive object={clonedScene} />
    </group>
  );
}

interface SiteWithOverlayProps {
  siteUrl: string;
  overlayUrl: string;
  onBoundsReady?: (size: THREE.Vector3) => void;
  skipCameraReset?: boolean;
  onOptimized?: () => void;
}

function SiteWithOverlay({
  siteUrl,
  overlayUrl,
  onBoundsReady,
  skipCameraReset,
  onOptimized,
}: SiteWithOverlayProps) {
  const resolvedSite = resolveUrl(siteUrl);
  const resolvedOverlay = resolveUrl(overlayUrl);
  const siteGltf = useGLTF(resolvedSite, true);
  const overlayGltf = useGLTF(resolvedOverlay, true);
  const clonedSiteScene = useMemo(() => siteGltf.scene.clone(true), [siteGltf.scene]);
  const clonedOverlayScene = useMemo(() => overlayGltf.scene.clone(true), [overlayGltf.scene]);
  const wrapperRef = useRef<THREE.Group>(null);
  const siteRef = useRef<THREE.Group>(null);
  const overlayRef = useRef<THREE.Group>(null);
  const { scene: threeScene } = useThree();
  const initialBoundsRef = useRef<{ center: THREE.Vector3; size: THREE.Vector3 } | null>(null);

  useLayoutEffect(() => {
    const wrapper = wrapperRef.current;
    const siteGroup = siteRef.current;
    const overlayGroup = overlayRef.current;
    if (!wrapper || !siteGroup || !overlayGroup) return;

    wrapper.scale.setScalar(1);
    wrapper.position.set(0, 0, 0);

    _box.setFromObject(wrapper);
    _box.getSize(_size);
    _box.getCenter(_center);

    if (!initialBoundsRef.current) {
      initialBoundsRef.current = {
        center: new THREE.Vector3(_center.x, _center.y, _center.z),
        size: new THREE.Vector3(_size.x, _size.y, _size.z),
      };
    }

    const ref = skipCameraReset && initialBoundsRef.current
      ? initialBoundsRef.current
      : { center: _center.clone(), size: _size.clone() };

    wrapper.position.set(
      -ref.center.x,
      -ref.center.y + ref.size.y * 0.1,
      -ref.center.z
    );

    optimizeModel(wrapper);
    applyShadows(wrapper);

    onBoundsReady?.(new THREE.Vector3(_size.x, _size.y, _size.z));
    onOptimized?.();
  }, [siteUrl, overlayUrl, onBoundsReady, skipCameraReset, onOptimized]);

  useLayoutEffect(() => {
    const wrapper = wrapperRef.current;
    if (!wrapper) return;
    const apply = () => applyEnvToGroup(wrapper, threeScene);
    apply();
    const id = requestAnimationFrame(apply);
    return () => cancelAnimationFrame(id);
  }, [siteUrl, overlayUrl, threeScene]);

  return (
    <group ref={wrapperRef}>
      <group ref={siteRef}>
        <primitive object={clonedSiteScene} />
      </group>
      <group ref={overlayRef}>
        <primitive object={clonedOverlayScene} />
      </group>
    </group>
  );
}

export interface CameraState {
  posX: number;
  posY: number;
  posZ: number;
  targetX: number;
  targetY: number;
  targetZ: number;
}

interface AutoFitCameraProps {
  modelSize: THREE.Vector3;
  savedCamera?: CameraState | null;
  skipFit?: boolean;
  onCameraReady?: () => void;
}

function AutoFitCamera({ modelSize, savedCamera, skipFit, onCameraReady }: AutoFitCameraProps) {
  const { camera, controls } = useThree();
  const applied = useRef(false);

  useEffect(() => {
    if (!(camera instanceof THREE.PerspectiveCamera)) return;
    if (applied.current) return;

    const maxDim = Math.max(modelSize.x, modelSize.y, modelSize.z);
    if (maxDim === 0) return;

    camera.near = maxDim * 0.001;
    camera.far = maxDim * 100;
    camera.updateProjectionMatrix();

    if (!skipFit) {
      if (savedCamera) {
        camera.position.set(savedCamera.posX, savedCamera.posY, savedCamera.posZ);
        camera.updateProjectionMatrix();

        const orbitControls = controls as any;
        if (orbitControls?.target) {
          orbitControls.target.set(savedCamera.targetX, savedCamera.targetY, savedCamera.targetZ);
          orbitControls.update();
        }
      } else {
        const fov = camera.fov * (Math.PI / 180);
        const dist = (maxDim / 2) / Math.tan(fov / 2) * 1.6;
        camera.position.set(dist * 0.7, dist * 0.5, dist * 0.7);
        camera.updateProjectionMatrix();

        const orbitControls = controls as any;
        if (orbitControls?.target) {
          orbitControls.target.set(0, 0, 0);
          orbitControls.update();
        }
      }
    }

    applied.current = true;
    onCameraReady?.();
  }, [modelSize, savedCamera, skipFit, camera, controls, onCameraReady]);

  return null;
}

function CameraStateReporter({ onCameraState }: { onCameraState: (state: CameraState) => void }) {
  const { camera, controls } = useThree();

  useEffect(() => {
    const report = () => {
      const target = (controls as any)?.target;
      onCameraState({
        posX: camera.position.x,
        posY: camera.position.y,
        posZ: camera.position.z,
        targetX: target?.x ?? 0,
        targetY: target?.y ?? 0,
        targetZ: target?.z ?? 0,
      });
    };
    const interval = setInterval(report, 500);
    return () => clearInterval(interval);
  }, [camera, controls, onCameraState]);

  return null;
}

/**
 * Performance monitor component
 */
function PerformanceStats({ isVisible }: { isVisible: boolean }) {
  const { camera } = useThree();
  const monitorRef = useRef(new PerformanceMonitor());
  const [stats, setStats] = useState({ fps: 0, frameTime: 0 });

  useEffect(() => {
    if (!isVisible) return;

    const monitor = monitorRef.current;
    const interval = setInterval(() => {
      setStats({
        fps: monitor.getFPS(),
        frameTime: monitor.getFrameTime(),
      });
    }, PERFORMANCE_CHECK_INTERVAL);

    return () => clearInterval(interval);
  }, [isVisible]);

  return null;
}

type SizeState =
  | { status: "pending" }
  | { status: "ok" }
  | { status: "too-large"; bytes: number }
  | { status: "unknown" };

interface ErrorDetails {
  title: string;
  message: string;
  suggestions?: string[];
  details?: string;
}

interface ThreeViewerProps {
  modelUrl?: string | null;
  siteModelUrl?: string | null;
  maxModelBytes?: number;
  savedCamera?: CameraState | null;
  onCameraStateChange?: (state: CameraState) => void;
  showPerformanceStats?: boolean;
}

export function ThreeViewer({
  modelUrl,
  siteModelUrl,
  maxModelBytes = DEFAULT_MAX_MODEL_BYTES,
  savedCamera,
  onCameraStateChange,
  showPerformanceStats = false,
}: ThreeViewerProps) {
  const [loadError, setLoadError] = useState<ErrorDetails | null>(null);
  const [sizeState, setSizeState] = useState<SizeState>({ status: "pending" });
  const [modelSize, setModelSize] = useState<THREE.Vector3 | null>(null);
  const [cameraApplied, setCameraApplied] = useState(false);
  const [fadeIn, setFadeIn] = useState(false);
  const [loadingMessage, setLoadingMessage] = useState("Loading model...");
  const [fileSize, setFileSize] = useState<number | null>(null);
  const [retryCount, setRetryCount] = useState(0);

  const prevSiteUrlRef = useRef<string | null>(null);
  const prevModelUrlRef = useRef<string | null>(null);

  const isSiteMode = !!(siteModelUrl && modelUrl && modelUrl !== siteModelUrl);
  const wasSiteMode =
    !!(prevSiteUrlRef.current && prevModelUrlRef.current && prevModelUrlRef.current !== prevSiteUrlRef.current);
  const sameSite = isSiteMode && wasSiteMode && prevSiteUrlRef.current === siteModelUrl;
  const skipCameraReset = sameSite && cameraApplied;

  const handleBoundsReady = useCallback((size: THREE.Vector3) => {
    setModelSize(size);
    setLoadingMessage("Optimizing...");
  }, []);

  const handleOptimized = useCallback(() => {
    setLoadingMessage("Rendering...");
  }, []);

  const handleCameraReady = useCallback(() => {
    setCameraApplied(true);
    setTimeout(() => setFadeIn(false), 50);
  }, []);

  const resolvedUrl = modelUrl
    ? modelUrl.startsWith("http")
      ? modelUrl
      : modelUrl.startsWith("/")
        ? modelUrl
        : `/objects/${modelUrl}`
    : null;

  useEffect(() => {
    setFadeIn(true);
    setLoadingMessage("Loading model...");

    if (!skipCameraReset) {
      setLoadError(null);
      setSizeState({ status: "pending" });
      setModelSize(null);
      setCameraApplied(false);
      setRetryCount(0);
      setFileSize(null);
    } else {
      setSizeState({ status: "ok" });
      setTimeout(() => setFadeIn(false), 300);
    }

    prevSiteUrlRef.current = siteModelUrl ?? null;
    prevModelUrlRef.current = modelUrl ?? null;
  }, [modelUrl, siteModelUrl]);

  useEffect(() => {
    if (!resolvedUrl || maxModelBytes <= 0) {
      setSizeState({ status: "ok" });
      return;
    }
    if (skipCameraReset) return;

    const ac = new AbortController();

    (async () => {
      try {
        setLoadingMessage("Checking file size....");
        const size = await getFileSizeFromUrl(resolvedUrl, 10_000);

        if (!size) {
          setSizeState({ status: "unknown" });
          return;
        }

        setFileSize(size);
        console.log(
          `Model file size: ${formatBytes(size)}, Max allowed: ${formatBytes(maxModelBytes)}`
        );

        if (size > maxModelBytes) {
          setSizeState({ status: "too-large", bytes: size });
        } else {
          setSizeState({ status: "ok" });
        }
      } catch (error) {
        console.error("Error checking file size:", error);
        setSizeState({ status: "unknown" });
      }
    })();

    return () => ac.abort();
  }, [resolvedUrl, maxModelBytes, skipCameraReset]);

  if (!modelUrl) {
    return (
      <div className="w-full h-full flex items-center justify-center bg-[#e8ecf0] text-gray-300">
        <p className="text-xl font-light tracking-widest uppercase">No Model Selected</p>
      </div>
    );
  }

  if (sizeState.status === "too-large") {
    const mb = (sizeState.bytes / (1024 * 1024)).toFixed(0);
    const maxMb = (maxModelBytes / (1024 * 1024)).toFixed(0);
    return (
      <div className="w-full h-full flex items-center justify-center bg-[#e8ecf0]">
        <div className="max-w-md p-6 text-center">
          <AlertTriangle className="w-8 h-8 mx-auto text-amber-600 mb-3" />
          <p className="text-lg font-medium text-amber-700">Model too large to load</p>
          <p className="mt-2 text-sm text-gray-600">
            File size: <span className="font-semibold">{mb} MB</span> (limit: {maxMb} MB)
          </p>
          <ul className="mt-4 text-sm text-gray-600 space-y-2 text-left">
            <li className="flex items-start">
              <span className="mr-2">•</span>
              <span>Use <a href="https://www.npmjs.com/package/gltf-pipeline" className="text-blue-600 hover:underline">glTF pipeline</a> to compress with Draco</span>
            </li>
            <li className="flex items-start">
              <span className="mr-2">•</span>
              <span>Reduce texture resolution (4K → 2K)</span>
            </li>
            <li className="flex items-start">
              <span className="mr-2">•</span>
              <span>Remove unused geometry or materials</span>
            </li>
            <li className="flex items-start">
              <span className="mr-2">•</span>
              <span>Use <a href="https://modelviewer.dev/" className="text-blue-600 hover:underline">model-viewer</a> tools to optimize</span>
            </li>
          </ul>
        </div>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="w-full h-full flex items-center justify-center bg-[#e8ecf0]">
        <div className="max-w-md p-6 text-center">
          <AlertTriangle className="w-8 h-8 mx-auto text-red-600 mb-3" />
          <p className="text-lg font-medium text-red-700">{loadError.title}</p>
          <p className="mt-2 text-sm text-gray-700">{loadError.message}</p>
          {loadError.details && (
            <p className="mt-2 text-xs text-gray-500 font-mono break-all">{loadError.details}</p>
          )}
          {loadError.suggestions && loadError.suggestions.length > 0 && (
            <>
              <p className="mt-4 text-sm font-semibold text-gray-600">Solutions:</p>
              <ul className="mt-2 text-sm text-gray-600 space-y-1 text-left">
                {loadError.suggestions.map((suggestion, i) => (
                  <li key={i} className="flex items-start">
                    <span className="mr-2">•</span>
                    <span>{suggestion}</span>
                  </li>
                ))}
              </ul>
            </>
          )}
          {retryCount < 3 && (
            <button
              data-testid="button-retry-model"
              onClick={() => {
                if (resolvedUrl) {
                  try { useGLTF.clear(resolvedUrl); } catch {}
                }
                if (siteModelUrl) {
                  const resolvedSite = siteModelUrl.startsWith("http") ? siteModelUrl : siteModelUrl.startsWith("/") ? siteModelUrl : `/objects/${siteModelUrl}`;
                  try { useGLTF.clear(resolvedSite); } catch {}
                }
                setLoadError(null);
                setSizeState({ status: "ok" });
                setModelSize(null);
                setCameraApplied(false);
                setRetryCount(retryCount + 1);
              }}
              className="mt-4 px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 text-sm"
            >
              Retry
            </button>
          )}
        </div>
      </div>
    );
  }

  const canLoad = sizeState.status === "ok" || sizeState.status === "unknown";

  return (
    <div className="w-full h-full bg-[#e8ecf0] relative">
      <ViewerErrorBoundary
        resetKey={`${modelUrl}-${retryCount}`}
        onError={(error) => {
          console.error("Model loading error:", error);
          setLoadError(error);
        }}
      >
        <Suspense
          fallback={
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
              <Loader2 className="w-8 h-8 animate-spin text-black/20" />
              <p className="mt-3 text-sm text-gray-500">{loadingMessage}</p>
            </div>
          }
        >
          {canLoad && (
            <Canvas
              dpr={[1, 1.5]}
              camera={{ fov: 45, position: [5, 4, 5], near: 0.01, far: 1000 }}
              className="w-full h-full"
              shadows
              gl={{
                outputColorSpace: THREE.SRGBColorSpace,
                toneMapping: THREE.ACESFilmicToneMapping,
                toneMappingExposure: 0.85,
                powerPreference: "high-performance",
                antialias: true,
                stencil: false,
              }}
            >
              <color attach="background" args={["#e8ecf0"]} />
              <ambientLight intensity={0.3} />
              <hemisphereLight args={["#b0c4de", "#8a9a8a", 0.5]} position={[0, 50, 0]} />
              <directionalLight
                position={[8, 14, 6]}
                intensity={1.2}
                castShadow
                shadow-mapSize={[1024, 1024]}
                shadow-camera-far={50}
                shadow-camera-left={-10}
                shadow-camera-right={10}
                shadow-camera-top={10}
                shadow-camera-bottom={-10}
                shadow-bias={-0.0001}
                color="#fffef5"
              />
              <Environment preset="city" />
              {isSiteMode ? (
                <SiteWithOverlay
                  key={`site-${siteModelUrl}-${modelUrl}-${retryCount}`}
                  siteUrl={siteModelUrl!}
                  overlayUrl={modelUrl}
                  onBoundsReady={handleBoundsReady}
                  skipCameraReset={skipCameraReset}
                  onOptimized={handleOptimized}
                />
              ) : (
                <Model key={`model-${modelUrl}-${retryCount}`} url={modelUrl} onBoundsReady={handleBoundsReady} onOptimized={handleOptimized} />
              )}
              {modelSize && (
                <AutoFitCamera
                  modelSize={modelSize}
                  savedCamera={savedCamera}
                  skipFit={skipCameraReset}
                  onCameraReady={handleCameraReady}
                />
              )}
              {cameraApplied && onCameraStateChange && (
                <CameraStateReporter onCameraState={onCameraStateChange} />
              )}
              {showPerformanceStats && <PerformanceStats isVisible={cameraApplied} />}
              <OrbitControls
                makeDefault
                autoRotate={false}
                enablePan={true}
                enableDamping={true}
                dampingFactor={0.1}
                panSpeed={0.5}
                rotateSpeed={0.5}
                zoomSpeed={
                  modelSize ? Math.max(0.5, Math.min(3, Math.max(modelSize.x, modelSize.y, modelSize.z) / 5)) : 0.8
                }
                minPolarAngle={0.1}
                maxPolarAngle={Math.PI / 1.8}
                minDistance={modelSize ? Math.max(modelSize.x, modelSize.y, modelSize.z) * 0.05 : 0.5}
                maxDistance={modelSize ? Math.max(modelSize.x, modelSize.y, modelSize.z) * 10 : 50}
                screenSpacePanning={true}
                enableZoom={true}
              />
            </Canvas>
          )}
          {sizeState.status === "pending" && (
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
              <Loader2 className="w-8 h-8 animate-spin text-black/20" />
              <p className="mt-3 text-sm text-gray-500">{loadingMessage}</p>
            </div>
          )}
        </Suspense>
      </ViewerErrorBoundary>
      <div
        className="absolute inset-0 bg-[#e8ecf0] pointer-events-none transition-opacity duration-500 ease-out"
        style={{ opacity: fadeIn ? 1 : 0 }}
      />
    </div>
  );
}

interface ViewerErrorBoundaryProps {
  children: ReactNode;
  onError: (error: ErrorDetails) => void;
  resetKey?: string | number;
}

class ViewerErrorBoundary extends Component<ViewerErrorBoundaryProps, { hasError: boolean }> {
  state = { hasError: false };

  static getDerivedStateFromError(error: Error): { hasError: boolean } {
    return { hasError: true };
  }

  componentDidUpdate(prevProps: ViewerErrorBoundaryProps) {
    if (prevProps.resetKey !== this.props.resetKey && this.state.hasError) {
      this.setState({ hasError: false });
    }
  }

  componentDidCatch(error: Error): void {
    console.error("ViewerErrorBoundary caught error:", error);

    let errorDetails: ErrorDetails = {
      title: "Failed to load 3D model",
      message: "An unexpected error occurred while loading or rendering the model.",
      details: error.message,
      suggestions: [
        "Try refreshing the page and loading the model again",
        "Check browser console for detailed error information (F12)",
        "Ensure your graphics drivers are up to date",
      ],
    };

    // Detect specific error types
    if (error.message.includes("WebGL")) {
      errorDetails = {
        title: "WebGL Error",
        message: "Your browser or GPU does not support the required 3D features.",
        details: error.message,
        suggestions: [
          "Update your graphics drivers",
          "Try using a different browser (Chrome, Firefox, Safari)",
          "Check if hardware acceleration is enabled in browser settings",
        ],
      };
    } else if (error.message.includes("memory") || error.message.includes("Memory")) {
      errorDetails = {
        title: "Out of Memory",
        message: "The browser ran out of memory while loading this model.",
        suggestions: [
          "Close other browser tabs and applications",
          "Try loading a smaller model",
          "Increase available RAM",
        ],
      };
    } else if (error.message.includes("timeout") || error.message.includes("Timeout")) {
      errorDetails = {
        title: "Loading Timeout",
        message: "The model took too long to download or load.",
        suggestions: [
          "Check your internet connection speed",
          "Try again in a moment",
          "Request a compressed version of the model",
        ],
      };
    }

    this.props.onError(errorDetails);
  }

  render(): ReactNode {
    if (this.state.hasError) return null;
    return this.props.children;
  }
}
