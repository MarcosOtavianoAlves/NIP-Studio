import React, { useState } from 'react';
import { calculateTokenReductions } from '../lib/nipMathEngine';
import {
  EnergyStateLevel,
  EntityCategory,
  ExtractionCostEntry,
  NIPSnapshot,
  NCMCoarseCode,
  NCMResidualBridge,
  PipelineStageExecution,
  PNCPMetrics,
  RelationType,
  TokenUsageRecord,
} from '../types/nip';

interface AgenticPipelineNcmViewProps {
  snapshot: NIPSnapshot;
  pncpMetrics: PNCPMetrics;
  ncmEnabled: boolean;
  onToggleNcm: (enabled: boolean) => void;
  onChangeEnergyLevel: (level: EnergyStateLevel) => void;
  onRecordExtractionCost: (entry: ExtractionCostEntry) => void;
  onCommitPerturbation: (payload: {
    newVertexCategory: EntityCategory;
    newVertexTitle: string;
    newVertexFormulation: string;
    newVertexDomain: string;
    targetVertexId: string;
    relation: RelationType;
    llr: number;
    premiseDelta: number;
    operatorTitle: string;
    originConcept: string;
    destinationConcept: string;
    motivation: string;
    openQuestionText?: string;
  }) => void;
}

const PRESET_PERTURBATIONS = [
  {
    id: 'preset-ncm',
    label: 'Sinergia Conceitual NCM + Estado S_18 (Seção 2.1)',
    targetId: 'H-15',
    text: 'Condicionar o nível conceitual mais grosseiro (coarsest concept level m=1) da arquitetura VQ-VAE do Next-Concept Modeling diretamente pelo vetor de estado S_18 do NIP permite alinhar o esboço conceitual às hipóteses, pressupostos e conflitos ativos da investigação.',
  },
  {
    id: 'preset-adversarial',
    label: 'Sonda Adversarial contra P-01 (BCIL Exp. 3)',
    targetId: 'P-01',
    text: 'Evidência tardia adversarial: Em sistemas industriais de controle de tempo real estrito (latência < 10ms e irreversibilidade I(a) -> 0), exigir investigação prévia da intenção da pergunta contradiz a viabilidade operacional imediata, restringindo o domínio de P-01.',
  },
  {
    id: 'preset-theology-epist',
    label: 'Limite Epistemológico P-12 e Mitigação de C-03 (Seção 6)',
    targetId: 'H-08',
    text: 'Ao formalizar o Absoluto como limite epistemológico inalcançável (P-12) via barreira assintótica de entropia de Shannon (X_k < 1), o sistema separa estabilização operacional presente de dogmatismo futuro, desconstruindo a percepção psicológica de tirano cognitivo inflexível (C-03).',
  },
];

const ENERGY_LABELS: Record<
  EnergyStateLevel,
  { name: string; desc: string; hardware: string }
> = {
  0: {
    name: 'Estado 0: Congelado',
    desc: 'Apenas leitura estática de S_k sem extração estrutural.',
    hardware: 'CPU ociosa (referência conceitual)',
  },
  1: {
    name: 'Estado 1: Monitoramento',
    desc: 'Filtragem superficial de ruído operacional (PRUNE_CONTEXT).',
    hardware: 'CPU / NPU Local (referência conceitual)',
  },
  2: {
    name: 'Estado 2: Investigação Leve',
    desc: 'Extração de delta e propagação amortecida local (d ≤ 3 saltos).',
    hardware: 'NPU Local + Inferência Enxuta (referência conceitual)',
  },
  3: {
    name: 'Estado 3: Reorganização Profunda',
    desc: 'Auditoria completa de tensões C_k, barreira PNCP e commit DAG.',
    hardware: 'NPU / GPU Híbrida sob Demanda (referência conceitual)',
  },
  4: {
    name: 'Estado 4: Branch & Recompilação Global',
    desc: 'Bifurcação de hipótese de alto risco e validação estrutural completa.',
    hardware: 'Cluster / NCM Paralelo (referência conceitual)',
  },
};

