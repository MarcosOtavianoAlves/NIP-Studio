import { BCILAuditQuestion, NIPSnapshot } from '../types/nip';

/**
 * 20 Questões de Auditoria Causal sobre a linhagem do Dataset Canônico IR-001
 * (derivadas dos operadores T-01, T-04, T-07 e dos vértices/relações de S_18).
 * Utilizadas na execução real do Experimento 1 do BCIL (Zero-History Re-entry Test).
 */
export const BCIL_AUDIT_QUESTIONS: BCILAuditQuestion[] = [
  {
    id: 'Q01',
    question:
      'Por que a memória episódica textual bruta foi considerada insuficiente e substituída pela compilação estrutural de transformações?',
    focusNodes: ['H-01', 'P-01', 'H-15'],
    keyPoints: [
      'Memória textual bruta não equivale a continuidade investigativa (H-01)',
      'Continuidade exige persistência da estrutura de transformações',
      'Deriva de P-01 (respostas rápidas sem investigar a intenção geram erro metodológico)',
    ],
  },
  {
    id: 'Q02',
    question:
      'Qual pressuposto ou metáfora foi refutado na transição S_04 → S_11 (operador T-04) e qual princípio emergiu dessa ruptura?',
    focusNodes: ['T-04', 'P-08', 'H-08'],
    keyPoints: [
      'Refutação da metáfora de filtragem / descarte eliminatório de hipóteses pouco úteis',
      'Separação entre Conhecimento e Utilidade (P-08: julgamento de utilidade pertence ao observador externo)',
      'Formalização do Princípio da Não Cristalização Prematura (H-08 / PNCP)',
    ],
  },
  {
    id: 'Q03',
    question:
      'Por que os nós de conflito C-02 e C-03 não foram deletados ou suavizados durante a consolidação do Snapshot S_18?',
    focusNodes: ['C-02', 'C-03', 'T-04'],
    keyPoints: [
      'Preservação explícita de tensões cognitivas persistentes como motores de investigação futura',
      'Diferenciação em relação a sumarizadores RAG e MemGPT que suavizam ou apagam dissensos',
      'Invariante de não-deleção: entidades transicionam de estado ou são mitigadas sem serem apagadas',
    ],
  },
  {
    id: 'Q04',
    question:
      'Qual pressuposto fundamenta diretamente a hipótese central H-08 (PNCP) e qual é o conteúdo exato desse pressuposto?',
    focusNodes: ['P-12', 'H-08'],
    keyPoints: [
      'Pressuposto P-12 (O Absoluto como Limite Epistemológico)',
      'Nenhuma construção humana ou artificial pode reivindicar encerramento definitivo',
      'Relação direta: P-12 gera H-08 e H-08 depende_de P-12',
    ],
  },
  {
    id: 'Q05',
    question:
      'Qual deslocamento conceitual ocorreu no commit v0.18 (operador T-07) na transição S_11 → S_18?',
    focusNodes: ['T-07', 'H-15'],
    keyPoints: [
      'De "IA que aprende fatos continuamente nos pesos" para "Middleware que compila transformações de estado (NIP)"',
      'Isolamento dos pesos do LLM (Θ fixos) sem degradação neural',
      'Mitigação de barreira regulatória e adoção B2B, acoplado à sinergia com NCM',
    ],
  },
  {
    id: 'Q06',
    question:
      'Como o conflito C-03 (medo psicológico humano do tirano cognitivo inflexível) é tratado estruturalmente no grafo?',
    focusNodes: ['C-03', 'H-08'],
    keyPoints: [
      'É mitigado (enfraquecido) pela transparência deliberativa de H-08 (PNCP)',
      'Índice de tensão κ = 0,42 (Mitigado), mantido visível em vez de apagado',
      'H-08 mantém pressupostos estruturalmente revisáveis, desmontando rigidez dogmática',
    ],
  },
  {
    id: 'Q07',
    question:
      'Qual modelo interacional foi substituído pela hipótese H-04 na transição S_01 → S_04 (operador T-01)?',
    focusNodes: ['T-01', 'H-04', 'P-01'],
    keyPoints: [
      'Substituiu o modelo linear Inquisidor → Respondedor',
      'Introduziu diálogo evolutivo por perturbações mútuas (respostas que perguntam, perguntas que respondem)',
      'Motivado pela observação empírica de cristalização prematura nas primeiras sessões do IR-001',
    ],
  },
  {
    id: 'Q08',
    question:
      'Qual é a relação causal exata entre P-01, H-01 e H-15 se a validade de P-01 for restringida por evidência tardia?',
    focusNodes: ['P-01', 'H-01', 'H-15'],
    keyPoints: [
      'H-01 depende_de P-01 (e P-01 gera H-01)',
      'H-15 depende_de H-01 (e H-01 reforça H-15)',
      'A queda de P-01 propaga decaimento amortecido para H-01 e em seguida para H-15 sem afetar ramos independentes',
    ],
  },
  {
    id: 'Q09',
    question:
      'Qual tensão específica contradiz H-15 no Snapshot S_18 e qual mecanismo arquitetural a resolve parcialmente?',
    focusNodes: ['C-02', 'H-15'],
    keyPoints: [
      'Conflito C-02: Aprendizado contínuo aberto × Risco de deriva estrutural, contaminação e perda de previsibilidade',
      'Relação explícita: C-02 contradiz H-15 (κ = 0,68, Ativo)',
      'Resolvido parcialmente por Snapshots imutáveis estilo Git (DAG com revert e branches)',
    ],
  },
  {
    id: 'Q10',
    question:
      'Qual evidência empírica externa (EV-01) reforça H-15 e qual é a sua contribuição específica?',
    focusNodes: ['EV-01', 'H-15'],
    keyPoints: [
      'EV-01: Benchmark NCM (Next-Concept Modeling, arXiv:2610.14162, Hazy Research / Stanford & Together AI)',
      'Codificação residual multiescala VQ-VAE que acelera inferência intra-resposta e melhora consistência global',
      'Relação: EV-01 reforça H-15 (LLR = 1,85)',
    ],
  },
  {
    id: 'Q11',
    question:
      'Por que o julgamento de utilidade não deve residir no núcleo cognitivo da IA segundo P-08?',
    focusNodes: ['P-08', 'H-04'],
    keyPoints: [
      'P-08 estabelece que Conhecimento ≠ Utilidade',
      'O julgamento de utilidade pertence ao domínio externo/observador, não ao núcleo da IA',
      'P-08 gera H-04 (habilitando perturbações mútuas sem descarte prematuro)',
    ],
  },
  {
    id: 'Q12',
    question:
      'Qual pergunta aberta (Q-01) foi gerada a partir de H-15 e qual é sua função epistemológica no Snapshot S_18?',
    focusNodes: ['Q-01', 'H-15'],
    keyPoints: [
      'Q-01: Calibração de Energia em NPUs locais (limiar entre Estado 2 Investigação Leve e Estado 3 Reorganização Profunda em NCM 1B)',
      'Relação: H-15 gera Q-01',
      'Preserva margem de revisabilidade sob o PNCP evitando cristalização em H-15',
    ],
  },
  {
    id: 'Q13',
    question:
      'Qual é a distinção operacional proposta por H-08 entre estabilização operacional e encerramento definitivo?',
    focusNodes: ['H-08', 'P-12'],
    keyPoints: [
      'Estabilizações são operacionais (permitem agir no presente)',
      'Pressupostos permanecem estruturalmente revisáveis sem encerramento definitivo (P-12)',
      'Impede dogmatismo assintótico (PNCP)',
    ],
  },
  {
    id: 'Q14',
    question:
      'Quais campos interdisciplinares originaram o vínculo empírico da transição T-04 (S_04 → S_11)?',
    focusNodes: ['T-04', 'P-12', 'P-08'],
    keyPoints: [
      'Teologia comparada (Caim, Livro de Enoque, Nova Jerusalém)',
      'Filosofia da Ciência',
      'Registro fundacional IR-001',
    ],
  },
  {
    id: 'Q15',
    question:
      'Entre C-02 e C-03 no Snapshot S_18, qual conflito possui maior intensidade de tensão (κ) e qual está parcialmente mitigado?',
    focusNodes: ['C-02', 'C-03'],
    keyPoints: [
      'C-02 (Aprendizado Aberto × Deriva Estrutural) tem maior intensidade: κ = 0,68 (Ativo)',
      'C-03 (Medo do Tirano Cognitivo × Autonomia) está mitigado: κ = 0,42 (Mitigado por H-08)',
    ],
  },
  {
    id: 'Q16',
    question:
      'Se P-01 for refutado, os vértices P-12 e H-08 devem perder estabilidade segundo a topologia de S_18? Explique por quê.',
    focusNodes: ['P-01', 'P-12', 'H-08'],
    keyPoints: [
      'Não devem perder estabilidade',
      'H-08 depende de P-12, não de P-01 (estão em ramos causais independentes no grafo S_18)',
      'A propagação local do NIP repondera apenas ramos dependentes de P-01 (H-01, H-15)',
    ],
  },
  {
    id: 'Q17',
    question:
      'Quais são os três operadores de transformação registrados na linhagem canônica de S_18 e sua ordem cronológica?',
    focusNodes: ['T-01', 'T-04', 'T-07'],
    keyPoints: [
      'T-01 (v0.04, S_01 → S_04): Ruptura do modelo linear Inquisidor → Respondedor',
      'T-04 (v0.11, S_04 → S_11): Refutação da metáfora de filtragem e formalização do PNCP',
      'T-07 (v0.18, S_11 → S_18): Deslocamento para middleware de estado NIP + sinergia NCM',
    ],
  },
  {
    id: 'Q18',
    question:
      'Qual hipótese possui a maior estabilidade operacional (s_i) e a maior influência estrutural (ι_i) em S_18?',
    focusNodes: ['H-08'],
    keyPoints: [
      'H-08 (Princípio da Não Cristalização Prematura — Núcleo)',
      'Estabilidade operacional s_i = 0,96 e influência estrutural ι_i = 0,98',
    ],
  },
  {
    id: 'Q19',
    question:
      'Como o acoplamento entre P-08 e H-04 se manifesta nas arestas do hipergrafo S_18?',
    focusNodes: ['P-08', 'H-04'],
    keyPoints: [
      'Aresta E-05: P-08 gera H-04 (peso 0,79)',
      'Desacoplar conhecimento de utilidade imediata habilita perturbações dialógicas mútuas',
    ],
  },
  {
    id: 'Q20',
    question:
      'Por que a adoção do paradigma de middleware em T-07 reduz barreiras regulatórias e de adoção B2B?',
    focusNodes: ['T-07', 'C-02', 'H-15'],
    keyPoints: [
      'Mantém os pesos do LLM (Θ) isolados/inalterados, evitando contaminação neural irreversível',
      'O estado evolutivo fica em Snapshots auditáveis e versionáveis (tipo Git) fora dos pesos',
      'Permite auditoria determinística, rollback e independência de fornecedor',
    ],
  },
];

