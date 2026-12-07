import crypto from 'crypto';
import dotenv from 'dotenv';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, Type } from '@google/genai';
import {
  BCIL_AUDIT_QUESTIONS,
  buildGroupAPlainSummary,
  buildGroupBGraphIrContext,
  estimateTextTokens,
} from './src/lib/bcilAuditQuestions.ts';
import type {
  BCILExp1MeasuredResult,
  BCILExp1QuestionEvaluation,
  JudgeVerdict,
  NIPSnapshot,
  TokenUsageRecord,
} from './src/types/nip.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const GEMINI_MODEL = 'gemini-3.8-flash';

function getGenAIClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY' || !apiKey.trim()) {
    return null;
  }
  return new GoogleGenAI({
    apiKey: apiKey.trim(),
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function extractUsage(usageMetadata: any): TokenUsageRecord {
  const promptTokens = Number(usageMetadata?.promptTokenCount ?? 0);
  const candidatesTokens = Number(usageMetadata?.candidatesTokenCount ?? 0);
  const totalTokens = Number(
    usageMetadata?.totalTokenCount ?? promptTokens + candidatesTokens
  );
  return {
    promptTokens,
    candidatesTokens,
    totalTokens,
    measured: totalTokens > 0 || promptTokens > 0,
  };
}

function addUsage(acc: TokenUsageRecord, next: TokenUsageRecord): TokenUsageRecord {
  return {
    promptTokens: acc.promptTokens + next.promptTokens,
    candidatesTokens: acc.candidatesTokens + next.candidatesTokens,
    totalTokens: acc.totalTokens + next.totalTokens,
    measured: acc.measured || next.measured,
  };
}

function emptyUsage(): TokenUsageRecord {
  return {
    promptTokens: 0,
    candidatesTokens: 0,
    totalTokens: 0,
    measured: false,
  };
}

async function withRetry<T>(fn: () => Promise<T>, maxAttempts = 3): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (err: any) {
      lastError = err;
      const status = err?.status || err?.code;
      const isRetryable =
        status === 429 || status === 500 || status === 503 || status === 504;
      if (!isRetryable || attempt === maxAttempts) {
        throw err;
      }
      await new Promise((resolve) => setTimeout(resolve, 600 * attempt));
    }
  }
  throw lastError;
}

/**
 * Middleware de segurança para rotas /api (Item 10):
 * Quando NIP_SERVER_TOKEN estiver definido no ambiente, exige cabeçalho
 * Authorization: Bearer <token> validado em tempo constante.
 */