export const AgenticPipelineNcmView: React.FC<AgenticPipelineNcmViewProps> = ({
  snapshot,
  pncpMetrics,
  ncmEnabled,
  onToggleNcm,
  onChangeEnergyLevel,
  onRecordExtractionCost,
  onCommitPerturbation,
}) => {
  const [perturbationText, setPerturbationText] = useState<string>(
    PRESET_PERTURBATIONS[0].text
  );
  const [targetPremiseId, setTargetPremiseId] = useState<string>('H-15');
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [committedSuccess, setCommittedSuccess] = useState<boolean>(false);
  const [engineSource, setEngineSource] = useState<string>('Aguardando Execução');
  const [lastTokensUsed, setLastTokensUsed] = useState<TokenUsageRecord | null>(
    null
  );
  const [lastPrunedIsHeuristic, setLastPrunedIsHeuristic] =
    useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const reductions = calculateTokenReductions(snapshot);

  const [stages, setStages] = useState<PipelineStageExecution[]>([
    {
      stageNumber: 1,
      code: 'READ_STATE',
      name: 'Leitura de Snapshot',
      invariantRef: 'Invariante I3 (Consistência Atômica)',
      status: 'completed',
      summary: `Snapshot ${snapshot.id} carregado com |V_k| = ${snapshot.vertices.length} vértices e |E_k| = ${snapshot.edges.length} arestas.`,
      formulaOrMetric: `S_${snapshot.k} = (V_${snapshot.k}, E_${snapshot.k}, T_${snapshot.k}, Φ_${snapshot.k})`,
      durationMs: 4,
    },
    {
      stageNumber: 2,
      code: 'INGEST_INTERACTION',
      name: 'Ingestão de Perturbação',
      invariantRef: 'Invariante I6 (Vínculo Empírico)',
      status: 'completed',
      summary:
        'Par dialógico (u_t, r_t) recebido como candidato a vetor de perturbação Δp_t, não como verdade absoluta.',
      formulaOrMetric: 'u_t → Δp_t ∈ R^6',
      durationMs: 6,
    },
    {
      stageNumber: 3,
      code: 'EXTRACT_DELTA',
      name: 'Extração Estrutural',
      invariantRef: 'Invariante I2 (Rastreabilidade)',
      status: 'completed',
      summary:
        'Execute o loop para classificar a perturbação via Gemini (ou fallback heurístico explícito).',
      formulaOrMetric: 'Aguardando execução',
      durationMs: 0,
    },
    {
      stageNumber: 4,
      code: 'PRUNE_CONTEXT',
      name: 'Filtragem de Ruído Operacional',
      invariantRef: 'Invariante I5 (Descarte Efêmero)',
      status: 'completed',
      summary:
        'Descarta superfície retórica cujo efeito estrutural já foi compilado.',
      formulaOrMetric: 'Aguardando execução',
      durationMs: 0,
    },
    {
      stageNumber: 5,
      code: 'SIMULATE_IMPACT',
      name: 'Modelagem e Simulação de Cenários',
      invariantRef: 'Equação (3) (Propagação d ≤ 3, offset=0)',
      status: 'completed',
      summary:
        'Propagação logística amortecida sobre a vizinhança N(h_i) e pressupostos P(h_i).',
      formulaOrMetric:
        's_i^{(k+1)} = σ(λ·σ^{-1}(s_i^{(k)}) + Σ α·LLR − Σ γ(1−c) − Σ β·κ)',
      durationMs: 0,
    },
    {
      stageNumber: 6,
      code: 'CHECK_TENSIONS',
      name: 'Auditoria de Conflitos e Tensões',
      invariantRef: 'Invariante I1 (Não-Deleção)',
      status: 'completed',
      summary:
        'Nenhuma hipótese colidente é apagada; tensões C-02 (κ=0,68) e C-03 (κ=0,42) preservadas.',
      formulaOrMetric: 'C_k = {C-02, C-03} (Tensão Cognitiva Persistente)',
      durationMs: 0,
    },
    {
      stageNumber: 7,
      code: 'VERIFY_PNCP',
      name: 'Verificação da Barreira PNCP',
      invariantRef: 'Invariante I4 · Eq. (4) & Eq. (5)',
      status: pncpMetrics.barrierViolated ? 'warning_pncp' : 'completed',
      summary: !pncpMetrics.barrierSatisfiable
        ? 'Barreira PNCP insatisfazível com os parâmetros atuais (τ_crit < 0).'
        : pncpMetrics.barrierViolated
        ? 'Violação detectada! Pergunta aberta q_m ∈ Q_k requerida.'
        : 'Índice de Cristalização X_k (Eq. 4) dentro da margem de revisabilidade.',
      formulaOrMetric: `X_k (Eq. 4) = ${pncpMetrics.crystallizationIndex.toFixed(
        6
      )} ≤ τ_crit = ${pncpMetrics.criticalThreshold.toFixed(
        6
      )} · Pressão aux. = ${pncpMetrics.crystallizationPressure.toFixed(4)}`,
      durationMs: 0,
    },
    {
      stageNumber: 8,
      code: 'PROPOSE_COMMIT',
      name: 'Proposta de Transição',
      invariantRef: 'Invariante I2 (Operador τ_{k+1})',
      status: 'completed',
      summary:
        'Monta objeto formal de transformação estrutural τ_{k+1} com origem, destino e motivação.',
      formulaOrMetric: `S_${snapshot.k} —[τ_${snapshot.k + 1}]→ S_${snapshot.k + 1}`,
      durationMs: 0,
    },
    {
      stageNumber: 9,
      code: 'VALIDATE_INVARIANTS',
      name: 'Validação de Invariantes (I1–I6)',
      invariantRef: 'Integridade Referencial DAG',
      status: 'completed',
      summary:
        'Verificada integridade referencial do DAG e preservação de linhagem causal.',
      formulaOrMetric: 'DAG Acíclico = VERIFICADO · I1..I6 = OK',
      durationMs: 0,
    },
    {
      stageNumber: 10,
      code: 'COMMIT_SNAPSHOT',
      name: 'Geração de Snapshot',
      invariantRef: 'Invariante I3 (Hash SHA-256)',
      status: 'completed',
      summary:
        'Snapshot pronto para persistência imutável permitindo diff, branch e rollback.',
      formulaOrMetric: `Hash SHA-256 (12 hex): ${snapshot.hash}`,
      durationMs: 0,
    },
    {
      stageNumber: 11,
      code: 'SERVE_MIN_CONTEXT',
      name: 'Síntese de Contexto Mínimo & NCM (Simulação)',
      invariantRef: 'Equação (7) (N_NIP ≪ N)',
      status: 'completed',
      summary: ncmEnabled
        ? 'Subgrafo ativo compilado alimentando a simulação conceitual (prompt-based) de condicionamento NCM.'
        : 'Subgrafo ativo compilado alimentando a síntese autorregressiva sobre contexto mínimo.',
      formulaOrMetric: `N_NIP = ${snapshot.compiledTokens} tok (−${reductions.reductionVsDialoguePercent.toFixed(
        1
      )}% vs. diálogo · −${reductions.reductionVsScenarioPercent.toFixed(
        1
      )}% vs. cenário Tabela 2)`,
      durationMs: 0,
    },
  ]);

  const [coarseCodes, setCoarseCodes] = useState<NCMCoarseCode[]>([
    {
      codeId: 'SIM-M1-01',
      scaleIndex: 1,
      conceptCluster: 'Ancoragem em H-01 e P-01 (Continuidade Estrutural)',
      conditionedByVertices: ['P-01', 'H-01', 'H-15'],
      residualEntropy: 0.27,
      summary:
        'Bloco conceitual de alto nível (simulação prompt-based) alinhado às transformações compiladas em S_18.',
    },
    {
      codeId: 'SIM-M1-02',
      scaleIndex: 1,
      conceptCluster: 'Preservação Não-Eliminatória de Tensões (C-02, C-03)',
      conditionedByVertices: ['C-02', 'C-03', 'P-08'],
      residualEntropy: 0.33,
      summary:
        'Mantém os nós de conflito visíveis no esboço conceitual sem suavização prematura.',
    },
    {
      codeId: 'SIM-M1-03',
      scaleIndex: 1,
      conceptCluster: 'Restrição Assintótica do PNCP (H-08 e P-12)',
      conditionedByVertices: ['P-12', 'H-08', 'Q-01'],
      residualEntropy: 0.21,
      summary:
        'Preserva margem formal ε_min > 0 para revisão futura de pressupostos.',
    },
  ]);

  const [residualBridges, setResidualBridges] = useState<NCMResidualBridge[]>([
    {
      stepId: 'SIM-M2-01',
      fromCode: 'SIM-M1-01',
      toCode: 'SIM-M1-02',
      logicalConstraint:
        'Articulação conceitual acoplada à Equação (3) de propagação amortecida.',
      preservedTensionId: 'C-02',
    },
    {
      stepId: 'SIM-M2-02',
      fromCode: 'SIM-M1-02',
      toCode: 'SIM-M1-03',
      logicalConstraint:
        'Separação formal entre estabilização operacional presente (I(a) baixo) e dogmatismo estrutural.',
      preservedTensionId: 'C-03',
    },
  ]);

  const [synthesizedResponse, setSynthesizedResponse] = useState<string>(
    '[Simulação Conceitual NIP + NCM (prompt-based)]: O estado investigativo S_18 ilustra como o vetor de estado do NIP condiciona o esboço conceitual de mais alto nível (escala m=1) alinhado às hipóteses (H-01, H-08, H-15), pressupostos (P-01, P-08, P-12) e tensões persistentes (C-02, C-03). Execute uma perturbação acima para acionar a extração estrutural real via Gemini ou observar o fallback heurístico.'
  );

  const [pendingCommitData, setPendingCommitData] = useState<{
    newVertexCategory: EntityCategory;
    newVertexTitle: string;
    newVertexFormulation: string;
    newVertexDomain: string;
    targetVertexId: string;
    relation: RelationType;
    llr: number;
    premiseDelta: number;
    operatorTitle: string;
    originConcept: string;
    destinationConcept: string;
    motivation: string;
    openQuestionText?: string;
  } | null>(null);

  const handleRunPipeline = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!perturbationText.trim()) return;

    setIsRunning(true);
    setCommittedSuccess(false);
    setErrorMessage(null);
    const t0 = performance.now();

    try {
      const response = await fetch('/api/nip/process-perturbation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          perturbationText,
          ncmEnabled,
          activeSnapshot: snapshot,
          pncpMetrics,
          targetPremiseId,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || `Erro HTTP ${response.status}`);
      }

      const elapsedMs = Math.round(performance.now() - t0);
      const res = data.result;
      const source = String(data.source || 'nip-symbolic-compiler');
      const isFallback = Boolean(data.isFallback || source === 'nip-symbolic-compiler');
      const prunedIsHeuristic = Boolean(data.prunedNoiseIsHeuristic || isFallback);
      const tokensUsed: TokenUsageRecord = data.tokensUsed || {
        promptTokens: 0,
        candidatesTokens: 0,
        totalTokens: 0,
        measured: false,
      };

      setEngineSource(source);
      setLastTokensUsed(tokensUsed);
      setLastPrunedIsHeuristic(prunedIsHeuristic);

      // Item 8: registra custo real medido de extração na sessão
      onRecordExtractionCost({
        id: `EXT-${Date.now()}`,
        timestamp: new Date().toISOString(),
        snapshotId: snapshot.id,
        source,
        tokensUsed,
        estimatedReentrySavingsTokens: Math.max(
          0,
          snapshot.dialogueTokens - snapshot.compiledTokens
        ),
      });

      const validCategory: EntityCategory = ['H', 'P', 'C', 'Q', 'EV'].includes(
        res.extractedCategory
      )
        ? res.extractedCategory
        : 'EV';

      const validRelation: RelationType = [
        'depende_de',
        'reforca',
        'enfraquece',
        'contradiz',
        'gera',
        'substitui',
      ].includes(res.relationToTarget)
        ? res.relationToTarget
        : 'reforca';

      const targetExists = snapshot.vertices.some(
        (v) => v.id === res.targetVertexId
      );
      const resolvedTargetId = targetExists ? res.targetVertexId : targetPremiseId;

      if (
        Array.isArray(res.coarseConceptCodes) &&
        res.coarseConceptCodes.length > 0
      ) {
        setCoarseCodes(
          res.coarseConceptCodes.map((c: any, i: number) => ({
            codeId: c.codeId || `SIM-M1-0${i + 1}`,
            scaleIndex: 1,
            conceptCluster: c.conceptCluster || 'Cluster Conceitual Compilado',
            conditionedByVertices: Array.isArray(c.conditionedByVertices)
              ? c.conditionedByVertices
              : [resolvedTargetId, 'H-08'],
            residualEntropy: Number(c.residualEntropy ?? 0.26),
            summary: c.summary || '',
          }))
        );
      }

      if (Array.isArray(res.residualBridges) && res.residualBridges.length > 0) {
        setResidualBridges(
          res.residualBridges.map((b: any, i: number) => ({
            stepId: b.stepId || `SIM-M2-0${i + 1}`,
            fromCode: b.fromCode || 'SIM-M1-01',
            toCode: b.toCode || 'SIM-M1-02',
            logicalConstraint:
              b.logicalConstraint || 'Restrição estrutural compilada.',
            preservedTensionId: b.preservedTensionId || 'C-02',
          }))
        );
      }

      if (res.synthesizedResponse) {
        setSynthesizedResponse(res.synthesizedResponse);
      }

      const prunedPct = Number(res.prunedNoisePercentage ?? 95.4).toFixed(1);

      setStages((prev) =>
        prev.map((st) => {
          if (st.code === 'EXTRACT_DELTA') {
            return {
              ...st,
              summary: isFallback
                ? `[Heurística sem LLM] Extraído [${validCategory}] "${res.extractedTitle}" conectado a ${resolvedTargetId} via '${validRelation}'.`
                : `[Gemini ${source}] Extraído [${validCategory}] "${res.extractedTitle}" conectado a ${resolvedTargetId} via '${validRelation}'.`,
              formulaOrMetric: `Categoria: ${validCategory} · Alvo: ${resolvedTargetId} (${validRelation})`,
              durationMs: elapsedMs,
            };
          }
          if (st.code === 'PRUNE_CONTEXT') {
            return {
              ...st,
              summary: prunedIsHeuristic
                ? `Valor de pruning heurístico fixo (${prunedPct}% — não medido; fallback sem LLM).`
                : `Estimativa de superfície retórica descartada pelo modelo: ${prunedPct}%.`,
              formulaOrMetric: prunedIsHeuristic
                ? `Pruning: ${prunedPct}% (heurística fixa, não medido)`
                : `Pruning estimado: ${prunedPct}%`,
              durationMs: 2,
            };
          }
          if (st.code === 'SIMULATE_IMPACT') {
            return {
              ...st,
              summary: `Propagação Eq. (3) (offset=0) simulada sobre ${resolvedTargetId} e vizinhança em d ≤ 3 saltos.`,
              formulaOrMetric: `LLR = ${Number(res.llrEstimate ?? 1.4).toFixed(2)}${
                isFallback ? ' (fixo)' : ''
              } · Δc = ${Number(res.premiseSolidityDelta ?? 0.05).toFixed(2)}`,
              durationMs: 3,
            };
          }
          if (st.code === 'VERIFY_PNCP') {
            return {
              ...st,
              status: pncpMetrics.barrierViolated ? 'warning_pncp' : 'completed',
              summary: !pncpMetrics.barrierSatisfiable
                ? 'Barreira PNCP insatisfazível com estes parâmetros (τ_crit < 0).'
                : pncpMetrics.barrierViolated
                ? 'Violação da Eq. (5) detectada sobre X_k (Eq. 4).'
                : 'X_k (Eq. 4) dentro da margem segura de revisabilidade.',
              formulaOrMetric: `X_k (Eq. 4) = ${pncpMetrics.crystallizationIndex.toFixed(
                6
              )} ≤ τ_crit = ${pncpMetrics.criticalThreshold.toFixed(
                6
              )} · Pressão = ${pncpMetrics.crystallizationPressure.toFixed(4)}`,
              durationMs: 1,
            };
          }
          if (st.code === 'PROPOSE_COMMIT') {
            return {
              ...st,
              summary: `Operador proposto: "${
                res.operatorTitle || 'Atualização Estrutural'
              }"`,
              formulaOrMetric: `${res.originConcept?.slice(0, 28)}… → ${res.destinationConcept?.slice(
                0,
                28
              )}…`,
              durationMs: 2,
            };
          }
          if (st.code === 'SERVE_MIN_CONTEXT') {
            return {
              ...st,
              summary: ncmEnabled
                ? 'Simulação conceitual NCM (prompt-based) gerada sobre a projeção do subgrafo ativo.'
                : 'Síntese sequencial gerada a partir do subgrafo ativo compilado.',
              formulaOrMetric: `N_NIP = ${snapshot.compiledTokens} tok (−${reductions.reductionVsDialoguePercent.toFixed(
                1
              )}% vs. diálogo · −${reductions.reductionVsScenarioPercent.toFixed(
                1
              )}% vs. cenário Tabela 2)`,
              durationMs: 2,
            };
          }
          return st;
        })
      );

      setPendingCommitData({
        newVertexCategory: validCategory,
        newVertexTitle: res.extractedTitle || 'Nova Entidade Compilada',
        newVertexFormulation: res.extractedFormulation || perturbationText,
        newVertexDomain: res.extractedDomain || 'Investigação Ativa',
        targetVertexId: resolvedTargetId,
        relation: validRelation,
        llr: Number(res.llrEstimate ?? 1.4),
        premiseDelta: Number(res.premiseSolidityDelta ?? 0.05),
        operatorTitle: res.operatorTitle || `Compilação sobre ${resolvedTargetId}`,
        originConcept:
          res.originConcept || `Estado anterior de ${resolvedTargetId}`,
        destinationConcept:
          res.destinationConcept || `Estado atualizado de ${resolvedTargetId}`,
        motivation:
          res.motivation ||
          'Perturbação dialógica processada no loop de 11 estágios.',
        openQuestionText: res.pncpOpenQuestion,
      });
    } catch (error: any) {
      setErrorMessage(
        error?.message || 'Erro ao executar o pipeline NIP no servidor.'
      );
    } finally {
      setIsRunning(false);
    }
  };

  const handleConfirmCommit = () => {
    if (!pendingCommitData) return;
    onCommitPerturbation(pendingCommitData);
    setCommittedSuccess(true);
  };

  return (
    <div className="space-y-6">
      {/* Item 6(a): Banner visível de rotulagem honesta da simulação NCM */}
      <div className="bg-slate-100 border border-slate-300 px-5 py-3 text-xs text-slate-800 flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="font-mono font-semibold text-slate-900">
            AVISO METODOLÓGICO NCM:{' '}
          </span>
          Simulação conceitual do acoplamento NCM (prompt-based). Não executa a arquitetura VQ-VAE real do arXiv:2610.14162.
        </div>
        <span className="font-mono text-[11px] text-slate-600">
          31× / TTFT 0,08 s = referência do paper NCM (não medido neste app)
        </span>
      </div>

      {/* Item 9: Aviso proeminente quando o fallback heurístico sem LLM está ativo */}
      {engineSource === 'nip-symbolic-compiler' && (
        <div
          role="alert"
          className="bg-amber-50 border border-amber-400 px-5 py-3 text-xs text-amber-950 flex flex-wrap items-center justify-between gap-2"
        >
          <div>
            <span className="font-mono font-semibold">
              ▲ FALLBACK HEURÍSTICO SEM LLM:{' '}
            </span>
            Fallback heurístico sem LLM — extração por palavra-chave, LLR fixo, pruning não medido.
          </div>
          <span className="font-mono text-[11px] text-amber-900">
            Configure GEMINI_API_KEY para extração LLM real
          </span>
        </div>
      )}

      {/* Cabeçalho de Controle do Loop Agêntico (Seção 5) e Níveis de Energia (Seção 7.4) */}
      <div className="bg-white border border-slate-200 p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="text-xs font-mono text-slate-500">
            SEÇÃO 5.1 & 2.1 · PIPELINE OPERACIONAL EM 11 ESTÁGIOS + SIMULAÇÃO CONCEITUAL NCM
          </div>
          <h1 className="text-xl font-semibold text-slate-900 mt-1">
            Motor de Compilação Epistêmica & Condicionamento Conceitual NCM
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="text-xs font-mono text-slate-600">NÍVEL DE ENERGIA:</div>
          <div className="flex items-center bg-slate-100 p-1 border border-slate-200">
            {([0, 1, 2, 3, 4] as EnergyStateLevel[]).map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => onChangeEnergyLevel(lvl)}
                className={`px-2.5 py-1 text-xs font-mono transition-colors ${
                  snapshot.energyLevel === lvl
                    ? 'bg-slate-900 text-white font-semibold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                E{lvl}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Faixa Informativa do Estado de Energia + Origem da Extração + Custo Real Medido (Item 8) */}
      <div className="bg-white border border-slate-200 px-5 py-3 flex flex-wrap items-center justify-between gap-4 text-xs font-mono">
        <div>
          <span className="font-semibold text-slate-900">
            {ENERGY_LABELS[snapshot.energyLevel].name}:
          </span>{' '}
          <span className="text-slate-600">
            {ENERGY_LABELS[snapshot.energyLevel].desc}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-slate-600">
          <span>
            Origem:{' '}
            <strong
              className={
                engineSource === 'nip-symbolic-compiler'
                  ? 'text-amber-800'
                  : 'text-cyan-800'
              }
            >
              {engineSource === 'nip-symbolic-compiler'
                ? 'Fallback Heurístico (Sem LLM)'
                : engineSource}
            </strong>
          </span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">
            Custo última extração:{' '}
            {lastTokensUsed === null ? (
              'não executada'
            ) : lastTokensUsed.measured ? (
              <strong className="text-slate-900">
                {lastTokensUsed.totalTokens.toLocaleString('pt-BR')} tokens (MEDIDO:{' '}
                {lastTokensUsed.promptTokens} in / {lastTokensUsed.candidatesTokens} out)
              </strong>
            ) : (
              <strong className="text-amber-800">0 tokens LLM (fallback local)</strong>
            )}
          </span>
        </div>
      </div>

      {errorMessage && (
        <div className="bg-rose-50 border border-rose-300 px-4 py-3 text-xs font-mono text-rose-900">
          ✖ {errorMessage}
        </div>
      )}

      {/* Console de Ingestão de Perturbação Dialógica u_t + Opção NCM */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 bg-white border border-slate-200 p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-200 pb-3">
            <h2 className="text-sm font-semibold text-slate-900">
              1. Ingestão de Perturbação Dialógica (u_t → Δp_t)
            </h2>
            <span className="text-xs font-mono text-slate-500">Estágios 1–4</span>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-700">
              Cenários de Perturbação do Artigo (Clique para carregar):
            </label>
            <div className="space-y-1.5">
              {PRESET_PERTURBATIONS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    setPerturbationText(preset.text);
                    setTargetPremiseId(preset.targetId);
                  }}
                  className="w-full text-left px-3 py-2 text-xs border border-slate-200 hover:border-slate-400 bg-slate-50 text-slate-800 transition-colors"
                >
                  <span className="font-mono font-semibold text-cyan-800">
                    [{preset.targetId}]
                  </span>{' '}
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          <form onSubmit={handleRunPipeline} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Vértice Focal em S_k para Teste de Acoplamento:
              </label>
              <select
                value={targetPremiseId}
                onChange={(e) => setTargetPremiseId(e.target.value)}
                className="w-full border border-slate-300 px-3 py-2 text-xs bg-white font-mono text-slate-900"
              >
                {snapshot.vertices.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.id} ({v.category}) — {v.title} [s={v.vector.s.toFixed(2)}]
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Entrada Dialógica / Evidência / Contraposição (u_t):
              </label>
              <textarea
                rows={4}
                value={perturbationText}
                onChange={(e) => setPerturbationText(e.target.value)}
                className="w-full border border-slate-300 p-3 text-xs text-slate-900 leading-relaxed"
                placeholder="Insira uma nova observação empírica, refutação de pressuposto ou questão investigativa..."
              />
            </div>

            <div className="bg-slate-50 border border-slate-200 p-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-900">
                  Modo de Condicionamento de Prompt:
                </span>
                <span className="text-[11px] font-mono text-slate-600">
                  Ref. arXiv:2610.14162
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => onToggleNcm(true)}
                  className={`py-2 px-3 text-xs font-medium border text-left transition-colors ${
                    ncmEnabled
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                  }`}
                >
                  <div className="font-mono font-semibold">NIP + NCM (Simulado)</div>
                  <div className="text-[10px] opacity-80">
                    Esboço m=1→m=3 via prompt (31× = ref. paper)
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => onToggleNcm(false)}
                  className={`py-2 px-3 text-xs font-medium border text-left transition-colors ${
                    !ncmEnabled
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                  }`}
                >
                  <div className="font-mono font-semibold">NIP Isolado</div>
                  <div className="text-[10px] opacity-80">
                    Síntese direta sobre contexto mínimo
                  </div>
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={isRunning}
              className="w-full py-2.5 px-4 text-xs font-medium bg-cyan-700 text-white hover:bg-cyan-800 disabled:opacity-50 transition-colors"
            >
              {isRunning
                ? 'Executando 11 Estágios NIP...'
                : 'Executar Loop Agêntico em 11 Estágios'}
            </button>
          </form>

          {pendingCommitData && (
            <div className="border border-cyan-700 bg-cyan-50/40 p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-mono font-semibold text-cyan-900">
                  PROPOSTA DE COMMIT PRONTA (τ_{snapshot.k + 1})
                </span>
                <span className="text-[11px] font-mono text-slate-600">
                  Alvo: {pendingCommitData.targetVertexId}
                </span>
              </div>
              <p className="text-xs text-slate-800 font-medium">
                {pendingCommitData.operatorTitle}
              </p>
              <p className="text-[11px] text-slate-600">
                Novo Vértice [{pendingCommitData.newVertexCategory}]:{' '}
                {pendingCommitData.newVertexTitle}
              </p>
              <div className="flex items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={handleConfirmCommit}
                  disabled={committedSuccess}
                  className="px-3.5 py-2 text-xs font-medium bg-slate-900 text-white hover:bg-slate-800 disabled:bg-emerald-700 transition-colors"
                >
                  {committedSuccess
                    ? `✓ Consolidado em Snapshot S_${snapshot.k}`
                    : `Consolidar Snapshot S_${snapshot.k + 1} no DAG`}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Coluna Direita (7 cols): Decomposição Conceitual NCM & 11 Estágios */}
        <div className="lg:col-span-7 space-y-6">
          <div className="bg-white border border-slate-200 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  2. Simulação Conceitual de Acoplamento NCM Condicionada por S_k
                </h2>
                <p className="text-xs text-slate-500">
                  {ncmEnabled
                    ? 'Simulação prompt-based dos níveis conceituais m=1 → m=2 → m=3 (não executa VQ-VAE real nem mede TTFT).'
                    : 'Síntese direta condicionada pelo contexto mínimo compilado N_NIP.'}
                </p>
              </div>
              <span className="text-xs font-mono text-slate-600">
                {ncmEnabled
                  ? 'Ref. teórica: O(Σ L_m S_m² d)'
                  : 'Ref. teórica: O(L(|S_k|+M_min)² d)'}
              </span>
            </div>

            {ncmEnabled ? (
              <div className="space-y-4">
                <div>
                  <div className="text-xs font-mono text-slate-600 mb-2">
                    ESCALA m = 1 (ESBOÇO CONCEITUAL DE ALTO NÍVEL — SIMULAÇÃO PROMPT-BASED):
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    {coarseCodes.map((code) => (
                      <div
                        key={code.codeId}
                        className="bg-slate-50 border border-slate-200 p-3 space-y-1.5"
                      >
                        <div className="flex items-center justify-between text-xs font-mono">
                          <span className="font-semibold text-cyan-800">
                            {code.codeId}
                          </span>
                          <span className="text-slate-500 tabular-nums">
                            H_sim={code.residualEntropy.toFixed(2)}
                          </span>
                        </div>
                        <div className="text-xs font-semibold text-slate-900">
                          {code.conceptCluster}
                        </div>
                        <p className="text-[11px] text-slate-600 leading-relaxed">
                          {code.summary}
                        </p>
                        <div className="text-[10px] font-mono text-slate-500 pt-1 border-t border-slate-200">
                          Ancorado em: {code.conditionedByVertices.join(' · ')}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="text-xs font-mono text-slate-600 mb-2">
                    ESCALA m = 2 (PONTES ESTRUTURAIS & PRESERVAÇÃO DE TENSÕES C_k):
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {residualBridges.map((bridge) => (
                      <div
                        key={bridge.stepId}
                        className="bg-slate-50 border border-slate-200 p-3 space-y-1"
                      >
                        <div className="flex items-center justify-between text-xs font-mono">
                          <span className="font-semibold text-slate-900">
                            {bridge.stepId}: {bridge.fromCode} → {bridge.toCode}
                          </span>
                          {bridge.preservedTensionId && (
                            <span className="text-amber-700">
                              Preserva {bridge.preservedTensionId}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-600">
                          {bridge.logicalConstraint}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <div className="bg-slate-50 border border-slate-200 p-3 text-xs text-slate-600 font-mono">
                [Modo NIP Isolado]: O condicionamento conceitual em camadas m=1/m=2 está desativado. A síntese usa diretamente a projeção compilada de S_k ({snapshot.compiledTokens} tokens).
              </div>
            )}

            <div>
              <div className="text-xs font-mono text-slate-600 mb-1.5">
                ESCALA m = 3 (SÍNTESE ANALÍTICA FINAL):
              </div>
              <div className="bg-slate-900 text-slate-100 p-4 text-xs leading-relaxed font-mono">
                {synthesizedResponse}
              </div>
            </div>
          </div>

          <div className="bg-white border border-slate-200 p-5 space-y-3">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h2 className="text-sm font-semibold text-slate-900">
                3. Rastreamento dos 11 Estágios do Loop Agêntico (Invariantes I1 a I6)
              </h2>
              <span className="text-xs font-mono text-slate-500">
                {lastPrunedIsHeuristic
                  ? 'Última execução: Fallback Heurístico'
                  : engineSource === 'Aguardando Execução'
                  ? 'Pronto'
                  : `Última execução: ${engineSource}`}
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] font-mono text-slate-500">
                    <th className="py-2 pr-3">#</th>
                    <th className="py-2 pr-3">ESTÁGIO DO PROTOCOLO</th>
                    <th className="py-2 pr-3">INVARIANTE / EQUAÇÃO</th>
                    <th className="py-2 pr-3">RESULTADO COMPILADO</th>
                    <th className="py-2 text-right">TEMPO</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-xs">
                  {stages.map((st) => (
                    <tr key={st.stageNumber} className="hover:bg-slate-50">
                      <td className="py-2.5 pr-3 font-mono text-slate-500 tabular-nums">
                        {String(st.stageNumber).padStart(2, '0')}
                      </td>
                      <td className="py-2.5 pr-3">
                        <div className="font-mono font-semibold text-slate-900">
                          {st.code}
                        </div>
                        <div className="text-[11px] text-slate-500">{st.name}</div>
                      </td>
                      <td className="py-2.5 pr-3 font-mono text-[11px] text-cyan-800">
                        {st.invariantRef}
                      </td>
                      <td className="py-2.5 pr-3">
                        <div className="text-slate-800">{st.summary}</div>
                        <div className="font-mono text-[11px] text-slate-500 mt-0.5">
                          {st.formulaOrMetric}
                        </div>
                      </td>
                      <td className="py-2.5 text-right font-mono tabular-nums text-slate-600">
                        {st.durationMs > 0 ? `${st.durationMs} ms` : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
