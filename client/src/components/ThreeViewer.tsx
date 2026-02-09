import { Canvas } from "@react-three/fiber";
import { useGLTF, Stage, PresentationControls, OrbitControls, Environment } from "@react-three/drei";
import { Suspense, useState, useEffect } from "react";
import { Loader2 } from "lucide-react";

interface ModelProps {
  url: string;
}

function Model({ url }: ModelProps) {
  // Construct the correct URL for model loading
  const modelUrl = url.startsWith('http') ? url : (url.startsWith('/') ? url : `/objects/${url}`);
  const { scene } = useGLTF(modelUrl);
  
  // Clone scene to avoid mutation issues if reused
  const clonedScene = scene.clone();

  return <primitive object={clonedScene} />;
}

interface ThreeViewerProps {
  modelUrl?: string | null;
}

export function ThreeViewer({ modelUrl }: ThreeViewerProps) {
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
          <directionalLight position={[5, 5, 5]} intensity={1.5} />
          
          <PresentationControls speed={1.5} global zoom={0.7} polar={[-0.1, Math.PI / 4]}>
            <ErrorBoundary setHasError={setError}>
              <Model url={modelUrl} />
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
