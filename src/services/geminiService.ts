function extractErrorMessage(payload: unknown, status: number): string {
  if (status === 504) {
    return 'O servidor demorou mais que o esperado para responder (HTTP 504). Aguarde alguns segundos e clique em gerar novamente.';
  }

  if (payload && typeof payload === 'object') {
    const record = payload as Record<string, unknown>;
    if (typeof record.error === 'string' && record.error.trim() !== '') {
      return record.error;
    }
    if (record.error && typeof record.error === 'object') {
      const errObj = record.error as Record<string, unknown>;
      const detail =
        typeof errObj.message === 'string' && errObj.message.trim() !== ''
          ? errObj.message
          : typeof errObj.code === 'string'
            ? errObj.code
            : JSON.stringify(errObj);
      return `Erro no servidor (HTTP ${status}): ${detail}`;
    }
    if (typeof record.message === 'string' && record.message.trim() !== '') {
      return record.message;
    }
  }
  return `Ocorreu um erro de conexão com a inteligência artificial (HTTP ${status}). Tente novamente.`;
}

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
  let data: unknown = null;
  try {
    data = rawText ? JSON.parse(rawText) : null;
  } catch {
    if (response.status === 504) {
      throw new Error(
        'O servidor demorou mais que o esperado para responder (HTTP 504). Aguarde alguns segundos e clique em gerar novamente.'
      );
    }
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
    throw new Error(extractErrorMessage(data, response.status));
  }

  return data;
}
