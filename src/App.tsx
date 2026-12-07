import React, { useMemo, useState } from 'react';
import { AgenticPipelineNcmView } from './components/AgenticPipelineNcmView';
import { BcilBenchmarkEfficiencyView } from './components/BcilBenchmarkEfficiencyView';
import { DagLineageDatasetView } from './components/DagLineageDatasetView';
import { HypergraphWorkspace } from './components/HypergraphWorkspace';
import { PrimarySourcePaperView } from './components/PrimarySourcePaperView';
import {
  auditImportedGraphIr,
  calculatePNCPMetrics,
  calculateTokenReductions,
  computeSnapshotHash,
  DEFAULT_PNCP_FORMULA_META,
  DEFAULT_PNCP_PARAMS,
  DEFAULT_PROPAGATION_PARAMS,
  DIALOGUE_TOKEN_FACTOR,
  ENGINE_VERSION,
  estimateDialogueTokens,
  HASH_ALGORITHM,
  INITIAL_SNAPSHOTS,
  propagateEpistemicState,
} from './lib/nipMathEngine';
import {
  EnergyStateLevel,
  EntityCategory,
  EpistemicEdge,
  EpistemicVertex,
  ExtractionCostEntry,
  GraphIRExportPayload,
  GraphIRImportAuditResult,
  NIPSnapshot,
  PNCPParameters,
  PropagationParams,
  RelationType,
  TransformationOperator,
} from './types/nip';

