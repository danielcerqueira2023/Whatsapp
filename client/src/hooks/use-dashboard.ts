import { useQuery } from "@tanstack/react-query";
import { api } from "@shared/routes";

export function useDashboardStats() {
  return useQuery({
    queryKey: [api.dashboard.stats.path],
    queryFn: async () => {
      const res = await fetch(api.dashboard.stats.path);
      if (!res.ok) throw new Error("Failed to fetch stats");
      return api.dashboard.stats.responses[200].parse(await res.json());
    },
    refetchInterval: 10000,
  });
}

export function useCustomerSegments() {
  return useQuery({
    queryKey: [api.dashboard.customerSegments.path],
    queryFn: async () => {
      const res = await fetch(api.dashboard.customerSegments.path);
      if (!res.ok) throw new Error("Failed to fetch customer segments");
      return res.json();
    },
    refetchInterval: 30000,
  });
}
