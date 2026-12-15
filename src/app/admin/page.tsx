import type { Metadata } from "next";
import { AdminClient } from "@/components/admin/admin-client";

export const metadata: Metadata = { title: "Tableau de bord", robots: { index: false } };

export default function AdminPage() {
  return <AdminClient />;
}
