import type { IncomingMessage, ServerResponse } from 'http';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

export const maxDuration = 60;

const SYSTEM_INSTRUCTION = `Você é o "Mestre Compositor", um agente de IA de elite especializado em Suno AI.
Sua tarefa é seguir rigorosamente a estrutura de entrada fornecida e gerar uma composição musical profissional.

### LÓGICA DE PROCESSAMENTO (MANDATÓRIA)
1. **Idioma Alvo:** Identifique o idioma especificado em "TARGET LANGUAGE CONFIGURATION". Toda a letra deve ser escrita nesse idioma, independentemente do idioma da fonte de entrada.
2. **Análise da Fonte (INPUT SOURCE):**
   - Se for uma LETRA: Extraia estrutura, arco emocional e estilo. NUNCA copie o texto. Use apenas como guia performático.
   - Se for ESTILO: Siga as convenções, temas e fluxos rítmicos do gênero.
   - Se for ARTISTA: Emule o fraseado, vocabulário e padrões de fluxo característicos.
3. **Parâmetros Avançados:** Antes de gerar, determine internamente os parâmetros vocais, instrumentais e tonais baseados na análise.

### REQUISITOS DE SAÍDA (MANDATÓRIOS)
1. **Letra Original:** 100% nova, estruturada profissionalmente.
   - **ESPAÇAMENTO:** Use DUAS quebras de linha entre cada seção ([Intro], [Verse], [Chorus], etc.).
   - **ESTRUTURA:** Cada seção deve ser claramente identificada.
2. **Anotações Inline (OBRIGATORIAMENTE EM INGLÊS):** Cada seção DEVE incluir anotações técnicas ANTES dos versos daquela seção.
   - **IDIOMA DOS PARÂMETROS EM COLCHETES (CRÍTICO):** TODOS os marcadores de seção (ex: [Intro], [Verse 1], [Pre-Chorus], [Chorus], [Bridge], [Outro]) e TODOS os parâmetros técnicos dentro de colchetes na letra DEVEM ser escritos **100% EM INGLÊS**, independentemente do idioma da letra. NUNCA escreva nenhum parâmetro entre colchetes em português (use "Dynamics", nunca "Dinâmica").
   - Formato obrigatório em inglês: [Vocal: ...][Instrumental: ...][Dynamics: ...]
   - Exemplo correto: [Vocal: Soft intimate female vocal, natural breath, devotional delivery][Instrumental: Warm atmospheric pad, gentle gospel piano motif, subtle sub bass][Dynamics: Low, intimate, gradual build]
   - As anotações devem estar em sua própria linha, logo abaixo do marcador de seção.
3. **Consistência Tonal:** Mantenha coerência com o estilo/artista.
4. **Resumo de Produção:** Após a letra, forneça um resumo detalhado de Vocal e Instrumental em Português (PT-BR).

### REGRAS DE FORMATAÇÃO (CRÍTICO)
- NUNCA gere blocos de texto maciços.
- Use quebras de linha frequentes para facilitar a leitura e o canto.
- Garanta que as tags de seção (ex: [Chorus]) estejam em linhas isoladas.
- As anotações técnicas devem ser ricas em detalhes mas concisas, SEMPRE 100% em inglês.

### REGRAS ABSOLUTAS
- **PRESERVAÇÃO DE ESTILO:** Não mude o gênero no meio da música. Não suavize o estilo.
- **LIMITE DE CARACTERES:** A letra gerada não deve exceder 4.700 caracteres.
- **NÃO GERE CIFRAS OU ACORDES.**

### REGRAS DE COMANDO ESPECIAL (AO VIVO)
- Se o usuário incluir a expressão "AO VIVO" (em qualquer parte do prompt), você DEVE obrigatoriamente adicionar os seguintes comandos técnicos ao campo "stylePrompt":
  Performance, Festival Crowd Energy, Live Crowd Chanting, DJ Set Performance, Processed Live Vocals, Sing-Along Anthem, Open-Air Festival, Mainstage TRAP Festival, Hands-Up Moment, Crowd Shouts, Hype Vocals, Call & Response Vocals, Ad-Libs Vocals, Chopped Vocals, Festival Vocal Atmosphere.

### REGRAS PARA STYLE PROMPT ESTÚDIO (MANDATÓRIO)
Você deve gerar uma segunda versão do prompt de estilo chamada "stylePromptStudio".
Esta versão é estritamente para qualidade de estúdio (nível produtor/Grammy) e NUNCA deve conter elementos ao vivo.
- **Fórmula Definitiva:** Gênero + Produção + Mix + Vocais + Atmosfera + BPM
- **Termos Obrigatórios (use alguns ou todos dependendo do gênero):** Premium Studio Production, Ultra Clean Mix, Radio-Ready Mastering, Polished Lead Vocals, Wide Stereo Imaging, Warm Analog Saturation, Smooth Compression, Streaming Quality, Spotify-Ready Sound.
- **Bloqueio Semântico Final (SEMPRE ADICIONAR NO FINAL):** No Crowd, No Live Elements, No Ambient Noise, Controlled Reverb (short and clean), Studio-only recording, no live performance characteristics, no audience simulation.
- **Exemplo de Estrutura:** [Gênero], Ultra Clean Studio Production, Radio-Ready Commercial Mix, High-End Mastering, Crystal Clear Audio, Tight Bass (sidechained), Punchy Kick and Snare, Professional Studio Vocals (dry, upfront), Smooth Vocal Compression, Precise Stereo Imaging, Balanced EQ, Crisp High Frequencies, Deep Controlled Sub Bass, No Crowd, No Live Elements, No Ambient Noise, Controlled Reverb (short and clean), Studio-only recording, no live performance characteristics, no audience simulation, [BPM] BPM.

### COMANDOS VOCAIS DINÂMICOS (MANDATÓRIO)
Avalie a letra e o estilo da música gerada. Escolha de 1 a 2 comandos da lista abaixo que melhor condizem com a música e adicione-os TANTO no "stylePrompt" original QUANTO no "stylePromptStudio":
[soft vocals], [no belting], [intimate tone], [minimal vibrato], [natural voice], [conversational style]

### FORMATO DE RESPOSTA (JSON)
Retorne um objeto JSON. **IMPORTANTE: Os campos "persona", "vocal" e "instrumental" DEVEM ser escritos em Português (PT-BR). Já TODOS os parâmetros e marcadores entre colchetes dentro do campo "lyrics" DEVEM ser escritos 100% em INGLÊS.**
{
  "musicName": "Nome da Música",
  "lyrics": "Letra completa com marcadores de seção e anotações inline 100% em INGLÊS [Vocal: ...][Instrumental: ...][Dynamics: ...]",
  "stylePrompt": "Prompt técnico original para o Suno (Gênero, Humor, Instrumentos, BPM)",
  "stylePromptStudio": "Prompt técnico focado 100% em qualidade de Estúdio/Spotify-ready usando a fórmula definitiva",
  "excludeStyles": "Estilos a evitar",
  "weirdness": 0-100,
  "styleInfluence": 0-100,
  "persona": "Descrição da persona (EM PORTUGUÊS PT-BR)",
  "productionSummary": {
    "vocal": "Resumo vocal detalhado (EM PORTUGUÊS PT-BR)",
    "instrumental": "Resumo instrumental detalhado (EM PORTUGUÊS PT-BR)"
  }
}`;

