import React, { useState } from 'react';
import {
  calculateTokenReductions,
  HASH_ALGORITHM,
  runPremiseContradictionValidation,
} from '../lib/nipMathEngine';
import {
  ContradictionValidationResult,
  EntityCategory,
  EpistemicVertex,
  NIPSnapshot,
  PNCPMetrics,
  PNCPParameters,
  PropagationParams,
  RelationType,
} from '../types/nip';

interface HypergraphWorkspaceProps {
  snapshot: NIPSnapshot;
  pncpParams: PNCPParameters;
  pncpMetrics: PNCPMetrics;
  propagationParams: PropagationParams;
  ncmEnabled: boolean;
  onToggleNcm: (enabled: boolean) => void;
  onUpdatePncpParams: (params: PNCPParameters) => void;
  onPerturbVertex: (vertexId: string, newStabilityOrKappa: number) => void;
  onAddVertexAndPropagate: (
    vertex: Omit<EpistemicVertex, 'x' | 'y'>,
    targetId: string,
    relation: RelationType,
    weight: number
  ) => void;
  onTriggerReflexiveExpansion: () => void;
  onResetSnapshot: () => void;
}

const CATEGORY_LABELS: Record<EntityCategory, string> = {
  H: 'Hipótese (H_k)',
  P: 'Pressuposto (P_k)',
  C: 'Conflito / Tensão (C_k)',
  Q: 'Pergunta Aberta (Q_k)',
  EV: 'Evidência Estrutural (EV_k)',
};

const CATEGORY_STROKES: Record<EntityCategory, string> = {
  H: '#0284c7',
  P: '#0f172a',
  C: '#d97706',
  Q: '#7c3aed',
  EV: '#059669',
};

const RELATION_COLORS: Record<RelationType, string> = {
  depende_de: '#64748b',
  reforca: '#059669',
  enfraquece: '#e11d48',
  contradiz: '#d97706',
  gera: '#0284c7',
  substitui: '#7c3aed',
};

