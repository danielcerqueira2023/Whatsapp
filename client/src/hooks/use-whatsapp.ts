import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@shared/routes";

function getAuthHeaders(): Record<string, string> {
  const token = localStorage.getItem("wa_saas_token");
  if (token) {
    return { Authorization: `Bearer ${token}` };
  }
  return {};
}

export function useWhatsAppStatus() {
  return useQuery({
    queryKey: [api.whatsapp.status.path],
    queryFn: async () => {
      const res = await fetch(api.whatsapp.status.path, {
        headers: getAuthHeaders(),
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed to fetch status");
      return api.whatsapp.status.responses[200].parse(await res.json());
    },
    refetchInterval: 5000, // Poll every 5s
  });
}

export function useWhatsAppConnect() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const res = await fetch(api.whatsapp.connect.path, {
        method: api.whatsapp.connect.method,
        headers: getAuthHeaders(),
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed to initiate connection");
      return api.whatsapp.connect.responses[200].parse(await res.json());
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.whatsapp.status.path] });
    },
  });
}

export function useWhatsAppDisconnect() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const res = await fetch(api.whatsapp.disconnect.path, {
        method: api.whatsapp.disconnect.method,
        headers: getAuthHeaders(),
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed to disconnect");
      return api.whatsapp.disconnect.responses[200].parse(await res.json());
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.whatsapp.status.path] });
    },
  });
}
