import { useState, useEffect, useCallback, useRef } from "react";
import { ThreeViewer, type CameraState } from "@/components/ThreeViewer";
import { Header } from "@/components/Header";
import { useModels } from "@/hooks/use-models";
import { useAuth } from "@/hooks/use-auth";
import { Loader2, ChevronUp, Camera } from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useSceneOptimization, useScenePerformance } from "@/utils/three-integration";
export function MyComponent() {
  const [scene, setScene] = useState<THREE.Scene | null>(null);
  // Add optimizations
  useSceneOptimization(scene);
  const perf = useScenePerformance(scene);
  return (
    <>
      <ThreeViewer modelUrl="model.glb" />
      <div>FPS: {perf.getFPS()}</div>
    </>
  );
}

export default function Home() {
  const { data: models, isLoading } = useModels();
  const { user } = useAuth();
  const [selectedModelId, setSelectedModelId] = useState<number | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const cameraStateRef = useRef<CameraState | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const { toast } = useToast();
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (models && models.length > 0 && selectedModelId === null) {
      const defaultModel = models.find((m: any) => m.category === "default_model");
      setSelectedModelId(defaultModel ? defaultModel.id : models[0].id);
    }
  }, [models, selectedModelId]);

  useEffect(() => {
    if (!menuOpen) return;
    const handleClick = (e: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [menuOpen]);

  const selectedModel = models?.find((m: any) => m.id === selectedModelId);

  const sortedModels = models
    ? [...models].sort((a: any, b: any) => {
        if (a.category === "default_model") return -1;
        if (b.category === "default_model") return 1;
        return 0;
      })
    : [];

  const isDefaultSelected = selectedModel?.category === "default_model";

  const siteModel = models?.find((m: any) => m.category === "site");
  const showSite = selectedModel?.category === "display_within_site" && siteModel;

  const savedCamera: CameraState | null = selectedModel?.cameraPosX != null
    ? {
        posX: selectedModel.cameraPosX,
        posY: selectedModel.cameraPosY,
        posZ: selectedModel.cameraPosZ,
        targetX: selectedModel.cameraTargetX ?? 0,
        targetY: selectedModel.cameraTargetY ?? 0,
        targetZ: selectedModel.cameraTargetZ ?? 0,
      }
    : null;

  const handleCameraStateChange = useCallback((state: CameraState) => {
    cameraStateRef.current = state;
  }, []);

  const handleSaveView = async () => {
    if (!selectedModelId || !cameraStateRef.current) return;
    setIsSaving(true);
    try {
      const cam = cameraStateRef.current;
      await apiRequest("PATCH", `/api/models/${selectedModelId}`, {
        cameraPosX: cam.posX,
        cameraPosY: cam.posY,
        cameraPosZ: cam.posZ,
        cameraTargetX: cam.targetX,
        cameraTargetY: cam.targetY,
        cameraTargetZ: cam.targetZ,
      });
      queryClient.invalidateQueries({ queryKey: ["/api/models"] });
      toast({ title: "Camera view saved" });
    } catch {
      toast({ title: "Failed to save view", variant: "destructive" });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="w-full h-screen relative bg-[#e8ecf0] overflow-hidden flex flex-col">
      <Header
        selectedModelId={selectedModelId}
        selectedModelName={selectedModel?.name || null}
      />

      <div className="absolute inset-0 z-0">
        <ThreeViewer
          modelUrl={selectedModel?.url || null}
          siteModelUrl={showSite ? siteModel?.url : undefined}
          savedCamera={savedCamera}
          onCameraStateChange={user ? handleCameraStateChange : undefined}
        />
      </div>

      <div className="absolute bottom-0 left-0 right-0 z-50 pointer-events-none p-3 sm:p-6 md:p-10 flex items-end justify-between gap-2">
        <div
          ref={panelRef}
          className="pointer-events-auto bg-white/80 backdrop-blur-sm rounded-md px-4 py-2.5 transition-all duration-200 max-w-[70vw] sm:max-w-none"
        >
          {isLoading ? (
            <div className="flex items-center gap-2 text-sm text-gray-400">
              <Loader2 className="h-3 w-3 animate-spin" />
            </div>
          ) : (
            models && models.length > 0 && (
              <div>
                {menuOpen && (
                  <div className="pb-2 mb-2 border-b border-black/10 max-h-[40vh] overflow-y-auto">
                    {sortedModels.map((model: any) => (
                      <button
                        key={model.id}
                        data-testid={`menu-item-model-${model.id}`}
                        onClick={() => {
                          setSelectedModelId(model.id);
                          setMenuOpen(false);
                        }}
                        className={`block w-full text-left text-sm py-1.5 cursor-pointer lowercase tracking-wide transition-colors ${
                          model.id === selectedModelId
                            ? "text-black font-bold"
                            : model.category === "default_model"
                              ? "text-black/70 font-bold hover:text-black"
                              : "text-black/40 hover:text-black"
                        }`}
                      >
                        {model.name.toLowerCase()}
                      </button>
                    ))}
                  </div>
                )}
                <div className="flex items-center gap-3 sm:gap-4">
                  <button
                    data-testid="button-model-selector"
                    onClick={() => setMenuOpen(!menuOpen)}
                    className="flex items-center gap-2 text-sm text-black/70 hover:text-black transition-colors lowercase tracking-wide font-medium group"
                  >
                    <span className="truncate max-w-[140px] sm:max-w-[200px]">
                      {selectedModel?.name?.toLowerCase() || "select model"}
                    </span>
                    <ChevronUp className={`h-3 w-3 opacity-60 group-hover:opacity-100 transition-all ${menuOpen ? "" : "rotate-180"}`} />
                  </button>
                  {user && selectedModelId && (
                    <button
                      data-testid="button-save-camera-view"
                      onClick={handleSaveView}
                      disabled={isSaving}
                      className="flex items-center gap-1.5 text-xs text-black/40 hover:text-black transition-colors lowercase tracking-wide"
                      title="Save current camera view as default for this model"
                    >
                      {isSaving ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <Camera className="h-3 w-3" />
                      )}
                      <span className="hidden sm:inline">save view</span>
                    </button>
                  )}
                </div>
              </div>
            )
          )}
        </div>

        {isDefaultSelected && (
          <div
            data-testid="text-google-maps-attribution"
            className="pointer-events-auto bg-white/80 backdrop-blur-sm rounded-md px-2 sm:px-3 py-1.5 text-[9px] sm:text-[10px] text-black/50 tracking-wide shrink-0"
          >
            Imagery &copy;2025 Google Maps
          </div>
        )}
      </div>
    </div>
  );
}
