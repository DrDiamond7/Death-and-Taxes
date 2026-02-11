import { Canvas, useThree } from "@react-three/fiber";
import { useGLTF, OrbitControls, Environment } from "@react-three/drei";

const DRACO_DECODER_PATH = "https://www.gstatic.com/draco/versioned/decoders/1.5.6/";
if (typeof useGLTF.setDecoderPath === "function") {
  useGLTF.setDecoderPath(DRACO_DECODER_PATH);
}

import { Suspense, useState, useEffect, useRef, useLayoutEffect, useCallback, Component, type ReactNode } from "react";
import { Loader2 } from "lucide-react";
import * as THREE from "three";

const DEFAULT_MAX_MODEL_BYTES = 0;

interface ModelProps {
  url: string;
  onBoundsReady?: (size: THREE.Vector3) => void;
}

const _box = new THREE.Box3();
const _size = new THREE.Vector3();
const _center = new THREE.Vector3();

function Model({ url, onBoundsReady }: ModelProps) {
  const modelUrl = url.startsWith('http') ? url : (url.startsWith('/') ? url : `/objects/${url}`);
  const { scene } = useGLTF(modelUrl, true);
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

    group.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
      }
    });

    onBoundsReady?.(new THREE.Vector3(_size.x, _size.y, _size.z));
  }, [url, onBoundsReady]);

  useLayoutEffect(() => {
    const group = groupRef.current;
    if (!group) return;

    const applyEnv = () => {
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
    };

    applyEnv();
    const id = requestAnimationFrame(applyEnv);
    return () => cancelAnimationFrame(id);
  }, [url, threeScene]);

  return (
    <group ref={groupRef}>
      <primitive object={scene} />
    </group>
  );
}

interface CombinedModelProps {
  siteUrl: string;
  modelUrl: string;
  onBoundsReady?: (size: THREE.Vector3) => void;
}

function CombinedModel({ siteUrl, modelUrl, onBoundsReady }: CombinedModelProps) {
  const resolvedSite = siteUrl.startsWith('http') ? siteUrl : (siteUrl.startsWith('/') ? siteUrl : `/objects/${siteUrl}`);
  const resolvedModel = modelUrl.startsWith('http') ? modelUrl : (modelUrl.startsWith('/') ? modelUrl : `/objects/${modelUrl}`);
  const siteGltf = useGLTF(resolvedSite, true);
  const modelGltf = useGLTF(resolvedModel, true);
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

    group.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
      }
    });

    onBoundsReady?.(new THREE.Vector3(_size.x, _size.y, _size.z));
  }, [siteUrl, modelUrl, onBoundsReady]);

  useLayoutEffect(() => {
    const group = groupRef.current;
    if (!group) return;

    const applyEnv = () => {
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
    };

    applyEnv();
    const id = requestAnimationFrame(applyEnv);
    return () => cancelAnimationFrame(id);
  }, [siteUrl, modelUrl, threeScene]);

  return (
    <group ref={groupRef}>
      <primitive object={siteGltf.scene} />
      <primitive object={modelGltf.scene} />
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
  onCameraReady?: () => void;
}

