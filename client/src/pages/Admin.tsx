import { useState } from "react";
import { Link, useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { useModels, useCreateModel, useDeleteModel, useUpdateModel } from "@/hooks/use-models";
import { useUpload } from "@/hooks/use-upload";
import { useToast } from "@/hooks/use-toast";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import {
  Loader2,
  Trash2,
  Upload,
  FileBox,
  LogOut,
  ArrowLeft,
  Plus,
  Users,
  Shield,
  X,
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export default function Admin() {
  const { user, isLoading: authLoading, logout } = useAuth();
  const [, setLocation] = useLocation();
  const { toast } = useToast();

  const { data: models, isLoading: modelsLoading } = useModels();
  const createModel = useCreateModel();
  const deleteModel = useDeleteModel();
  const updateModel = useUpdateModel();
  const { uploadFile, isUploading } = useUpload();

  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("standard");
  const [file, setFile] = useState<File | null>(null);
  const [whitelistEmail, setWhitelistEmail] = useState("");

  const { data: appUsers, isLoading: usersLoading } = useQuery<any[]>({
    queryKey: ["/api/users"],
    enabled: !!user,
  });

  const { data: allowedUsers, isLoading: allowedLoading } = useQuery<any[]>({
    queryKey: ["/api/allowed-users"],
    enabled: !!user,
  });

  const addAllowedUser = useMutation({
    mutationFn: async (email: string) => {
      await apiRequest("POST", "/api/allowed-users", { email });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/allowed-users"] });
      setWhitelistEmail("");
      toast({ title: "Added", description: "Email added to whitelist." });
    },
    onError: (err: any) => {
      toast({
        title: "Error",
        description: err?.message || "Failed to add email.",
        variant: "destructive",
      });
    },
  });

  const removeAllowedUser = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest("DELETE", `/api/allowed-users/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/allowed-users"] });
      toast({ title: "Removed", description: "Email removed from whitelist." });
    },
  });

  const deleteUserMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/users/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/users"] });
      toast({ title: "Deleted", description: "User removed." });
    },
    onError: (err: any) => {
      toast({
        title: "Error",
        description: err?.message || "Failed to delete user.",
        variant: "destructive",
      });
    },
  });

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
      const uploadRes = await uploadFile(file);
      if (!uploadRes) throw new Error("Upload failed");

      const publicUrl = uploadRes.objectPath;

      await createModel.mutateAsync({
        name,
        description,
        url: publicUrl,
        category,
      });

      toast({ title: "Success", description: "Model uploaded successfully." });
      setIsDialogOpen(false);
      setName("");
      setDescription("");
      setCategory("standard");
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
    } catch {
      toast({
        title: "Error",
        description: "Failed to delete model.",
        variant: "destructive",
      });
    }
  };

  const handleCategoryChange = async (id: number, newCategory: string) => {
    try {
      await updateModel.mutateAsync({ id, data: { category: newCategory } });
      toast({ title: "Updated", description: "Model category changed." });
    } catch {
      toast({
        title: "Error",
        description: "Failed to update category.",
        variant: "destructive",
      });
    }
  };

  const handleDeleteUser = async (id: string) => {
    if (!confirm("Are you sure you want to remove this user?")) return;
    deleteUserMutation.mutate(id);
  };

  const handleAddWhitelist = (e: React.FormEvent) => {
    e.preventDefault();
    if (!whitelistEmail.trim()) return;
    addAllowedUser.mutate(whitelistEmail.trim());
  };

  return (
    <div className="min-h-screen bg-white">
      <header className="border-b border-gray-100 px-6 py-4 flex items-center justify-between flex-wrap gap-2 sticky top-0 bg-white/80 backdrop-blur-sm z-10">
        <div className="flex items-center gap-4">
          <Link href="/">
            <a className="p-2 hover:bg-gray-100 rounded-full transition-colors" data-testid="link-back-home">
              <ArrowLeft className="w-5 h-5" />
            </a>
          </Link>
          <h1 className="text-xl font-bold tracking-tight">Admin Dashboard</h1>
        </div>
        <div className="flex items-center gap-4 flex-wrap">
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
            data-testid="button-logout"
          >
            <LogOut className="w-4 h-4 mr-2 inline-block" />
            Logout
          </MinimalButton>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-6 py-10 space-y-16">
        <section>
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-10 gap-4">
            <div>
              <h2 className="text-3xl font-bold mb-2">3D Model Archive</h2>
              <p className="text-gray-500">
                Manage the collection of student work.
              </p>
            </div>

            <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
              <DialogTrigger asChild>
                <MinimalButton data-testid="button-open-upload">
                  <Plus className="w-4 h-4 mr-2 inline-block" />
                  Upload New Model
                </MinimalButton>
              </DialogTrigger>
              <DialogContent className="sm:max-w-[500px] bg-white rounded-none border-black shadow-2xl p-0 overflow-hidden">
                <DialogHeader className="p-6 pb-2">
                  <DialogTitle className="text-2xl font-bold font-display">
                    Upload Model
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
                      placeholder="e.g. Greenway Pavilion"
                      className="border-gray-200 focus:border-black rounded-none h-12"
                      data-testid="input-model-name"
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
                      placeholder="Details about the model..."
                      className="border-gray-200 focus:border-black rounded-none min-h-[100px] resize-none"
                      data-testid="input-model-description"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label className="uppercase text-xs font-bold tracking-wider text-gray-500">
                      Category
                    </Label>
                    <Select value={category} onValueChange={setCategory}>
                      <SelectTrigger className="border-gray-200 rounded-none h-12" data-testid="select-category">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent className="bg-white border border-gray-200">
                        <SelectItem value="standard">Standard</SelectItem>
                        <SelectItem value="default_model">Default Model</SelectItem>
                        <SelectItem value="display_within_site">Display Within Site</SelectItem>
                        <SelectItem value="site">Site Selection</SelectItem>
                      </SelectContent>
                    </Select>
                    <p className="text-xs text-gray-400 mt-1">
                      {category === "default_model" && "This model will be shown first when anyone enters the site."}
                      {category === "site" && "This model will be used as the site/context model."}
                      {category === "display_within_site" && "This model will be displayed together with the Site model."}
                      {category === "standard" && "Standard model without special behavior."}
                    </p>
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
                        data-testid="input-model-file"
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
                      data-testid="button-submit-upload"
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
              {models?.map((model: any) => (
                <div
                  key={model.id}
                  className="group relative bg-white border border-gray-100 hover:border-black hover:shadow-xl transition-all duration-300 flex flex-col"
                  data-testid={`card-model-${model.id}`}
                >
                  <div className="h-[160px] bg-gray-50 relative flex items-center justify-center">
                    <div className="absolute inset-0 bg-[radial-gradient(#e5e7eb_1px,transparent_1px)] [background-size:16px_16px] opacity-50" />
                    <FileBox className="w-10 h-10 text-gray-300 group-hover:scale-110 transition-transform duration-500" />
                    <div className="absolute top-3 right-3 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button
                        onClick={() => handleDelete(model.id)}
                        className="bg-white p-2 text-red-500 hover:bg-red-50 hover:text-red-600 shadow-sm border border-gray-200 rounded-full"
                        title="Delete Model"
                        data-testid={`button-delete-model-${model.id}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                  <div className="p-5 flex-1 flex flex-col">
                    <h3
                      className="text-base font-bold mb-1 truncate"
                      title={model.name}
                    >
                      {model.name}
                    </h3>
                    <p className="text-xs text-gray-500 line-clamp-2 mb-3 flex-1">
                      {model.description || "No description provided."}
                    </p>
                    <div className="space-y-2">
                      <Select
                        value={model.category || "standard"}
                        onValueChange={(val) => handleCategoryChange(model.id, val)}
                      >
                        <SelectTrigger className="h-8 text-xs border-gray-200 rounded-none" data-testid={`select-category-${model.id}`}>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent className="bg-white border border-gray-200">
                          <SelectItem value="standard">Standard</SelectItem>
                          <SelectItem value="default_model">Default Model</SelectItem>
                          <SelectItem value="display_within_site">Display Within Site</SelectItem>
                          <SelectItem value="site">Site Selection</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section>
          <div className="mb-6">
            <div className="flex items-center gap-3 mb-2">
              <Shield className="w-6 h-6 text-gray-700" />
              <h2 className="text-3xl font-bold">Login Whitelist</h2>
            </div>
            <p className="text-gray-500">
              Only these email addresses can log in. If the list is empty, anyone can log in.
            </p>
          </div>

          <form onSubmit={handleAddWhitelist} className="flex gap-3 mb-6 flex-wrap">
            <Input
              value={whitelistEmail}
              onChange={(e) => setWhitelistEmail(e.target.value)}
              placeholder="email@example.com"
              type="email"
              className="border-gray-200 focus:border-black rounded-none h-10 max-w-sm flex-1"
              data-testid="input-whitelist-email"
            />
            <MinimalButton
              type="submit"
              disabled={addAllowedUser.isPending || !whitelistEmail.trim()}
              data-testid="button-add-whitelist"
            >
              {addAllowedUser.isPending ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <>
                  <Plus className="w-4 h-4 mr-1 inline-block" />
                  Add
                </>
              )}
            </MinimalButton>
          </form>

          {allowedLoading ? (
            <div className="space-y-2">
              {[1, 2].map((i) => (
                <div key={i} className="h-12 bg-gray-50 animate-pulse border border-gray-100" />
              ))}
            </div>
          ) : !allowedUsers?.length ? (
            <div className="text-center py-10 bg-gray-50 border border-dashed border-gray-200">
              <Shield className="w-8 h-8 text-gray-300 mx-auto mb-3" />
              <p className="text-sm text-gray-500">No whitelist set. Anyone can log in.</p>
            </div>
          ) : (
            <div className="space-y-2">
              {allowedUsers.map((au: any) => (
                <div
                  key={au.id}
                  className="flex items-center justify-between border border-gray-100 px-4 py-3 group hover:border-gray-300 transition-colors"
                  data-testid={`whitelist-entry-${au.id}`}
                >
                  <span className="text-sm font-medium" data-testid={`text-whitelist-email-${au.id}`}>{au.email}</span>
                  <button
                    onClick={() => removeAllowedUser.mutate(au.id)}
                    className="text-gray-300 hover:text-red-500 transition-colors"
                    title="Remove from whitelist"
                    data-testid={`button-remove-whitelist-${au.id}`}
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        <section>
          <div className="mb-6">
            <div className="flex items-center gap-3 mb-2">
              <Users className="w-6 h-6 text-gray-700" />
              <h2 className="text-3xl font-bold">Users</h2>
            </div>
            <p className="text-gray-500">
              Users who have logged into the app.
            </p>
          </div>

          {usersLoading ? (
            <div className="space-y-2">
              {[1, 2].map((i) => (
                <div key={i} className="h-14 bg-gray-50 animate-pulse border border-gray-100" />
              ))}
            </div>
          ) : !appUsers?.length ? (
            <div className="text-center py-10 bg-gray-50 border border-dashed border-gray-200">
              <Users className="w-8 h-8 text-gray-300 mx-auto mb-3" />
              <p className="text-sm text-gray-500">No users found.</p>
            </div>
          ) : (
            <div className="space-y-2">
              {appUsers.map((u: any) => (
                <div
                  key={u.id}
                  className="flex items-center justify-between border border-gray-100 px-4 py-3 group hover:border-gray-300 transition-colors"
                  data-testid={`user-entry-${u.id}`}
                >
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate" data-testid={`text-user-name-${u.id}`}>
                      {u.firstName} {u.lastName}
                      {u.id === (user as any).id && (
                        <span className="ml-2 text-xs text-gray-400">(you)</span>
                      )}
                    </p>
                    <p className="text-xs text-gray-500 truncate" data-testid={`text-user-email-${u.id}`}>{u.email || "No email"}</p>
                  </div>
                  {u.id !== (user as any).id && (
                    <button
                      onClick={() => handleDeleteUser(u.id)}
                      className="text-gray-300 hover:text-red-500 transition-colors ml-4"
                      title="Remove user"
                      data-testid={`button-delete-user-${u.id}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
