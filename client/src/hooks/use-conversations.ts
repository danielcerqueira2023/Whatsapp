import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, buildUrl } from "@shared/routes";
import { z } from "zod";

export function useConversations() {
  return useQuery({
    queryKey: [api.conversations.list.path],
    queryFn: async () => {
      const res = await fetch(api.conversations.list.path);
      if (!res.ok) throw new Error("Failed to fetch conversations");
      return api.conversations.list.responses[200].parse(await res.json());
    },
    refetchInterval: 5000,
  });
}

export function useConversation(id: number) {
  return useQuery({
    queryKey: [api.conversations.get.path, id],
    queryFn: async () => {
      const url = buildUrl(api.conversations.get.path, { id });
      const res = await fetch(url);
      if (!res.ok) throw new Error("Failed to fetch conversation");
      return api.conversations.get.responses[200].parse(await res.json());
    },
    enabled: !!id,
    refetchInterval: 3000,
  });
}

export function useMessages(conversationId: number) {
  return useQuery({
    queryKey: [api.conversations.messages.path, conversationId],
    queryFn: async () => {
      const url = buildUrl(api.conversations.messages.path, { id: conversationId });
      const res = await fetch(url);
      if (!res.ok) throw new Error("Failed to fetch messages");
      return api.conversations.messages.responses[200].parse(await res.json());
    },
    enabled: !!conversationId,
    refetchInterval: 3000, // Simulate real-time
  });
}

export function useSendMessage(conversationId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (data: z.infer<typeof api.conversations.sendMessage.input>) => {
      const url = buildUrl(api.conversations.sendMessage.path, { id: conversationId });
      const res = await fetch(url, {
        method: api.conversations.sendMessage.method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error("Failed to send message");
      return api.conversations.sendMessage.responses[201].parse(await res.json());
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: [api.conversations.messages.path, conversationId],
      });
      queryClient.invalidateQueries({
        queryKey: [api.conversations.list.path],
      });
    },
  });
}

export function usePauseAi(conversationId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (data: z.infer<typeof api.conversations.pauseAi.input>) => {
      const url = buildUrl(api.conversations.pauseAi.path, { id: conversationId });
      const res = await fetch(url, {
        method: api.conversations.pauseAi.method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error("Failed to pause AI");
      return res.json();
    },
    onSuccess: (newData) => {
      queryClient.setQueryData([api.conversations.get.path, conversationId], (oldData: any) => {
        if (!oldData) return oldData;
        return { ...oldData, ...newData };
      });
      queryClient.invalidateQueries({ queryKey: [api.conversations.list.path] });
    },
  });
}

export function useResumeAi(conversationId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const url = buildUrl(api.conversations.resumeAi.path, { id: conversationId });
      const res = await fetch(url, {
        method: api.conversations.resumeAi.method,
      });
      if (!res.ok) throw new Error("Failed to resume AI");
      return res.json();
    },
    onSuccess: (newData) => {
      queryClient.setQueryData([api.conversations.get.path, conversationId], (oldData: any) => {
        if (!oldData) return oldData;
        return { ...oldData, ...newData };
      });
      queryClient.invalidateQueries({ queryKey: [api.conversations.list.path] });
    },
  });
}

export function useMarkAsRead(conversationId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const url = buildUrl(api.conversations.markAsRead.path, { id: conversationId });
      const res = await fetch(url, {
        method: api.conversations.markAsRead.method,
      });
      if (!res.ok) throw new Error("Failed to mark as read");
      return api.conversations.markAsRead.responses[200].parse(await res.json());
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.conversations.list.path] });
    },
  });
}