function AutoFitCamera({ modelSize, savedCamera, onCameraReady }: AutoFitCameraProps) {
  const { camera, controls } = useThree();
  const applied = useRef(false);

  useEffect(() => {
    if (!(camera instanceof THREE.PerspectiveCamera)) return;
    if (applied.current) return;

    const maxDim = Math.max(modelSize.x, modelSize.y, modelSize.z);
    if (maxDim === 0) return;

    camera.near = maxDim * 0.001;
    camera.far = maxDim * 100;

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

    applied.current = true;
    onCameraReady?.();
  }, [modelSize, savedCamera, camera, controls, onCameraReady]);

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

type SizeState =
  | { status: "pending" }
  | { status: "ok" }
  | { status: "too-large"; bytes: number }
  | { status: "unknown" };

interface ThreeViewerProps {
  modelUrl?: string | null;
  siteModelUrl?: string | null;
  maxModelBytes?: number;
  savedCamera?: CameraState | null;
  onCameraStateChange?: (state: CameraState) => void;
}

export function ThreeViewer({
  modelUrl,
  siteModelUrl,
  maxModelBytes = DEFAULT_MAX_MODEL_BYTES,
  savedCamera,
  onCameraStateChange,
}: ThreeViewerProps) {
  const [loadError, setLoadError] = useState<boolean>(false);
  const [sizeState, setSizeState] = useState<SizeState>({ status: "pending" });
  const [modelSize, setModelSize] = useState<THREE.Vector3 | null>(null);
  const [cameraApplied, setCameraApplied] = useState(false);

  const handleBoundsReady = useCallback((size: THREE.Vector3) => {
    setModelSize(size);
  }, []);

  const handleCameraReady = useCallback(() => {
    setCameraApplied(true);
  }, []);

  const resolvedUrl = modelUrl
    ? modelUrl.startsWith("http")
      ? modelUrl
      : modelUrl.startsWith("/")
        ? modelUrl
        : `/objects/${modelUrl}`
    : null;

  useEffect(() => {
    setLoadError(false);
    setSizeState({ status: "pending" });
    setModelSize(null);
    setCameraApplied(false);
  }, [modelUrl]);

  useEffect(() => {
    if (!resolvedUrl || maxModelBytes <= 0) {
      setSizeState({ status: "ok" });
      return;
    }
    const ac = new AbortController();
    fetch(resolvedUrl, { method: "HEAD", credentials: "include", signal: ac.signal })
      .then((res) => {
        const len = res.headers.get("Content-Length");
        if (len === null) {
          setSizeState({ status: "unknown" });
          return;
        }
        const bytes = parseInt(len, 10);
        if (bytes > maxModelBytes) setSizeState({ status: "too-large", bytes });
        else setSizeState({ status: "ok" });
      })
      .catch(() => setSizeState({ status: "unknown" }));
    return () => ac.abort();
  }, [resolvedUrl, maxModelBytes]);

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
      <div className="w-full h-full flex items-center justify-center bg-[#e8ecf0] text-amber-700">
        <div className="max-w-md p-6 text-center">
          <p className="text-lg font-medium">Model too large to load</p>
          <p className="mt-2 text-sm text-gray-600">
            This model is about {mb} MB. Very large files can freeze the page or run out of memory. For best results, use models under {maxMb} MB or optimize/compress your file.
          </p>
        </div>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="w-full h-full flex items-center justify-center bg-[#e8ecf0] text-red-600">
        <div className="max-w-md p-6 text-center">
          <p className="text-lg font-medium">Unable to load 3D model</p>
          <p className="mt-2 text-sm text-gray-600">
            The file may be corrupted, too large for the browser, or the request failed. Try a smaller or re-exported model.
          </p>
        </div>
      </div>
    );
  }

  const canLoad = sizeState.status === "ok" || sizeState.status === "unknown";

  return (
    <div className="w-full h-full bg-[#e8ecf0] relative">
      <ViewerErrorBoundary onError={() => setLoadError(true)}>
        <Suspense
          fallback={
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <Loader2 className="w-8 h-8 animate-spin text-black/20" />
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
              <hemisphereLight
                args={["#b0c4de", "#8a9a8a", 0.5]}
                position={[0, 50, 0]}
              />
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
              {siteModelUrl && modelUrl !== siteModelUrl ? (
                <CombinedModel siteUrl={siteModelUrl} modelUrl={modelUrl} onBoundsReady={handleBoundsReady} />
              ) : (
                <Model url={modelUrl} onBoundsReady={handleBoundsReady} />
              )}
              {modelSize && <AutoFitCamera modelSize={modelSize} savedCamera={savedCamera} onCameraReady={handleCameraReady} />}
              {cameraApplied && onCameraStateChange && <CameraStateReporter onCameraState={onCameraStateChange} />}
              <OrbitControls
                makeDefault
                autoRotate={false}
                enablePan={true}
                enableDamping={true}
                dampingFactor={0.1}
                panSpeed={0.5}
                rotateSpeed={0.5}
                zoomSpeed={modelSize ? Math.max(0.5, Math.min(3, Math.max(modelSize.x, modelSize.y, modelSize.z) / 5)) : 0.8}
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
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <Loader2 className="w-8 h-8 animate-spin text-black/20" />
            </div>
          )}
        </Suspense>
      </ViewerErrorBoundary>
    </div>
  );
}

interface ViewerErrorBoundaryProps {
  children: ReactNode;
  onError: () => void;
}

class ViewerErrorBoundary extends Component<ViewerErrorBoundaryProps, { hasError: boolean }> {
  state = { hasError: false };

  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true };
  }

  componentDidCatch(): void {
    this.props.onError();
  }

  render(): ReactNode {
    if (this.state.hasError) return null;
    return this.props.children;
  }
}
