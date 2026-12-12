import data from "./recipes.json";

export type Video = { platform: string; handle: string; name: string; avatar: string | null; thumb: string | null; publishedAt: string; views: number | null; likes: number | null; url: string };
export type Recipe = {
  slug: string; title: string; meal: string; mins: number; serves: number; tags: string[]; kcal?: number; protein?: number;
  ingredients: { qty: string; item: string; aisle: string }[]; steps: string[];
  source: Video & { comments: number | null; followers: number | null; verified: boolean | null; duration: number | null };
  proof: { query: string; videos: number; totalViews: number; avgViews: number; avgEngagement: number | null };
  alsoMadeBy: Video[];
  caption?: string;
};
export const RECIPES = data.recipes as Recipe[];
export const bySlug = (s: string) => RECIPES.find((r) => r.slug === s)!;

export const fmt = (n: number | null | undefined) => {
  if (n == null) return "–";
  if (n >= 1e9) return (n / 1e9).toFixed(1).replace(/\.0$/, "") + "B";
  if (n >= 1e6) return (n / 1e6).toFixed(1).replace(/\.0$/, "") + "M";
  if (n >= 1e3) return (n / 1e3).toFixed(1).replace(/\.0$/, "") + "K";
  return String(n);
};
export const fmtDate = (iso: string) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
export const platformName = (p: string) => ({ tiktok: "TikTok", instagram: "Instagram", youtube: "YouTube" } as Record<string, string>)[p] ?? p;
export const platformColor = (p: string) => ({ tiktok: "bg-black text-white", instagram: "bg-gradient-to-tr from-[#F58529] via-[#DD2A7B] to-[#8134AF] text-white", youtube: "bg-[#FF0000] text-white" } as Record<string, string>)[p] ?? "bg-ink text-white";

export function proofTier(videos: number) {
  if (videos >= 3000) return { label: "Internet-proven", tone: "bg-basil text-white", blurb: "Thousands of creators made this. It works." };
  if (videos >= 500) return { label: "Crowd-proven", tone: "bg-basil/90 text-white", blurb: "Hundreds of creators made it and posted the result." };
  if (videos >= 100) return { label: "Proven", tone: "bg-butter text-ink", blurb: "A solid track record across creators." };
  return { label: "Rising", tone: "bg-white text-ink border border-line", blurb: "Early trend. Be one of the first to cook it." };
}
