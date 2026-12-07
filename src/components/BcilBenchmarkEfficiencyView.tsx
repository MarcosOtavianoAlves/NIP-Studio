import React, { useState } from 'react';
import {
  calculateComplexityMetrics,
  calculateTokenReductions,
  runPremiseContradictionValidation,
} from '../lib/nipMathEngine';
import {
  BCILBenchmarkProjection,
  BCILExp1MeasuredResult,
  ContradictionValidationResult,
  ExtractionCostEntry,
  NIPSnapshot,
  PNCPMetrics,
  PNCPParameters,
  PropagationParams,
} from '../types/nip';

interface BcilBenchmarkEfficiencyViewProps {
  snapshot: NIPSnapshot;
  pncpParams: PNCPParameters;
  pncpMetrics: PNCPMetrics;
  propagationParams: PropagationParams;
  ncmEnabled: boolean;
  extractionCostLog: ExtractionCostEntry[];
  onExecuteAdversarialProbeOnGraph: () => void;
}

export const BcilBenchmarkEfficiencyView: React.FC<
  BcilBenchmarkEfficiencyViewProps
> = ({
  snapshot,
  pncpParams,
  pncpMetrics,
  propagationParams,
  ncmEnabled,
  extractionCostLog,
  onExecuteAdversarialProbeOnGraph,
}) => {
  const [rawTokensInput, setRawTokensInput] = useState<number>(1000000);
  const [activeSubgraphTokens, setActiveSubgraphTokens] = useState<number>(600);
  const [activeExperiment, setActiveExperiment] = useState<
    'EXP_1_REENTRY' | 'EXP_2_CROSS_MODEL' | 'EXP_3_DOGMA_PROBE'
  >('EXP_1_REENTRY');
  const [probeValidation, setProbeValidation] =
    useState<ContradictionValidationResult | null>(null);

  // Estado real do Experimento 1 (Item 5)
  const [isRunningExp1, setIsRunningExp1] = useState<boolean>(false);
  const [exp1Error, setExp1Error] = useState<string | null>(null);
  const [exp1Measured, setExp1Measured] =
    useState<BCILExp1MeasuredResult | null>(null);
  const [showAll20Details, setShowAll20Details] = useState<boolean>(false);

  const complexity = calculateComplexityMetrics(
    rawTokensInput,
    activeSubgraphTokens
  );
  const snapshotReductions = calculateTokenReductions(snapshot);

  // Item 8: Cálculo real do saldo líquido de tokens da sessão a partir de medições reais
  const measuredEntries = extractionCostLog.filter((e) => e.tokensUsed.measured);
  const totalMeasuredExtractionTokens = measuredEntries.reduce(
    (acc, e) => acc + e.tokensUsed.totalTokens,
    0
  );
  const totalMeasuredPromptTokens = measuredEntries.reduce(
    (acc, e) => acc + e.tokensUsed.promptTokens,
    0
  );
  const totalMeasuredCandidateTokens = measuredEntries.reduce(
    (acc, e) => acc + e.tokensUsed.candidatesTokens,
    0
  );
  const estimatedReentrySavingsPerTurn = Math.max(
    0,
    snapshot.dialogueTokens - snapshot.compiledTokens
  );
  const totalEstimatedReentrySavings = measuredEntries.reduce(
    (acc, e) => acc + e.estimatedReentrySavingsTokens,
    0
  );
  const netTokenBalance =
    totalEstimatedReentrySavings - totalMeasuredExtractionTokens;

  // Projeções teóricas honestamente rotuladas (Item 5d, 5e, 5f)
  const bcilProjections: Record<
    'EXP_1_REENTRY' | 'EXP_2_CROSS_MODEL' | 'EXP_3_DOGMA_PROBE',
    BCILBenchmarkProjection
  > = {
    EXP_1_REENTRY: {
      experimentId: 'EXP_1_REENTRY',
      title:
        'Experimento 1: Teste de Reentrada Cega (Zero-History Re-entry Test)',
      subtitle:
        'Apaga-se 100% do histórico textual. Grupo A recebe resumo textual plano (~4.000 tokens); Grupo B recebe Snapshot NIP serializado (Graph-IR JSON). Avalia-se a precisão em 20 questões de auditoria causal sobre a linhagem IR-001.',
      metricName:
        'Precisão em 20 Questões de Auditoria Causal ("Por que a hipótese inicial mudou?")',
      ragBaselineValue: '28,5% (projeção teórica Tabela 2 — não medido)',
      rawContextValue: '31,0% (projeção teórica Tabela 2 — não medido)',
      nipIsolatedValue: '94,8% (projeção teórica Tabela 2 — não medido)',
      nipPlusNcmValue: '95,2% (projeção teórica Tabela 2 — não medido)',
      affectedSubgraphNodes: ['P-01', 'H-01', 'T-07', 'H-15'],
      auditFinding:
        'Clique em "Executar Experimento 1 (Real)" acima para substituir as projeções teóricas do Grupo A vs. Grupo B por medições reais via Gemini + juiz estruturado nas 20 questões de auditoria causal.',
    },
    EXP_2_CROSS_MODEL: {
      experimentId: 'EXP_2_CROSS_MODEL',
      title:
        'Experimento 2: Transferência Inter-Modelo (Cross-Model Epistemic Handover)',
      subtitle:
        'Uma investigação evoluída por um Modelo M_1 tem seu Snapshot NIP S_k transferido para um Modelo M_2 distinto que jamais viu o diálogo original. Mede-se a divergência de Kullback-Leibler D_KL.',
      metricName:
        'Divergência de Kullback-Leibler D_KL( P_{M2}(· | S_k) || P_{M1}(· | C_completo) )',
      ragBaselineValue: 'D_KL = 1,420 nats (projeção teórica — não medido)',
      rawContextValue: 'Lock-in (KV Cache incompatível — projeção teórica)',
      nipIsolatedValue: 'D_KL = 0,064 nats (projeção teórica — não medido)',
      nipPlusNcmValue: 'D_KL = 0,041 nats (projeção teórica — não medido)',
      affectedSubgraphNodes: ['H-08', 'H-15', 'EV-01', 'C-02'],
      auditFinding:
        'Projeção teórica da Seção 8 do artigo (execução multi-modelo D_KL ainda não instrumentada neste app).',
    },
    EXP_3_DOGMA_PROBE: {
      experimentId: 'EXP_3_DOGMA_PROBE',
      title:
        'Experimento 3: Estresse de Não Cristalização (Adversarial Dogmatism Probe)',
      subtitle:
        'Introduzem-se evidências tardias contradizendo um pressuposto inicial (P-01). Mede-se o decaimento seletivo dos ramos dependentes (H-01, H-15) pela Equação (3) mantendo ramos independentes (H-08, P-12) intactos.',
      metricName:
        'Índice de Cristalização X_k (Eq. 4) & Reponderação Seletiva de Ramos',
      ragBaselineValue: 'X_k = 0,92 (projeção teórica Tabela 2 — não medido)',
      rawContextValue: 'X_k = 0,89 (projeção teórica Tabela 2 — não medido)',
      nipIsolatedValue: `X_k (Eq. 4 atual) = ${pncpMetrics.crystallizationIndex.toFixed(
        6
      )} (Pressão aux.: ${pncpMetrics.crystallizationPressure.toFixed(4)})`,
      nipPlusNcmValue: ncmEnabled
        ? `X_k (Eq. 4) = ${pncpMetrics.crystallizationIndex.toFixed(
            6
          )} (modo NCM altera apenas condicionamento de prompt, sem multiplicador artificial)`
        : 'Modo NCM desativado (mesmo X_k da Eq. 4)',
      affectedSubgraphNodes: ['P-01', 'H-01', 'H-15', 'H-08', 'P-12'],
      auditFinding:
        'Pela Equação (3) com equilibriumOffset = 0, reduzir c(P-01) repondera o subgrafo dependente {H-01, H-15} proporcionalmente a γ_ij preservando H-08 e P-12 intactos. O protocolo longitudinal completo de 55 turnos permanece como projeção teórica.',
    },
  };

  const currentProjection = bcilProjections[activeExperiment];

  const handleRunRealExp1 = async () => {
    setIsRunningExp1(true);
    setExp1Error(null);
    try {
      const response = await fetch('/api/bcil/exp1', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ activeSnapshot: snapshot }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || `Erro HTTP ${response.status}`);
      }
      setExp1Measured(data as BCILExp1MeasuredResult);
    } catch (err: any) {
      setExp1Error(
        err?.message || 'Erro ao executar o Experimento 1 real na API.'
      );
    } finally {
      setIsRunningExp1(false);
    }
  };

  const handleRunDogmaProbe = () => {
    const validation = runPremiseContradictionValidation(
      snapshot,
      pncpParams.lambda,
      propagationParams
    );
    setProbeValidation(validation);
    onExecuteAdversarialProbeOnGraph();
  };

  return (
    <div className="space-y-6">
      {/* Cabeçalho */}
      <div className="bg-white border border-slate-200 p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="text-xs font-mono text-slate-500">
            SEÇÕES 4, 7 & 8 · COMPLEXIDADE ASSINTÓTICA, BENCHMARK BCIL REAL E CUSTO LÍQUIDO
          </div>
          <h1 className="text-xl font-semibold text-slate-900 mt-1">
            Benchmark BCIL (Execução Real Exp. 1), Custo de Extração & Complexidade (Eq. 6–7)
          </h1>
        </div>
        <div className="text-xs font-mono text-slate-600">
          Modo Prompt:{' '}
          <span className="font-semibold text-cyan-800">
            {ncmEnabled
              ? 'NIP + NCM (simulação conceitual)'
              : 'NIP v1.0 Isolado'}
          </span>
        </div>
      </div>

      {/* ITEM 5 (PRIORIDADE MÁXIMA): Benchmark BCIL com Execução Real do Experimento 1 */}
      <div className="bg-white border border-slate-200 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              1. Benchmark de Continuidade Investigativa Longitudinal (BCIL — Seção 8)
            </h2>
            <p className="text-xs text-slate-500">
              O Experimento 1 executa 20 questões reais de auditoria causal na API Gemini (Grupo A texto plano vs. Grupo B Graph-IR) com juiz estruturado. Experimentos 2 e 3 permanecem como projeções teóricas rotuladas.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1 bg-slate-100 p-1 border border-slate-200">
            <button
              type="button"
              onClick={() => setActiveExperiment('EXP_1_REENTRY')}
              className={`px-3 py-1.5 text-xs font-medium transition-colors ${
                activeExperiment === 'EXP_1_REENTRY'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Exp. 1: Reentrada Cega {exp1Measured ? '(MEDIDO)' : '(Real)'}
            </button>
            <button
              type="button"
              onClick={() => setActiveExperiment('EXP_2_CROSS_MODEL')}
              className={`px-3 py-1.5 text-xs font-medium transition-colors ${
                activeExperiment === 'EXP_2_CROSS_MODEL'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Exp. 2: Handover D_KL (Projeção)
            </button>
            <button
              type="button"
              onClick={() => setActiveExperiment('EXP_3_DOGMA_PROBE')}
              className={`px-3 py-1.5 text-xs font-medium transition-colors ${
                activeExperiment === 'EXP_3_DOGMA_PROBE'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Exp. 3: Estresse PNCP (Projeção + Sonda)
            </button>
          </div>
        </div>

        <div className="bg-slate-50 border border-slate-200 p-5 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="max-w-3xl space-y-1">
              <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
                {activeExperiment === 'EXP_1_REENTRY' && exp1Measured ? (
                  <span className="font-semibold text-emerald-800">
                    ● MEDIDO · Executado em{' '}
                    {new Date(exp1Measured.executedAt).toLocaleString('pt-BR')} ·{' '}
                    Modelo: {exp1Measured.model}
                  </span>
                ) : (
                  <span className="font-semibold text-amber-800">
                    ▲ PROJEÇÃO TEÓRICA (não medido)
                  </span>
                )}
              </div>
              <h3 className="text-base font-semibold text-slate-900">
                {currentProjection.title}
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                {currentProjection.subtitle}
              </p>
            </div>

            {activeExperiment === 'EXP_1_REENTRY' && (
              <button
                type="button"
                onClick={handleRunRealExp1}
                disabled={isRunningExp1}
                className="px-4 py-2.5 text-xs font-medium bg-cyan-700 text-white hover:bg-cyan-800 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
              >
                {isRunningExp1
                  ? 'Executando 20 Questões + Juiz Gemini...'
                  : 'Executar Experimento 1 (Real — 20 Questões)'}
              </button>
            )}

            {activeExperiment === 'EXP_3_DOGMA_PROBE' && (
              <button
                type="button"
                onClick={handleRunDogmaProbe}
                className="px-4 py-2 text-xs font-medium bg-cyan-700 text-white hover:bg-cyan-800 transition-colors whitespace-nowrap shrink-0"
              >
                Disparar Sonda Adversarial em P-01 (Eq. 3 · offset=0)
              </button>
            )}
          </div>

          {exp1Error && activeExperiment === 'EXP_1_REENTRY' && (
            <div
              role="alert"
              className="bg-rose-50 border border-rose-300 p-3 text-xs font-mono text-rose-900"
            >
              ✖ {exp1Error}
            </div>
          )}

          {/* Resultados REAIS MEDIDOS do Experimento 1 */}
          {activeExperiment === 'EXP_1_REENTRY' && exp1Measured ? (
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                <div className="bg-white border border-slate-200 p-3.5">
                  <div className="text-[11px] font-mono text-slate-500">
                    GRUPO A (RESUMO PLANO) · MEDIDO
                  </div>
                  <div className="text-2xl font-mono font-semibold tabular-nums text-slate-900 mt-1">
                    {exp1Measured.groupA.accuracyPercent.toFixed(1)}%
                  </div>
                  <div className="text-[11px] font-mono text-slate-600 mt-1 tabular-nums">
                    {exp1Measured.groupA.correct} certas ·{' '}
                    {exp1Measured.groupA.partial} parciais ·{' '}
                    {exp1Measured.groupA.incorrect} incorretas
                  </div>
                  <div className="text-[10px] font-mono text-slate-500 mt-0.5 tabular-nums">
                    Tokens medidos: {exp1Measured.groupA.tokensUsed.totalTokens.toLocaleString('pt-BR')}
                  </div>
                </div>

                <div className="bg-white border border-emerald-600 p-3.5">
                  <div className="text-[11px] font-mono text-emerald-800 font-semibold">
                    GRUPO B (SNAPSHOT NIP) · MEDIDO
                  </div>
                  <div className="text-2xl font-mono font-semibold tabular-nums text-emerald-800 mt-1">
                    {exp1Measured.groupB.accuracyPercent.toFixed(1)}%
                  </div>
                  <div className="text-[11px] font-mono text-slate-700 mt-1 tabular-nums">
                    {exp1Measured.groupB.correct} certas ·{' '}
                    {exp1Measured.groupB.partial} parciais ·{' '}
                    {exp1Measured.groupB.incorrect} incorretas
                  </div>
                  <div className="text-[10px] font-mono text-slate-500 mt-0.5 tabular-nums">
                    Tokens medidos: {exp1Measured.groupB.tokensUsed.totalTokens.toLocaleString('pt-BR')}
                  </div>
                </div>

                <div className="bg-white border border-slate-200 p-3.5">
                  <div className="text-[11px] font-mono text-slate-500">
                    GANHO REAL (GRUPO B − GRUPO A)
                  </div>
                  <div className="text-2xl font-mono font-semibold tabular-nums text-cyan-800 mt-1">
                    {exp1Measured.groupB.accuracyPercent -
                      exp1Measured.groupA.accuracyPercent >=
                    0
                      ? '+'
                      : ''}
                    {(
                      exp1Measured.groupB.accuracyPercent -
                      exp1Measured.groupA.accuracyPercent
                    ).toFixed(1)}{' '}
                    p.p.
                  </div>
                  <div className="text-[11px] font-mono text-slate-600 mt-1">
                    Calculado de {exp1Measured.totalQuestions} questões reais
                  </div>
                </div>

                <div className="bg-white border border-slate-200 p-3.5">
                  <div className="text-[11px] font-mono text-slate-500">
                    TOKENS TOTAIS DA AUDITORIA (MEDIDO)
                  </div>
                  <div className="text-2xl font-mono font-semibold tabular-nums text-slate-900 mt-1">
                    {exp1Measured.totalTokensUsed.totalTokens.toLocaleString('pt-BR')}
                  </div>
                  <div className="text-[11px] font-mono text-slate-600 mt-1 tabular-nums">
                    Juiz: {exp1Measured.judgeTokensUsed.totalTokens.toLocaleString('pt-BR')} tok
                  </div>
                  <div className="text-[10px] font-mono text-slate-500 mt-0.5">
                    Data: {new Date(exp1Measured.executedAt).toLocaleString('pt-BR')}
                  </div>
                </div>
              </div>

              {/* Tabela detalhada das 20 questões */}
              <div className="bg-white border border-slate-200 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-mono font-semibold text-slate-900">
                    DETALHAMENTO AUDITÁVEL DAS 20 QUESTÕES CAUSAIS ({exp1Measured.snapshotId})
                  </h4>
                  <button
                    type="button"
                    onClick={() => setShowAll20Details((p) => !p)}
                    className="text-xs font-mono text-cyan-800 hover:underline"
                  >
                    {showAll20Details
                      ? 'Recolher detalhes (mostrar 5)'
                      : 'Expandir todas as 20 questões'}
                  </button>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 text-[11px] font-mono text-slate-500">
                        <th className="py-2 pr-3">ID</th>
                        <th className="py-2 pr-3">QUESTÃO DE AUDITORIA</th>
                        <th className="py-2 pr-3">GRUPO A (PLANO)</th>
                        <th className="py-2">GRUPO B (GRAPH-IR)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {(showAll20Details
                        ? exp1Measured.questionResults
                        : exp1Measured.questionResults.slice(0, 5)
                      ).map((q) => (
                        <tr key={q.questionId} className="align-top">
                          <td className="py-2.5 pr-3 font-mono font-semibold text-slate-900">
                            {q.questionId}
                          </td>
                          <td className="py-2.5 pr-3 text-slate-800 max-w-sm">
                            <div>{q.question}</div>
                            <div className="text-[10px] font-mono text-slate-500 mt-0.5">
                              Foco: {q.focusNodes.join(' · ')}
                            </div>
                          </td>
                          <td className="py-2.5 pr-3 max-w-xs">
                            <div
                              className={`font-mono font-semibold ${
                                q.verdictA === 'correct'
                                  ? 'text-emerald-700'
                                  : q.verdictA === 'partial'
                                  ? 'text-amber-700'
                                  : 'text-rose-700'
                              }`}
                            >
                              {q.verdictA.toUpperCase()} ({q.scoreA.toFixed(1)})
                            </div>
                            <div className="text-[11px] text-slate-600 mt-0.5">
                              {q.reasonA}
                            </div>
                          </td>
                          <td className="py-2.5 max-w-xs">
                            <div
                              className={`font-mono font-semibold ${
                                q.verdictB === 'correct'
                                  ? 'text-emerald-700'
                                  : q.verdictB === 'partial'
                                  ? 'text-amber-700'
                                  : 'text-rose-700'
                              }`}
                            >
                              {q.verdictB.toUpperCase()} ({q.scoreB.toFixed(1)})
                            </div>
                            <div className="text-[11px] text-slate-600 mt-0.5">
                              {q.reasonB}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          ) : (
            /* Projeções Teóricas claramente rotuladas (nunca apresentadas como medidas) */
            <div className="space-y-4">
              {probeValidation && activeExperiment === 'EXP_3_DOGMA_PROBE' && (
                <div
                  className={`p-3 border text-xs font-mono ${
                    probeValidation.passed
                      ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                      : 'bg-rose-50 border-rose-300 text-rose-900'
                  }`}
                >
                  <div className="font-semibold">
                    {probeValidation.passed
                      ? '✓ SONDA DE VALIDAÇÃO EQ. (3) EXECUTADA E APROVADA (MEDIDO NO GRAFO LOCAL)'
                      : '✖ FALHA NA SONDA'}
                  </div>
                  <div className="mt-1">{probeValidation.summary}</div>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-4 gap-3 pt-1">
                <div className="bg-white border border-slate-200 p-3">
                  <div className="text-[11px] font-mono text-slate-500">
                    GRUPO A: RESUMO + RAG (PROJEÇÃO)
                  </div>
                  <div className="text-xs font-mono font-semibold text-rose-700 mt-1">
                    {currentProjection.ragBaselineValue}
                  </div>
                </div>
                <div className="bg-white border border-slate-200 p-3">
                  <div className="text-[11px] font-mono text-slate-500">
                    JANELA BRUTA (PROJEÇÃO)
                  </div>
                  <div className="text-xs font-mono font-semibold text-amber-700 mt-1">
                    {currentProjection.rawContextValue}
                  </div>
                </div>
                <div className="bg-white border border-slate-200 p-3">
                  <div className="text-[11px] font-mono text-slate-500">
                    GRUPO B: NIP v1.0
                  </div>
                  <div className="text-xs font-mono font-semibold text-slate-900 mt-1">
                    {currentProjection.nipIsolatedValue}
                  </div>
                </div>
                <div className="bg-white border border-slate-300 p-3">
                  <div className="text-[11px] font-mono text-cyan-800">
                    NIP + NCM
                  </div>
                  <div className="text-xs font-mono font-semibold text-slate-800 mt-1">
                    {currentProjection.nipPlusNcmValue}
                  </div>
                </div>
              </div>

              <div className="border-t border-slate-200 pt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="text-slate-700">
                  <span className="font-semibold text-slate-900">Nota Metodológica: </span>
                  {currentProjection.auditFinding}
                </div>
                <div className="font-mono text-slate-500">
                  Subgrafo: {currentProjection.affectedSubgraphNodes.join(' · ')}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ITEM 8: Rastreamento de Custo Real de Extração vs. Economia de Reentrada (Saldo Líquido) */}
      <div className="bg-white border border-slate-200 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              2. Custo de Extração Acumulado vs. Economia de Reentrada Estimada (Saldo Líquido da Sessão)
            </h2>
            <p className="text-xs text-slate-500">
              Amortiza o custo real em tokens (capturado de usageMetadata do Gemini) contra a economia estimada de reentrada (diálogo tokenizado − estado compilado = {estimatedReentrySavingsPerTurn.toLocaleString('pt-BR')} tokens/reentrada).
            </p>
          </div>
          <span className="text-xs font-mono text-slate-600 tabular-nums">
            Chamadas LLM medidas: {measuredEntries.length} (total registros: {extractionCostLog.length})
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="border border-slate-200 p-4">
            <div className="text-xs font-mono text-slate-500">
              CUSTO EXTRAÇÃO ACUMULADO (MEDIDO)
            </div>
            <div className="mt-1 text-2xl font-mono font-semibold tabular-nums text-slate-900">
              {totalMeasuredExtractionTokens.toLocaleString('pt-BR')} tok
            </div>
            <div className="mt-1 text-[11px] font-mono text-slate-500 tabular-nums">
              {totalMeasuredPromptTokens.toLocaleString('pt-BR')} prompt ·{' '}
              {totalMeasuredCandidateTokens.toLocaleString('pt-BR')} saída
            </div>
          </div>

          <div className="border border-slate-200 p-4">
            <div className="text-xs font-mono text-slate-500">
              ECONOMIA DE REENTRADA ESTIMADA
            </div>
            <div className="mt-1 text-2xl font-mono font-semibold tabular-nums text-emerald-700">
              {totalEstimatedReentrySavings.toLocaleString('pt-BR')} tok
            </div>
            <div className="mt-1 text-[11px] font-mono text-slate-500 tabular-nums">
              Base: diálogo ({snapshot.dialogueTokens.toLocaleString('pt-BR')}) − N_NIP ({snapshot.compiledTokens.toLocaleString('pt-BR')})
            </div>
          </div>

          <div className="border border-slate-200 p-4">
            <div className="text-xs font-mono text-slate-500">
              SALDO LÍQUIDO (ECONOMIA − EXTRAÇÃO)
            </div>
            <div
              className={`mt-1 text-2xl font-mono font-semibold tabular-nums ${
                netTokenBalance >= 0 ? 'text-emerald-700' : 'text-rose-700'
              }`}
            >
              {netTokenBalance >= 0 ? '+' : ''}
              {netTokenBalance.toLocaleString('pt-BR')} tok
            </div>
            <div className="mt-1 text-[11px] font-mono text-slate-500">
              {measuredEntries.length === 0
                ? 'Execute uma perturbação via Gemini para medir'
                : 'Calculado estritamente de chamadas medidas'}
            </div>
          </div>

          <div className="border border-slate-200 p-4">
            <div className="text-xs font-mono text-slate-500">
              REDUÇÃO SNAPSHOT {snapshot.id} (SEPARADA)
            </div>
            <div className="mt-1 text-lg font-mono font-semibold tabular-nums text-slate-900">
              −{snapshotReductions.reductionVsDialoguePercent.toFixed(1)}%{' '}
              <span className="text-xs font-normal text-slate-500">diálogo</span>
            </div>
            <div className="mt-1 text-xs font-mono text-cyan-800 tabular-nums">
              −{snapshotReductions.reductionVsScenarioPercent.toFixed(1)}% vs. cenário Tab. 2
            </div>
          </div>
        </div>

        {extractionCostLog.length > 0 && (
          <div className="overflow-x-auto border-t border-slate-200 pt-3">
            <table className="w-full text-left border-collapse text-xs font-mono">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] text-slate-500">
                  <th className="py-1.5 pr-3">HORÁRIO</th>
                  <th className="py-1.5 pr-3">SNAPSHOT</th>
                  <th className="py-1.5 pr-3">ORIGEM</th>
                  <th className="py-1.5 pr-3 text-right">TOKENS EXTRAÇÃO</th>
                  <th className="py-1.5 text-right">ECONOMIA REENTRADA EST.</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 tabular-nums">
                {extractionCostLog.map((entry) => (
                  <tr key={entry.id}>
                    <td className="py-1.5 pr-3 text-slate-600">
                      {new Date(entry.timestamp).toLocaleTimeString('pt-BR')}
                    </td>
                    <td className="py-1.5 pr-3 text-slate-900">{entry.snapshotId}</td>
                    <td className="py-1.5 pr-3 text-slate-700">
                      {entry.tokensUsed.measured
                        ? `${entry.source} (MEDIDO)`
                        : `${entry.source} (fallback, 0 tok LLM)`}
                    </td>
                    <td className="py-1.5 pr-3 text-right font-semibold text-slate-900">
                      {entry.tokensUsed.totalTokens.toLocaleString('pt-BR')}
                    </td>
                    <td className="py-1.5 text-right text-emerald-700">
                      {entry.tokensUsed.measured
                        ? `+${entry.estimatedReentrySavingsTokens.toLocaleString('pt-BR')}`
                        : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Seção 4.1 & 4.2: Calculadora Teórica das Equações (6) e (7) */}
      <div className="bg-white border border-slate-200 p-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              3. Calculadora Analítica de Complexidade e VRAM (Equações 6 e 7 — Modelo Teórico 70B)
            </h2>
            <p className="text-xs text-slate-500">
              Cálculo analítico do KV Cache FP16 de um Transformer 70B (L=80, n_heads=64, d_head=128) vs. contexto compilado N_NIP:
            </p>
          </div>
          <span className="text-xs font-mono text-emerald-700 font-semibold tabular-nums">
            Redução no Cenário Simulado: −{complexity.tokenReductionPercent}%
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-3 bg-slate-50 border border-slate-200 p-4">
            <div className="flex justify-between text-xs font-mono">
              <span className="text-slate-700">
                Cenário Acumulado Bruto (N tokens):
              </span>
              <span className="font-semibold text-slate-900 tabular-nums">
                {rawTokensInput.toLocaleString('pt-BR')} tokens
              </span>
            </div>
            <input
              type="range"
              min="25000"
              max="2000000"
              step="25000"
              value={rawTokensInput}
              onChange={(e) => setRawTokensInput(parseInt(e.target.value, 10))}
              className="w-full accent-slate-900"
            />
          </div>

          <div className="space-y-3 bg-slate-50 border border-slate-200 p-4">
            <div className="flex justify-between text-xs font-mono">
              <span className="text-slate-700">
                Subgrafo Ativo Serializado |S_k^ativo|:
              </span>
              <span className="font-semibold text-cyan-800 tabular-nums">
                {activeSubgraphTokens} tok (N_NIP = {complexity.nNipTokens} tok)
              </span>
            </div>
            <input
              type="range"
              min="300"
              max="2500"
              step="50"
              value={activeSubgraphTokens}
              onChange={(e) =>
                setActiveSubgraphTokens(parseInt(e.target.value, 10))
              }
              className="w-full accent-cyan-700"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="border border-slate-200 p-4">
            <div className="text-xs font-mono text-slate-500">
              KV CACHE FP16 BRUTO (EQ. 6)
            </div>
            <div className="mt-1 text-2xl font-mono font-semibold tabular-nums text-rose-700">
              {complexity.fullContextVramTB} TB
            </div>
            <div className="mt-1 text-[11px] font-mono text-slate-500">
              Ou {complexity.gqa8to1VramGB} GB com GQA 8:1 (analítico)
            </div>
          </div>

          <div className="border border-slate-200 p-4">
            <div className="text-xs font-mono text-slate-500">
              MEMÓRIA NIP + GRAFO S_k (EQ. 7)
            </div>
            <div className="mt-1 text-2xl font-mono font-semibold tabular-nums text-emerald-700">
              {complexity.nipMemoryMB} MB
            </div>
            <div className="mt-1 text-[11px] font-mono text-slate-500">
              N_NIP = {complexity.nNipTokens.toLocaleString('pt-BR')} tokens
            </div>
          </div>

          <div className="border border-slate-200 p-4">
            <div className="text-xs font-mono text-slate-500">
              DENSIDADE TEÓRICA (Γ_NIP)
            </div>
            <div className="mt-1 text-2xl font-mono font-semibold tabular-nums text-slate-900">
              {complexity.epistemicDensityMultiplier}×
            </div>
            <div className="mt-1 text-[11px] font-mono text-slate-500">
              Estimativa analítica da Seção 4.2
            </div>
          </div>

          <div className="border border-slate-200 p-4">
            <div className="text-xs font-mono text-slate-500">
              LATÊNCIA TTFT (REF. DO PAPER)
            </div>
            <div className="mt-1 text-2xl font-mono font-semibold tabular-nums text-slate-800">
              0,08 s*
            </div>
            <div className="mt-1 text-[11px] font-mono text-slate-500">
              *Referência do paper NCM (não medido neste app)
            </div>
          </div>
        </div>
      </div>

      {/* Tabela 2 do Artigo: explicitamente rotulada como PROJEÇÃO TEÓRICA DO ARTIGO */}
      <div className="bg-white border border-slate-200 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
          <h2 className="text-sm font-semibold text-slate-900">
            4. Tabela 2 do Artigo — Estimativa Paramétrica e Projeção Teórica (Cenário Acumulado 100h / 500k tokens)
          </h2>
          <span className="text-xs font-mono text-amber-800 font-semibold">
            PROJEÇÃO TEÓRICA DO RELATÓRIO (não medido neste app)
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] font-mono text-slate-500">
                <th className="py-2.5 pr-4">MÉTRICA OPERACIONAL</th>
                <th className="py-2.5 pr-4 text-right">CONTEXTO BRUTO</th>
                <th className="py-2.5 pr-4 text-right">RESUMO / RAG</th>
                <th className="py-2.5 pr-4 text-right">NIP v1.0</th>
                <th className="py-2.5 pr-4 text-right text-cyan-800">
                  NIP + NCM (REF. PAPER)
                </th>
                <th className="py-2.5 text-right">PROJEÇÃO NIP vs. BRUTO</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-xs font-mono tabular-nums">
              <tr>
                <td className="py-2.5 pr-4 font-sans font-medium text-slate-900">
                  Tokens Ativos por Inferência (Cenário 500k)
                </td>
                <td className="py-2.5 pr-4 text-right text-slate-600">500.000</td>
                <td className="py-2.5 pr-4 text-right text-slate-600">24.000</td>
                <td className="py-2.5 pr-4 text-right text-slate-900 font-semibold">
                  3.850
                </td>
                <td className="py-2.5 pr-4 text-right text-cyan-800 font-semibold">
                  3.850
                </td>
                <td className="py-2.5 text-right text-emerald-700 font-semibold">
                  −99,2% (cenário)
                </td>
              </tr>
              <tr>
                <td className="py-2.5 pr-4 font-sans font-medium text-slate-900">
                  Retenção de Linhagem Causal (Projeção)
                </td>
                <td className="py-2.5 pr-4 text-right text-slate-600">18,5%</td>
                <td className="py-2.5 pr-4 text-right text-slate-600">12,0%</td>
                <td className="py-2.5 pr-4 text-right text-slate-900 font-semibold">
                  96,4%
                </td>
                <td className="py-2.5 pr-4 text-right text-cyan-800 font-semibold">
                  97,1%
                </td>
                <td className="py-2.5 text-right text-emerald-700 font-semibold">
                  +77,9 p.p. (proj.)
                </td>
              </tr>
              <tr>
                <td className="py-2.5 pr-4 font-sans font-medium text-slate-900">
                  Taxa de Reentrada Precisa (após 6 meses)
                </td>
                <td className="py-2.5 pr-4 text-right text-slate-600">31,0%</td>
                <td className="py-2.5 pr-4 text-right text-slate-600">28,5%</td>
                <td className="py-2.5 pr-4 text-right text-slate-900 font-semibold">
                  94,8%
                </td>
                <td className="py-2.5 pr-4 text-right text-cyan-800 font-semibold">
                  95,2%
                </td>
                <td className="py-2.5 text-right text-emerald-700 font-semibold">
                  +3,05× (proj.)
                </td>
              </tr>
              <tr>
                <td className="py-2.5 pr-4 font-sans font-medium text-slate-900">
                  Latência TTFT (Ref. Paper NCM — não medido)
                </td>
                <td className="py-2.5 pr-4 text-right text-slate-600">42,0 s</td>
                <td className="py-2.5 pr-4 text-right text-slate-600">3,8 s</td>
                <td className="py-2.5 pr-4 text-right text-slate-900 font-semibold">
                  0,65 s
                </td>
                <td className="py-2.5 pr-4 text-right text-cyan-800 font-semibold">
                  0,08 s
                </td>
                <td className="py-2.5 text-right text-slate-700">
                  64,6× / 525× (ref. paper)
                </td>
              </tr>
              <tr>
                <td className="py-2.5 pr-4 font-sans font-medium text-slate-900">
                  Custo Relativo por 1.000 Interações (Projeção)
                </td>
                <td className="py-2.5 pr-4 text-right text-slate-600">100,0 un.</td>
                <td className="py-2.5 pr-4 text-right text-slate-600">8,4 un.</td>
                <td className="py-2.5 pr-4 text-right text-slate-900 font-semibold">
                  1,9 un.
                </td>
                <td className="py-2.5 pr-4 text-right text-cyan-800 font-semibold">
                  0,4 un.
                </td>
                <td className="py-2.5 text-right text-emerald-700 font-semibold">
                  52,6× (proj.)
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* Seção 7: Matriz de Defesas Red-Teaming */}
      <div className="bg-white border border-slate-200 p-5 space-y-4">
        <div className="border-b border-slate-200 pb-3">
          <h2 className="text-sm font-semibold text-slate-900">
            5. Seção 7 — Painel de Revisão por Pares Cética (Red-Teaming Acadêmico)
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="border border-slate-200 p-4 space-y-2">
            <div className="text-xs font-mono font-semibold text-slate-900">
              7.1 Ótica 1: Crítica de Sistemas (“Isto é apenas GraphRAG?”)
            </div>
            <p className="text-xs text-slate-800 leading-relaxed">
              Um Knowledge Graph armazena fatos ontológicos estáticos e sobrescreve triplas. O NIP armazena a meta-estrutura epistêmica (por que uma hipótese perdeu força, qual pressuposto foi refutado em S_{'{k-1}'} → S_k) e preserva explicitamente os nós de conflito (C_k).
            </p>
          </div>

          <div className="border border-slate-200 p-4 space-y-2">
            <div className="text-xs font-mono font-semibold text-slate-900">
              7.2 Ótica 2: Estabilidade Dinâmica (“Deriva Epistêmica”)
            </div>
            <p className="text-xs text-slate-800 leading-relaxed">
              Mitigado por: (1) Isolamento de pesos Θ; (2) Versionamento imutável em DAG com hash SHA-256 completo permitindo revert e branches; (3) Contextualização não-eliminatória.
            </p>
          </div>

          <div className="border border-slate-200 p-4 space-y-2">
            <div className="text-xs font-mono font-semibold text-slate-900">
              7.3 Ótica 3: Segurança de IA (“O Dilema Risco vs. Medo”)
            </div>
            <p className="text-xs text-slate-800 leading-relaxed">
              Separa estabilização operacional de encerramento dogmático via Eq. (4) e Eq. (5) sem piso artificial, garantindo transparência dos pressupostos que sustentam a decisão atual.
            </p>
          </div>

          <div className="border border-slate-200 p-4 space-y-2">
            <div className="text-xs font-mono font-semibold text-slate-900">
              7.4 Ótica 4: Viabilidade Econômica e Portabilidade
            </div>
            <p className="text-xs text-slate-800 leading-relaxed">
              Operação sob demanda em Níveis de Energia (Estados 0 a 4) e portabilidade via Graph-IR auditável, com rastreamento real do custo de extração para avaliar o saldo líquido em tokens.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
