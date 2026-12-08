import type { Metadata } from "next";
import { ReviewClient } from "@/components/review/review-client";

export const metadata: Metadata = { robots: { index: false } };

export default function ReviewPage() {
  return <ReviewClient />;
}
