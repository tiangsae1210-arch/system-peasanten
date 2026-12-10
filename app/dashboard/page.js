import { Suspense } from "react";
import { connection } from "next/server";
import DashboardClient from "./dashboard-client";

async function DashboardContent() {
  await connection();

  return <DashboardClient today={new Date().toISOString()} />;
}

export default function Dashboard() {
  return (
    <Suspense fallback={<main className="min-h-screen bg-[#f2faf7]" />}>
      <DashboardContent />
    </Suspense>
  );
}