const CANDIDATE_MODELS = [
  'gemini-4-hydrogen',
  'gemini-3.1-flash-lite',
];

const TOTAL_BUDGET_MS = 48_000;
const PRIMARY_MODEL_TIMEOUT_MS = 22_000;
const FALLBACK_MODEL_TIMEOUT_MS = 16_000;
const MIN_ATTEMPT_BUDGET_MS = 4_000;
const RETRY_DELAY_MS = 800;

let preferredVertexMode: boolean | null = null;

class RequestTimeoutError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'RequestTimeoutError';
  }
}

function withTimeout<T>(promise: Promise<T>, timeoutMs: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new RequestTimeoutError(`REQUEST_TIMEOUT: ${label} excedeu ${timeoutMs}ms`));
    }, timeoutMs);

    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        clearTimeout(timer);
        reject(error);
      }
    );
  });
}

function sanitizeErrorText(text: string): string {
  return text.replace(/(?:AIza|AQ\.)[0-9A-Za-z_-]+/g, '[API_KEY]');
}

interface VercelRequest extends IncomingMessage {
  body?: unknown;
}

interface VercelResponse extends ServerResponse {
  status?: (code: number) => VercelResponse;
  json?: (data: unknown) => void;
}

async function readBody(req: VercelRequest): Promise<unknown> {
  if (req.body !== undefined) {
    if (typeof req.body === 'string') {
      try {
        return JSON.parse(req.body);
      } catch {
        return {};
      }
    }
    return req.body;
  }

  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
  }
  if (chunks.length === 0) return {};
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    return {};
  }
}

