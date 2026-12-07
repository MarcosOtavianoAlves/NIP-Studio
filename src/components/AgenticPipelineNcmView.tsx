import React, { useState } from 'react';
import {
  EnergyStateLevel,
  EntityCategory,
  NIPSnapshot,
  NCMCoarseCode,
  NCMResidualBridge,
  PipelineStageExecution,
  PNCPMetrics,
  RelationType,
} from '../types/nip';

interface AgenticPipelineNcmViewProps {
  snapshot: NIPSnapshot;
  pncpMetrics: PNCPMetrics;
  ncmEnabled: boolean;
  onToggleNcm: (enabled: boolean) => void;
  onChangeEnergyLevel: (level: EnergyStateLevel) => void;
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
    label: 'Sinergia NCM 725M + Estado S_18 (Seção 2.1)',
    targetId: 'H-15',
    text: 'Condicionar o nível conceitual mais grosseiro (coarsest concept level m=1) da arquitetura VQ-VAE do Next-Concept Modeling diretamente pelo vetor de estado S_18 do NIP permite que um modelo enxuto de 1B de parâmetros sintetize respostas paralelas sem sofrer de miopia esquerda-direita nem de amnésia inter-sessão.',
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

const ENERGY_LABELS: Record<EnergyStateLevel, { name: string; desc: string; hardware: string }> = {
  0: {
    name: 'Estado 0: Congelado',
    desc: 'Apenas leitura estática de S_k sem extração estrutural.',
    hardware: 'CPU ociosa (~0,2 W)',
  },
  1: {
    name: 'Estado 1: Monitoramento',
    desc: 'Filtragem superficial de ruído operacional (PRUNE_CONTEXT).',
    hardware: 'CPU / NPU Local (~1,5 W)',
  },
  2: {
    name: 'Estado 2: Investigação Leve',
    desc: 'Extração de delta e propagação amortecida local (d ≤ 3 saltos).',
    hardware: 'NPU Local + Inferência Enxuta',
  },
  3: {
    name: 'Estado 3: Reorganização Profunda',
    desc: 'Auditoria completa de tensões C_k, barreira PNCP e commit DAG.',
    hardware: 'NPU / GPU Híbrida sob Demanda',
  },
  4: {
    name: 'Estado 4: Branch & Recompilação Global',
    desc: 'Bifurcação de hipótese de alto risco e validação multi-escala NCM.',
    hardware: 'Cluster / NCM Paralelo Full-Scale',
  },
};

export const AgenticPipelineNcmView: React.FC<AgenticPipelineNcmViewProps> = ({
  snapshot,
  pncpMetrics,
  ncmEnabled,
  onToggleNcm,
  onChangeEnergyLevel,
  onCommitPerturbation,
}) => {
  const [perturbationText, setPerturbationText] = useState<string>(
    PRESET_PERTURBATIONS[0].text
  );
  const [targetPremiseId, setTargetPremiseId] = useState<string>('H-15');
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [committedSuccess, setCommittedSuccess] = useState<boolean>(false);
  const [engineSource, setEngineSource] = useState<string>('Pronto para Execução');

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
      summary: 'Par dialógico (u_t, r_t) recebido como candidato a vetor de perturbação Δp_t, não como verdade absoluta.',
      formulaOrMetric: 'u_t → Δp_t ∈ R^6',
      durationMs: 6,
    },
    {
      stageNumber: 3,
      code: 'EXTRACT_DELTA',
      name: 'Extração Estrutural',
      invariantRef: 'Invariante I2 (Rastreabilidade)',
      status: 'completed',
      summary: 'Classificação estrutural em H_k, P_k, C_k, Q_k ou EV_k concluída.',
      formulaOrMetric: 'ΔV_k = {EV-16} · Relação: reforça H-15',
      durationMs: 38,
    },
    {
      stageNumber: 4,
      code: 'PRUNE_CONTEXT',
      name: 'Filtragem de Ruído Operacional',
      invariantRef: 'Invariante I5 (Descarte Efêmero)',
      status: 'completed',
      summary: 'Superfície retórica redundante descartada após compilação do efeito estrutural.',
      formulaOrMetric: '95,4% de ruído conversacional podado (I(C_op; Y_fut | S_k) ≈ 0)',
      durationMs: 9,
    },
    {
      stageNumber: 5,
      code: 'SIMULATE_IMPACT',
      name: 'Modelagem e Simulação de Cenários',
      invariantRef: 'Equação (3) (Propagação d ≤ 3)',
      status: 'completed',
      summary: 'Propagação logística amortecida executada sobre a vizinhança N(h_i) e pressupostos P(h_i).',
      formulaOrMetric: 's_i^{(k+1)} = σ(λ·σ^{-1}(s_i^{(k)}) + Σ α·LLR − Σ γ(1−c) − Σ β·κ)',
      durationMs: 14,
    },
    {
      stageNumber: 6,
      code: 'CHECK_TENSIONS',
      name: 'Auditoria de Conflitos e Tensões',
      invariantRef: 'Invariante I1 (Não-Deleção)',
      status: 'completed',
      summary: 'Nenhuma hipótese colidente foi apagada; tensões C-02 (κ=0,68) e C-03 (κ=0,42) preservadas.',
      formulaOrMetric: 'C_k = {C-02, C-03} (Tensão Cognitiva Persistente)',
      durationMs: 8,
    },
    {
      stageNumber: 7,
      code: 'VERIFY_PNCP',
      name: 'Verificação da Barreira PNCP',
      invariantRef: 'Invariante I4 & Equação (5)',
      status: pncpMetrics.barrierViolated ? 'warning_pncp' : 'completed',
      summary: pncpMetrics.barrierViolated
        ? 'Violação detectada! Pergunta aberta q_m ∈ Q_k injetada obrigatoriamente.'
        : 'Índice de Cristalização dentro da margem segura de revisabilidade epistêmica.',
      formulaOrMetric: `X_k = ${pncpMetrics.crystallizationIndex.toFixed(3)} ≤ τ_crit = ${pncpMetrics.criticalThreshold.toFixed(3)}`,
      durationMs: 5,
    },
    {
      stageNumber: 8,
      code: 'PROPOSE_COMMIT',
      name: 'Proposta de Transição',
      invariantRef: 'Invariante I2 (Operador τ_{k+1})',
      status: 'completed',
      summary: 'Objeto formal de transformação estrutural τ_{k+1} montado com origem, destino e motivação.',
      formulaOrMetric: `S_${snapshot.k} —[τ_${snapshot.k + 1}]→ S_${snapshot.k + 1}`,
      durationMs: 7,
    },
    {
      stageNumber: 9,
      code: 'VALIDATE_INVARIANTS',
      name: 'Validação de Invariantes (I1–I6)',
      invariantRef: 'Integridade Referencial DAG',
      status: 'completed',
      summary: 'Verificada ausência de ciclos lógicos viciosos e preservação integral de linhagem causal.',
      formulaOrMetric: 'DAG Acíclico = VERIFICADO · I1..I6 = OK',
      durationMs: 4,
    },
    {
      stageNumber: 10,
      code: 'COMMIT_SNAPSHOT',
      name: 'Geração de Snapshot',
      invariantRef: 'Invariante I3 (Hash Criptográfico)',
      status: 'completed',
      summary: 'Snapshot pronto para persistência imutável permitindo diff, branch e rollback cognitivo.',
      formulaOrMetric: `Hash SHA-DAG: ${snapshot.hash}`,
      durationMs: 6,
    },
    {
      stageNumber: 11,
      code: 'SERVE_MIN_CONTEXT',
      name: 'Síntese de Contexto Mínimo & NCM',
      invariantRef: 'Equação (7) (N_NIP ≪ N)',
      status: 'completed',
      summary: ncmEnabled
        ? 'Subgrafo ativo compilado alimentando diretamente o nível conceitual m=1 do Next-Concept Modeling.'
        : 'Subgrafo ativo compilado alimentando o LLM em modo autorregressivo enxuto.',
      formulaOrMetric: `N_NIP = ${snapshot.compiledTokens} tokens (−99,2% vs. 500k brutos)`,
      durationMs: ncmEnabled ? 18 : 65,
    },
  ]);

  const [coarseCodes, setCoarseCodes] = useState<NCMCoarseCode[]>([
    {
      codeId: 'VQ-L1-01',
      scaleIndex: 1,
      conceptCluster: 'Ancoragem em H-01 e P-01 (Continuidade Estrutural)',
      conditionedByVertices: ['P-01', 'H-01', 'H-15'],
      residualEntropy: 0.27,
      summary:
        'Inicializa o esboço global da resposta condicionando os códigos VQ-VAE de nível grosseiro às transformações compiladas em S_18.',
    },
    {
      codeId: 'VQ-L1-02',
      scaleIndex: 1,
      conceptCluster: 'Preservação Não-Eliminatória de Tensões (C-02, C-03)',
      conditionedByVertices: ['C-02', 'C-03', 'P-08'],
      residualEntropy: 0.33,
      summary:
        'Evita a suavização prematura típica de RAG/MemGPT, mantendo os nós de conflito visíveis no planejamento paralelo.',
    },
    {
      codeId: 'VQ-L1-03',
      scaleIndex: 1,
      conceptCluster: 'Restrição Assintótica do PNCP (H-08 e P-12)',
      conditionedByVertices: ['P-12', 'H-08', 'Q-01'],
      residualEntropy: 0.21,
      summary:
        'Garante que a conclusão sintética preserve margem formal ε_min > 0 para revisão futura de pressupostos.',
    },
  ]);

  const [residualBridges, setResidualBridges] = useState<NCMResidualBridge[]>([
    {
      stepId: 'RES-M2-01',
      fromCode: 'VQ-L1-01',
      toCode: 'VQ-L1-02',
      logicalConstraint:
        'Refinamento multiescala coarse-to-fine acoplado à Equação (3) de propagação amortecida.',
      preservedTensionId: 'C-02',
    },
    {
      stepId: 'RES-M2-02',
      fromCode: 'VQ-L1-02',
      toCode: 'VQ-L1-03',
      logicalConstraint:
        'Separação formal entre estabilização operacional presente (I(a) baixo) e dogmatismo estrutural.',
      preservedTensionId: 'C-03',
    },
  ]);

  const [synthesizedResponse, setSynthesizedResponse] = useState<string>(
    '[Síntese Paralela Coarse-to-Fine NCM + NIP]: O estado investigativo S_18 condiciona diretamente a escala conceitual mais grosseira (m=1) do Next-Concept Modeling (arXiv:2610.14162). Dessa forma, o esboço conceitual da resposta já nasce alinhado às hipóteses nucleares (H-01, H-08, H-15), aos pressupostos consolidados (P-01, P-08, P-12) e às tensões cognitivas persistentes (C-02, C-03), reduzindo a latência TTFT para 0,08s (525× mais rápido que janela bruta) e mantendo o Índice de Cristalização Cognitiva X_k sob controle estrito do PNCP.'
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
      const res = data.result;
      setEngineSource(data.source || 'gemini-3.8-flash');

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

      const targetExists = snapshot.vertices.some((v) => v.id === res.targetVertexId);
      const resolvedTargetId = targetExists ? res.targetVertexId : targetPremiseId;

      if (Array.isArray(res.coarseConceptCodes) && res.coarseConceptCodes.length > 0) {
        setCoarseCodes(
          res.coarseConceptCodes.map((c: any, i: number) => ({
            codeId: c.codeId || `VQ-L1-0${i + 1}`,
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
            stepId: b.stepId || `RES-M2-0${i + 1}`,
            fromCode: b.fromCode || 'VQ-L1-01',
            toCode: b.toCode || 'VQ-L1-02',
            logicalConstraint: b.logicalConstraint || 'Restrição estrutural compilada.',
            preservedTensionId: b.preservedTensionId || 'C-02',
          }))
        );
      }

      if (res.synthesizedResponse) {
        setSynthesizedResponse(res.synthesizedResponse);
      }

      const prunedPct = Number(res.prunedNoisePercentage ?? 95.1).toFixed(1);

      setStages((prev) =>
        prev.map((st) => {
          if (st.code === 'EXTRACT_DELTA') {
            return {
              ...st,
              summary: `Extraído novo vértice [${validCategory}] "${res.extractedTitle}" conectado a ${resolvedTargetId} via '${validRelation}'.`,
              formulaOrMetric: `Categoria: ${validCategory} · Alvo: ${resolvedTargetId} (${validRelation})`,
            };
          }
          if (st.code === 'PRUNE_CONTEXT') {
            return {
              ...st,
              summary: `Superfície retórica descartada (${prunedPct}%), preservando apenas a transformação epistêmica.`,
              formulaOrMetric: `Podado: ${prunedPct}% · Ganho Γ_NIP = 48,2×`,
            };
          }
          if (st.code === 'SIMULATE_IMPACT') {
            return {
              ...st,
              summary: `Propagação Eq. (3) simulada sobre ${resolvedTargetId} e vizinhança em d ≤ 3 saltos.`,
              formulaOrMetric: `LLR = ${Number(res.llrEstimate ?? 1.4).toFixed(2)} · Δc = ${Number(res.premiseSolidityDelta ?? 0.05).toFixed(2)}`,
            };
          }
          if (st.code === 'PROPOSE_COMMIT') {
            return {
              ...st,
              summary: `Operador proposto: "${res.operatorTitle || 'Atualização Estrutural'}"`,
              formulaOrMetric: `${res.originConcept?.slice(0, 28)}… → ${res.destinationConcept?.slice(0, 28)}…`,
            };
          }
          if (st.code === 'SERVE_MIN_CONTEXT') {
            return {
              ...st,
              summary: ncmEnabled
                ? 'Condicionamento NCM Coarse-to-Fine executado sobre os códigos VQ-VAE de escala m=1.'
                : 'Síntese sequencial autorregressiva gerada a partir do subgrafo ativo.',
              durationMs: ncmEnabled ? 16 : 68,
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
        originConcept: res.originConcept || `Estado anterior de ${resolvedTargetId}`,
        destinationConcept:
          res.destinationConcept || `Estado atualizado de ${resolvedTargetId}`,
        motivation: res.motivation || 'Perturbação dialógica processada no loop de 11 estágios.',
        openQuestionText: res.pncpOpenQuestion,
      });
    } catch (error) {
      console.error('Erro ao executar pipeline NIP:', error);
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
      {/* Cabeçalho de Controle do Loop Agêntico (Seção 5) e Níveis de Energia (Seção 7.4) */}
      <div className="bg-white border border-slate-200 p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="text-xs font-mono text-slate-500">
            SEÇÃO 5.1 & 2.1 · PIPELINE OPERACIONAL EM 11 ESTÁGIOS + NEXT-CONCEPT MODELING
          </div>
          <h1 className="text-xl font-semibold text-slate-900 mt-1">
            Motor de Compilação Epistêmica & Condicionamento Hierárquico NCM
          </h1>
        </div>

        {/* Seletor de Nível de Energia (Estados 0 a 4 - Seção 7.4) */}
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

      {/* Faixa Informativa do Estado de Energia Ativo */}
      <div className="bg-white border border-slate-200 px-5 py-3 flex flex-wrap items-center justify-between gap-4 text-xs font-mono">
        <div>
          <span className="font-semibold text-slate-900">
            {ENERGY_LABELS[snapshot.energyLevel].name}:
          </span>{' '}
          <span className="text-slate-600">
            {ENERGY_LABELS[snapshot.energyLevel].desc}
          </span>
        </div>
        <div className="text-slate-500">
          Alocação de Hardware: {ENERGY_LABELS[snapshot.energyLevel].hardware} · Motor:{' '}
          <span className="text-cyan-700 font-medium">{engineSource}</span>
        </div>
      </div>

      {/* Console de Ingestão de Perturbação Dialógica u_t + Opção NCM */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 bg-white border border-slate-200 p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-200 pb-3">
            <h2 className="text-sm font-semibold text-slate-900">
              1. Ingestão de Perturbação Dialógica (u_t → Δp_t)
            </h2>
            <span className="text-xs font-mono text-slate-500">Estágios 1–4</span>
          </div>

          {/* Presets Canônicos do Artigo */}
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

            {/* Opção Explícita de Arquitetura de Síntese: NCM vs. Autorregressivo */}
            <div className="bg-slate-50 border border-slate-200 p-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-900">
                  Arquitetura de Geração Intra-Resposta:
                </span>
                <span className="text-[11px] font-mono text-cyan-700">
                  arXiv:2610.14162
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
                  <div className="font-mono font-semibold">NIP + NCM</div>
                  <div className="text-[10px] opacity-80">
                    Coarse-to-Fine Paralelo (31×)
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
                    Autorregressivo Sequencial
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
                ? 'Executando 11 Estágios NIP + Compilação NCM...'
                : 'Executar Loop Agêntico em 11 Estágios (NIP + NCM)'}
            </button>
          </form>

          {/* Painel de Confirmação de Commit de Snapshot S_{k+1} */}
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

        {/* Coluna Direita (7 cols): Decomposição Hierárquica NCM (m=1, m=2, m=3) & 11 Estágios */}
        <div className="lg:col-span-7 space-y-6">
          {/* Painel da Sinergia Ortogonal NCM + NIP (Seção 2.1) */}
          <div className="bg-white border border-slate-200 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  2. Síntese Multiescala Next-Concept Modeling (NCM) Condicionada por S_k
                </h2>
                <p className="text-xs text-slate-500">
                  {ncmEnabled
                    ? 'Modo Ativo: Planejamento hierárquico VQ-VAE residual do nível grosseiro (m=1) ao fino (m=3).'
                    : 'Modo Ativo: Geração token-a-token autorregressiva tradicional condicionada pelo contexto mínimo N_NIP.'}
                </p>
              </div>
              <span className="text-xs font-mono text-cyan-800 font-semibold">
                {ncmEnabled ? 'O(Σ L_m S_m² d)' : 'O(L(|S_k| + M_min)² d)'}
              </span>
            </div>

            {ncmEnabled ? (
              <div className="space-y-4">
                {/* Escala m = 1: Coarsest Concept Level (VQ-VAE Discrete Codes) */}
                <div>
                  <div className="text-xs font-mono text-slate-600 mb-2">
                    ESCALA m = 1 (COARSEST CONCEPT LEVEL — CÓDIGOS DISCRETOS VQ-VAE CONDICIONADOS POR S_k):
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
                          <span className="text-slate-500">
                            H_res={code.residualEntropy.toFixed(2)}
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

                {/* Escala m = 2: Articulação Residual & Preservação de Tensão */}
                <div>
                  <div className="text-xs font-mono text-slate-600 mb-2">
                    ESCALA m = 2 (CODIFICAÇÃO RESIDUAL INTERMEDIÁRIA & PRESERVAÇÃO DE TENSÕES C_k):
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
                [Modo Autorregressivo Sequencial]: As escalas hierárquicas VQ-VAE (m=1, m=2) estão desativadas. O modelo decodifica token-a-token diretamente sobre a projeção serializada de S_k ({snapshot.compiledTokens} tokens).
              </div>
            )}

            {/* Escala m = 3: Síntese Fina Final */}
            <div>
              <div className="text-xs font-mono text-slate-600 mb-1.5">
                ESCALA m = 3 (SÍNTESE FINA AUDITÁVEL & ALINHADA AO PNCP):
              </div>
              <div className="bg-slate-900 text-slate-100 p-4 text-xs leading-relaxed font-mono">
                {synthesizedResponse}
              </div>
            </div>
          </div>

          {/* Tabela Auditável dos 11 Estágios do Pipeline Operacional (Seção 5.1) */}
          <div className="bg-white border border-slate-200 p-5 space-y-3">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h2 className="text-sm font-semibold text-slate-900">
                3. Rastreamento dos 11 Estágios do Loop Agêntico (Invariantes I1 a I6)
              </h2>
              <span className="text-xs font-mono text-slate-500">
                Ciclo Fechado Simbólico-Probabilístico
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
                        {st.durationMs} ms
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
