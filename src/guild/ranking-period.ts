import { portalClient } from "../portal/server";
export type RankingPeriod = { mode: string; start: string; end: string };
export type PeriodScores = {
  scores: Record<string, number>;
  period: RankingPeriod;
  error: string;
};
export async function loadPeriodScores(
  request: Request,
  key: string,
  query: URLSearchParams,
): Promise<PeriodScores> {
  const params = new URLSearchParams({
    key,
    mode: key === "xp" ? (query.get(`${key}_mode`) ?? "week") : "all",
  });
  for (const name of ["start", "end"])
    if (key === "xp" && query.has(`${key}_${name}`))
      params.set(name, query.get(`${key}_${name}`)!);
  const empty = {
    scores: {},
    period: { mode: params.get("mode")!, start: "", end: "" },
  };
  const client = portalClient(request);
  if (!client)
    return { ...empty, error: "Não foi possível carregar este período." };
  try {
    const data = await client.send<{
      scores: Record<string, number>;
      period: RankingPeriod;
    }>(`/rankings?${params}`, { method: "GET" });
    return { ...data, error: "" };
  } catch {
    return {
      ...empty,
      error:
        "Não foi possível carregar este período. Confira as datas e tente novamente.",
    };
  }
}
