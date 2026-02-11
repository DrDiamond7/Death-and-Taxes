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
import { MinimalButton } from "@/components/MinimalButton";

export default function Home() {
  const { data: models, isLoading } = useModels();
  const [selectedModelId, setSelectedModelId] = useState<number | null>(null);

  // Set default model once loaded
  useEffect(() => {
    if (models && models.length > 0 && selectedModelId === null) {
      setSelectedModelId(models[0].id);
    }
  }, [models, selectedModelId]);

  const selectedModel = models?.find(m => m.id === selectedModelId);

  return (
    <div className="w-full h-screen relative bg-white overflow-hidden flex flex-col">
      <Header />

      {/* Main 3D Viewer Area - Takes up full space */}
      <div className="absolute inset-0 z-0">
        <ThreeViewer modelUrl={selectedModel?.url || null} />
      </div>

      {/* Bottom Left Controls */}
      <div className="absolute bottom-10 left-10 z-50 flex items-end gap-6 pointer-events-none">
        <div className="pointer-events-auto">
          {isLoading ? (
            <div className="flex items-center gap-2 text-[10px] uppercase tracking-widest text-gray-400 font-bold">
              <Loader2 className="h-3 w-3 animate-spin" />
              Loading...
            </div>
          ) : (
            models && models.length > 0 && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button className="flex items-center gap-2 text-[10px] uppercase tracking-[0.2em] font-bold text-gray-500 hover:text-black transition-colors">
                    {selectedModel?.name || "Student Work"}
                    <ChevronDown className="h-3 w-3 opacity-50" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start" className="min-w-[160px] p-0 bg-white/90 backdrop-blur-sm border-none shadow-sm rounded-none">
                  {models.map((model) => (
                    <DropdownMenuItem 
                      key={model.id}
                      onClick={() => setSelectedModelId(model.id)}
                      className="px-4 py-2 text-[10px] uppercase tracking-widest cursor-pointer hover:bg-black hover:text-white rounded-none focus:bg-black focus:text-white"
                    >
                      {model.name}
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