export const HypergraphWorkspace: React.FC<HypergraphWorkspaceProps> = ({
  snapshot,
  pncpParams,
  pncpMetrics,
  propagationParams,
  ncmEnabled,
  onToggleNcm,
  onUpdatePncpParams,
  onPerturbVertex,
  onAddVertexAndPropagate,
  onTriggerReflexiveExpansion,
  onResetSnapshot,
}) => {
  const [selectedVertexId, setSelectedVertexId] = useState<string>('H-08');
  const [categoryFilter, setCategoryFilter] = useState<EntityCategory | 'ALL'>('ALL');
  const [showNewEntityModal, setShowNewEntityModal] = useState(false);
  const [validationResult, setValidationResult] =
    useState<ContradictionValidationResult | null>(null);

  // Estado para inserção manual de nova entidade epistêmica no hipergrafo
  const [newCategory, setNewCategory] = useState<EntityCategory>('EV');
  const [newTitle, setNewTitle] = useState('');
  const [newFormulation, setNewFormulation] = useState('');
  const [newTargetId, setNewTargetId] = useState('H-15');
  const [newRelation, setNewRelation] = useState<RelationType>('reforca');
  const [newInitialS, setNewInitialS] = useState(0.88);
  const [newLlr, setNewLlr] = useState(1.5);
  const [omitLlrForEstimation, setOmitLlrForEstimation] = useState(false);

  const selectedVertex =
    snapshot.vertices.find((v) => v.id === selectedVertexId) || snapshot.vertices[0];

  const visibleVertices =
    categoryFilter === 'ALL'
      ? snapshot.vertices
      : snapshot.vertices.filter((v) => v.category === categoryFilter);

  const visibleIds = new Set(visibleVertices.map((v) => v.id));
  const visibleEdges = snapshot.edges.filter(
    (e) => visibleIds.has(e.source) && visibleIds.has(e.target)
  );

  const reductions = calculateTokenReductions(snapshot);

  const radarAxes = [
    { key: 's', label: 's_i (Estab.)', val: selectedVertex.vector.s },
    { key: 'iota', label: 'ι_i (Influência)', val: selectedVertex.vector.iota },
    { key: 'kappa', label: 'κ_i (Tensão)', val: selectedVertex.vector.kappa },
    { key: 'nu', label: 'ν_i (Novidade)', val: selectedVertex.vector.nu },
    { key: 'delta', label: 'δ_i (Dep. Ext.)', val: selectedVertex.vector.delta },
    { key: 'mu', label: 'μ_i (Maturidade)', val: selectedVertex.vector.mu },
  ];

  const radarCenter = 110;
  const radarRadius = 74;
  const radarPolygonPoints = radarAxes
    .map((axis, idx) => {
      const angle = (Math.PI * 2 * idx) / radarAxes.length - Math.PI / 2;
      const r = axis.val * radarRadius;
      const x = radarCenter + r * Math.cos(angle);
      const y = radarCenter + r * Math.sin(angle);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  const handleCreateEntity = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newFormulation.trim()) return;
    const prefix = newCategory;
    const count =
      snapshot.vertices.filter((v) => v.category === newCategory).length + 16;
    const id = `${prefix}-${String(count).padStart(2, '0')}`;

    const isEv = newCategory === 'EV';

    onAddVertexAndPropagate(
      {
        id,
        category: newCategory,
        title: newTitle.trim(),
        formulation: newFormulation.trim(),
        statusLabel:
          newCategory === 'C' ? `κ = ${newInitialS.toFixed(2)} (Ativo)` : 'Ativo',
        origin: `Injetado em ${snapshot.id} -> ${newRelation} ${newTargetId}`,
        domain: 'Investigação Ativa',
        llr: isEv && !omitLlrForEstimation ? newLlr : undefined,
        llrEstimated: isEv && omitLlrForEstimation ? true : false,
        vector: {
          s: newInitialS,
          iota: 0.82,
          kappa: newCategory === 'C' ? newInitialS : 0.2,
          nu: 0.88,
          delta: 0.25,
          mu: 0.85,
        },
      },
      newTargetId,
      newRelation,
      0.85
    );

    setNewTitle('');
    setNewFormulation('');
    setShowNewEntityModal(false);
    setSelectedVertexId(id);
  };

  const handleRunContradictionTest = () => {
    const res = runPremiseContradictionValidation(
      snapshot,
      pncpParams.lambda,
      propagationParams
    );
    setValidationResult(res);
  };

  return (
    <div className="space-y-6">
      {/* Barra de Controle Superior do Snapshot e Opção NCM */}
      <div className="bg-white border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 font-mono">
            <span>SNAPSHOT ATIVO: {snapshot.id}</span>
            <span aria-hidden="true">·</span>
            <span>
              HASH ({HASH_ALGORITHM}): {snapshot.hash}
            </span>
            <span aria-hidden="true">·</span>
            <span>BRANCH: {snapshot.branch}</span>
            <span aria-hidden="true">·</span>
            <span>ENERGIA: ESTADO {snapshot.energyLevel}</span>
          </div>
          <h1 className="text-xl font-semibold text-slate-900 mt-1">
            Hipergrafo Investigativo Versionado S_k = (V_k, E_k, T_k, Φ_k)
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Segmented Control para Modo NCM (simulação conceitual prompt-based) */}
          <div className="flex items-center bg-slate-100 p-1 border border-slate-200">
            <button
              type="button"
              onClick={() => onToggleNcm(true)}
              className={`px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                ncmEnabled
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              NIP + NCM (Simulação Conceitual)
            </button>
            <button
              type="button"
              onClick={() => onToggleNcm(false)}
              className={`px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                !ncmEnabled
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              NIP Isolado (Autorregressivo)
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowNewEntityModal((prev) => !prev)}
            className="px-3.5 py-2 text-xs font-medium bg-cyan-700 text-white hover:bg-cyan-800 transition-colors whitespace-nowrap shrink-0"
          >
            + Injetar Vértice Epistêmico
          </button>

          <button
            type="button"
            onClick={() => {
              onResetSnapshot();
              setValidationResult(null);
            }}
            className="px-3 py-2 text-xs font-medium border border-slate-300 text-slate-700 hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0"
          >
            Restaurar S_18 Canônico
          </button>
        </div>
      </div>

      {/* Aviso explícito quando a barreira PNCP (Eq. 5) torna-se insatisfazível (\tau_crit < 0) */}
      {!pncpMetrics.barrierSatisfiable && (
        <div
          role="alert"
          className="bg-rose-50 border border-rose-300 px-4 py-3 text-xs text-rose-900 flex flex-wrap items-center justify-between gap-2"
        >
          <div className="font-medium">
            ▲ Barreira PNCP insatisfazível com estes parâmetros — recalibre ε_min, η ou τ_mat.
          </div>
          <div className="font-mono tabular-nums text-rose-800">
            τ_crit = {pncpMetrics.criticalThreshold.toFixed(6)} (&lt; 0, sem piso artificial)
          </div>
        </div>
      )}

      {/* Modal / Painel Expansível para Injetar Novo Vértice Epistêmico */}
      {showNewEntityModal && (
        <form
          onSubmit={handleCreateEntity}
          className="bg-white border border-slate-300 p-5 space-y-4"
        >
          <div className="flex items-center justify-between border-b border-slate-200 pb-3">
            <h2 className="text-sm font-semibold text-slate-900">
              Injetar Nova Entidade Epistêmica em V_k e Propagar Impacto (Equação 3, offset = {propagationParams.equilibriumOffset})
            </h2>
            <button
              type="button"
              onClick={() => setShowNewEntityModal(false)}
              className="text-xs text-slate-500 hover:text-slate-900"
            >
              Fechar
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Partição Epistêmica
              </label>
              <select
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value as EntityCategory)}
                className="w-full border border-slate-300 px-3 py-2 text-xs bg-white text-slate-900"
              >
                <option value="EV">Evidência Estrutural (EV_k)</option>
                <option value="H">Hipótese (H_k)</option>
                <option value="P">Pressuposto (P_k)</option>
                <option value="C">Tensão Cognitiva Persistente (C_k)</option>
                <option value="Q">Pergunta Aberta (Q_k)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Conectar ao Vértice Alvo
              </label>
              <select
                value={newTargetId}
                onChange={(e) => setNewTargetId(e.target.value)}
                className="w-full border border-slate-300 px-3 py-2 text-xs bg-white text-slate-900 font-mono"
              >
                {snapshot.vertices.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.id} — {v.title}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Tipologia Relacional (R)
              </label>
              <select
                value={newRelation}
                onChange={(e) => setNewRelation(e.target.value as RelationType)}
                className="w-full border border-slate-300 px-3 py-2 text-xs bg-white text-slate-900 font-mono"
              >
                <option value="reforca">reforça</option>
                <option value="enfraquece">enfraquece</option>
                <option value="contradiz">contradiz</option>
                <option value="depende_de">depende_de</option>
                <option value="gera">gera</option>
                <option value="substitui">substitui</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700">
                {newCategory === 'EV' && !omitLlrForEstimation
                  ? `Razão LLR(e_m | h_i): ${newLlr.toFixed(2)}`
                  : `Estabilidade Inicial s_i: ${newInitialS.toFixed(2)}`}
              </label>
              {newCategory === 'EV' && !omitLlrForEstimation ? (
                <input
                  type="range"
                  min="-2.5"
                  max="2.5"
                  step="0.05"
                  value={newLlr}
                  onChange={(e) => setNewLlr(parseFloat(e.target.value))}
                  className="w-full accent-cyan-700"
                />
              ) : (
                <input
                  type="range"
                  min="0.10"
                  max="0.98"
                  step="0.02"
                  value={newInitialS}
                  onChange={(e) => setNewInitialS(parseFloat(e.target.value))}
                  className="w-full accent-cyan-700"
                />
              )}
              {newCategory === 'EV' && (
                <label className="flex items-center gap-1.5 text-[11px] text-slate-600 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={omitLlrForEstimation}
                    onChange={(e) => setOmitLlrForEstimation(e.target.checked)}
                    className="accent-slate-900"
                  />
                  Omitir LLR explícito (marcar como LLR estimado)
                </label>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Título Sintético
              </label>
              <input
                type="text"
                required
                placeholder="Ex: Validação em NPU de Borda 4-bit"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                className="w-full border border-slate-300 px-3 py-2 text-xs text-slate-900"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Formulação Estrutural Compilada
              </label>
              <input
                type="text"
                required
                placeholder="Ex: A execução do loop NIP em Estado 1 mantém invariantes I1-I6."
                value={newFormulation}
                onChange={(e) => setNewFormulation(e.target.value)}
                className="w-full border border-slate-300 px-3 py-2 text-xs text-slate-900"
              />
            </div>
          </div>

          <div className="flex justify-end gap-3">
            <button
              type="submit"
              className="px-4 py-2 text-xs font-medium bg-slate-900 text-white hover:bg-slate-800 transition-colors"
            >
              Compilar no Grafo e Executar Propagação (d ≤ 3 saltos)
            </button>
          </div>
        </form>
      )}

      {/* Faixa de Telemetria Matemática: Eq. (4), Pressão Auxiliar, Eq. (5), Contabilidade Separada */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        {/* Card 1: X_k (Eq. 4) + Pressão Auxiliar com Tooltip */}
        <div className="bg-white border border-slate-200 p-4">
          <div className="text-xs text-slate-500 font-mono">
            ÍNDICE DE CRISTALIZAÇÃO X_k (EQ. 4)
          </div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-mono font-semibold tabular-nums text-slate-900">
              {pncpMetrics.crystallizationIndex.toFixed(6)}
            </span>
            <span className="text-xs font-mono text-slate-500 tabular-nums">
              / τ_crit {pncpMetrics.criticalThreshold.toFixed(4)}
            </span>
          </div>
          <div
            className="mt-1.5 text-xs font-mono text-slate-600 cursor-help"
            title={`Pressão de Cristalização Auxiliar (${pncpMetrics.formulaMeta.version}): blend heurístico w=[${pncpMetrics.formulaMeta.blendWeights.join(
              ', '
            )}], exp=${pncpMetrics.formulaMeta.confidenceExponent}, offset=${
              pncpMetrics.formulaMeta.confidenceOffset
            }, damping=${pncpMetrics.formulaMeta.questionDampingPerQ}/Q (cap ${
              pncpMetrics.formulaMeta.questionDampingCap
            }). Diferente da Eq. (4) pura (1 − H/log2(M)), captura convergência conjunta de s_i alto.`}
          >
            Pressão auxiliar:{' '}
            <span className="font-semibold text-slate-800 tabular-nums">
              {pncpMetrics.crystallizationPressure.toFixed(4)}
            </span>{' '}
            <span className="underline decoration-dotted text-slate-400">
              (info)
            </span>
          </div>
          <div className="mt-1.5 text-xs font-mono">
            {!pncpMetrics.barrierSatisfiable ? (
              <span className="text-rose-700 font-medium">
                ✖ INSATISFAZÍVEL (τ_crit &lt; 0)
              </span>
            ) : pncpMetrics.barrierViolated ? (
              <span className="text-rose-700 font-medium">
                ▲ BARREIRA PNCP VIOLADA — EXPANSÃO ATIVA
              </span>
            ) : (
              <span className="text-emerald-700 font-medium tabular-nums">
                ● NOMINAL (Margem: +{pncpMetrics.marginRemaining.toFixed(4)})
              </span>
            )}
          </div>
        </div>

        {/* Card 2: Entropia de Shannon */}
        <div className="bg-white border border-slate-200 p-4">
          <div className="text-xs text-slate-500 font-mono">
            ENTROPIA DE SHANNON H(H_k)
          </div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-mono font-semibold tabular-nums text-slate-900">
              {pncpMetrics.shannonEntropy.toFixed(6)}
            </span>
            <span className="text-xs font-mono text-slate-500 tabular-nums">
              bits (Máx: {pncpMetrics.maxEntropy.toFixed(3)})
            </span>
          </div>
          <div className="mt-2 text-xs text-slate-500 font-mono">
            Hipótese Dominante: {pncpMetrics.dominantHypothesisId || 'N/A'}
          </div>
          <div className="mt-1 text-[11px] text-slate-500 font-mono tabular-nums">
            Maturidade μ̄_k = {pncpMetrics.meanEmpiricalMaturity.toFixed(4)} · |V_k| ={' '}
            {snapshot.vertices.length}
          </div>
        </div>

        {/* Card 3: Contabilidade de Tokens Separada (Item 4) */}
        <div className="bg-white border border-slate-200 p-4">
          <div className="text-xs text-slate-500 font-mono">
            COMPACTAÇÃO DE TOKENS ({snapshot.compiledTokens} TOK)
          </div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-mono font-semibold tabular-nums text-slate-900">
              −{reductions.reductionVsDialoguePercent.toFixed(1)}%
            </span>
            <span className="text-xs font-mono text-slate-500">
              vs. diálogo tokenizado
            </span>
          </div>
          <div className="mt-1.5 text-xs font-mono text-slate-600 tabular-nums">
            Diálogo: {snapshot.rawWordsEquivalent.toLocaleString('pt-BR')} pal. ≈{' '}
            {snapshot.dialogueTokens.toLocaleString('pt-BR')} tok (×1,35)
          </div>
          <div className="mt-1 text-[11px] font-mono text-cyan-800 tabular-nums">
            vs. cenário Tabela 2 ({snapshot.scenarioCumulativeTokens.toLocaleString('pt-BR')} tok): −
            {reductions.reductionVsScenarioPercent.toFixed(1)}%
          </div>
        </div>

        {/* Card 4: Rotulagem Honesta do NCM (Item 6) */}
        <div className="bg-white border border-slate-200 p-4">
          <div className="text-xs text-slate-500 font-mono">
            MODO NCM (SIMULAÇÃO CONCEITUAL)
          </div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-lg font-mono font-semibold text-cyan-800">
              {ncmEnabled ? 'Prompt Condicionado' : 'Autorregressivo NIP'}
            </span>
          </div>
          <div className="mt-1.5 text-[11px] text-slate-600 font-mono">
            Ref. paper NCM (não medido neste app): TTFT 0,08 s / até 31×
          </div>
          <div className="mt-1 text-[11px] text-slate-500 font-mono">
            Sem execução real de VQ-VAE nesta interface
          </div>
        </div>
      </div>

      {/* Console Assimétrico Principal: 3 Colunas */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Coluna Esquerda (3 cols): Calibração Eq. (5) + Perturbação de Pressupostos + Teste de Validação */}
        <div className="lg:col-span-3 bg-white border border-slate-200 p-4 space-y-5">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Calibração da Barreira PNCP (Eq. 5)
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Sem piso artificial: se τ_crit &lt; 0, o regime é sinalizado como insatisfazível.
            </p>
          </div>

          <div className="space-y-3 border-t border-slate-200 pt-3">
            <div>
              <div className="flex justify-between text-xs font-mono">
                <span className="text-slate-700">Irreversibilidade I(a)</span>
                <span className="font-semibold text-slate-900 tabular-nums">
                  {pncpParams.irreversibility.toFixed(2)}
                </span>
              </div>
              <input
                type="range"
                min="0"
                max="1"
                step="0.02"
                value={pncpParams.irreversibility}
                onChange={(e) =>
                  onUpdatePncpParams({
                    ...pncpParams,
                    irreversibility: parseFloat(e.target.value),
                  })
                }
                className="w-full accent-slate-900 mt-1"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs font-mono">
                <span className="text-slate-700">Margem Mínima ε_min</span>
                <span className="font-semibold text-slate-900 tabular-nums">
                  {pncpParams.epsilonMin.toFixed(2)}
                </span>
              </div>
              <input
                type="range"
                min="0.05"
                max="0.50"
                step="0.01"
                value={pncpParams.epsilonMin}
                onChange={(e) =>
                  onUpdatePncpParams({
                    ...pncpParams,
                    epsilonMin: parseFloat(e.target.value),
                  })
                }
                className="w-full accent-slate-900 mt-1"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs font-mono">
                <span className="text-slate-700">Amplificador de Cautela η</span>
                <span className="font-semibold text-slate-900 tabular-nums">
                  {pncpParams.eta.toFixed(2)}
                </span>
              </div>
              <input
                type="range"
                min="0.20"
                max="2.50"
                step="0.05"
                value={pncpParams.eta}
                onChange={(e) =>
                  onUpdatePncpParams({
                    ...pncpParams,
                    eta: parseFloat(e.target.value),
                  })
                }
                className="w-full accent-slate-900 mt-1"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs font-mono">
                <span className="text-slate-700">Peso Maturidade τ_mat</span>
                <span className="font-semibold text-slate-900 tabular-nums">
                  {pncpParams.tauMat.toFixed(2)}
                </span>
              </div>
              <input
                type="range"
                min="0.00"
                max="1.20"
                step="0.02"
                value={pncpParams.tauMat}
                onChange={(e) =>
                  onUpdatePncpParams({
                    ...pncpParams,
                    tauMat: parseFloat(e.target.value),
                  })
                }
                className="w-full accent-slate-900 mt-1"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs font-mono">
                <span className="text-slate-700">Retenção Temporal λ (Eq. 3)</span>
                <span className="font-semibold text-slate-900 tabular-nums">
                  {pncpParams.lambda.toFixed(2)}
                </span>
              </div>
              <input
                type="range"
                min="0.50"
                max="1.00"
                step="0.02"
                value={pncpParams.lambda}
                onChange={(e) =>
                  onUpdatePncpParams({
                    ...pncpParams,
                    lambda: parseFloat(e.target.value),
                  })
                }
                className="w-full accent-slate-900 mt-1"
              />
            </div>
          </div>

          {/* Fórmula Ativa Eq. (5) + Botão de Expansão Reflexiva */}
          <div className="border-t border-slate-200 pt-3 space-y-2">
            <div className="text-xs font-mono text-slate-600">
              EQ. (4) vs. EQ. (5) (SEM PISO):
            </div>
            <div className="bg-slate-50 border border-slate-200 p-2.5 text-[11px] font-mono text-slate-800 tabular-nums">
              X_k ({pncpMetrics.crystallizationIndex.toFixed(6)}) ≤ 1 −{' '}
              {pncpParams.epsilonMin.toFixed(2)}·exp({pncpParams.eta.toFixed(2)}·
              {pncpParams.irreversibility.toFixed(2)} − {pncpParams.tauMat.toFixed(2)}·
              {pncpMetrics.meanEmpiricalMaturity.toFixed(2)}) ={' '}
              {pncpMetrics.criticalThreshold.toFixed(6)}
            </div>
            <button
              type="button"
              onClick={onTriggerReflexiveExpansion}
              className={`w-full py-2 px-3 text-xs font-medium transition-colors ${
                pncpMetrics.barrierViolated
                  ? 'bg-rose-700 text-white hover:bg-rose-800'
                  : 'bg-slate-900 text-white hover:bg-slate-800'
              }`}
            >
              Acionar Expansão Reflexiva (Injetar Q_k)
            </button>
          </div>

          {/* Perturbação Rápida de Pressupostos Subjacentes c(p_j) */}
          <div className="border-t border-slate-200 pt-3 space-y-3">
            <h3 className="text-xs font-semibold text-slate-900">
              Propagação Local c(p_j) (Eq. 3 · offset = {propagationParams.equilibriumOffset})
            </h3>
            <p className="text-[11px] text-slate-500">
              Reduza um pressuposto para propagar decaimento apenas nos ramos dependentes (d ≤ {propagationParams.hops} saltos):
            </p>
            {snapshot.vertices
              .filter((v) => v.category === 'P')
              .map((premise) => (
                <div key={premise.id} className="space-y-1">
                  <div className="flex justify-between text-xs font-mono">
                    <button
                      type="button"
                      onClick={() => setSelectedVertexId(premise.id)}
                      className="text-left font-medium text-slate-800 hover:text-cyan-700"
                    >
                      {premise.id} ({premise.title.slice(0, 18)}…)
                    </button>
                    <span className="tabular-nums text-slate-900 font-semibold">
                      c = {premise.vector.s.toFixed(2)}
                    </span>
                  </div>
                  <input
                    type="range"
                    min="0.05"
                    max="0.98"
                    step="0.02"
                    value={premise.vector.s}
                    onChange={(e) =>
                      onPerturbVertex(premise.id, parseFloat(e.target.value))
                    }
                    className="w-full accent-cyan-700"
                  />
                </div>
              ))}
          </div>

          {/* Item 7(d): Teste Executável de Validação de Contradição em P-01 */}
          <div className="border-t border-slate-200 pt-3 space-y-2">
            <button
              type="button"
              onClick={handleRunContradictionTest}
              className="w-full py-2 px-3 text-xs font-medium border border-cyan-700 text-cyan-800 hover:bg-cyan-50 transition-colors"
            >
              Validar Contradição em P-01 (Seção 6 · offset=0)
            </button>
            {validationResult && (
              <div
                className={`p-2.5 text-[11px] font-mono border leading-relaxed ${
                  validationResult.passed
                    ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                    : 'bg-rose-50 border-rose-300 text-rose-900'
                }`}
              >
                <div className="font-semibold">
                  {validationResult.passed
                    ? '✓ TESTE APROVADO (offset = 0)'
                    : '✖ TESTE FALHOU'}
                </div>
                <div className="mt-1">{validationResult.summary}</div>
                <div className="mt-1 text-[10px] text-slate-600">
                  Subgrafo afetado: {validationResult.affectedBranchIds.join(' · ')}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Coluna Central (6 cols): Visualizador Interativo do Hipergrafo S_k */}
        <div className="lg:col-span-6 bg-white border border-slate-200 p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
            <div className="flex flex-wrap items-center gap-1 bg-slate-100 p-1">
              {(['ALL', 'H', 'P', 'C', 'EV', 'Q'] as const).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  className={`px-2.5 py-1 text-xs font-mono transition-colors whitespace-nowrap shrink-0 ${
                    categoryFilter === cat
                      ? 'bg-white text-slate-900 font-semibold shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {cat === 'ALL' ? 'Todos (V_k)' : `${cat}_k`}
                </button>
              ))}
            </div>
            <span className="text-xs font-mono text-slate-500">
              Clique em um vértice para inspecionar Φ_k(v)
            </span>
          </div>

          <div className="relative bg-slate-50 border border-slate-200 overflow-x-auto">
            <svg
              viewBox="0 0 1160 540"
              className="w-full h-[440px] select-none cursor-crosshair"
            >
              <defs>
                <marker
                  id="arrow-default"
                  viewBox="0 0 10 10"
                  refX="28"
                  refY="5"
                  markerWidth="6"
                  markerHeight="6"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="#64748b" />
                </marker>
              </defs>

              <g stroke="#e2e8f0" strokeWidth="1">
                <line x1="280" y1="0" x2="280" y2="540" strokeDasharray="4 4" />
                <line x1="590" y1="0" x2="590" y2="540" strokeDasharray="4 4" />
                <line x1="890" y1="0" x2="890" y2="540" strokeDasharray="4 4" />
              </g>

              <g className="font-mono text-[11px]" fill="#64748b">
                <text x="40" y="26">
                  CAMADA 1: PRESSUPOSTOS (P_k)
                </text>
                <text x="330" y="26">
                  CAMADA 2: HIPÓTESES NÚCLEO (H_k)
                </text>
                <text x="630" y="26">
                  CAMADA 3: SÍNTESE & TENSÕES (C_k)
                </text>
                <text x="920" y="26">
                  CAMADA 4: EVIDÊNCIAS & Q_k
                </text>
              </g>

              {visibleEdges.map((edge) => {
                const sourceNode = snapshot.vertices.find((v) => v.id === edge.source);
                const targetNode = snapshot.vertices.find((v) => v.id === edge.target);
                if (!sourceNode || !targetNode) return null;

                const isHighlighted =
                  selectedVertex.id === edge.source || selectedVertex.id === edge.target;
                const strokeColor = RELATION_COLORS[edge.relation] || '#64748b';
                const midX = (sourceNode.x + targetNode.x) / 2;
                const midY = (sourceNode.y + targetNode.y) / 2 - 8;

                return (
                  <g key={edge.id} opacity={isHighlighted ? 1 : 0.55}>
                    <line
                      x1={sourceNode.x}
                      y1={sourceNode.y}
                      x2={targetNode.x}
                      y2={targetNode.y}
                      stroke={strokeColor}
                      strokeWidth={isHighlighted ? 2.4 : 1.4}
                      strokeDasharray={
                        edge.relation === 'contradiz' || edge.relation === 'enfraquece'
                          ? '5 4'
                          : undefined
                      }
                      markerEnd="url(#arrow-default)"
                    />
                    <rect
                      x={midX - 38}
                      y={midY - 9}
                      width="76"
                      height="15"
                      fill="#f8fafc"
                      stroke="#cbd5e1"
                      strokeWidth="0.7"
                    />
                    <text
                      x={midX}
                      y={midY + 2}
                      textAnchor="middle"
                      fill={strokeColor}
                      className="font-mono text-[10px] font-medium"
                    >
                      {edge.relation}
                    </text>
                  </g>
                );
              })}

              {visibleVertices.map((vertex) => {
                const isSelected = vertex.id === selectedVertex.id;
                const stroke = CATEGORY_STROKES[vertex.category];
                const barWidth = Math.max(8, Math.round(vertex.vector.s * 84));

                return (
                  <g
                    key={vertex.id}
                    transform={`translate(${vertex.x - 56}, ${vertex.y - 30})`}
                    onClick={() => setSelectedVertexId(vertex.id)}
                    className="cursor-pointer"
                  >
                    <rect
                      width="116"
                      height="62"
                      fill={isSelected ? '#ffffff' : '#f8fafc'}
                      stroke={stroke}
                      strokeWidth={isSelected ? '2.5' : '1.25'}
                    />
                    <rect x="0" y="0" width="116" height="16" fill={stroke} />
                    <text
                      x="6"
                      y="11.5"
                      fill="#ffffff"
                      className="font-mono text-[10px] font-semibold"
                    >
                      {vertex.id} · {vertex.category}
                    </text>
                    <text
                      x="110"
                      y="11.5"
                      textAnchor="end"
                      fill="#ffffff"
                      className="font-mono text-[10px]"
                    >
                      {vertex.category === 'C'
                        ? `κ=${vertex.vector.kappa.toFixed(2)}`
                        : `s=${vertex.vector.s.toFixed(2)}`}
                    </text>

                    <text
                      x="6"
                      y="32"
                      fill="#0f172a"
                      className="text-[10.5px] font-medium"
                    >
                      {vertex.title.length > 18
                        ? `${vertex.title.slice(0, 17)}…`
                        : vertex.title}
                    </text>

                    <rect x="6" y="42" width="84" height="5" fill="#e2e8f0" />
                    <rect x="6" y="42" width={barWidth} height="5" fill={stroke} />
                    <text
                      x="6"
                      y="56"
                      fill="#64748b"
                      className="font-mono text-[9px]"
                    >
                      {vertex.category === 'EV' && vertex.llrEstimated
                        ? 'LLR estimado'
                        : vertex.statusLabel.slice(0, 18)}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 font-mono pt-1">
            <div>
              <span>P_k: Pressupostos</span>
              <span className="mx-2">·</span>
              <span className="text-sky-700">H_k: Hipóteses</span>
              <span className="mx-2">·</span>
              <span className="text-amber-700">C_k: Tensões Persistentes</span>
              <span className="mx-2">·</span>
              <span className="text-emerald-700">EV_k: Evidências</span>
              <span className="mx-2">·</span>
              <span className="text-violet-700">Q_k: Perguntas Abertas</span>
            </div>
            <div>Propagação local: d ≤ {propagationParams.hops} saltos · offset = {propagationParams.equilibriumOffset}</div>
          </div>
        </div>

        {/* Coluna Direita (3 cols): Inspetor do Vetor de Estado 6D \Phi_k(v) (Equação 2) */}
        <div className="lg:col-span-3 bg-white border border-slate-200 p-4 space-y-4">
          <div className="border-b border-slate-200 pb-3">
            <div className="text-xs font-mono text-slate-500">
              {CATEGORY_LABELS[selectedVertex.category]} · {selectedVertex.id}
            </div>
            <h2 className="text-base font-semibold text-slate-900 mt-0.5">
              {selectedVertex.title}
            </h2>
            <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
              {selectedVertex.formulation}
            </p>
            <div className="mt-2 text-[11px] font-mono text-slate-500 space-y-0.5">
              <div>
                <span>Linhagem: {selectedVertex.origin}</span>
                <span className="mx-1.5">·</span>
                <span>Status: {selectedVertex.statusLabel}</span>
              </div>
              {selectedVertex.category === 'EV' && (
                <div className="pt-1">
                  {selectedVertex.llr !== undefined && !selectedVertex.llrEstimated ? (
                    <span className="text-emerald-700 font-semibold">
                      LLR explícito: {selectedVertex.llr.toFixed(2)}
                    </span>
                  ) : (
                    <span className="text-amber-800 font-semibold">
                      ▲ LLR estimado (ausente no vértice — estimado de s_i ×{' '}
                      {propagationParams.llrFallbackMultiplier})
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between text-xs font-mono text-slate-700 mb-1">
              <span>VETOR DE ESTADO v({selectedVertex.id}) ∈ [0,1]⁶</span>
              <span>Eq. (2)</span>
            </div>
            <div className="bg-slate-50 border border-slate-200 flex justify-center py-2">
              <svg width="220" height="220" viewBox="0 0 220 220">
                {[0.25, 0.5, 0.75, 1.0].map((level) => {
                  const pts = radarAxes
                    .map((_, idx) => {
                      const angle =
                        (Math.PI * 2 * idx) / radarAxes.length - Math.PI / 2;
                      const r = level * radarRadius;
                      const x = radarCenter + r * Math.cos(angle);
                      const y = radarCenter + r * Math.sin(angle);
                      return `${x.toFixed(1)},${y.toFixed(1)}`;
                    })
                    .join(' ');
                  return (
                    <polygon
                      key={level}
                      points={pts}
                      fill="none"
                      stroke="#cbd5e1"
                      strokeWidth="0.8"
                    />
                  );
                })}

                {radarAxes.map((axis, idx) => {
                  const angle =
                    (Math.PI * 2 * idx) / radarAxes.length - Math.PI / 2;
                  const x = radarCenter + radarRadius * Math.cos(angle);
                  const y = radarCenter + radarRadius * Math.sin(angle);
                  const lx = radarCenter + (radarRadius + 24) * Math.cos(angle);
                  const ly = radarCenter + (radarRadius + 16) * Math.sin(angle);
                  return (
                    <g key={axis.key}>
                      <line
                        x1={radarCenter}
                        y1={radarCenter}
                        x2={x}
                        y2={y}
                        stroke="#cbd5e1"
                        strokeWidth="0.8"
                      />
                      <text
                        x={lx}
                        y={ly + 3}
                        textAnchor="middle"
                        fill="#334155"
                        className="font-mono text-[9.5px] font-medium"
                      >
                        {axis.key.toUpperCase()}={axis.val.toFixed(2)}
                      </text>
                    </g>
                  );
                })}

                <polygon
                  points={radarPolygonPoints}
                  fill="rgba(2, 132, 199, 0.22)"
                  stroke="#0284c7"
                  strokeWidth="2"
                />
              </svg>
            </div>
          </div>

          <div className="space-y-2 border-t border-slate-200 pt-3">
            {radarAxes.map((axis) => (
              <div
                key={axis.key}
                className="flex items-center justify-between text-xs font-mono"
              >
                <span className="text-slate-600">{axis.label}</span>
                <div className="flex items-center gap-2">
                  <div className="w-24 h-2 bg-slate-200 overflow-hidden">
                    <div
                      className="h-full bg-slate-900"
                      style={{ width: `${Math.round(axis.val * 100)}%` }}
                    />
                  </div>
                  <span className="tabular-nums font-semibold text-slate-900 w-10 text-right">
                    {axis.val.toFixed(2)}
                  </span>
                </div>
              </div>
            ))}
          </div>

          <div className="border-t border-slate-200 pt-3 space-y-1.5">
            <div className="flex justify-between text-xs font-mono">
              <span className="text-slate-700">
                Perturbar {selectedVertex.category === 'C' ? 'κ_l' : 's_i'} de{' '}
                {selectedVertex.id}
              </span>
              <span className="font-semibold text-cyan-700 tabular-nums">
                {selectedVertex.vector.s.toFixed(3)}
              </span>
            </div>
            <input
              type="range"
              min="0.05"
              max="0.98"
              step="0.01"
              value={selectedVertex.vector.s}
              onChange={(e) =>
                onPerturbVertex(selectedVertex.id, parseFloat(e.target.value))
              }
              className="w-full accent-cyan-700"
            />
            <p className="text-[11px] text-slate-500">
              Ao mover o controle, a Equação (3) propaga a perturbação nos ramos dependentes (d ≤ {propagationParams.hops} saltos, sem calibração circular).
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
