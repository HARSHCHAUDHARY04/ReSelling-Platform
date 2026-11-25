import { useQuery } from "@tanstack/react-query";

import { api } from "./api";

export const useMeta = () => useQuery({ queryKey: ["meta"], queryFn: api.meta, staleTime: Infinity });
export const useStats = () => useQuery({ queryKey: ["stats"], queryFn: api.stats });
