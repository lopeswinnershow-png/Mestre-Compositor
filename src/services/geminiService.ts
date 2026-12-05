export async function generateComposition(input: string, referenceLink?: string) {
  let response: Response;

  try {
    response = await fetch('/api/gemini/compose', {
      method: 'POST',
      credentials: 'same-origin',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        input,
        referenceLink,
      }),
    });
  } catch (networkError: unknown) {
    const details = networkError instanceof Error ? networkError.message : String(networkError);
    throw new Error(`Ocorreu um erro de conexão com o servidor. Tente novamente. Detalhes: ${details}`);
  }

  const rawText = await response.text();
  let data: any = null;
  try {
    data = rawText ? JSON.parse(rawText) : null;
  } catch {
    if (response.status === 403) {
      throw new Error(
        'Acesso bloqueado pelo servidor (HTTP 403). Recarregue a página e verifique se a sua chave da API Gemini está ativa em Settings > Secrets.'
      );
    }
    if (!response.ok) {
      throw new Error(
        `Ocorreu um erro de conexão com o servidor (HTTP ${response.status}). Tente novamente.`
      );
    }
    throw new Error('Erro ao interpretar a resposta do servidor. Tente novamente.');
  }

  if (!response.ok) {
    throw new Error(
      data?.error ||
        `Ocorreu um erro de conexão com a inteligência artificial (HTTP ${response.status}). Tente novamente.`
    );
  }

  return data;
}
