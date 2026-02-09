import { Canvas, useThree } from "@react-three/fiber";
import { useGLTF, PresentationControls, OrbitControls, Environment } from "@react-three/drei";
import { Suspense, useState, useEffect, useRef, useLayoutEffect, Component, type ReactNode } from "react";
import { Loader2 } from "lucide-react";
import * as THREE from "three";

const DEFAULT_MAX_MODEL_BYTES = 80 * 1024 * 1024; // 80MB – avoid loading 100MB+ in browser

interface ModelProps {
  url: string;
  targetSize?: number;
}

function Model({ url, targetSize = 2 }: ModelProps) {
  const modelUrl = url.startsWith('http') ? url : (url.startsWith('/') ? url : `/objects/${url}`);
  const { scene } = useGLTF(modelUrl);
  const clonedScene = scene.clone();
  const groupRef = useRef<THREE.Group>(null);
  const { scene: threeScene } = useThree();

  useLayoutEffect(() => {
    const group = groupRef.current;
    if (!group) return;

    const box = new THREE.Box3().setFromObject(group);
    const size = new THREE.Vector3();
    box.getSize(size);
    const maxDim = Math.max(size.x, size.y, size.z) || 1;
    const scale = targetSize / maxDim;
    group.scale.setScalar(scale);
  }, [url, targetSize]);

  // Fix black PBR materials: ensure envMap and envMapIntensity are set (model may load before Environment)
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
            (mat as THREE.MeshStandardMaterial).envMapIntensity ??= 1;
          }
          // If base color is pure black, give a default so something is visible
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
      <primitive object={clonedScene} />
    </group>
  );
}

type SizeState =
  | { status: "pending" }
  | { status: "ok" }
  | { status: "too-large"; bytes: number }
  | { status: "unknown" };

interface ThreeViewerProps {
  modelUrl?: string | null;
  /** Target size for the model's largest dimension (default 2). Tune for view fit. */
  modelTargetSize?: number;
  /** Max file size in bytes before refusing to load (default 80MB). Set 0 to disable. */
  maxModelBytes?: number;
}

export function ThreeViewer({
  modelUrl,
  modelTargetSize = 2,
  maxModelBytes = DEFAULT_MAX_MODEL_BYTES,
}: ThreeViewerProps) {
  const [loadError, setLoadError] = useState<boolean>(false);
  const [sizeState, setSizeState] = useState<SizeState>({ status: "pending" });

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
      <div className="w-full h-full flex items-center justify-center bg-white text-gray-300">
        <p className="text-xl font-light tracking-widest uppercase">No Model Selected</p>
      </div>
    );
  }

  if (sizeState.status === "too-large") {
    const mb = (sizeState.bytes / (1024 * 1024)).toFixed(0);
    const maxMb = (maxModelBytes / (1024 * 1024)).toFixed(0);
    return (
      <div className="w-full h-full flex items-center justify-center bg-white text-amber-700">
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
      <div className="w-full h-full flex items-center justify-center bg-white text-red-600">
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
    <div className="w-full h-full bg-white relative">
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
              dpr={[1, 2]}
              camera={{ fov: 45 }}
              className="w-full h-full"
              gl={{
                outputColorSpace: THREE.SRGBColorSpace,
                toneMapping: THREE.ACESFilmicToneMapping,
                toneMappingExposure: 1,
              }}
            >
              <color attach="background" args={["#ffffff"]} />
              <ambientLight intensity={0.9} />
              <hemisphereLight args={["#ffffff", "#666666", 1.2]} position={[0, 50, 0]} />
              <directionalLight position={[5, 8, 5]} intensity={2} />
              <Environment preset="studio" />
              <PresentationControls speed={1.5} global zoom={0.7} polar={[-0.1, Math.PI / 4]}>
                <Model url={modelUrl} targetSize={modelTargetSize} />
              </PresentationControls>
              <OrbitControls
                makeDefault
                autoRotate={false}
                enablePan={false}
                minPolarAngle={0}
                maxPolarAngle={Math.PI / 1.8}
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
