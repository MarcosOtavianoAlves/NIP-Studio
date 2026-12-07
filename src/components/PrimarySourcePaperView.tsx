import React from 'react';

export const PrimarySourcePaperView: React.FC = () => {
  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="text-xs font-mono text-slate-500">
            FONTE PRIMÁRIA DO MODELO · OUTUBRO DE 2026 · ARXIV:2610.14162 (NCM REF)
          </div>
          <h1 className="text-xl font-semibold text-slate-900 mt-1">
            Neural Investigation Protocol (NIP): Compilação Estrutural de Estados Epistêmicos e Mitigação da Cristalização Prematura
          </h1>
        </div>
        <a
          href="/assets/aistudio/download__1__52952549.pdf"
          download="NIP_Relatorio_Tecnico_Outubro_2026.pdf"
          className="px-4 py-2 text-xs font-medium bg-slate-900 text-white hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
        >
          Baixar PDF Original
        </a>
      </div>

      {/* Tabela 1 do Artigo: Comparativo Arquitetural Completo */}
      <div className="bg-white border border-slate-200 p-5 space-y-4">
        <div className="border-b border-slate-200 pb-3">
          <h2 className="text-sm font-semibold text-slate-900">
            Tabela 1 — Comparativo Arquitetural, Complexidade e Propriedades Epistêmicas (Seção 2)
          </h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] font-mono text-slate-500">
                <th className="py-2.5 pr-3">DIMENSÃO / MÉTRICA</th>
                <th className="py-2.5 pr-3">LLM AUTORREGRESSIVO (1M+)</th>
                <th className="py-2.5 pr-3">RAG / GRAPHRAG</th>
                <th className="py-2.5 pr-3">MEMGPT</th>
                <th className="py-2.5 pr-3 text-cyan-800">NCM (arXiv:2610.14162)</th>
                <th className="py-2.5 font-semibold text-slate-900">NIP (PROTOCOLO)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              <tr>
                <td className="py-2.5 pr-3 font-medium text-slate-900">
                  Unidade Primária de Representação
                </td>
                <td className="py-2.5 pr-3 text-slate-600">Tokens textuais brutos sequenciais</td>
                <td className="py-2.5 pr-3 text-slate-600">Chunks vetoriais ou triplas (s, r, o) estáticas</td>
                <td className="py-2.5 pr-3 text-slate-600">Resumos episódicos e blocos paginados</td>
                <td className="py-2.5 pr-3 text-cyan-900">Códigos discretos hierárquicos VQ-VAE</td>
                <td className="py-2.5 font-semibold text-slate-900">
                  Entidades epistêmicas (V_k) e Transformações (T_k)
                </td>
              </tr>
              <tr>
                <td className="py-2.5 pr-3 font-medium text-slate-900">
                  Escopo de Atuação Principal
                </td>
                <td className="py-2.5 pr-3 text-slate-600">Memória de trabalho intra-sessão</td>
                <td className="py-2.5 pr-3 text-slate-600">Recuperação factual externa</td>
                <td className="py-2.5 pr-3 text-slate-600">Gerenciamento de janela curto/longo prazo</td>
                <td className="py-2.5 pr-3 text-cyan-900">Geração paralela coarse-to-fine intra-resposta</td>
                <td className="py-2.5 font-semibold text-slate-900">
                  Continuidade investigativa inter-sessão e meta-inferência
                </td>
              </tr>
              <tr>
                <td className="py-2.5 pr-3 font-medium text-slate-900">
                  Complexidade de Atenção
                </td>
                <td className="py-2.5 pr-3 font-mono text-slate-600">O(L · N² · d)</td>
                <td className="py-2.5 pr-3 font-mono text-slate-600">O(L · (K·C)² · d)</td>
                <td className="py-2.5 pr-3 font-mono text-slate-600">O(L · W_fixo² · d)</td>
                <td className="py-2.5 pr-3 font-mono text-cyan-900">O(Σ L_m S_m² d)</td>
                <td className="py-2.5 font-mono font-semibold text-emerald-800">
                  O(L(|S_k^ativo| + M_min)² d) (−99% em N)
                </td>
              </tr>
              <tr>
                <td className="py-2.5 pr-3 font-medium text-slate-900">
                  Preservação de Conflitos e Tensões
                </td>
                <td className="py-2.5 pr-3 text-slate-600">Nula (recency bias)</td>
                <td className="py-2.5 pr-3 text-slate-600">Nula (sem modelar tensão)</td>
                <td className="py-2.5 pr-3 text-slate-600">Baixa (resumos apagam dissensos)</td>
                <td className="py-2.5 pr-3 text-cyan-900">Implícita apenas na geração atual</td>
                <td className="py-2.5 font-semibold text-slate-900">
                  Nativa e explícita (Entidade Tensão Cognitiva C_k)
                </td>
              </tr>
              <tr>
                <td className="py-2.5 pr-3 font-medium text-slate-900">
                  Proteção contra Cristalização Prematura
                </td>
                <td className="py-2.5 pr-3 text-slate-600">Nula (converge rápido)</td>
                <td className="py-2.5 pr-3 text-slate-600">Nula (top-K similaridade)</td>
                <td className="py-2.5 pr-3 text-slate-600">Nula (fatos definitivos)</td>
                <td className="py-2.5 pr-3 text-cyan-900">Baixa (foco em saída)</td>
                <td className="py-2.5 font-semibold text-emerald-800">
                  Garantida pelo limite assintótico do PNCP (X_k &lt; τ_crit)
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* Visualizador Embutido do Documento PDF Anexado */}
      <div className="bg-white border border-slate-200 p-4 space-y-3">
        <div className="flex items-center justify-between border-b border-slate-200 pb-2">
          <h2 className="text-sm font-semibold text-slate-900">
            Visualizador do Manuscrito Primário (11 Páginas — Outubro de 2026)
          </h2>
          <span className="text-xs font-mono text-slate-500">
            /assets/aistudio/download__1__52952549.pdf
          </span>
        </div>
        <div className="w-full h-[760px] border border-slate-200 bg-slate-100">
          <iframe
            src="/assets/aistudio/download__1__52952549.pdf"
            title="Artigo Fonte Primária NIP e NCM"
            className="w-full h-full"
          />
        </div>
      </div>
    </div>
  );
};
