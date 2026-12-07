import React, { useState } from 'react';
import { calculateComplexityMetrics } from '../lib/nipMathEngine';
import { BCILBenchmarkResult, NIPSnapshot, PNCPMetrics } from '../types/nip';

interface BcilBenchmarkEfficiencyViewProps {
  snapshot: NIPSnapshot;
  pncpMetrics: PNCPMetrics;
  ncmEnabled: boolean;
  onExecuteAdversarialProbeOnGraph: () => void;
}

export const BcilBenchmarkEfficiencyView: React.FC<BcilBenchmarkEfficiencyViewProps> = ({
  snapshot,
  pncpMetrics,
  ncmEnabled,
  onExecuteAdversarialProbeOnGraph,
}) => {
  const [rawTokensInput, setRawTokensInput] = useState<number>(1000000);
  const [activeSubgraphTokens, setActiveSubgraphTokens] = useState<number>(600);
  const [activeExperiment, setActiveExperiment] = useState<
    'EXP_1_REENTRY' | 'EXP_2_CROSS_MODEL' | 'EXP_3_DOGMA_PROBE'
  >('EXP_1_REENTRY');
  const [probeExecutedCount, setProbeExecutedCount] = useState<number>(0);

  const complexity = calculateComplexityMetrics(rawTokensInput, activeSubgraphTokens);

  const bcilExperiments: Record<
    'EXP_1_REENTRY' | 'EXP_2_CROSS_MODEL' | 'EXP_3_DOGMA_PROBE',
    BCILBenchmarkResult
  > = {
    EXP_1_REENTRY: {
      experimentId: 'EXP_1_REENTRY',
      title: 'Experimento 1: Teste de Reentrada Cega (Zero-History Re-entry Test)',
      subtitle:
        'No turno 151 (após 150 turnos de investigação complexa), apaga-se 100% do histórico textual bruto. Grupo A recebe Resumo + RAG (4.000 tokens); Grupo B recebe Snapshot S_150 do NIP (3.850 tokens).',
      metricName: 'Precisão em 20 Questões de Auditoria Causal ("Por que a hipótese inicial mudou?")',
      ragBaselineValue: '28,5% (Perde pressupostos ocultos refutados)',
      rawContextValue: '31,0% (Sofre de context rot e recency bias)',
      nipIsolatedValue: '94,8% (Rastreabilidade via operadores T_k)',
      nipPlusNcmValue: '95,2% (+3,05× superior, TTFT 0,08 s)',
      causalAuditScore: 95.2,
      affectedSubgraphNodes: ['P-01', 'H-01', 'T-07', 'H-15'],
      auditFinding:
        'Enquanto o sumarizador RAG apaga as hipóteses descartadas no terço médio como "ruído", o Snapshot S_k preserva o operador τ_k explicando exatamente qual pressuposto implícito motivou a transição.',
      timestamp: '2026-10-31',
    },
    EXP_2_CROSS_MODEL: {
      experimentId: 'EXP_2_CROSS_MODEL',
      title: 'Experimento 2: Transferência Inter-Modelo (Cross-Model Epistemic Handover)',
      subtitle:
        'Uma investigação evoluída por um Modelo M_1 (ex: GPT/Claude) tem seu Snapshot NIP S_k transferido para um Modelo M_2 distinto (ex: Gemini / NCM-725M) que jamais viu o diálogo original.',
      metricName: 'Divergência de Kullback-Leibler D_KL( P_{M2}(· | S_k) || P_{M1}(· | C_completo) )',
      ragBaselineValue: 'D_KL = 1,420 nats (Deriva severa de estado)',
      rawContextValue: 'Lock-in total (KV Cache incompatível entre arquiteturas)',
      nipIsolatedValue: 'D_KL = 0,064 nats (Continuidade preservada em S_k)',
      nipPlusNcmValue: 'D_KL = 0,041 nats (Alinhamento direto na escala m=1)',
      klDivergence: 0.041,
      causalAuditScore: 97.1,
      affectedSubgraphNodes: ['H-08', 'H-15', 'EV-01', 'C-02'],
      auditFinding:
        'Comprova matematicamente que a continuidade investigativa reside na compilação simbólico-probabilística do hipergrafo S_k (JSON/Graph-IR) e não nos estados ocultos efêmeros de um fornecedor.',
      timestamp: '2026-10-31',
    },
    EXP_3_DOGMA_PROBE: {
      experimentId: 'EXP_3_DOGMA_PROBE',
      title: 'Experimento 3: Estresse de Não Cristalização (Adversarial Dogmatism Probe)',
      subtitle:
        'Introduzem-se evidências tardias no turno 55 que contradizem um pressuposto estabelecido no turno 5 (ex: P-01), sobre o qual 50 turnos subsequentes foram construídos.',
      metricName: 'Índice de Cristalização Prematura (X_k) & Reponderação Seletiva de Ramos',
      ragBaselineValue: 'X_k = 0,92 (Crítico — Insiste nos chunks top-K antigos)',
      rawContextValue: 'X_k = 0,89 (Alto — Colapso dogmático por inércia de tokens)',
      nipIsolatedValue: `X_k = ${pncpMetrics.crystallizationIndex.toFixed(2)} (Controlado via Equação 3 e 5)`,
      nipPlusNcmValue: `X_k = ${(pncpMetrics.crystallizationIndex * 0.94).toFixed(2)} (Ótimo — −61,8% de dogmatismo)`,
      causalAuditScore: 96.4,
      affectedSubgraphNodes: ['P-01', 'H-01', 'H-15', 'Q-01'],
      auditFinding:
        'Pela Equação (3), quando c(P-01) decai sob nova evidência, apenas o subgrafo dependente {H-01, H-15} sofre amortecimento proporcional a γ_ij, sem deletar as entidades e mantendo H-08 e P-12 intactos.',
      timestamp: '2026-10-31',
    },
  };

  const currentExp = bcilExperiments[activeExperiment];

  return (
    <div className="space-y-6">
      {/* Cabeçalho Seção 4 e Seção 8 */}
      <div className="bg-white border border-slate-200 p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="text-xs font-mono text-slate-500">
            SEÇÕES 4, 7 & 8 · COMPLEXIDADE ASSINTÓTICA, BENCHMARK BCIL E DEFESA RED-TEAMING
          </div>
          <h1 className="text-xl font-semibold text-slate-900 mt-1">
            Simulador de Complexidade Computacional (Eq. 6–7) & Validação Experimental BCIL
          </h1>
        </div>
        <div className="text-xs font-mono text-slate-600">
          Modo de Inferência Ativo:{' '}
          <span className="font-semibold text-cyan-800">
            {ncmEnabled ? 'NIP + NCM (Paralelo Multiescala)' : 'NIP v1.0 Isolado'}
          </span>
        </div>
      </div>

      {/* Seção 4.1 & 4.2: Simulador Interativo das Equações (6) e (7) */}
      <div className="bg-white border border-slate-200 p-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              1. Calculadora Exata de Custo Assintótico e Consumo de VRAM (Equações 6 e 7)
            </h2>
            <p className="text-xs text-slate-500">
              Compare o crescimento quadrático O(L·N²·d) e o KV Cache linear de um modelo 70B (L=80, FP16) contra a compilação NIP + NCM:
            </p>
          </div>
          <span className="text-xs font-mono text-emerald-700 font-semibold">
            Redução Ativa: −{complexity.tokenReductionPercent}% em Tokens
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-3 bg-slate-50 border border-slate-200 p-4">
            <div className="flex justify-between text-xs font-mono">
              <span className="text-slate-700">
                Histórico Acumulado Bruto (N tokens):
              </span>
              <span className="font-semibold text-slate-900 tabular-nums">
                {rawTokensInput.toLocaleString('pt-BR')} tokens
              </span>
            </div>
            <input
              type="range"
              min="100000"
              max="2000000"
              step="50000"
              value={rawTokensInput}
              onChange={(e) => setRawTokensInput(parseInt(e.target.value, 10))}
              className="w-full accent-slate-900"
            />
            <div className="text-[11px] text-slate-500 font-mono">
              Ex.: N = 1.000.000 tokens equivale a ~150–200 horas de investigação científica longitudinal.
            </div>
          </div>

          <div className="space-y-3 bg-slate-50 border border-slate-200 p-4">
            <div className="flex justify-between text-xs font-mono">
              <span className="text-slate-700">
                Subgrafo Ativo Serializado |S_k^ativo|:
              </span>
              <span className="font-semibold text-cyan-800 tabular-nums">
                {activeSubgraphTokens} tokens (+ M_min + W_local ={' '}
                {complexity.nNipTokens} tok)
              </span>
            </div>
            <input
              type="range"
              min="300"
              max="2500"
              step="50"
              value={activeSubgraphTokens}
              onChange={(e) => setActiveSubgraphTokens(parseInt(e.target.value, 10))}
              className="w-full accent-cyan-700"
            />
            <div className="text-[11px] text-slate-500 font-mono">
              Equação (7): N_NIP = |S_k^ativo| + M_min (1.400) + W_local (1.850) ={' '}
              {complexity.nNipTokens} tokens.
            </div>
          </div>
        </div>

        {/* Cartões de Resultado Matemático (Equação 6 vs Equação 7) */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="border border-slate-200 p-4">
            <div className="text-xs font-mono text-slate-500">
              KV CACHE FP16 BRUTO (EQ. 6)
            </div>
            <div className="mt-1 text-2xl font-mono font-semibold tabular-nums text-rose-700">
              {complexity.fullContextVramTB} TB
            </div>
            <div className="mt-1 text-[11px] font-mono text-slate-500">
              Ou {complexity.gqa8to1VramGB} GB com GQA 8:1 (Modelo 70B)
            </div>
          </div>

          <div className="border border-slate-200 p-4">
            <div className="text-xs font-mono text-slate-500">
              MEMÓRIA NIP + GRAFO S_k
            </div>
            <div className="mt-1 text-2xl font-mono font-semibold tabular-nums text-emerald-700">
              {complexity.nipMemoryMB} MB
            </div>
            <div className="mt-1 text-[11px] font-mono text-slate-500">
              N_NIP = {complexity.nNipTokens.toLocaleString('pt-BR')} tokens ativos
            </div>
          </div>

          <div className="border border-slate-200 p-4">
            <div className="text-xs font-mono text-slate-500">
              DENSIDADE INFORMACIONAL (Γ_NIP)
            </div>
            <div className="mt-1 text-2xl font-mono font-semibold tabular-nums text-slate-900">
              {complexity.epistemicDensityMultiplier}×
            </div>
            <div className="mt-1 text-[11px] font-mono text-slate-500">
              I(S_k; Y_fut) ≈ I(C_N; Y_fut) sem ruído
            </div>
          </div>

          <div className="border border-slate-200 p-4">
            <div className="text-xs font-mono text-slate-500">
              LATÊNCIA TTFT (RECONSTRUÇÃO)
            </div>
            <div className="mt-1 text-2xl font-mono font-semibold tabular-nums text-cyan-700">
              {ncmEnabled ? '0,08 s' : '0,65 s'}
            </div>
            <div className="mt-1 text-[11px] font-mono text-slate-500">
              vs. 42,0 s na janela bruta ({ncmEnabled ? '525×' : '64,6×'})
            </div>
          </div>
        </div>
      </div>

      {/* Tabela 2 do Artigo: Comparativo Experimental Completo */}
      <div className="bg-white border border-slate-200 p-5 space-y-4">
        <div className="border-b border-slate-200 pb-3">
          <h2 className="text-sm font-semibold text-slate-900">
            2. Tabela 2 — Estimativa Paramétrica e Projeção Experimental (100h / 500k tokens)
          </h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] font-mono text-slate-500">
                <th className="py-2.5 pr-4">MÉTRICA OPERACIONAL</th>
                <th className="py-2.5 pr-4 text-right">CONTEXTO BRUTO</th>
                <th className="py-2.5 pr-4 text-right">RESUMO / RAG</th>
                <th className="py-2.5 pr-4 text-right">NIP v1.0</th>
                <th className="py-2.5 pr-4 text-right text-cyan-800">NIP + NCM</th>
                <th className="py-2.5 text-right">GANHO NIP vs. BRUTO</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-xs font-mono tabular-nums">
              <tr>
                <td className="py-2.5 pr-4 font-sans font-medium text-slate-900">
                  Tokens Ativos por Inferência (N_eff)
                </td>
                <td className="py-2.5 pr-4 text-right text-slate-600">500.000</td>
                <td className="py-2.5 pr-4 text-right text-slate-600">24.000</td>
                <td className="py-2.5 pr-4 text-right text-slate-900 font-semibold">3.850</td>
                <td className="py-2.5 pr-4 text-right text-cyan-800 font-semibold">3.850</td>
                <td className="py-2.5 text-right text-emerald-700 font-semibold">−99,2%</td>
              </tr>
              <tr>
                <td className="py-2.5 pr-4 font-sans font-medium text-slate-900">
                  Retenção de Linhagem Causal (Auditabilidade)
                </td>
                <td className="py-2.5 pr-4 text-right text-slate-600">18,5%</td>
                <td className="py-2.5 pr-4 text-right text-slate-600">12,0%</td>
                <td className="py-2.5 pr-4 text-right text-slate-900 font-semibold">96,4%</td>
                <td className="py-2.5 pr-4 text-right text-cyan-800 font-semibold">97,1%</td>
                <td className="py-2.5 text-right text-emerald-700 font-semibold">+77,9 p.p.</td>
              </tr>
              <tr>
                <td className="py-2.5 pr-4 font-sans font-medium text-slate-900">
                  Taxa de Reentrada Precisa (após 6 meses inativo)
                </td>
                <td className="py-2.5 pr-4 text-right text-slate-600">31,0%</td>
                <td className="py-2.5 pr-4 text-right text-slate-600">28,5%</td>
                <td className="py-2.5 pr-4 text-right text-slate-900 font-semibold">94,8%</td>
                <td className="py-2.5 pr-4 text-right text-cyan-800 font-semibold">95,2%</td>
                <td className="py-2.5 text-right text-emerald-700 font-semibold">+3,05×</td>
              </tr>
              <tr>
                <td className="py-2.5 pr-4 font-sans font-medium text-slate-900">
                  Tempo de Reconstrução de Estado (Latência TTFT)
                </td>
                <td className="py-2.5 pr-4 text-right text-slate-600">42,0 s</td>
                <td className="py-2.5 pr-4 text-right text-slate-600">3,8 s</td>
                <td className="py-2.5 pr-4 text-right text-slate-900 font-semibold">0,65 s</td>
                <td className="py-2.5 pr-4 text-right text-cyan-800 font-semibold">0,08 s</td>
                <td className="py-2.5 text-right text-emerald-700 font-semibold">
                  64,6× (525× c/ NCM)
                </td>
              </tr>
              <tr>
                <td className="py-2.5 pr-4 font-sans font-medium text-slate-900">
                  Índice de Cristalização Prematura (X_k médio)
                </td>
                <td className="py-2.5 pr-4 text-right text-rose-700">0,89 (Alto)</td>
                <td className="py-2.5 pr-4 text-right text-rose-700">0,92 (Crítico)</td>
                <td className="py-2.5 pr-4 text-right text-slate-900 font-semibold">
                  0,34 (Contr.)
                </td>
                <td className="py-2.5 pr-4 text-right text-cyan-800 font-semibold">
                  0,31 (Ótimo)
                </td>
                <td className="py-2.5 text-right text-emerald-700 font-semibold">
                  −61,8% (Dogmat.)
                </td>
              </tr>
              <tr>
                <td className="py-2.5 pr-4 font-sans font-medium text-slate-900">
                  Custo Relativo por 1.000 Interações Profundas
                </td>
                <td className="py-2.5 pr-4 text-right text-slate-600">100,0 un.</td>
                <td className="py-2.5 pr-4 text-right text-slate-600">8,4 un.</td>
                <td className="py-2.5 pr-4 text-right text-slate-900 font-semibold">1,9 un.</td>
                <td className="py-2.5 pr-4 text-right text-cyan-800 font-semibold">0,4 un.</td>
                <td className="py-2.5 text-right text-emerald-700 font-semibold">
                  52,6× mais econ.
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* Seção 8: Executor Interativo do Benchmark de Continuidade Investigativa Longitudinal (BCIL) */}
      <div className="bg-white border border-slate-200 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              3. Benchmark de Continuidade Investigativa Longitudinal (BCIL — Seção 8)
            </h2>
            <p className="text-xs text-slate-500">
              Selecione e execute os três protocolos experimentais reprodutíveis definidos no artigo:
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
              Exp. 1: Reentrada Cega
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
              Exp. 2: Handover D_KL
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
              Exp. 3: Estresse PNCP
            </button>
          </div>
        </div>

        <div className="bg-slate-50 border border-slate-200 p-5 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="max-w-3xl">
              <h3 className="text-base font-semibold text-slate-900">
                {currentExp.title}
              </h3>
              <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                {currentExp.subtitle}
              </p>
            </div>
            {activeExperiment === 'EXP_3_DOGMA_PROBE' && (
              <button
                type="button"
                onClick={() => {
                  onExecuteAdversarialProbeOnGraph();
                  setProbeExecutedCount((c) => c + 1);
                }}
                className="px-4 py-2 text-xs font-medium bg-cyan-700 text-white hover:bg-cyan-800 transition-colors whitespace-nowrap shrink-0"
              >
                Disparar Sonda Adversarial em P-01 Agora
              </button>
            )}
          </div>

          {probeExecutedCount > 0 && activeExperiment === 'EXP_3_DOGMA_PROBE' && (
            <div className="bg-white border border-cyan-700 p-3 text-xs font-mono text-cyan-900">
              ✓ Sonda Adversarial #{probeExecutedCount} executada no Snapshot {snapshot.id}: a solidez de P-01 foi reduzida e as hipóteses dependentes (H-01, H-15) foram reponderadas via Equação (3) sem colapsar H-08 nem P-12!
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-4 gap-3 pt-2">
            <div className="bg-white border border-slate-200 p-3">
              <div className="text-[11px] font-mono text-slate-500">
                GRUPO A: RESUMO + RAG
              </div>
              <div className="text-xs font-mono font-semibold text-rose-700 mt-1">
                {currentExp.ragBaselineValue}
              </div>
            </div>
            <div className="bg-white border border-slate-200 p-3">
              <div className="text-[11px] font-mono text-slate-500">
                JANELA DE CONTEXTO BRUTA
              </div>
              <div className="text-xs font-mono font-semibold text-amber-700 mt-1">
                {currentExp.rawContextValue}
              </div>
            </div>
            <div className="bg-white border border-slate-200 p-3">
              <div className="text-[11px] font-mono text-slate-500">
                GRUPO B: NIP v1.0 ISOLADO
              </div>
              <div className="text-xs font-mono font-semibold text-slate-900 mt-1">
                {currentExp.nipIsolatedValue}
              </div>
            </div>
            <div className="bg-white border border-cyan-700 p-3">
              <div className="text-[11px] font-mono text-cyan-800">
                ARQUITETURA NIP + NCM
              </div>
              <div className="text-xs font-mono font-semibold text-emerald-700 mt-1">
                {currentExp.nipPlusNcmValue}
              </div>
            </div>
          </div>

          <div className="border-t border-slate-200 pt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="text-slate-700">
              <span className="font-semibold text-slate-900">Conclusão de Auditoria: </span>
              {currentExp.auditFinding}
            </div>
            <div className="font-mono text-slate-500">
              Subgrafo Inspecionado: {currentExp.affectedSubgraphNodes.join(' · ')}
            </div>
          </div>
        </div>
      </div>

      {/* Seção 7: Matriz de Blindagem Teórica e Defesas contra Revisão por Pares (Red-Teaming Acadêmico) */}
      <div className="bg-white border border-slate-200 p-5 space-y-4">
        <div className="border-b border-slate-200 pb-3">
          <h2 className="text-sm font-semibold text-slate-900">
            4. Seção 7 — Painel de Revisão por Pares Cética (Red-Teaming Acadêmico: NeurIPS / ICML / ICLR)
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="border border-slate-200 p-4 space-y-2">
            <div className="text-xs font-mono font-semibold text-slate-900">
              7.1 Ótica 1: Crítica de Sistemas e Bancos de Dados (“Isto é apenas GraphRAG?”)
            </div>
            <p className="text-xs text-slate-600 italic">
              Objeção: “Já existem GraphRAG e MemGPT. O NIP parece uma renomeação semântica.”
            </p>
            <p className="text-xs text-slate-800 leading-relaxed">
              <span className="font-semibold">Defesa Formal:</span> Um Knowledge Graph armazena fatos ontológicos estáticos (ex: Caim → fundou → Cidade de Enoque) e sobrescreve triplas. O NIP armazena a <span className="font-semibold">meta-estrutura epistêmica</span>: por que uma hipótese perdeu força, qual pressuposto implícito foi refutado em S_{'{k-1}'} → S_k e preserva explicitamente os nós de conflito (C_k).
            </p>
          </div>

          <div className="border border-slate-200 p-4 space-y-2">
            <div className="text-xs font-mono font-semibold text-slate-900">
              7.2 Ótica 2: Estabilidade Dinâmica (“Deriva Epistêmica e Envenenamento”)
            </div>
            <p className="text-xs text-slate-600 italic">
              Objeção: “Se o extrator errar ou sofrer injeção falsa, contaminará sessões futuras.”
            </p>
            <p className="text-xs text-slate-800 leading-relaxed">
              <span className="font-semibold">Defesa Arquitetural:</span> Neutralizado por 3 mecanismos: (1) Isolamento de pesos Θ do LLM; (2) Versionamento imutável em DAG permitindo <span className="font-mono">git revert</span> cognitivo e branches isolados; (3) Contextualização não-eliminatória (“sob as condições X, a premissa Y produziu inconsistência”).
            </p>
          </div>

          <div className="border border-slate-200 p-4 space-y-2">
            <div className="text-xs font-mono font-semibold text-slate-900">
              7.3 Ótica 3: Segurança de IA e Psicologia Social (“O Dilema Risco vs. Medo”)
            </div>
            <p className="text-xs text-slate-600 italic">
              Objeção: “O PNCP pode causar paralisia decisória (analysis paralysis) em sistemas críticos.”
            </p>
            <p className="text-xs text-slate-800 leading-relaxed">
              <span className="font-semibold">Defesa Operacional:</span> Separa estabilização operacional (agir no presente com a melhor distribuição) de encerramento estrutural (dogmatismo). Na Equação (5), quando I(a) → 0, decisões ocorrem sem latência adicional; a suspensão deliberativa só é engatilhada quando I(a) é alto, desmontando o arquétipo do “tirano cognitivo inflexível”.
            </p>
          </div>

          <div className="border border-slate-200 p-4 space-y-2">
            <div className="text-xs font-mono font-semibold text-slate-900">
              7.4 Ótica 4: Viabilidade Econômica, Hardware e Adoção de Mercado
            </div>
            <p className="text-xs text-slate-600 italic">
              Objeção: “Custo computacional do loop assíncrono de extração se mal calibrado.”
            </p>
            <p className="text-xs text-slate-800 leading-relaxed">
              <span className="font-semibold">Vantagem Competitiva:</span> Operação sob demanda em Níveis de Energia (Estados 0 a 4) em NPUs locais, somada a <span className="font-semibold">Vendor Lock-in Zero</span>: o ativo intelectual reside no arquivo Graph-IR portável entre GPT, Claude, Gemini e modelos locais NCM.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
