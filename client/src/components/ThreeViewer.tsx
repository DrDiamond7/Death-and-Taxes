import { Canvas } from "@react-three/fiber";
import { useGLTF, Stage, PresentationControls, OrbitControls, Environment } from "@react-three/drei";
import { Suspense, useState, useEffect, useRef, useLayoutEffect } from "react";
import { Loader2 } from "lucide-react";
import * as THREE from "three";

interface ModelProps {
  url: string;
  targetSize?: number;
}

function Model({ url, targetSize = 2 }: ModelProps) {
  const modelUrl = url.startsWith('http') ? url : (url.startsWith('/') ? url : `/objects/${url}`);
  const { scene } = useGLTF(modelUrl);
  const clonedScene = scene.clone();
  const groupRef = useRef<THREE.Group>(null);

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

  return (
    <group ref={groupRef}>
      <primitive object={clonedScene} />
    </group>
  );
}

interface ThreeViewerProps {
  modelUrl?: string | null;
  /** Target size for the model's largest dimension (default 2). Tune for view fit. */
  modelTargetSize?: number;
}

export function ThreeViewer({ modelUrl, modelTargetSize = 2 }: ThreeViewerProps) {
  const [error, setError] = useState<boolean>(false);

  // Reset error when URL changes
  useEffect(() => {
    setError(false);
  }, [modelUrl]);

  if (!modelUrl) {
    return (
      <div className="w-full h-full flex items-center justify-center bg-white text-gray-300">
        <p className="text-xl font-light tracking-widest uppercase">No Model Selected</p>
      </div>
    );
  }

  if (error) {
     return (
      <div className="w-full h-full flex items-center justify-center bg-white text-red-400">
        <p className="text-lg font-light">Unable to load 3D model.</p>
      </div>
    );
  }

  return (
    <div className="w-full h-full bg-white relative">
      <Suspense fallback={
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <Loader2 className="w-8 h-8 animate-spin text-black/20" />
        </div>
      }>
        <Canvas dpr={[1, 2]} camera={{ fov: 45 }} className="w-full h-full">
          <color attach="background" args={["#ffffff"]} />

          <ambientLight intensity={0.6} />
          <hemisphereLight
            args={["#ffffff", "#444444", 0.8]}
            position={[0, 50, 0]}
          />
          <directionalLight position={[5, 5, 5]} intensity={1} />
          <Environment preset="studio" />

          <PresentationControls speed={1.5} global zoom={0.7} polar={[-0.1, Math.PI / 4]}>
            <ErrorBoundary setHasError={setError}>
              <Model url={modelUrl} targetSize={modelTargetSize} />
            </ErrorBoundary>
          </PresentationControls>

          <OrbitControls 
            makeDefault 
            autoRotate={false} 
            enablePan={false} 
            minPolarAngle={0} 
            maxPolarAngle={Math.PI / 1.8}
          />
        </Canvas>
      </Suspense>
    </div>
  );
}

// Simple error boundary for the canvas component
function ErrorBoundary({ children, setHasError }: { children: React.ReactNode, setHasError: (val: boolean) => void }) {
  try {
    return <>{children}</>;
  } catch (e) {
    setHasError(true);
    return null;
  }
}