type ActiveTab =
  | 'hypergraph'
  | 'pipeline_ncm'
  | 'dag_dataset'
  | 'bcil_benchmark'
  | 'primary_paper';

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('hypergraph');
  const [snapshots, setSnapshots] = useState<NIPSnapshot[]>(INITIAL_SNAPSHOTS);
  const [activeSnapshotId, setActiveSnapshotId] = useState<string>('S_18');
  const [ncmEnabled, setNcmEnabled] = useState<boolean>(true);
  const [pncpParams, setPncpParams] =
    useState<PNCPParameters>(DEFAULT_PNCP_PARAMS);
  const [propagationParams, setPropagationParams] =
    useState<PropagationParams>(DEFAULT_PROPAGATION_PARAMS);
  const [extractionCostLog, setExtractionCostLog] = useState<
    ExtractionCostEntry[]
  >([]);

  const activeSnapshot = useMemo(
    () =>
      snapshots.find((s) => s.id === activeSnapshotId) ||
      snapshots[snapshots.length - 1],
    [snapshots, activeSnapshotId]
  );

  const pncpMetrics = useMemo(
    () =>
      calculatePNCPMetrics(
        activeSnapshot.vertices,
        pncpParams,
        DEFAULT_PNCP_FORMULA_META
      ),
    [activeSnapshot.vertices, pncpParams]
  );

  /** Perturba s_i ou \kappa_i de um vértice e executa propagação local amortecida (Eq. 3, offset=0) */
  const handlePerturbVertex = (vertexId: string, newValue: number) => {
    setSnapshots((prev) =>
      prev.map((snap) => {
        if (snap.id !== activeSnapshot.id) return snap;

        const directlyUpdated = snap.vertices.map((v) => {
          if (v.id !== vertexId) return v;
          return {
            ...v,
            statusLabel:
              v.category === 'C'
                ? `κ = ${newValue.toFixed(2)} (Ativo)`
                : newValue < 0.55
                ? 'Restrito (Domínio Demarcado)'
                : v.statusLabel,
            vector: {
              ...v.vector,
              s: newValue,
              kappa: v.category === 'C' ? newValue : v.vector.kappa,
            },
          };
        });

        const { updatedVertices } = propagateEpistemicState(
          directlyUpdated,
          snap.edges,
          pncpParams.lambda,
          propagationParams,
          [vertexId]
        );

        const finalVertices = updatedVertices.map((v) =>
          v.id === vertexId
            ? {
                ...v,
                vector: {
                  ...v.vector,
                  s: newValue,
                  kappa: v.category === 'C' ? newValue : v.vector.kappa,
                },
              }
            : v
        );

        return {
          ...snap,
          hash: computeSnapshotHash(
            snap.k,
            finalVertices,
            snap.edges,
            snap.transformations.map((t) => t.id)
          ),
          vertices: finalVertices,
        };
      })
    );
  };

  /** Injeta um novo vértice manualmente no hipergrafo e propaga pela Equação (3) */
  const handleAddVertexAndPropagate = (
    newVertexData: Omit<EpistemicVertex, 'x' | 'y'>,
    targetId: string,
    relation: RelationType,
    weight: number
  ) => {
    setSnapshots((prev) =>
      prev.map((snap) => {
        if (snap.id !== activeSnapshot.id) return snap;

        const categoryNodes = snap.vertices.filter(
          (v) => v.category === newVertexData.category
        );
        const baseX =
          newVertexData.category === 'P'
            ? 130
            : newVertexData.category === 'H'
            ? 430
            : newVertexData.category === 'C'
            ? 740
            : 1020;
        const baseY = Math.min(485, 115 + categoryNodes.length * 135);

        const createdVertex: EpistemicVertex = {
          ...newVertexData,
          x: baseX,
          y: baseY,
        };

        const createdEdge: EpistemicEdge = {
          id: `E-${snap.edges.length + 12}`,
          source: createdVertex.id,
          target: targetId,
          relation,
          weight,
        };

        const nextVerticesRaw = [...snap.vertices, createdVertex];
        const nextEdges = [...snap.edges, createdEdge];

        const { updatedVertices } = propagateEpistemicState(
          nextVerticesRaw,
          nextEdges,
          pncpParams.lambda,
          propagationParams,
          [createdVertex.id, targetId]
        );

        return {
          ...snap,
          compiledTokens: snap.compiledTokens + 45,
          hash: computeSnapshotHash(
            snap.k,
            updatedVertices,
            nextEdges,
            snap.transformations.map((t) => t.id)
          ),
          vertices: updatedVertices,
          edges: nextEdges,
        };
      })
    );
  };

  /** Aciona o Modo de Expansão Reflexiva de Pressupostos (Invariante Arquitetural 3.1) */
  const handleTriggerReflexiveExpansion = () => {
    const dominantId = pncpMetrics.dominantHypothesisId || 'H-08';
    const qCount =
      activeSnapshot.vertices.filter((v) => v.category === 'Q').length + 2;
    const qId = `Q-0${qCount}`;

    handleAddVertexAndPropagate(
      {
        id: qId,
        category: 'Q',
        title: `Revisão Reflexiva PNCP sobre ${dominantId}`,
        formulation: `Quais pressupostos ocultos de contorno limitam o domínio de validade de ${dominantId} quando novas evidências externas emergem?`,
        statusLabel: 'Injetada (Barreira PNCP)',
        origin: `Expansão Reflexiva Invariante 3.1 -> ${dominantId}`,
        domain: 'Revisabilidade Epistêmica',
        vector: {
          s: 0.84,
          iota: 0.78,
          kappa: 0.35,
          nu: 0.96,
          delta: 0.4,
          mu: 0.72,
        },
      },
      dominantId,
      'contradiz',
      0.38
    );
  };

  /** Consolida uma perturbação do Loop de 11 Estágios gerando novo Snapshot S_{k+1} no DAG */
  const handleCommitPerturbation = (payload: {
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
  }) => {
    const nextK = Math.max(...snapshots.map((s) => s.k)) + 1;
    const nextSnapshotId = `S_${nextK}`;
    const newVertexId = `${payload.newVertexCategory}-${nextK}`;

    const baseX =
      payload.newVertexCategory === 'P'
        ? 130
        : payload.newVertexCategory === 'H'
        ? 430
        : payload.newVertexCategory === 'C'
        ? 740
        : 1020;
    const sameColCount = activeSnapshot.vertices.filter(
      (v) => v.category === payload.newVertexCategory
    ).length;
    const baseY = Math.min(490, 110 + sameColCount * 125);

    const addedVertex: EpistemicVertex = {
      id: newVertexId,
      category: payload.newVertexCategory,
      title: payload.newVertexTitle,
      formulation: payload.newVertexFormulation,
      statusLabel:
        payload.newVertexCategory === 'C' ? 'κ = 0,62 (Ativo)' : 'Compilado',
      origin: `Commit v0.${nextK} (${payload.relation} ${payload.targetVertexId})`,
      domain: payload.newVertexDomain,
      llr: payload.newVertexCategory === 'EV' ? payload.llr : undefined,
      llrEstimated: false,
      vector: {
        s: 0.88,
        iota: 0.84,
        kappa: payload.newVertexCategory === 'C' ? 0.62 : 0.18,
        nu: 0.91,
        delta: 0.24,
        mu: 0.87,
      },
      x: baseX,
      y: baseY,
    };

    const verticesWithTargetDelta = activeSnapshot.vertices.map((v) => {
      if (v.id !== payload.targetVertexId) return v;
      const clampedS = Math.max(
        0.1,
        Math.min(0.99, v.vector.s + payload.premiseDelta)
      );
      return {
        ...v,
        vector: {
          ...v.vector,
          s: Number(clampedS.toFixed(4)),
        },
      };
    });

    const combinedVertices = [...verticesWithTargetDelta, addedVertex];
    const addedEdge: EpistemicEdge = {
      id: `E-${activeSnapshot.edges.length + 15}`,
      source: newVertexId,
      target: payload.targetVertexId,
      relation: payload.relation,
      weight: 0.84,
    };
    const combinedEdges = [...activeSnapshot.edges, addedEdge];

    const { updatedVertices } = propagateEpistemicState(
      combinedVertices,
      combinedEdges,
      pncpParams.lambda,
      propagationParams,
      [newVertexId, payload.targetVertexId]
    );

    const newOperatorId = `T-${String(
      activeSnapshot.transformations.length + 8
    ).padStart(2, '0')}`;
    const allTransformIds = [
      newOperatorId,
      ...activeSnapshot.transformations.map((t) => t.id),
    ];

    const newHash = computeSnapshotHash(
      nextK,
      updatedVertices,
      combinedEdges,
      allTransformIds
    );
    const nextPncp = calculatePNCPMetrics(
      updatedVertices,
      pncpParams,
      DEFAULT_PNCP_FORMULA_META
    );

    const nowIso = new Date().toISOString();

    const newOperator: TransformationOperator = {
      id: newOperatorId,
      commitVersion: `v0.${nextK}`,
      hash: newHash,
      timestamp: nowIso,
      branch: activeSnapshot.branch,
      fromSnapshot: activeSnapshot.id,
      toSnapshot: nextSnapshotId,
      title: payload.operatorTitle,
      originConcept: payload.originConcept,
      destinationConcept: payload.destinationConcept,
      motivation: payload.motivation,
      empiricalLink: `Compilado via Loop Agêntico 11 Estágios (${
        ncmEnabled
          ? 'NIP + NCM (simulação conceitual)'
          : 'NIP Isolado'
      })`,
      crystallizationAtCommit: Number(nextPncp.crystallizationIndex.toFixed(6)),
      ncmConditioned: ncmEnabled,
    };

    // Item 4: separação rigorosa de diálogo real (+1450 pal. -> +1958 tok) vs. cenário Tabela 2 (+38000 tok)
    const addedDialogueWords = 1450;
    const addedDialogueTokens = estimateDialogueTokens(addedDialogueWords);

    const createdSnapshot: NIPSnapshot = {
      id: nextSnapshotId,
      k: nextK,
      branch: activeSnapshot.branch,
      parentId: activeSnapshot.id,
      hash: newHash,
      timestamp: nowIso,
      label: `${nextSnapshotId} — ${payload.operatorTitle.slice(0, 44)}`,
      rawWordsEquivalent: activeSnapshot.rawWordsEquivalent + addedDialogueWords,
      dialogueTokens: activeSnapshot.dialogueTokens + addedDialogueTokens,
      scenarioCumulativeTokens: activeSnapshot.scenarioCumulativeTokens + 38000,
      compiledTokens: activeSnapshot.compiledTokens + 65,
      energyLevel: activeSnapshot.energyLevel,
      vertices: updatedVertices,
      edges: combinedEdges,
      transformations: [newOperator, ...activeSnapshot.transformations],
    };

    setSnapshots((prev) => [...prev, createdSnapshot]);
    setActiveSnapshotId(nextSnapshotId);
  };

  /** Cria um branch investigativo isolado (Seção 7.2) recalculando o hash para o novo k */
  const handleCreateBranch = (branchName: string) => {
    const nextK = Math.max(...snapshots.map((s) => s.k)) + 1;
    const branchSnapId = `S_${nextK}`;
    const cleanBranch = branchName.toLowerCase().replace(/[^a-z0-9-_]/g, '-');
    const clonedVertices = activeSnapshot.vertices.map((v) => ({
      ...v,
      vector: { ...v.vector },
    }));
    const clonedEdges = [...activeSnapshot.edges];
    const clonedTransforms = [...activeSnapshot.transformations];

    const branchHash = computeSnapshotHash(
      nextK,
      clonedVertices,
      clonedEdges,
      clonedTransforms.map((t) => t.id)
    );

    const branchedSnapshot: NIPSnapshot = {
      ...activeSnapshot,
      id: branchSnapId,
      k: nextK,
      branch: cleanBranch,
      parentId: activeSnapshot.id,
      hash: branchHash,
      timestamp: new Date().toISOString(),
      label: `${branchSnapId} [Branch: ${cleanBranch}] — Bifurcação Isolada`,
      vertices: clonedVertices,
      edges: clonedEdges,
      transformations: clonedTransforms,
    };

    setSnapshots((prev) => [...prev, branchedSnapshot]);
    setActiveSnapshotId(branchSnapId);
  };

  /** Item 11: Exportação Graph-IR completamente auditável e reproduzível */
  const handleExportGraphIr = () => {
    const reductions = calculateTokenReductions(activeSnapshot);
    const payload: GraphIRExportPayload = {
      protocol: 'Neural Investigation Protocol (NIP) v1.0',
      referenceModel: 'Next-Concept Modeling (NCM, arXiv:2610.14162)',
      engineVersion: ENGINE_VERSION,
      hashAlgorithm: HASH_ALGORITHM,
      exportedAt: new Date().toISOString(),
      ncmModeEnabled: ncmEnabled,
      dialogueTokenFactor: DIALOGUE_TOKEN_FACTOR,
      tokenAccounting: {
        dialogueWords: activeSnapshot.rawWordsEquivalent,
        dialogueTokens: activeSnapshot.dialogueTokens,
        scenarioCumulativeTokens: activeSnapshot.scenarioCumulativeTokens,
        compiledTokens: activeSnapshot.compiledTokens,
        reductionVsDialoguePercent: reductions.reductionVsDialoguePercent,
        reductionVsScenarioPercent: reductions.reductionVsScenarioPercent,
      },
      pncpParameters: pncpParams,
      pncpMetrics,
      formulaMeta: pncpMetrics.formulaMeta,
      propagationParams,
      snapshot: activeSnapshot,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `NIP_${activeSnapshot.id}_${activeSnapshot.branch}_GraphIR.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  /** Item 11: Audita um JSON Graph-IR importado antes de aceitar */
  const handleAuditGraphIr = (jsonText: string): GraphIRImportAuditResult => {
    return auditImportedGraphIr(jsonText, pncpParams, propagationParams);
  };

  /** Confirma carregamento de um snapshot após auditoria (ou confirmação explícita do usuário) */
  const handleCommitAuditedImport = (auditResult: GraphIRImportAuditResult) => {
    if (!auditResult.parsedOk || !auditResult.recalculatedSnapshot) return;
    const importedSnap = auditResult.recalculatedSnapshot;
    if (auditResult.importedPncpParams) {
      setPncpParams(auditResult.importedPncpParams);
    }
    if (auditResult.importedPropagationParams) {
      setPropagationParams(auditResult.importedPropagationParams);
    }
    setSnapshots((prev) => [
      ...prev.filter((s) => s.id !== importedSnap.id),
      importedSnap,
    ]);
    setActiveSnapshotId(importedSnap.id);
  };

  /** Restaura o Snapshot S_18 Canônico e parâmetros padrão */
  const handleResetCanonical = () => {
    setSnapshots(INITIAL_SNAPSHOTS);
    setActiveSnapshotId('S_18');
    setPncpParams(DEFAULT_PNCP_PARAMS);
    setPropagationParams(DEFAULT_PROPAGATION_PARAMS);
  };

  const handleRecordExtractionCost = (entry: ExtractionCostEntry) => {
    setExtractionCostLog((prev) => [entry, ...prev]);
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Top Bar Contract: 3 zonas estritas separadas por gap-8 */}
      <header className="bg-white border-b border-slate-200 px-6 py-3.5 flex items-center justify-between gap-8 sticky top-0 z-30">
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            setActiveTab('hypergraph');
          }}
          className="text-base font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 font-mono"
        >
          NIP Studio · NCM
        </a>

        <nav className="flex items-center gap-6 text-xs font-medium text-slate-600 overflow-x-auto">
          <button
            type="button"
            onClick={() => setActiveTab('hypergraph')}
            className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
              activeTab === 'hypergraph'
                ? 'border-slate-900 text-slate-900 font-semibold'
                : 'border-transparent hover:text-slate-900'
            }`}
          >
            Hipergrafo & PNCP
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('pipeline_ncm')}
            className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
              activeTab === 'pipeline_ncm'
                ? 'border-slate-900 text-slate-900 font-semibold'
                : 'border-transparent hover:text-slate-900'
            }`}
          >
            Loop 11 Estágios & NCM
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('dag_dataset')}
            className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
              activeTab === 'dag_dataset'
                ? 'border-slate-900 text-slate-900 font-semibold'
                : 'border-transparent hover:text-slate-900'
            }`}
          >
            DAG & Dataset IR-001
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('bcil_benchmark')}
            className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
              activeTab === 'bcil_benchmark'
                ? 'border-slate-900 text-slate-900 font-semibold'
                : 'border-transparent hover:text-slate-900'
            }`}
          >
            Benchmark BCIL & Eficiência
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('primary_paper')}
            className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
              activeTab === 'primary_paper'
                ? 'border-slate-900 text-slate-900 font-semibold'
                : 'border-transparent hover:text-slate-900'
            }`}
          >
            Artigo Fonte Primária
          </button>
        </nav>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={handleExportGraphIr}
            className="px-3.5 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
          >
            Exportar Graph-IR
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-[1440px] w-full mx-auto px-6 py-6">
        {activeTab === 'hypergraph' && (
          <HypergraphWorkspace
            snapshot={activeSnapshot}
            pncpParams={pncpParams}
            pncpMetrics={pncpMetrics}
            propagationParams={propagationParams}
            ncmEnabled={ncmEnabled}
            onToggleNcm={setNcmEnabled}
            onUpdatePncpParams={setPncpParams}
            onPerturbVertex={handlePerturbVertex}
            onAddVertexAndPropagate={handleAddVertexAndPropagate}
            onTriggerReflexiveExpansion={handleTriggerReflexiveExpansion}
            onResetSnapshot={handleResetCanonical}
          />
        )}

        {activeTab === 'pipeline_ncm' && (
          <AgenticPipelineNcmView
            snapshot={activeSnapshot}
            pncpMetrics={pncpMetrics}
            ncmEnabled={ncmEnabled}
            onToggleNcm={setNcmEnabled}
            onChangeEnergyLevel={(level: EnergyStateLevel) => {
              setSnapshots((prev) =>
                prev.map((s) =>
                  s.id === activeSnapshot.id ? { ...s, energyLevel: level } : s
                )
              );
            }}
            onRecordExtractionCost={handleRecordExtractionCost}
            onCommitPerturbation={handleCommitPerturbation}
          />
        )}

        {activeTab === 'dag_dataset' && (
          <DagLineageDatasetView
            snapshots={snapshots}
            activeSnapshot={activeSnapshot}
            onSelectSnapshot={setActiveSnapshotId}
            onCreateBranch={handleCreateBranch}
            onExportGraphIr={handleExportGraphIr}
            onAuditGraphIr={handleAuditGraphIr}
            onCommitAuditedImport={handleCommitAuditedImport}
          />
        )}

        {activeTab === 'bcil_benchmark' && (
          <BcilBenchmarkEfficiencyView
            snapshot={activeSnapshot}
            pncpParams={pncpParams}
            pncpMetrics={pncpMetrics}
            propagationParams={propagationParams}
            ncmEnabled={ncmEnabled}
            extractionCostLog={extractionCostLog}
            onExecuteAdversarialProbeOnGraph={() => {
              handlePerturbVertex('P-01', 0.2);
            }}
          />
        )}

        {activeTab === 'primary_paper' && <PrimarySourcePaperView />}
      </main>

      {/* Rodapé com X_k (Eq. 4) e Pressão Auxiliar separados (Item 1f) */}
      <footer className="bg-white border-t border-slate-200 px-6 py-4 text-xs text-slate-500 flex flex-wrap items-center justify-between gap-4">
        <div>
          Neural Investigation Protocol (NIP v1.0 · {ENGINE_VERSION}) · Compilação Estrutural de Estados Epistêmicos & Simulação Conceitual NCM
        </div>
        <div className="font-mono tabular-nums flex flex-wrap items-center gap-2">
          <span>Snapshot: {activeSnapshot.id}</span>
          <span aria-hidden="true">·</span>
          <span>X_k (Eq. 4) = {pncpMetrics.crystallizationIndex.toFixed(6)}</span>
          <span aria-hidden="true">·</span>
          <span
            className="cursor-help underline decoration-dotted"
            title="Pressão de Cristalização Auxiliar (blend heurístico nip-x-1.0 documentado em formulaMeta)"
          >
            Pressão aux. = {pncpMetrics.crystallizationPressure.toFixed(4)}
          </span>
          <span aria-hidden="true">·</span>
          <span>
            τ_crit = {pncpMetrics.criticalThreshold.toFixed(4)}
          </span>
        </div>
      </footer>
    </div>
  );
}
