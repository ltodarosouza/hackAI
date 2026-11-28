export type DegrauId = "fracoes" | "sinais" | "distrib" | "equacoes" | "funcoes";

export type Caixa = [number, number, number, number];

export type CorrecaoProva = {
  id: string;
  aluno: string;
  imagem: { arquivo: string; largura: number; altura: number };
  leitura: {
    aluno: string | null;
    questoes: {
      n: number;
      enunciado: string;
      linhas: { i: number; texto: string; caixa: Caixa; confianca: number }[];
    }[];
    modelo: string;
  };
  conferencias: {
    n: number;
    status: "certa" | "erro" | "indeterminado";
    erroLinha: number | null;
    motivo: string;
  }[];
  diagnosticos: {
    n: number;
    resultado: "certa" | "errada";
    erroLinha: number | null;
    trecho: string | null;
    escreveu: string | null;
    certo: string | null;
    tipo: string | null;
    bilhete: string | null;
    explicacao: string;
    degrau: DegrauId | null;
    confianca: number;
  }[];
  degrau: DegrauId | null;
  resumo: string;
  roteiro: unknown[];
};

/** Reduz fotos grandes antes do envio para caber no limite de requisição. */
export async function reduzirFoto(foto: Blob): Promise<Blob> {
  try {
    const bitmap = await createImageBitmap(foto);
    try {
      const escala = Math.min(1, 2000 / Math.max(bitmap.width, bitmap.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(bitmap.width * escala));
      canvas.height = Math.max(1, Math.round(bitmap.height * escala));
      const contexto = canvas.getContext("2d");
      if (!contexto) return foto;
      contexto.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      const reduzida = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.85));
      return reduzida ?? foto;
    } finally {
      bitmap.close();
    }
  } catch {
    return foto;
  }
}

export async function enviarProva(foto: Blob, aluno?: string): Promise<CorrecaoProva> {
  foto = await reduzirFoto(foto);
  const form = new FormData();
  if (typeof File !== "undefined" && foto instanceof File) {
    form.append("foto", foto);
  } else {
    form.append("foto", foto, "prova.jpg");
  }
  if (aluno?.trim()) form.append("aluno", aluno);

  let res: Response;
  try {
    res = await fetch("/api/provas", { method: "POST", body: form });
  } catch {
    throw new Error("Não consegui falar com o servidor do Degrau. Ele está rodando?");
  }

  let json: Record<string, unknown> = {};
  try {
    json = await res.json();
  } catch {
    // Respostas sem JSON usam a mensagem padrão abaixo.
  }
  if (!res.ok) {
    throw new Error((typeof json.erro === "string" && json.erro) || `A correção falhou (erro ${res.status}).`);
  }
  return json as CorrecaoProva;
}

export const urlResultado = (arquivo: string) => "/resultados/" + encodeURIComponent(arquivo);