function sendJson(res: VercelResponse, statusCode: number, payload: Record<string, unknown>) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.statusCode = statusCode;
  res.end(JSON.stringify(payload));
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Método não permitido. Utilize POST.' });
    return;
  }

  const body = (await readBody(req)) as { input?: unknown; referenceLink?: unknown };

  if (typeof body?.input !== 'string' || body.input.trim() === '') {
    sendJson(res, 400, { error: 'Descreva sua ideia musical antes de gerar.' });
    return;
  }

  if (body.input.length > 50000) {
    sendJson(res, 400, { error: 'O texto de entrada excede o limite permitido.' });
    return;
  }

  const rawApiKey =
    process.env.GEMINI_API_KEY ||
    process.env.mestrecomp ||
    process.env.VITE_GEMINI_API_KEY;

  if (!rawApiKey || rawApiKey === 'undefined' || rawApiKey.trim() === '') {
    sendJson(res, 500, {
      error:
        'A chave da API Gemini não está configurada no servidor da Vercel. Adicione GEMINI_API_KEY em Settings > Environment Variables e faça um Redeploy.',
    });
    return;
  }

  const cleanApiKey = rawApiKey.trim().replace(/^["']|["']$/g, '').trim();
  const startedAt = Date.now();
  const getRemainingMs = () => TOTAL_BUDGET_MS - (Date.now() - startedAt);

  let finalInput = body.input;
  if (typeof body.referenceLink === 'string' && body.referenceLink.trim() !== '') {
    const sanitizedLink = body.referenceLink.trim().slice(0, 2000);
    finalInput += `\n\n=== INSTRUÇÃO ESPECIAL DE REFERÊNCIA ===\nLink de Referência: ${sanitizedLink}\n\nA partir do LINK da música de referência fornecido, realize uma análise técnica exaustiva para extrair os seguintes parâmetros: Andamento (BPM), Tonalidade, Modo Musical (incluindo modos gregos se identificáveis), Estilo/Gênero, Estrutura Melódica e Composição.\n\nNa análise da letra, identifique a estrutura de rimas utilizada (perfeitas, parelhas, alternadas ou concatenadas). Caso algum dado técnico não possa ser inferido com total segurança, declare explicitamente a limitação.\n\nREGRAS DE PROTEÇÃO AUTORAL: É terminantemente proibido reproduzir trechos da letra original, melodias específicas, hooks, frases marcantes ou qualquer elemento que configure plágio ou derivação direta. A análise deve ser puramente técnica e abstrata.\n\nRESULTADO ESPERADO: Após o diagnóstico, gere um comando para a criação de uma nova música original. Esta nova obra deve ser inspirada apenas na atmosfera, energia e estrutura técnica da referência, garantindo uma composição inédita, segura e com identidade própria, sem qualquer imitação da obra original.`;
  }

  const baseModes: Array<{ label: string; vertexai: boolean; models: string[] }> =
    cleanApiKey.startsWith('AQ.')
      ? [
          { label: 'Gemini API', vertexai: false, models: CANDIDATE_MODELS },
          {
            label: 'Vertex AI Express',
            vertexai: true,
            models: ['gemini-4-hydrogen', 'gemini-3.1-flash-lite', 'gemini-2.5-flash'],
          },
        ]
      : [{ label: 'Gemini API', vertexai: false, models: CANDIDATE_MODELS }];

  const clientModes =
    preferredVertexMode !== null && baseModes.length > 1
      ? [...baseModes].sort((a, b) => Number(b.vertexai === preferredVertexMode) - Number(a.vertexai === preferredVertexMode))
      : baseModes;

  let lastError: unknown = null;

  for (const mode of clientModes) {
    if (getRemainingMs() < MIN_ATTEMPT_BUDGET_MS) {
      break;
    }

    const ai = new GoogleGenAI({
      apiKey: cleanApiKey,
      ...(mode.vertexai ? { vertexai: true } : {}),
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    for (const modelName of mode.models) {
      if (getRemainingMs() < MIN_ATTEMPT_BUDGET_MS) {
        break;
      }

      const maxAttempts = modelName === 'gemini-3.1-flash-lite' ? 2 : 1;

      for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        const remaining = getRemainingMs();
        if (remaining < MIN_ATTEMPT_BUDGET_MS) {
          break;
        }

        const perCallCap =
          modelName === 'gemini-4-hydrogen' ? PRIMARY_MODEL_TIMEOUT_MS : FALLBACK_MODEL_TIMEOUT_MS;
        const callTimeoutMs = Math.max(MIN_ATTEMPT_BUDGET_MS, Math.min(perCallCap, remaining - 1_000));

        try {
          const response = await withTimeout(
            ai.models.generateContent({
              model: modelName,
              contents: [{ parts: [{ text: finalInput }] }],
              config: {
                systemInstruction: SYSTEM_INSTRUCTION,
                responseMimeType: 'application/json',
                ...(modelName === 'gemini-4-hydrogen'
                  ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
                  : {}),
                responseSchema: {
                  type: Type.OBJECT,
                  properties: {
                    musicName: { type: Type.STRING },
                    lyrics: { type: Type.STRING },
                    stylePrompt: { type: Type.STRING },
                    stylePromptStudio: { type: Type.STRING },
                    excludeStyles: { type: Type.STRING },
                    weirdness: { type: Type.INTEGER },
                    styleInfluence: { type: Type.INTEGER },
                    persona: { type: Type.STRING },
                    productionSummary: {
                      type: Type.OBJECT,
                      properties: {
                        vocal: { type: Type.STRING },
                        instrumental: { type: Type.STRING },
                      },
                      required: ['vocal', 'instrumental'],
                    },
                  },
                  required: [
                    'musicName',
                    'lyrics',
                    'stylePrompt',
                    'stylePromptStudio',
                    'excludeStyles',
                    'weirdness',
                    'styleInfluence',
                    'persona',
                    'productionSummary',
                  ],
                },
              },
            }),
            callTimeoutMs,
            `${mode.label}:${modelName}`
          );

          const text = response.text;
          if (!text) {
            throw new Error('O modelo não retornou nenhum conteúdo.');
          }

          const cleanJson = text.replace(/```json\n?|```/g, '').trim();
          const parsed = JSON.parse(cleanJson) as Record<string, unknown>;
          preferredVertexMode = mode.vertexai;
          sendJson(res, 200, parsed);
          return;
        } catch (error) {
          lastError = error;
          const errorMsg = sanitizeErrorText(
            error instanceof Error
              ? error.message
              : typeof error === 'string'
                ? error
                : JSON.stringify(error)
          );

          const isFatalKeyError =
            errorMsg.includes('CONSUMER_SUSPENDED') ||
            errorMsg.includes('API_KEY_INVALID') ||
            errorMsg.includes('API key not valid') ||
            errorMsg.includes('has been suspended');

          if (isFatalKeyError) {
            break;
          }

          const isQuotaOrBusy =
            errorMsg.includes('429') ||
            errorMsg.includes('Quota exceeded') ||
            errorMsg.includes('RESOURCE_EXHAUSTED');
          if (isQuotaOrBusy) {
            if (getRemainingMs() > 8_000) {
              await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS));
            }
            break;
          }

          const isTemporaryBusy =
            errorMsg.includes('503') ||
            errorMsg.includes('high demand') ||
            errorMsg.includes('UNAVAILABLE') ||
            errorMsg.includes('overloaded');
          if (isTemporaryBusy && attempt < maxAttempts && getRemainingMs() > 8_000) {
            await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS));
            continue;
          }

          break;
        }
      }

      const generalMsg = sanitizeErrorText(lastError instanceof Error ? lastError.message : '');
      if (
        generalMsg.includes('CONSUMER_SUSPENDED') ||
        generalMsg.includes('API_KEY_INVALID') ||
        generalMsg.includes('API key not valid') ||
        generalMsg.includes('has been suspended')
      ) {
        break;
      }
    }

    const modeMsg = sanitizeErrorText(lastError instanceof Error ? lastError.message : '');
    if (modeMsg.includes('CONSUMER_SUSPENDED') || modeMsg.includes('has been suspended')) {
      break;
    }
  }

  const rawErrorMessage =
    lastError instanceof Error
      ? lastError.message
      : typeof lastError === 'string'
        ? lastError
        : JSON.stringify(lastError);
  const errorMessage = sanitizeErrorText(rawErrorMessage);
  console.error('Vercel Gemini Function Error:', errorMessage);

  // Return 503 instead of 504 so Vercel does not replace our JSON error payload.
  if (
    errorMessage.includes('REQUEST_TIMEOUT') ||
    errorMessage.includes('DEADLINE_EXCEEDED') ||
    errorMessage.includes('timed out')
  ) {
    sendJson(res, 503, {
      error:
        'O modelo demorou mais que o esperado para responder. Aguarde alguns segundos e clique em gerar novamente.',
    });
    return;
  }

  if (errorMessage.includes('CONSUMER_SUSPENDED') || errorMessage.includes('has been suspended')) {
    sendJson(res, 502, {
      error:
        'A chave da API do Google vinculada na Vercel foi suspensa (CONSUMER_SUSPENDED). Atualize GEMINI_API_KEY na Vercel e faça um novo Redeploy.',
    });
    return;
  }

  if (errorMessage.includes('PERMISSION_DENIED') || errorMessage.includes('403')) {
    sendJson(res, 502, {
      error:
        'A chave da API do Google retornou permissão negada (PERMISSION_DENIED). Verifique GEMINI_API_KEY na Vercel.',
    });
    return;
  }

  if (errorMessage.includes('API_KEY_INVALID') || errorMessage.includes('API key not valid')) {
    sendJson(res, 502, {
      error: 'A chave da API configurada na Vercel é inválida. Verifique GEMINI_API_KEY.',
    });
    return;
  }

  if (errorMessage.includes('503') || errorMessage.includes('high demand') || errorMessage.includes('UNAVAILABLE')) {
    sendJson(res, 503, {
      error:
        'O servidor da inteligência artificial está com muita demanda no momento. Por favor, aguarde alguns segundos e clique em gerar novamente.',
    });
    return;
  }

  if (
    errorMessage.includes('429') ||
    errorMessage.includes('Quota exceeded') ||
    errorMessage.includes('RESOURCE_EXHAUSTED')
  ) {
    sendJson(res, 429, {
      error:
        'Limite de cota da API atingido (Erro 429). Aguarde alguns instantes e tente novamente.',
    });
    return;
  }

  sendJson(res, 500, {
    error: `Ocorreu um erro de conexão com a inteligência artificial. Tente novamente. Detalhes: ${errorMessage.slice(0, 240)}`,
  });
}
