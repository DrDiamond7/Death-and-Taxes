import { useState, useEffect, useCallback, useRef } from "react";
import { ThreeViewer, type CameraState } from "@/components/ThreeViewer";
import { Header } from "@/components/Header";
import { useModels } from "@/hooks/use-models";
import { useAuth } from "@/hooks/use-auth";
import { Loader2, ChevronDown, Camera } from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export default function Home() {
  const { data: models, isLoading } = useModels();
  const { user } = useAuth();
  const [selectedModelId, setSelectedModelId] = useState<number | null>(null);
  const cameraStateRef = useRef<CameraState | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    if (models && models.length > 0 && selectedModelId === null) {
      const defaultModel = models.find((m: any) => m.category === "default_model");
      setSelectedModelId(defaultModel ? defaultModel.id : models[0].id);
    }
  }, [models, selectedModelId]);

  const selectedModel = models?.find((m: any) => m.id === selectedModelId);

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

      <div className="absolute bottom-0 left-0 p-6 md:p-10 z-50 pointer-events-none">
        <div className="pointer-events-auto flex items-center gap-4" style={{ textShadow: "0 0 8px rgba(255,255,255,0.9), 0 0 16px rgba(255,255,255,0.6)" }}>
          {isLoading ? (
            <div className="flex items-center gap-2 text-sm text-gray-400">
              <Loader2 className="h-3 w-3 animate-spin" />
            </div>
          ) : (
            models && models.length > 0 && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    data-testid="button-model-selector"
                    className="flex items-center gap-2 text-sm text-black/70 hover:text-black transition-colors lowercase tracking-wide font-medium group"
                  >
                    <span className="truncate max-w-[200px]">
                      {selectedModel?.name?.toLowerCase() || "select model"}
                    </span>
                    <ChevronDown className="h-3 w-3 opacity-60 group-hover:opacity-100 transition-opacity" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent
                  align="start"
                  side="top"
                  className="min-w-[160px] p-0 bg-transparent border-none shadow-none"
                >
                  {models.map((model: any) => (
                    <DropdownMenuItem
                      key={model.id}
                      data-testid={`menu-item-model-${model.id}`}
                      onClick={() => setSelectedModelId(model.id)}
                      className={`px-0 py-1 text-sm cursor-pointer lowercase tracking-wide bg-transparent hover:bg-transparent focus:bg-transparent ${
                        model.id === selectedModelId
                          ? "text-black font-medium"
                          : "text-black/50 hover:text-black"
                      }`}
                      style={{ textShadow: "0 0 8px rgba(255,255,255,0.9), 0 0 16px rgba(255,255,255,0.6)" }}
                    >
                      {model.name.toLowerCase()}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            )
          )}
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
              <span>save view</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
