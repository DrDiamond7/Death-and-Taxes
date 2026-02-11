import { useState } from "react";
import { Link, useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { useModels, useCreateModel, useDeleteModel } from "@/hooks/use-models";
import { useUpload } from "@/hooks/use-upload";
import { useToast } from "@/hooks/use-toast";
import {
  Loader2,
  Trash2,
  Upload,
  FileBox,
  LogOut,
  ArrowLeft,
  Plus,
} from "lucide-react";
import { MinimalButton } from "@/components/MinimalButton";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export default function Admin() {
  const { user, isLoading: authLoading, logout } = useAuth();
  const [, setLocation] = useLocation();
  const { toast } = useToast();

  // Data hooks
  const { data: models, isLoading: modelsLoading } = useModels();
  const createModel = useCreateModel();
  const deleteModel = useDeleteModel();
  const { uploadFile, isUploading } = useUpload();

  // Form State
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [file, setFile] = useState<File | null>(null);

  // Auth Guard
  if (authLoading)
    return (
      <div className="h-screen w-full flex items-center justify-center">
        <Loader2 className="animate-spin" />
      </div>
    );

  if (!user) {
    setLocation("/");
    return null;
  }

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file || !name) {
      toast({
        title: "Validation Error",
        description: "Name and File are required.",
        variant: "destructive",
      });
      return;
    }

    try {
      // 1. Upload file
      const uploadRes = await uploadFile(file);
      if (!uploadRes) throw new Error("Upload failed");

      // 2. Create model record
      // The blueprint serves objects at /objects/:path
      // We need to construct the URL based on the objectPath returned
      const publicUrl = uploadRes.objectPath;

      await createModel.mutateAsync({
        name,
        description,
        url: publicUrl,
      });

      toast({ title: "Success", description: "Model uploaded successfully." });
      setIsDialogOpen(false);
      // Reset form
      setName("");
      setDescription("");
      setFile(null);
    } catch (error) {
      toast({
        title: "Error",
        description:
          error instanceof Error ? error.message : "Failed to upload model",
        variant: "destructive",
      });
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm("Are you sure you want to delete this model?")) return;
    try {
      await deleteModel.mutateAsync(id);
      toast({ title: "Deleted", description: "Model removed from archive." });
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to delete model.",
        variant: "destructive",
      });
    }
  };

  return (
    <div className="min-h-screen bg-white">
      {/* Admin Header */}
      <header className="border-b border-gray-100 px-6 py-4 flex items-center justify-between sticky top-0 bg-white/80 backdrop-blur-sm z-10">
        <div className="flex items-center gap-4">
          <Link href="/">
            <a className="p-2 hover:bg-gray-100 rounded-full transition-colors">
              <ArrowLeft className="w-5 h-5" />
            </a>
          </Link>
          <h1 className="text-xl font-bold tracking-tight">Admin Dashboard</h1>
        </div>
        <div className="flex items-center gap-4">
          <div className="text-sm text-right hidden md:block">
            <p className="font-bold">
              {user.firstName} {user.lastName}
            </p>
            <p className="text-xs text-gray-500">Administrator</p>
          </div>
          <MinimalButton
            variant="outline"
            onClick={() => logout()}
            className="border-red-200 text-red-500 hover:bg-red-50 hover:text-red-600 hover:border-red-300"
          >
            <LogOut className="w-4 h-4 mr-2 inline-block" />
            Logout
          </MinimalButton>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-6 py-10">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-10 gap-4">
          <div>
            <h2 className="text-3xl font-bold mb-2">3D Model Archive</h2>
            <p className="text-gray-500">
              Manage the collection of digital artifacts.
            </p>
          </div>

          <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
            <DialogTrigger asChild>
              <MinimalButton>
                <Plus className="w-4 h-4 mr-2 inline-block" />
                Upload New Model
              </MinimalButton>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[500px] bg-white rounded-none border-black shadow-2xl p-0 overflow-hidden">
              <DialogHeader className="p-6 pb-2">
                <DialogTitle className="text-2xl font-bold font-display">
                  Upload Artifact
                </DialogTitle>
              </DialogHeader>
              <form onSubmit={handleUpload} className="p-6 space-y-6">
                <div className="space-y-2">
                  <Label
                    htmlFor="name"
                    className="uppercase text-xs font-bold tracking-wider text-gray-500"
                  >
                    Model Name
                  </Label>
                  <Input
                    id="name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Ancient Vase"
                    className="border-gray-200 focus:border-black rounded-none h-12"
                  />
                </div>

                <div className="space-y-2">
                  <Label
                    htmlFor="description"
                    className="uppercase text-xs font-bold tracking-wider text-gray-500"
                  >
                    Description
                  </Label>
                  <Textarea
                    id="description"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Historical context or details..."
                    className="border-gray-200 focus:border-black rounded-none min-h-[100px] resize-none"
                  />
                </div>

                <div className="space-y-2">
                  <Label
                    htmlFor="file"
                    className="uppercase text-xs font-bold tracking-wider text-gray-500"
                  >
                    Model File (GLB/GLTF)
                  </Label>
                  <div className="border-2 border-dashed border-gray-200 hover:border-black transition-colors p-8 text-center cursor-pointer relative group bg-gray-50/50">
                    <Input
                      id="file"
                      type="file"
                      accept=".glb,.gltf"
                      onChange={(e) => setFile(e.target.files?.[0] || null)}
                      className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                    />
                    <div className="flex flex-col items-center gap-2 group-hover:scale-105 transition-transform">
                      {file ? (
                        <>
                          <FileBox className="w-8 h-8 text-black" />
                          <span className="font-medium text-sm text-black">
                            {file.name}
                          </span>
                          <span className="text-xs text-gray-400">
                            {(file.size / 1024 / 1024).toFixed(2)} MB
                          </span>
                        </>
                      ) : (
                        <>
                          <Upload className="w-8 h-8 text-gray-300 group-hover:text-black transition-colors" />
                          <span className="text-sm text-gray-400 group-hover:text-black transition-colors">
                            Drag & drop or click to browse
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                  <p className="text-xs text-gray-500">
                    Tip: Use Draco-compressed GLB for smaller files and faster loading in the viewer.
                  </p>
                </div>

                <div className="pt-4 flex justify-end gap-3">
                  <MinimalButton
                    type="button"
                    variant="ghost"
                    onClick={() => setIsDialogOpen(false)}
                  >
                    Cancel
                  </MinimalButton>
                  <MinimalButton
                    type="submit"
                    disabled={isUploading || createModel.isPending || !file}
                  >
                    {isUploading || createModel.isPending ? (
                      <>
                        <Loader2 className="w-4 h-4 mr-2 animate-spin inline-block" />
                        Uploading...
                      </>
                    ) : (
                      "Confirm Upload"
                    )}
                  </MinimalButton>
                </div>
              </form>
            </DialogContent>
          </Dialog>
        </div>

        {/* Model Grid */}
        {modelsLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-[200px] bg-gray-50 animate-pulse border border-gray-100"
              />
            ))}
          </div>
        ) : models?.length === 0 ? (
          <div className="text-center py-20 bg-gray-50 border border-dashed border-gray-200">
            <FileBox className="w-12 h-12 text-gray-300 mx-auto mb-4" />
            <h3 className="text-lg font-bold text-gray-900">No Models Found</h3>
            <p className="text-gray-500">
              Upload your first 3D model to get started.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {models?.map((model) => (
              <div
                key={model.id}
                className="group relative bg-white border border-gray-100 hover:border-black hover:shadow-xl transition-all duration-300 flex flex-col overflow-hidden"
              >
                <div className="h-[200px] bg-gray-50 relative overflow-hidden flex items-center justify-center">
                  <div className="absolute inset-0 bg-[radial-gradient(#e5e7eb_1px,transparent_1px)] [background-size:16px_16px] opacity-50" />
                  <FileBox className="w-12 h-12 text-gray-300 group-hover:scale-110 transition-transform duration-500" />
                  <div className="absolute top-4 right-4 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button
                      onClick={() => handleDelete(model.id)}
                      className="bg-white p-2 text-red-500 hover:bg-red-50 hover:text-red-600 shadow-sm border border-gray-200 rounded-full"
                      title="Delete Model"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
                <div className="p-6 flex-1 flex flex-col">
                  <h3
                    className="text-lg font-bold mb-1 truncate"
                    title={model.name}
                  >
                    {model.name}
                  </h3>
                  <p className="text-xs text-gray-500 line-clamp-2 mb-4 flex-1">
                    {model.description || "No description provided."}
                  </p>
                  <div className="pt-4 border-t border-gray-100 flex justify-between items-center text-xs text-gray-400">
                    <span>ID: {model.id}</span>
                    <span>GLB / GLTF</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
