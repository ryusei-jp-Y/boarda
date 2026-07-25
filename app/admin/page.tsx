import type { Metadata } from "next";
import AdminPage from "@/components/admin/AdminPage";

export const metadata: Metadata = {
  title: "管理者モード | Boarda",
  robots: { index: false, follow: false },
};

export default function Page() {
  return <AdminPage />;
}
