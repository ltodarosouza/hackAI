import { DemoProvider } from "@/lib/demo-store";

export default async function TurmaLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ turma: string }>;
}) {
  const { turma } = await params;

  return <DemoProvider key={turma}>{children}</DemoProvider>;
}
