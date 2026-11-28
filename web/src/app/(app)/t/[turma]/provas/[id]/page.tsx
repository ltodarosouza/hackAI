import { redirect } from "next/navigation";

export default async function Page({ params }: { params: Promise<{ turma: string; id: string }> }) {
  const { turma, id } = await params;
  redirect(`/t/${turma}/provas/${id}/captura`);
}
