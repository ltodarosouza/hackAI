import { Guard } from "@/components/guard";
import { MobileBar, Sidebar } from "@/components/sidebar";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <Guard>
      <div className="flex min-h-screen">
        <Sidebar />
        <main className="min-w-0 flex-1">
          <MobileBar />
          {children}
        </main>
      </div>
    </Guard>
  );
}