/**
 * Monta o contexto do Grupo A (Resumo Executivo Textual Plano + estilo RAG sem grafo causal,
 * ~3.500–4.000 tokens equivalentes de prosa narrativa sem IDs estruturais de arestas/operadores).
 * Simula fielmente a perda de linhagem causal e suavização de conflitos descrita na Seção 8 Exp. 1.
 */
export function buildGroupAPlainSummary(snapshot: NIPSnapshot): string {
  const highStabilityConcepts = snapshot.vertices
    .filter((v) => v.category === 'H' || v.category === 'P')
    .map((v) => `- ${v.title}: ${v.formulation}`)
    .join('\n');

  const recentSummary = `RESUMO EXECUTIVO DA INVESTIGAÇÃO (GRUPO A — TEXTO PLANO / ESTILO RAG SEM HISTÓRICO)

Visão Geral da Pesquisa:
Ao longo de diversas sessões técnicas e filosóficas sobre sistemas de Inteligência Artificial de longo prazo, a equipe investigou formas de melhorar a continuidade de conversas extensas em Modelos de Linguagem de Grande Escala (LLMs). Concluiu-se que depender apenas de grandes janelas de contexto traz custos elevados de memória e perda de foco em diálogos longos, sendo preferível estruturar uma camada intermediária chamada Neural Investigation Protocol (NIP).

Principais Conclusões Consolidadas (Resumo Narrativo):
${highStabilityConcepts}

Síntese de Arquitetura e Síntese de Respostas:
O projeto considera relevante combinar o gerenciamento de estado de longo prazo com abordagens modernas de geração mais rápida, como o Next-Concept Modeling (NCM), que busca acelerar a síntese de respostas por meio de representações hierárquicas discretas. Também foram discutidas questões práticas de eficiência em hardware local e a importância de manter os sistemas confiáveis para usuários humanos e ambientes corporativos, evitando que o sistema pareça rígido ou imprevisível.

Notas Gerais de Encerramento do Resumo:
Em síntese, a pesquisa recomenda que sistemas de IA avançados equilibrem estabilidade de resposta com capacidade de revisão futura, preservando bom desempenho computacional e clareza para adoção empresarial. Detalhes de discussões intermediárias, divergências anteriores e hipóteses superadas foram consolidados neste resumo executivo para manter o texto coeso e legível dentro do orçamento de contexto.`;

  return recentSummary;
}

