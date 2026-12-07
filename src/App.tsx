import React, { useMemo, useState } from 'react';
import { AgenticPipelineNcmView } from './components/AgenticPipelineNcmView';
import { BcilBenchmarkEfficiencyView } from './components/BcilBenchmarkEfficiencyView';
import { DagLineageDatasetView } from './components/DagLineageDatasetView';
import { HypergraphWorkspace } from './components/HypergraphWorkspace';
import { PrimarySourcePaperView } from './components/PrimarySourcePaperView';
import {
  calculatePNCPMetrics,
  computeSnapshotHash,
  INITIAL_SNAPSHOTS,
  propagateEpistemicState,
} from './lib/nipMathEngine';
import {
  EnergyStateLevel,
  EntityCategory,
  EpistemicEdge,
  EpistemicVertex,
  NIPSnapshot,
  PNCPParameters,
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

  const [pncpParams, setPncpParams] = useState<PNCPParameters>({
    epsilonMin: 0.18,
    eta: 0.85,
    irreversibility: 0.35,
    tauMat: 0.42,
    lambda: 0.92,
  });

  const activeSnapshot = useMemo(
    () => snapshots.find((s) => s.id === activeSnapshotId) || snapshots[snapshots.length - 1],
    [snapshots, activeSnapshotId]
  );

  const pncpMetrics = useMemo(
    () => calculatePNCPMetrics(activeSnapshot.vertices, pncpParams),
    [activeSnapshot.vertices, pncpParams]
  );

  /** Perturba s_i ou \kappa_i de um vértice e executa propagação amortecida (Equação 3) */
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
          3
        );

        // Garante que o vértice diretamente manipulado preserve exatamente o valor do slider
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
          hash: computeSnapshotHash(snap.k, finalVertices, snap.edges),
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
          3
        );

        return {
          ...snap,
          compiledTokens: snap.compiledTokens + 45,
          hash: computeSnapshotHash(snap.k, updatedVertices, nextEdges),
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

  /** Consolida uma perturbação do Loop de 11 Estágios gerando um novo Snapshot S_{k+1} no DAG */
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
      llr: payload.llr,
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
      const clampedS = Math.max(0.1, Math.min(0.99, v.vector.s + payload.premiseDelta));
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
      3
    );

    const newHash = computeSnapshotHash(nextK, updatedVertices, combinedEdges);
    const nextPncp = calculatePNCPMetrics(updatedVertices, pncpParams);

    const newOperator: TransformationOperator = {
      id: `T-${String(activeSnapshot.transformations.length + 8).padStart(2, '0')}`,
      commitVersion: `v0.${nextK}`,
      hash: newHash,
      timestamp: '2026-10-31 18:45',
      branch: activeSnapshot.branch,
      fromSnapshot: activeSnapshot.id,
      toSnapshot: nextSnapshotId,
      title: payload.operatorTitle,
      originConcept: payload.originConcept,
      destinationConcept: payload.destinationConcept,
      motivation: payload.motivation,
      empiricalLink: `Compilado via Loop Agêntico 11 Estágios (${
        ncmEnabled ? 'NIP + NCM Coarse-to-Fine' : 'NIP Isolado'
      })`,
      crystallizationAtCommit: nextPncp.crystallizationIndex,
      ncmConditioned: ncmEnabled,
    };

    const createdSnapshot: NIPSnapshot = {
      id: nextSnapshotId,
      k: nextK,
      branch: activeSnapshot.branch,
      parentId: activeSnapshot.id,
      hash: newHash,
      timestamp: '2026-10-31 18:45',
      label: `${nextSnapshotId} — ${payload.operatorTitle.slice(0, 44)}`,
      rawWordsEquivalent: activeSnapshot.rawWordsEquivalent + 1450,
      rawTokensEquivalent: activeSnapshot.rawTokensEquivalent + 38000,
      compiledTokens: activeSnapshot.compiledTokens + 65,
      energyLevel: activeSnapshot.energyLevel,
      vertices: updatedVertices,
      edges: combinedEdges,
      transformations: [newOperator, ...activeSnapshot.transformations],
    };

    setSnapshots((prev) => [...prev, createdSnapshot]);
    setActiveSnapshotId(nextSnapshotId);
  };

  /** Cria um branch investigativo isolado (Seção 7.2) */
  const handleCreateBranch = (branchName: string) => {
    const nextK = Math.max(...snapshots.map((s) => s.k)) + 1;
    const branchSnapId = `S_${nextK}`;
    const cleanBranch = branchName.toLowerCase().replace(/[^a-z0-9-_]/g, '-');

    const branchedSnapshot: NIPSnapshot = {
      ...activeSnapshot,
      id: branchSnapId,
      k: nextK,
      branch: cleanBranch,
      parentId: activeSnapshot.id,
      label: `${branchSnapId} [Branch: ${cleanBranch}] — Bifurcação Isolada`,
      vertices: activeSnapshot.vertices.map((v) => ({
        ...v,
        vector: { ...v.vector },
      })),
      edges: [...activeSnapshot.edges],
      transformations: [...activeSnapshot.transformations],
    };

    setSnapshots((prev) => [...prev, branchedSnapshot]);
    setActiveSnapshotId(branchSnapId);
  };

  /** Exporta o arquivo serializado Graph-IR JSON (Vendor Lock-in Zero - Seção 7.4) */
  const handleExportGraphIr = () => {
    const payload = {
      protocol: 'Neural Investigation Protocol (NIP) v1.0',
      referenceModel: 'Next-Concept Modeling (NCM, arXiv:2610.14162)',
      exportedAt: new Date().toISOString(),
      ncmModeEnabled: ncmEnabled,
      pncpParameters: pncpParams,
      pncpMetrics,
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

  /** Importa um Snapshot Graph-IR JSON externo */
  const handleImportGraphIr = (jsonText: string): boolean => {
    try {
      const parsed = JSON.parse(jsonText);
      const snapCandidate: NIPSnapshot = parsed.snapshot || parsed;
      if (!snapCandidate || !Array.isArray(snapCandidate.vertices)) {
        return false;
      }
      const importedId = snapCandidate.id || `S_${snapshots.length + 20}`;
      const normalized: NIPSnapshot = {
        ...activeSnapshot,
        ...snapCandidate,
        id: importedId,
      };
      setSnapshots((prev) => [
        ...prev.filter((s) => s.id !== importedId),
        normalized,
      ]);
      setActiveSnapshotId(importedId);
      return true;
    } catch {
      return false;
    }
  };

  /** Restaura o Snapshot S_18 Canônico */
  const handleResetCanonical = () => {
    setSnapshots(INITIAL_SNAPSHOTS);
    setActiveSnapshotId('S_18');
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Top Bar Contract: 3 zonas estritas separadas por gap-8 */}
      <header className="bg-white border-b border-slate-200 px-6 py-3.5 flex items-center justify-between gap-8 sticky top-0 z-30">
        {/* Zona 1: Wordmark em linha única */}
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

        {/* Zona 2: 5 Links de Navegação concisos em linha única */}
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

        {/* Zona 3: 1 Ação Primária */}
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

      {/* Conteúdo Principal do Sistema Operacional da Investigação */}
      <main className="flex-1 max-w-[1440px] w-full mx-auto px-6 py-6">
        {activeTab === 'hypergraph' && (
          <HypergraphWorkspace
            snapshot={activeSnapshot}
            pncpParams={pncpParams}
            pncpMetrics={pncpMetrics}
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
            onImportGraphIr={handleImportGraphIr}
          />
        )}

        {activeTab === 'bcil_benchmark' && (
          <BcilBenchmarkEfficiencyView
            snapshot={activeSnapshot}
            pncpMetrics={pncpMetrics}
            ncmEnabled={ncmEnabled}
            onExecuteAdversarialProbeOnGraph={() => {
              handlePerturbVertex('P-01', 0.42);
            }}
          />
        )}

        {activeTab === 'primary_paper' && <PrimarySourcePaperView />}
      </main>

      {/* Rodapé Limpo e Discreto */}
      <footer className="bg-white border-t border-slate-200 px-6 py-4 text-xs text-slate-500 flex flex-wrap items-center justify-between gap-4">
        <div>
          Neural Investigation Protocol (NIP v1.0) · Compilação Estrutural de Estados Epistêmicos & Next-Concept Modeling (arXiv:2610.14162)
        </div>
        <div className="font-mono">
          Snapshot Ativo: {activeSnapshot.id} · X_k = {pncpMetrics.crystallizationIndex.toFixed(3)} · Modo: {ncmEnabled ? 'NIP + NCM' : 'NIP Isolado'}
        </div>
      </footer>
    </div>
  );
}