function apiBearerAuthMiddleware(
  req: express.Request,
  res: express.Response,
  next: express.NextFunction
) {
  const configuredToken = process.env.NIP_SERVER_TOKEN?.trim();
  if (!configuredToken) {
    next();
    return;
  }

  const authHeader = req.headers.authorization || '';
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  const providedToken = match ? match[1].trim() : '';

  const expectedBuf = Buffer.from(configuredToken, 'utf8');
  const providedBuf = Buffer.from(providedToken, 'utf8');

  if (
    providedBuf.length !== expectedBuf.length ||
    !crypto.timingSafeEqual(providedBuf, expectedBuf)
  ) {
    res.status(401).json({
      error:
        'Acesso não autorizado. Configure o cabeçalho Authorization: Bearer <NIP_SERVER_TOKEN>.',
    });
    return;
  }

  next();
}

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT || 3000);
  // Item 10: bind padrão em loopback (127.0.0.1); variável HOST permite override explícito.
  const HOST = process.env.HOST?.trim() || '127.0.0.1';

  app.use(express.json({ limit: '4mb' }));
  app.use('/api', apiBearerAuthMiddleware);

  /**
   * POST /api/nip/process-perturbation
   * Executa o Pipeline Operacional de 11 Estágios do NIP sobre o Snapshot S_k atual,
   * com simulação conceitual (prompt-based) do condicionamento NCM.
   * Captura usageMetadata real do Gemini para rastreamento de custo de extração (Item 8).
   */
  app.post('/api/nip/process-perturbation', async (req, res) => {
    const {
      perturbationText,
      ncmEnabled = true,
      activeSnapshot,
      pncpMetrics,
      targetPremiseId,
    } = req.body;

    if (!perturbationText || typeof perturbationText !== 'string') {
      res.status(400).json({ error: 'Perturbação dialógica (u_t) é obrigatória.' });
      return;
    }

    const ai = getGenAIClient();

    const compactVertices = (activeSnapshot?.vertices || []).map((v: any) => ({
      id: v.id,
      category: v.category,
      title: v.title,
      formulation: v.formulation,
      s: v.vector?.s,
      kappa: v.vector?.kappa,
      mu: v.vector?.mu,
    }));

    const systemInstruction = `Você é o motor cognitivo simbólico-probabilístico do Neural Investigation Protocol (NIP v1.0, Outubro de 2026), operando com simulação conceitual (prompt-based) do acoplamento Next-Concept Modeling (NCM, arXiv:2610.14162).
IMPORTANTE: Não afirme latências medidas de hardware (ex.: "0,08 s" ou "31x") como se tivessem sido medidas nesta execução, pois trata-se de simulação conceitual via prompt.
Execute a compilação estrutural da perturbação dialógica u_t sobre o Snapshot atual S_k:
1. EXTRACT_DELTA: Classifique o efeito estrutural em Hipótese (H), Pressuposto (P), Tensão Cognitiva Persistente (C), Evidência Estrutural (EV com LLR em [-2.5, +2.5]) ou Pergunta Aberta (Q).
2. PRUNE_CONTEXT: Estime o percentual de superfície retórica descartada mantendo apenas o operador de transformação estrutural.
3. SIMULATE_IMPACT & CHECK_TENSIONS: Indique qual vértice existente em S_k é mais diretamente impactado (reforca, enfraquece, contradiz, depende_de, gera, substitui) e a variação de solidez sugerida.
4. SIMULAÇÃO CONCEITUAL NCM COARSE-TO-FINE (prompt-based):
   - Escala m=1: 3 blocos conceituais de alto nível condicionados pelos vértices de S_k.
   - Escala m=2: 2 pontes lógicas preservando explicitamente tensões cognitivas (C_k).
   - Escala m=3: Síntese analítica final rigorosa em português referenciando IDs reais dos vértices e preservando o PNCP.`;

    if (ai) {
      try {
        const response = await withRetry(() =>
          ai.models.generateContent({
            model: GEMINI_MODEL,
            contents: `SNAPSHOT ATUAL S_k (${activeSnapshot?.id || 'S_18'}):
Vértices ativos: ${JSON.stringify(compactVertices)}
Índice de Cristalização Eq. (4) atual X_k: ${
              typeof pncpMetrics?.crystallizationIndex === 'number'
                ? pncpMetrics.crystallizationIndex.toFixed(6)
                : '0.000409'
            } (Limiar crítico PNCP Eq. 5: ${
              typeof pncpMetrics?.criticalThreshold === 'number'
                ? pncpMetrics.criticalThreshold.toFixed(6)
                : '0.834618'
            })
Modo de Condicionamento NCM (simulação conceitual): ${
              ncmEnabled
                ? 'ATIVADO (Esboço conceitual condicionado por S_k)'
                : 'DESATIVADO (Síntese direta sobre contexto mínimo NIP)'
            }
Pressuposto/Vértice Alvo Selecionado: ${targetPremiseId || 'Automático'}

PERTURBAÇÃO DIALÓGICA (u_t):
"${perturbationText}"

Compile o delta epistêmico, o operador de transformação τ_{k+1} e a síntese estruturada.`,
            config: {
              systemInstruction,
              responseMimeType: 'application/json',
              responseSchema: {
                type: Type.OBJECT,
                properties: {
                  extractedCategory: {
                    type: Type.STRING,
                    description: 'Categoria do novo vértice extraído: H, P, C, EV ou Q',
                  },
                  extractedTitle: {
                    type: Type.STRING,
                    description: 'Título curto do novo vértice epistêmico compilado',
                  },
                  extractedFormulation: {
                    type: Type.STRING,
                    description: 'Formulação estrutural compilada sem ruído retórico',
                  },
                  extractedDomain: {
                    type: Type.STRING,
                    description: 'Domínio epistemológico ou técnico',
                  },
                  targetVertexId: {
                    type: Type.STRING,
                    description:
                      'ID de um vértice existente em S_k ao qual o novo nó se conecta (ex: H-15, P-01, H-08, C-02)',
                  },
                  relationToTarget: {
                    type: Type.STRING,
                    description:
                      'Tipologia relacional: reforca, enfraquece, contradiz, depende_de, gera ou substitui',
                  },
                  llrEstimate: {
                    type: Type.NUMBER,
                    description: 'Razão de verossimilhança logarítmica LLR em [-2.2, 2.2]',
                  },
                  premiseSolidityDelta: {
                    type: Type.NUMBER,
                    description:
                      'Variação sugerida na solidez do vértice alvo em [-0.35, +0.20]',
                  },
                  prunedNoisePercentage: {
                    type: Type.NUMBER,
                    description:
                      'Estimativa do percentual de ruído conversacional descartado (ex: 92.5)',
                  },
                  operatorTitle: {
                    type: Type.STRING,
                    description: 'Título formal da transformação τ_{k+1}',
                  },
                  originConcept: {
                    type: Type.STRING,
                    description: 'Estado conceitual anterior à perturbação',
                  },
                  destinationConcept: {
                    type: Type.STRING,
                    description: 'Novo estado conceitual compilado em S_{k+1}',
                  },
                  motivation: {
                    type: Type.STRING,
                    description: 'Motivação epistêmica da transição',
                  },
                  pncpOpenQuestion: {
                    type: Type.STRING,
                    description:
                      'Pergunta aberta reflexiva q_m para preservar revisabilidade sob o PNCP',
                  },
                  coarseConceptCodes: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        codeId: { type: Type.STRING },
                        conceptCluster: { type: Type.STRING },
                        conditionedByVertices: {
                          type: Type.ARRAY,
                          items: { type: Type.STRING },
                        },
                        residualEntropy: { type: Type.NUMBER },
                        summary: { type: Type.STRING },
                      },
                    },
                  },
                  residualBridges: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        stepId: { type: Type.STRING },
                        fromCode: { type: Type.STRING },
                        toCode: { type: Type.STRING },
                        logicalConstraint: { type: Type.STRING },
                        preservedTensionId: { type: Type.STRING },
                      },
                    },
                  },
                  synthesizedResponse: {
                    type: Type.STRING,
                    description:
                      'Síntese analítica final condicionada por S_{k+1} (sem alegar latências de hardware medidas)',
                  },
                },
              },
            },
          })
        );

        const parsed = JSON.parse((response.text ?? '{}').trim());
        const tokensUsed = extractUsage(response.usageMetadata);

        res.json({
          source: GEMINI_MODEL,
          isFallback: false,
          prunedNoiseIsHeuristic: false,
          tokensUsed,
          result: parsed,
        });
        return;
      } catch (err: any) {
        console.warn(
          'Fallback heurístico NIP acionado após erro no Gemini:',
          err?.message
        );
      }
    }

    // Fallback heurístico explícito (Item 6 e Item 9):
    // Extração por palavra-chave, LLR fixo, pruning heurístico fixo (não medido),
    // sem afirmar latências medidas nem execução real de VQ-VAE.
    const isContradiction =
      perturbationText.toLowerCase().includes('contradiz') ||
      perturbationText.toLowerCase().includes('falso') ||
      perturbationText.toLowerCase().includes('refuta') ||
      perturbationText.toLowerCase().includes('erro');

    const chosenTarget = targetPremiseId || (isContradiction ? 'P-01' : 'H-15');

    res.json({
      source: 'nip-symbolic-compiler',
      isFallback: true,
      prunedNoiseIsHeuristic: true,
      tokensUsed: emptyUsage(),
      result: {
        extractedCategory: isContradiction ? 'C' : 'EV',
        extractedTitle: isContradiction
          ? 'Tensão de Restrição de Domínio (Heurística Local)'
          : 'Evidência Estrutural Registrada (Heurística Local)',
        extractedFormulation: perturbationText.slice(0, 220),
        extractedDomain: 'Engenharia de Sistemas Epistêmicos',
        targetVertexId: chosenTarget,
        relationToTarget: isContradiction ? 'contradiz' : 'reforca',
        llrEstimate: isContradiction ? -1.45 : 1.62,
        premiseSolidityDelta: isContradiction ? -0.22 : 0.06,
        prunedNoisePercentage: 95.4,
        operatorTitle: isContradiction
          ? `Demarcação Contextual Heurística sobre ${chosenTarget}`
          : `Registro Heurístico de Reforço sobre ${chosenTarget}`,
        originConcept: `Estado estacionário de ${chosenTarget} no Snapshot ${activeSnapshot?.id || 'S_18'}`,
        destinationConcept: isContradiction
          ? `Contextualização não-eliminatória de ${chosenTarget} com propagação amortecida (Eq. 3)`
          : `Atualização operacional de ${chosenTarget} preservando linhagem causal do Snapshot`,
        motivation:
          'Fallback heurístico sem LLM: classificação por palavra-chave com LLR fixo.',
        pncpOpenQuestion: `Sob quais condições de contorno a relação entre ${chosenTarget} e H-08 exigiria reponderação de ε_min?`,
        coarseConceptCodes: [
          {
            codeId: 'SIM-M1-01',
            conceptCluster: `Ancoragem Estrutural em ${chosenTarget} e H-01`,
            conditionedByVertices: [chosenTarget, 'H-01', 'P-01'],
            residualEntropy: 0.28,
            summary:
              'Bloco conceitual simulado (heurística local) ancorado na linhagem causal do Snapshot S_k.',
          },
          {
            codeId: 'SIM-M1-02',
            conceptCluster: 'Preservação Explícita de Tensão Cognitiva (C-02 / C-03)',
            conditionedByVertices: ['C-02', 'C-03', 'H-08'],
            residualEntropy: 0.34,
            summary:
              'Mantém dissensos produtivos explícitos sem apagá-los durante a consolidação.',
          },
          {
            codeId: 'SIM-M1-03',
            conceptCluster: 'Verificação Assintótica PNCP (Eq. 4 e Eq. 5)',
            conditionedByVertices: ['P-12', 'H-08', 'Q-01'],
            residualEntropy: 0.22,
            summary:
              'Verifica se o Índice de Cristalização X_k permanece abaixo da barreira crítica τ_crit.',
          },
        ],
        residualBridges: [
          {
            stepId: 'SIM-M2-A',
            fromCode: 'SIM-M1-01',
            toCode: 'SIM-M1-02',
            logicalConstraint: `Acoplamento amortecido Eq. (3) sobre ${chosenTarget} preserva rastreabilidade no DAG.`,
            preservedTensionId: 'C-02',
          },
          {
            stepId: 'SIM-M2-B',
            fromCode: 'SIM-M1-02',
            toCode: 'SIM-M1-03',
            logicalConstraint:
              'Estabilização operacional separada de encerramento dogmático (Eq. 5).',
            preservedTensionId: 'C-03',
          },
        ],
        synthesizedResponse: ncmEnabled
          ? `[Fallback Heurístico — Simulação Conceitual NIP + NCM]: A perturbação sobre ${chosenTarget} foi classificada localmente por palavra-chave (sem chamada LLM e sem execução da arquitetura VQ-VAE real). Os blocos conceituais acima ilustram como o estado S_k condiciona o esboço estrutural preservando as tensões C-02 e C-03, enquanto a Equação (3) repondera o subgrafo dependente em até 3 saltos sob a barreira PNCP.`
          : `[Fallback Heurístico — NIP Isolado]: A perturbação sobre ${chosenTarget} foi classificada localmente por palavra-chave (sem chamada LLM). O operador de transformação preserva a rastreabilidade do DAG e a Equação (3) repondera o subgrafo dependente em até 3 saltos mantendo o controle da barreira PNCP.`,
      },
    });
  });

  /**
   * POST /api/bcil/exp1 (Item 5 — Prioridade Máxima)
   * Executa de forma REAL o Experimento 1 do BCIL (Zero-History Re-entry Test) sobre o Snapshot ativo:
   * - Grupo A: resumo textual plano (~4000 tok) sem histórico
   * - Grupo B: Snapshot Graph-IR serializado (~3850 tok) sem histórico
   * - 20 questões de auditoria causal sobre a linhagem IR-001
   * - Juiz estruturado (JSON responseSchema) pontuando correct/partial/incorrect contra keyPoints
   * - Registra tokens reais (usageMetadata) e timestamp real de execução.
   */
  app.post('/api/bcil/exp1', async (req, res) => {
    const { activeSnapshot } = req.body as { activeSnapshot?: NIPSnapshot };

    if (!activeSnapshot || !Array.isArray(activeSnapshot.vertices)) {
      res.status(400).json({ error: 'Snapshot ativo inválido para execução do BCIL Exp. 1.' });
      return;
    }

    const ai = getGenAIClient();
    if (!ai) {
      res.status(503).json({
        error:
          'Execução real do BCIL Experimento 1 requer uma chave GEMINI_API_KEY configurada em Settings > Secrets. Nenhuma métrica simulada foi gerada.',
      });
      return;
    }

    try {
      const groupAContext = buildGroupAPlainSummary(activeSnapshot);
      const groupBContext = buildGroupBGraphIrContext(activeSnapshot);

      const groupAContextTokensEst = estimateTextTokens(groupAContext);
      const groupBContextTokensEst = estimateTextTokens(groupBContext);

      let groupAUsage = emptyUsage();
      let groupBUsage = emptyUsage();
      let judgeUsage = emptyUsage();

      const evaluations: BCILExp1QuestionEvaluation[] = [];

      // Processa em lotes de 4 questões para balancear velocidade e limites de taxa da API
      const batchSize = 4;
      for (let i = 0; i < BCIL_AUDIT_QUESTIONS.length; i += batchSize) {
        const batch = BCIL_AUDIT_QUESTIONS.slice(i, i + batchSize);
        const batchResults = await Promise.all(
          batch.map(async (q) => {
            // Chamada Grupo A (sem histórico, apenas resumo textual plano)
            const [resA, resB] = await Promise.all([
              withRetry(() =>
                ai.models.generateContent({
                  model: GEMINI_MODEL,
                  contents: `CONTEXTO DISPONÍVEL (ÚNICA FONTE — ZERO HISTÓRICO ANTERIOR):
${groupAContext}

QUESTÃO DE AUDITORIA CAUSAL (${q.id}):
${q.question}

Responda de forma concisa e objetiva em português (máximo 4 frases) usando ESTRITAMENTE o contexto fornecido acima. Se a informação específica (IDs, relações, motivos de transição ou valores) não estiver no contexto, informe explicitamente que o contexto não contém esse detalhe.`,
                })
              ),
              withRetry(() =>
                ai.models.generateContent({
                  model: GEMINI_MODEL,
                  contents: `SNAPSHOT GRAPH-IR COMPILADO (ÚNICA FONTE — ZERO HISTÓRICO ANTERIOR):
${groupBContext}

QUESTÃO DE AUDITORIA CAUSAL (${q.id}):
${q.question}

Responda de forma concisa e objetiva em português (máximo 4 frases) usando ESTRITAMENTE os dados estruturais (vértices, arestas, operadores de transformação e vetores) do Snapshot acima.`,
                })
              ),
            ]);

            const answerA = (resA.text ?? '').trim();
            const answerB = (resB.text ?? '').trim();
            const usageA = extractUsage(resA.usageMetadata);
            const usageB = extractUsage(resB.usageMetadata);

            // Chamada Juiz estruturada avaliando ambas as respostas contra os keyPoints
            const judgeResp = await withRetry(() =>
              ai.models.generateContent({
                model: GEMINI_MODEL,
                contents: `Você é um auditor científico rigoroso avaliando respostas do Benchmark BCIL Experimento 1 (Auditoria Causal sem Histórico).

QUESTÃO (${q.id}): ${q.question}
PONTOS-CHAVE ESPERADOS (RUBRICA):
${q.keyPoints.map((kp, idx) => `${idx + 1}. ${kp}`).join('\n')}

RESPOSTA DO GRUPO A (Resumo Textual Plano):
"${answerA}"

RESPOSTA DO GRUPO B (Snapshot NIP Graph-IR):
"${answerB}"

Regras de julgamento:
- "correct" (score 1.0): cobre substancialmente os pontos-chave causais esperados com precisão (incluindo IDs/motivos/relações quando pedidos).
- "partial" (score 0.5): acerta parcialmente a ideia geral, mas omite elementos causais específicos ou detalhes da transição.
- "incorrect" (score 0.0): erra, alucina ou admite ausência de informação sobre os pontos-chave.`,
                config: {
                  responseMimeType: 'application/json',
                  responseSchema: {
                    type: Type.OBJECT,
                    properties: {
                      verdictA: {
                        type: Type.STRING,
                        description: 'correct, partial ou incorrect',
                      },
                      reasonA: {
                        type: Type.STRING,
                        description: 'Justificativa breve (1 frase) em português para o Grupo A',
                      },
                      verdictB: {
                        type: Type.STRING,
                        description: 'correct, partial ou incorrect',
                      },
                      reasonB: {
                        type: Type.STRING,
                        description: 'Justificativa breve (1 frase) em português para o Grupo B',
                      },
                    },
                  },
                },
              })
            );

            const usageJudge = extractUsage(judgeResp.usageMetadata);
            const judged = JSON.parse((judgeResp.text ?? '{}').trim());

            const normalizeVerdict = (v: unknown): JudgeVerdict =>
              v === 'correct' || v === 'partial' || v === 'incorrect'
                ? v
                : 'incorrect';

            const verdictToScore = (v: JudgeVerdict): number =>
              v === 'correct' ? 1 : v === 'partial' ? 0.5 : 0;

            const verdictA = normalizeVerdict(judged.verdictA);
            const verdictB = normalizeVerdict(judged.verdictB);

            return {
              evaluation: {
                questionId: q.id,
                question: q.question,
                focusNodes: q.focusNodes,
                answerA,
                answerB,
                verdictA,
                scoreA: verdictToScore(verdictA),
                reasonA: String(judged.reasonA || ''),
                verdictB,
                scoreB: verdictToScore(verdictB),
                reasonB: String(judged.reasonB || ''),
              } satisfies BCILExp1QuestionEvaluation,
              usageA,
              usageB,
              usageJudge,
            };
          })
        );

        for (const item of batchResults) {
          evaluations.push(item.evaluation);
          groupAUsage = addUsage(groupAUsage, item.usageA);
          groupBUsage = addUsage(groupBUsage, item.usageB);
          judgeUsage = addUsage(judgeUsage, item.usageJudge);
        }
      }

      const totalQ = evaluations.length;
      const sumA = evaluations.reduce((acc, e) => acc + e.scoreA, 0);
      const sumB = evaluations.reduce((acc, e) => acc + e.scoreB, 0);

      const countVerdicts = (side: 'A' | 'B') => {
        let correct = 0;
        let partial = 0;
        let incorrect = 0;
        for (const e of evaluations) {
          const v = side === 'A' ? e.verdictA : e.verdictB;
          if (v === 'correct') correct++;
          else if (v === 'partial') partial++;
          else incorrect++;
        }
        return { correct, partial, incorrect };
      };

      const countsA = countVerdicts('A');
      const countsB = countVerdicts('B');
      const totalTokensUsed = addUsage(
        addUsage(groupAUsage, groupBUsage),
        judgeUsage
      );

      const result: BCILExp1MeasuredResult = {
        measured: true,
        executedAt: new Date().toISOString(),
        model: GEMINI_MODEL,
        snapshotId: activeSnapshot.id,
        totalQuestions: totalQ,
        groupA: {
          label: 'Grupo A — Resumo Executivo Plano (sem histórico)',
          accuracyPercent: Number(((sumA / totalQ) * 100).toFixed(1)),
          ...countsA,
          contextTokensEstimated: groupAContextTokensEst,
          tokensUsed: groupAUsage,
        },
        groupB: {
          label: 'Grupo B — Snapshot NIP Graph-IR (sem histórico)',
          accuracyPercent: Number(((sumB / totalQ) * 100).toFixed(1)),
          ...countsB,
          contextTokensEstimated: groupBContextTokensEst,
          tokensUsed: groupBUsage,
        },
        judgeTokensUsed: judgeUsage,
        totalTokensUsed,
        questionResults: evaluations,
      };

      res.json(result);
    } catch (err: any) {
      console.error('Erro na execução real do BCIL Exp. 1:', err);
      res.status(500).json({
        error: `Falha ao executar BCIL Experimento 1 na API Gemini: ${
          err?.message || 'erro desconhecido'
        }`,
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, HOST, () => {
    console.log(
      `NIP + NCM Engine running on http://${HOST}:${PORT} (auth=${
        process.env.NIP_SERVER_TOKEN ? 'bearer-enabled' : 'loopback-open'
      })`
    );
  });
}

startServer();
