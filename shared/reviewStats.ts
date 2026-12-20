export type ReviewDistributionItem = { stars: number; count: number };
export type ReviewForDistribution = { rating: number; source: "site" | "google" };

export function mergeSiteReviewsIntoDistribution(
  base: ReviewDistributionItem[],
  reviews: ReviewForDistribution[],
): ReviewDistributionItem[] {
  return base.map(item => ({
    stars: item.stars,
    count: item.count + reviews.filter(review => review.source === "site" && review.rating === item.stars).length,
  }));
}