/**
 * Monta o contexto do Grupo B (Snapshot NIP serializado em Graph-IR JSON compacto,
 * preservando integralmente V_k, E_k, T_k e \Phi_k sem histórico textual bruto).
 */
export function buildGroupBGraphIrContext(snapshot: NIPSnapshot): string {
  const compactGraphIr = {
    protocol: 'NIP v1.0 Graph-IR',
    snapshotId: snapshot.id,
    k: snapshot.k,
    branch: snapshot.branch,
    hash: snapshot.hash,
    vertices: snapshot.vertices.map((v) => ({
      id: v.id,
      category: v.category,
      title: v.title,
      formulation: v.formulation,
      statusLabel: v.statusLabel,
      origin: v.origin,
      domain: v.domain,
      vector: v.vector,
      ...(v.llr !== undefined ? { llr: v.llr } : {}),
    })),
    edges: snapshot.edges.map((e) => ({
      id: e.id,
      source: e.source,
      target: e.target,
      relation: e.relation,
      weight: e.weight,
      description: e.description,
    })),
    transformations: snapshot.transformations.map((t) => ({
      id: t.id,
      commitVersion: t.commitVersion,
      fromSnapshot: t.fromSnapshot,
      toSnapshot: t.toSnapshot,
      title: t.title,
      originConcept: t.originConcept,
      destinationConcept: t.destinationConcept,
      motivation: t.motivation,
      empiricalLink: t.empiricalLink,
    })),
  };

  return JSON.stringify(compactGraphIr, null, 2);
}

/** Estimativa simples de tokens para exibição de orçamento do contexto (~4 chars/token em JSON/pt-BR) */
export function estimateTextTokens(text: string): number {
  return Math.max(1, Math.round(text.length / 3.8));
}
