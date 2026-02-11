import { useState, useEffect } from "react";
import { ThreeViewer } from "@/components/ThreeViewer";
import { Header } from "@/components/Header";
import { useModels } from "@/hooks/use-models";
import { Loader2, ChevronDown } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export default function Home() {
  const { data: models, isLoading } = useModels();
  const [selectedModelId, setSelectedModelId] = useState<number | null>(null);

  useEffect(() => {
    if (models && models.length > 0 && selectedModelId === null) {
      const defaultModel = models.find((m: any) => m.category === "default_model");
      setSelectedModelId(defaultModel ? defaultModel.id : models[0].id);
    }
  }, [models, selectedModelId]);

  const selectedModel = models?.find((m: any) => m.id === selectedModelId);

  const siteModel = models?.find((m: any) => m.category === "site");
  const showSite = selectedModel?.category === "display_within_site" && siteModel;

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
        />
      </div>

      <div className="absolute bottom-0 left-0 p-6 md:p-10 z-50 pointer-events-none">
        <div className="pointer-events-auto">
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
                    className="flex items-center gap-2 text-sm text-gray-500 hover:text-black transition-colors lowercase tracking-wide group"
                  >
                    <span className="truncate max-w-[200px]">
                      {selectedModel?.name?.toLowerCase() || "select model"}
                    </span>
                    <ChevronDown className="h-3 w-3 opacity-50 group-hover:opacity-100 transition-opacity" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent
                  align="start"
                  side="top"
                  className="min-w-[160px] p-0 bg-white/90 backdrop-blur-sm border-gray-100 shadow-sm"
                >
                  {models.map((model: any) => (
                    <DropdownMenuItem
                      key={model.id}
                      data-testid={`menu-item-model-${model.id}`}
                      onClick={() => setSelectedModelId(model.id)}
                      className={`px-4 py-2 text-sm cursor-pointer lowercase tracking-wide ${
                        model.id === selectedModelId
                          ? "text-black font-medium"
                          : "text-gray-500"
                      }`}
                    >
                      {model.name.toLowerCase()}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            )
          )}
        </div>
      </div>
    </div>
  );
}
