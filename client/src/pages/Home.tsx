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

      {/* Bottom Right Controls */}
      <div className="absolute bottom-0 right-0 p-6 md:p-10 z-50 pointer-events-none w-full flex justify-end">
        <div className="pointer-events-auto flex items-center gap-4">
           {isLoading ? (
             <div className="flex items-center gap-2 text-sm font-medium text-gray-400">
               <Loader2 className="h-4 w-4 animate-spin" />
               Loading Assets...
             </div>
           ) : (
             models && models.length > 0 && (
              <div className="flex flex-col items-end gap-2">
                 <span className="text-[10px] uppercase tracking-widest text-gray-400 font-bold mb-1">
                   Selected Model
                 </span>
                 <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button className="flex items-center gap-3 px-6 py-3 bg-white border border-gray-200 shadow-sm hover:border-black transition-colors min-w-[240px] justify-between group">
                      <span className="font-bold text-sm truncate max-w-[180px]">
                        {selectedModel?.name || "Select a Model"}
                      </span>
                      <ChevronDown className="h-4 w-4 text-gray-400 group-hover:text-black transition-colors" />
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-[240px] p-0 bg-white border-gray-200 shadow-xl rounded-none">
                    {models.map((model) => (
                      <DropdownMenuItem 
                        key={model.id}
                        onClick={() => setSelectedModelId(model.id)}
                        className="px-6 py-3 text-sm font-medium cursor-pointer hover:bg-gray-50 rounded-none focus:bg-black focus:text-white"
                      >
                        {model.name}
                      </DropdownMenuItem>
                    ))}
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
             )
           )}
           
           {!isLoading && (!models || models.length === 0) && (
              <div className="bg-gray-50 px-4 py-2 text-sm text-gray-500 border">
                No models available. Login to upload.
              </div>
           )}
        </div>
      </div>
      
      {/* Decorative footer text */}
      <div className="absolute bottom-6 left-6 md:bottom-10 md:left-10 z-10 pointer-events-none opacity-20">
        <p className="text-[10px] uppercase tracking-[0.2em] font-bold">
          Interactive Archive v1.0
        </p>
      </div>
    </div>
  );
}
