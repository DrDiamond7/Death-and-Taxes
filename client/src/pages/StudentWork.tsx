import { useState, useEffect } from "react";
import { useParams } from "wouter";
import { Header } from "@/components/Header";
import { useModel, useModels } from "@/hooks/use-models";
import { useStudentWorkContent, useUpdateStudentWorkContent } from "@/hooks/use-student-work";
import { useAuth } from "@/hooks/use-auth";
import { useUpload } from "@/hooks/use-upload";
import { useToast } from "@/hooks/use-toast";
import { Loader2, Pencil, Check, X, Upload } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

export default function StudentWork() {
  const params = useParams<{ modelId: string }>();
  const modelId = Number(params.modelId);
  const { data: model, isLoading: modelLoading } = useModel(modelId);
  const { data: content, isLoading: contentLoading } = useStudentWorkContent(modelId);
  const updateContent = useUpdateStudentWorkContent();
  const { user } = useAuth();
  const { uploadFile, isUploading } = useUpload();
  const { toast } = useToast();

  const [editing, setEditing] = useState(false);
  const [editDescription, setEditDescription] = useState("");
  const [editImageUrl, setEditImageUrl] = useState("");

  useEffect(() => {
    if (content) {
      setEditDescription(content.description || "");
      setEditImageUrl(content.imageUrl || "");
    }
  }, [content]);

  const handleSave = async () => {
    try {
      await updateContent.mutateAsync({
        modelId,
        data: {
          description: editDescription,
          imageUrl: editImageUrl,
        },
      });
      setEditing(false);
      toast({ title: "Saved", description: "Student work content updated." });
    } catch {
      toast({ title: "Error", description: "Failed to save.", variant: "destructive" });
    }
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const result = await uploadFile(file);
      if (result) {
        setEditImageUrl(result.objectPath);
      }
    } catch {
      toast({ title: "Error", description: "Failed to upload image.", variant: "destructive" });
    }
  };

  if (modelLoading || contentLoading) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <Loader2 className="w-6 h-6 animate-spin text-gray-300" />
      </div>
    );
  }

  const imageUrl = editImageUrl || content?.imageUrl;
  const resolvedImage = imageUrl
    ? imageUrl.startsWith("http")
      ? imageUrl
      : `/objects/${imageUrl}`
    : null;

  const description = editing ? editDescription : (content?.description || "No description available for this student work yet.");

  return (
    <div className="min-h-screen bg-white">
      <div className="relative p-6 md:p-10 flex justify-between items-start z-50 select-none">
        <Header selectedModelId={modelId} selectedModelName={model?.name || null} />
      </div>

      <main className="max-w-6xl mx-auto px-6 md:px-10 pt-24 pb-16">
        <div className="flex flex-col md:flex-row gap-10 md:gap-16">
          <div className="md:w-1/2">
            <div className="aspect-[4/3] bg-gray-100 border border-gray-100 flex items-center justify-center overflow-hidden relative">
              {resolvedImage ? (
                <img
                  src={resolvedImage}
                  alt={model?.name || "Student work"}
                  className="w-full h-full object-cover"
                  data-testid="img-student-work"
                />
              ) : (
                <p className="text-gray-300 text-sm uppercase tracking-widest">No image</p>
              )}
              {editing && (
                <label className="absolute inset-0 flex items-center justify-center bg-black/30 cursor-pointer hover:bg-black/40 transition-colors">
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handleImageUpload}
                    data-testid="input-upload-image"
                  />
                  {isUploading ? (
                    <Loader2 className="w-6 h-6 text-white animate-spin" />
                  ) : (
                    <Upload className="w-6 h-6 text-white" />
                  )}
                </label>
              )}
            </div>
          </div>
          <div className="md:w-1/2 flex flex-col justify-center">
            <div className="flex items-center gap-3 mb-6">
              <h2
                className="text-2xl md:text-3xl font-bold tracking-tight"
                data-testid="text-student-work-title"
              >
                {model?.name?.toLowerCase() || "student work"}
              </h2>
              {user && !editing && (
                <button
                  onClick={() => setEditing(true)}
                  className="p-1.5 text-gray-400 hover:text-black transition-colors"
                  data-testid="button-edit-content"
                >
                  <Pencil className="w-4 h-4" />
                </button>
              )}
            </div>
            {editing ? (
              <div className="space-y-4">
                <Textarea
                  value={editDescription}
                  onChange={(e) => setEditDescription(e.target.value)}
                  placeholder="Describe this student work..."
                  className="min-h-[200px] text-sm border-gray-200 resize-none"
                  data-testid="input-edit-description"
                />
                <div className="flex gap-2">
                  <button
                    onClick={handleSave}
                    disabled={updateContent.isPending}
                    className="flex items-center gap-1.5 px-4 py-2 text-sm bg-black text-white hover:bg-black/80 transition-colors"
                    data-testid="button-save-content"
                  >
                    {updateContent.isPending ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : (
                      <Check className="w-3 h-3" />
                    )}
                    save
                  </button>
                  <button
                    onClick={() => {
                      setEditing(false);
                      setEditDescription(content?.description || "");
                      setEditImageUrl(content?.imageUrl || "");
                    }}
                    className="flex items-center gap-1.5 px-4 py-2 text-sm text-gray-500 hover:text-black transition-colors"
                    data-testid="button-cancel-edit"
                  >
                    <X className="w-3 h-3" />
                    cancel
                  </button>
                </div>
              </div>
            ) : (
              <div
                className="text-gray-600 text-sm leading-relaxed whitespace-pre-wrap"
                data-testid="text-student-work-description"
              >
                {description}
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
