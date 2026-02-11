import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";

export function useStudentWorkContent(modelId: number) {
  return useQuery({
    queryKey: ["/api/student-work", modelId],
    queryFn: async () => {
      const res = await fetch(`/api/student-work/${modelId}`, { credentials: "include" });
      if (res.status === 404) return null;
      if (!res.ok) throw new Error("Failed to fetch student work content");
      return res.json();
    },
    enabled: !!modelId,
  });
}

export function useUpdateStudentWorkContent() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ modelId, data }: { modelId: number; data: { description?: string; imageUrl?: string } }) => {
      const res = await fetch(`/api/student-work/${modelId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed to update student work content");
      return res.json();
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["/api/student-work", variables.modelId] });
    },
  });
}
