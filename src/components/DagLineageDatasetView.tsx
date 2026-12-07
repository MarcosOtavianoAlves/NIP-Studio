import React, { useState } from 'react';
import { NIPSnapshot } from '../types/nip';

interface DagLineageDatasetViewProps {
  snapshots: NIPSnapshot[];
  activeSnapshot: NIPSnapshot;
  onSelectSnapshot: (snapshotId: string) => void;
  onCreateBranch: (branchName: string) => void;
  onExportGraphIr: () => void;
  onImportGraphIr: (jsonText: string) => boolean;
}

export const DagLineageDatasetView: React.FC<DagLineageDatasetViewProps> = ({
  snapshots,
  activeSnapshot,
  onSelectSnapshot,
  onCreateBranch,
  onExportGraphIr,
  onImportGraphIr,
}) => {
  const [branchInput, setBranchInput] = useState<string>('hipotese-alto-risco');
  const [compareSnapshotId, setCompareSnapshotId] = useState<string>(
    snapshots[0]?.id || 'S_04'
  );
  const [importJsonText, setImportJsonText] = useState<string>('');
  const [importMessage, setImportMessage] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>('');

  const compareSnapshot =
    snapshots.find((s) => s.id === compareSnapshotId) || snapshots[0];

  const filteredVertices = activeSnapshot.vertices.filter(
    (v) =>
      v.id.toLowerCase().includes(searchQuery.toLowerCase()) ||
      v.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      v.formulation.toLowerCase().includes(searchQuery.toLowerCase()) ||
      v.origin.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleCreateBranchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!branchInput.trim()) return;
    onCreateBranch(branchInput.trim());
    setBranchInput('');
  };

  const handleImportSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!importJsonText.trim()) return;
    const ok = onImportGraphIr(importJsonText.trim());
    if (ok) {
      setImportMessage('Snapshot Graph-IR importado e restaurado com sucesso.');
      setImportJsonText('');
    } else {
      setImportMessage('Formato JSON Graph-IR inválido. Verifique a estrutura de vértices.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Cabeçalho do DAG de Snapshots & Controle Estilo Git */}
      <div className="bg-white border border-slate-200 p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="text-xs font-mono text-slate-500">
            SEÇÃO 6 & 7.2 · DAG DE SNAPSHOTS (S_k —[τ_k]→ S_{'{k+1}'}) E DATASET CANÔNICO IR-001
          </div>
          <h1 className="text-xl font-semibold text-slate-900 mt-1">
            Linhagem Causal Auditável, Git-Revert Cognitivo & Portabilidade Graph-IR
          </h1>
        </div>

        <form onSubmit={handleCreateBranchSubmit} className="flex items-center gap-2">
          <input
            type="text"
            value={branchInput}
            onChange={(e) => setBranchInput(e.target.value)}
            placeholder="Nome do novo branch..."
            className="border border-slate-300 px-3 py-2 text-xs font-mono text-slate-900 bg-white"
          />
          <button
            type="submit"
            className="px-3.5 py-2 text-xs font-medium bg-slate-900 text-white hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
          >
            Criar Branch Isolado
          </button>
          <button
            type="button"
            onClick={onExportGraphIr}
            className="px-3.5 py-2 text-xs font-medium border border-slate-300 text-slate-800 hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0"
          >
            Baixar Graph-IR (.json)
          </button>
        </form>
      </div>

      {/* Linha do Tempo DAG de Snapshots (Checkout / Revert Imediato) */}
      <div className="bg-white border border-slate-200 p-5 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-200 pb-3">
          <h2 className="text-sm font-semibold text-slate-900">
            1. Grafo Acíclico Direcionado (DAG) de Versões de Estado (Clique para Checkout / Revert)
          </h2>
          <span className="text-xs font-mono text-slate-500">
            Imutabilidade de Deleção (Invariante I1)
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {snapshots.map((snap) => {
            const isCurrent = snap.id === activeSnapshot.id;
            return (
              <div
                key={`${snap.id}-${snap.branch}`}
                onClick={() => onSelectSnapshot(snap.id)}
                className={`border p-4 cursor-pointer transition-colors ${
                  isCurrent
                    ? 'border-cyan-700 bg-cyan-50/30'
                    : 'border-slate-200 bg-slate-50 hover:border-slate-400'
                }`}
              >
                <div className="flex items-center justify-between text-xs font-mono">
                  <span className="font-semibold text-slate-900">
                    {snap.id} ({snap.branch})
                  </span>
                  <span className="text-slate-500">#{snap.hash}</span>
                </div>
                <div className="text-xs font-medium text-slate-800 mt-1.5">
                  {snap.label}
                </div>
                <div className="mt-3 pt-2 border-t border-slate-200 flex items-center justify-between text-[11px] font-mono text-slate-500">
                  <span>|V_k| = {snap.vertices.length}</span>
                  <span>·</span>
                  <span>{snap.compiledTokens} tok</span>
                  <span>·</span>
                  <span>{isCurrent ? 'ATIVO' : 'REVERTER'}</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Tabela 3 do Artigo: Extrato Completo do Snapshot Compilado a partir do Dataset 001 (IR-001) */}
      <div className="bg-white border border-slate-200 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              2. Tabela 3 — Extrato Estrutural Compilado do Snapshot {activeSnapshot.id} (Dataset IR-001)
            </h2>
            <p className="text-xs text-slate-500">
              Aproximadamente {activeSnapshot.rawWordsEquivalent.toLocaleString('pt-BR')} palavras de diálogo bruto (~
              {activeSnapshot.rawTokensEquivalent.toLocaleString('pt-BR')} tokens) compiladas sem perda de linhagem causal.
            </p>
          </div>

          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filtrar por ID, conceito ou linhagem..."
            className="border border-slate-300 px-3 py-1.5 text-xs text-slate-900 w-64"
          />
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] font-mono text-slate-500">
                <th className="py-2.5 pr-4">ID</th>
                <th className="py-2.5 pr-4">TIPO</th>
                <th className="py-2.5 pr-4">FORMULAÇÃO ESTRUTURAL COMPILADA</th>
                <th className="py-2.5 pr-4 text-right">ESTABILIDADE (s_i / κ_i)</th>
                <th className="py-2.5">RELAÇÕES E LINHAGEM CAUSAL</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-xs">
              {filteredVertices.map((vertex) => (
                <tr key={vertex.id} className="hover:bg-slate-50">
                  <td className="py-3 pr-4 font-mono font-semibold text-slate-900 whitespace-nowrap">
                    {vertex.id}
                  </td>
                  <td className="py-3 pr-4 font-mono text-slate-600 whitespace-nowrap">
                    {vertex.category === 'P' && 'Pressuposto'}
                    {vertex.category === 'H' && 'Hipótese'}
                    {vertex.category === 'C' && 'Conflito'}
                    {vertex.category === 'EV' && 'Evidência'}
                    {vertex.category === 'Q' && 'Pergunta'}
                  </td>
                  <td className="py-3 pr-4 text-slate-800 max-w-xl leading-relaxed">
                    <span className="font-semibold text-slate-900">{vertex.title}: </span>
                    {vertex.formulation}
                  </td>
                  <td className="py-3 pr-4 text-right font-mono tabular-nums whitespace-nowrap">
                    {vertex.category === 'C' ? (
                      <span className="text-amber-700 font-semibold">
                        κ = {vertex.vector.kappa.toFixed(2)} ({vertex.statusLabel})
                      </span>
                    ) : (
                      <span className="text-slate-900 font-semibold">
                        {vertex.vector.s.toFixed(2)} ({vertex.statusLabel})
                      </span>
                    )}
                  </td>
                  <td className="py-3 text-slate-600 font-mono text-[11px]">
                    {vertex.origin}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Registro Imutável de Operadores de Transformação T_k + Diff Entre Snapshots */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 bg-white border border-slate-200 p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-200 pb-3">
            <h2 className="text-sm font-semibold text-slate-900">
              3. Operadores Imutáveis de Transformação Estrutural (T_k)
            </h2>
            <span className="text-xs font-mono text-slate-500">
              Por que o pensamento mudou?
            </span>
          </div>

          <div className="space-y-3">
            {activeSnapshot.transformations.map((op) => (
              <div
                key={op.id}
                className="border border-slate-200 bg-slate-50 p-4 space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
                  <span className="font-semibold text-slate-900">
                    {op.id} · Commit {op.commitVersion} ({op.fromSnapshot} →{' '}
                    {op.toSnapshot})
                  </span>
                  <span className="text-slate-500">
                    Hash #{op.hash} · X_k={op.crystallizationAtCommit.toFixed(2)}
                  </span>
                </div>
                <div className="text-xs font-semibold text-slate-900">
                  {op.title}
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs bg-white border border-slate-200 p-2.5 font-mono">
                  <div>
                    <div className="text-[10px] text-slate-400">ESTADO ORIGEM:</div>
                    <div className="text-slate-700">{op.originConcept}</div>
                  </div>
                  <div>
                    <div className="text-[10px] text-cyan-700">ESTADO DESTINO:</div>
                    <div className="text-slate-900 font-medium">
                      {op.destinationConcept}
                    </div>
                  </div>
                </div>
                <div className="text-xs text-slate-600">
                  <span className="font-medium text-slate-800">Motivação: </span>
                  {op.motivation}
                </div>
                <div className="text-[11px] font-mono text-slate-500">
                  Vínculo Empírico (I6): {op.empiricalLink}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Coluna Direita (5 cols): Diff Cognitivo Entre Snapshots & Portabilidade Vendor Lock-in Zero */}
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-white border border-slate-200 p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h2 className="text-sm font-semibold text-slate-900">
                4. Diff Cognitivo de Snapshots (S_a vs. {activeSnapshot.id})
              </h2>
              <select
                value={compareSnapshotId}
                onChange={(e) => setCompareSnapshotId(e.target.value)}
                className="border border-slate-300 px-2 py-1 text-xs font-mono bg-white"
              >
                {snapshots.map((s) => (
                  <option key={s.id} value={s.id}>
                    Comparar c/ {s.id}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-2 text-xs font-mono">
              {activeSnapshot.vertices.map((v) => {
                const prev = compareSnapshot.vertices.find((pv) => pv.id === v.id);
                if (!prev) {
                  return (
                    <div
                      key={v.id}
                      className="flex items-center justify-between py-1.5 px-2 bg-emerald-50/70 border border-emerald-200 text-emerald-900"
                    >
                      <span>+ {v.id} ({v.title.slice(0, 22)})</span>
                      <span className="tabular-nums font-semibold">
                        NOVO (s={v.vector.s.toFixed(2)})
                      </span>
                    </div>
                  );
                }
                const delta = v.vector.s - prev.vector.s;
                return (
                  <div
                    key={v.id}
                    className="flex items-center justify-between py-1.5 px-2 bg-slate-50 border border-slate-200"
                  >
                    <span className="text-slate-800">
                      {v.id} · {v.title.slice(0, 22)}
                    </span>
                    <span
                      className={`tabular-nums font-semibold ${
                        delta > 0.005
                          ? 'text-emerald-700'
                          : delta < -0.005
                          ? 'text-rose-700'
                          : 'text-slate-500'
                      }`}
                    >
                      {prev.vector.s.toFixed(2)} → {v.vector.s.toFixed(2)} (
                      {delta >= 0 ? `+${delta.toFixed(2)}` : delta.toFixed(2)})
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Importação Cross-Model (Vendor Lock-in Zero - Seção 7.4) */}
          <div className="bg-white border border-slate-200 p-5 space-y-3">
            <h2 className="text-sm font-semibold text-slate-900">
              5. Handover Inter-Modelo (Importar Graph-IR JSON)
            </h2>
            <p className="text-xs text-slate-600">
              Transfira uma investigação iniciada em outro modelo (GPT, Claude, Gemini ou NCM local) colando o Snapshot Graph-IR serializado:
            </p>
            <form onSubmit={handleImportSubmit} className="space-y-2.5">
              <textarea
                rows={4}
                value={importJsonText}
                onChange={(e) => setImportJsonText(e.target.value)}
                placeholder='{"id": "S_19", "k": 19, "vertices": [...], "edges": [...]}'
                className="w-full border border-slate-300 p-2.5 text-xs font-mono text-slate-900"
              />
              {importMessage && (
                <div className="text-xs font-mono text-cyan-800">{importMessage}</div>
              )}
              <button
                type="submit"
                className="w-full py-2 px-3 text-xs font-medium bg-slate-900 text-white hover:bg-slate-800 transition-colors"
              >
                Importar Snapshot Graph-IR para Sessão Ativa
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
};
