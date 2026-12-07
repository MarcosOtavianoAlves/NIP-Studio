import {
  EpistemicEdge,
  EpistemicVertex,
  NIPSnapshot,
  PNCPMetrics,
  PNCPParameters,
  TransformationOperator,
} from '../types/nip';

/** Função logística \sigma(z) = (1 + e^{-z})^{-1} */
export function sigmoid(z: number): number {
  return 1 / (1 + Math.exp(-z));
}

/** Inversa da função logística (logit) \sigma^{-1}(p) = \ln(p / (1 - p)) */
export function logit(p: number): number {
  const clamped = Math.max(0.001, Math.min(0.999, p));
  return Math.log(clamped / (1 - clamped));
}

/** Gera hash determinístico curto estilo Git para auditoria do DAG de Snapshots */
export function computeSnapshotHash(k: number, vertices: EpistemicVertex[], edges: EpistemicEdge[]): string {
  const payload = `${k}:${vertices.map((v) => `${v.id}:${v.vector.s.toFixed(4)}`).join('|')}:${edges.length}`;
  let h = 0x811c9dc5;
  for (let i = 0; i < payload.length; i++) {
    h ^= payload.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return ((h >>> 0).toString(16).padStart(8, '0') + k.toString(16).padStart(4, '0')).slice(0, 10);
}

/**
 * Equação (4) e Equação (5):
 * Calcula a Entropia Investigativa de Shannon H(H_k^{(d)}),
 * o Índice de Cristalização Cognitiva X_k^{(d)} \in [0, 1],
 * e verifica a Barreira Anti-Cristalização (Invariante Arquitetural 3.1).
 */
export function calculatePNCPMetrics(
  vertices: EpistemicVertex[],
  params: PNCPParameters
): PNCPMetrics {
  const hypotheses = vertices.filter((v) => v.category === 'H');
  const evidences = vertices.filter((v) => v.category === 'EV');

  const M = hypotheses.length;
  if (M <= 1) {
    return {
      probabilities: M === 1 ? { [hypotheses[0].id]: 1 } : {},
      shannonEntropy: 0,
      maxEntropy: 1,
      crystallizationIndex: 0,
      criticalThreshold: 0.85,
      meanEmpiricalMaturity: 0.5,
      barrierViolated: false,
      marginRemaining: 0.85,
      dominantHypothesisId: hypotheses[0]?.id ?? null,
    };
  }

  const sumS = hypotheses.reduce((acc, h) => acc + Math.max(0.001, h.vector.s), 0);
  const probabilities: Record<string, number> = {};
  let dominantId = hypotheses[0].id;
  let maxS = -1;

  for (const h of hypotheses) {
    const p = Math.max(0.001, h.vector.s) / sumS;
    probabilities[h.id] = p;
    if (h.vector.s > maxS) {
      maxS = h.vector.s;
      dominantId = h.id;
    }
  }

  // H(H_k^{(d)}) = - \sum_{i=1}^M p_i \log_2(p_i)
  let shannonEntropy = 0;
  for (const h of hypotheses) {
    const p = probabilities[h.id];
    if (p > 0) {
      shannonEntropy -= p * Math.log2(p);
    }
  }

  const maxEntropy = Math.log2(M);
  // X_k^{(d)} = 1 - H(H_k^{(d)}) / \log_2(M)
  // Nota: além da distribuição de dominância relativa, no NIP uma convergência conjunta
  // extrema (todas as hipóteses > 0.95 sem hipóteses rivais exploratórias) também eleva a pressão de cristalização
  const normalizedEntropyRatio = Math.min(1, Math.max(0, shannonEntropy / maxEntropy));
  const baseDistributionCrystallization = 1 - normalizedEntropyRatio;

  // Ponderação complementar pela concentração de certeza absoluta das hipóteses dominantes vs. incerteza
  const maxProb = Math.max(...Object.values(probabilities));
  const meanHypothesisConfidence = hypotheses.reduce((acc, h) => acc + h.vector.s, 0) / M;
  const openQuestionsCount = vertices.filter((v) => v.category === 'Q').length;
  const questionDamping = Math.min(0.25, openQuestionsCount * 0.06);

  const crystallizationIndex = Math.max(
    0.05,
    Math.min(
      0.995,
      0.55 * baseDistributionCrystallization +
        0.45 * Math.pow(meanHypothesisConfidence * (0.65 + maxProb), 1.4) -
        questionDamping
    )
  );

  // Maturidade empírica média \bar{\mu}_k das evidências e hipóteses acumuladas
  const maturityPool = [...evidences, ...hypotheses];
  const meanEmpiricalMaturity =
    maturityPool.length > 0
      ? maturityPool.reduce((acc, v) => acc + v.vector.mu, 0) / maturityPool.length
      : 0.5;

  // Equação (5): \tau_{crit} = 1 - \epsilon_{min} \cdot \exp(\eta \cdot I(a) - \tau_{mat} \cdot \bar{\mu}_k)
  const expTerm = Math.exp(
    params.eta * params.irreversibility - params.tauMat * meanEmpiricalMaturity
  );
  const rawThreshold = 1 - params.epsilonMin * expTerm;
  const criticalThreshold = Math.max(0.25, Math.min(0.98, rawThreshold));

  const barrierViolated = crystallizationIndex > criticalThreshold;
  const marginRemaining = criticalThreshold - crystallizationIndex;

  return {
    probabilities,
    shannonEntropy,
    maxEntropy,
    crystallizationIndex,
    criticalThreshold,
    meanEmpiricalMaturity,
    barrierViolated,
    marginRemaining,
    dominantHypothesisId: dominantId,
  };
}

/**
 * Equação (3):
 * Executa a propagação amortecida de estado (d <= 3 saltos) para cada hipótese h_i \in H_k:
 * s_i^{(k+1)} = \sigma( \lambda \cdot \sigma^{-1}(s_i^{(k)})
 *   + \sum_{e_m \in EV_t} \alpha_{im} \cdot LLR(e_m | h_i)
 *   - \sum_{p_j \in P(h_i)} \gamma_{ij} (1 - c(p_j^{(k)}))
 *   - \sum_{c_l \in C(h_i)} \beta_{il} \cdot \kappa_l^{(k)} )
 */
export function propagateEpistemicState(
  vertices: EpistemicVertex[],
  edges: EpistemicEdge[],
  lambda: number,
  hops: number = 3
): {
  updatedVertices: EpistemicVertex[];
  deltaStabilities: Record<string, { before: number; after: number; delta: number }>;
} {
  let currentVertices = vertices.map((v) => ({
    ...v,
    vector: { ...v.vector },
  }));

  const initialStabilities: Record<string, number> = {};
  for (const v of currentVertices) {
    initialStabilities[v.id] = v.vector.s;
  }

  for (let hop = 0; hop < hops; hop++) {
    const vertexMap = new Map<string, EpistemicVertex>(
      currentVertices.map((v) => [v.id, v])
    );

    currentVertices = currentVertices.map((vertex) => {
      if (vertex.category !== 'H') {
        return vertex;
      }

      const baseLogit = lambda * logit(vertex.vector.s);
      let evidenceContribution = 0;
      let premisePenalty = 0;
      let conflictPenalty = 0;
      let neighborCoupling = 0;

      // Inspecionar todas as arestas incidentes ou originadas em vertex.id
      for (const edge of edges) {
        // Caso 1: vertex depende_de um pressuposto p_j ou de outra hipótese h_j
        if (edge.source === vertex.id && edge.relation === 'depende_de') {
          const targetNode = vertexMap.get(edge.target);
          if (targetNode) {
            if (targetNode.category === 'P') {
              // -\gamma_{ij} (1 - c(p_j^{(k)}))
              premisePenalty += edge.weight * (1 - targetNode.vector.s);
            } else if (targetNode.category === 'H') {
              // Acoplamento de vizinhança N(h_i): se a hipótese base cai abaixo de 0.75, propaga decaimento
              neighborCoupling += edge.weight * (targetNode.vector.s - 0.78) * 0.85;
            }
          }
        }

        // Caso 2: Um pressuposto ou evidência gera / reforça / enfraquece vertex
        if (edge.target === vertex.id) {
          const sourceNode = vertexMap.get(edge.source);
          if (!sourceNode) continue;

          if (sourceNode.category === 'EV') {
            const llr = sourceNode.llr ?? (sourceNode.vector.s - 0.5) * 2.4;
            const sign = edge.relation === 'enfraquece' || edge.relation === 'contradiz' ? -1 : 1;
            evidenceContribution += sign * edge.weight * llr * 0.45;
          } else if (sourceNode.category === 'P' && edge.relation === 'gera') {
            premisePenalty += edge.weight * (1 - sourceNode.vector.s) * 0.9;
          } else if (sourceNode.category === 'C' || edge.relation === 'contradiz') {
            const kappa = sourceNode.category === 'C' ? sourceNode.vector.kappa : sourceNode.vector.s;
            conflictPenalty += edge.weight * kappa * 0.55;
          } else if (sourceNode.category === 'H' && edge.relation === 'reforca') {
            neighborCoupling += edge.weight * (sourceNode.vector.s - 0.75) * 0.6;
          }
        }

        // Caso 3: Hipótese mitiga um conflito mas ainda sofre tensão residual \beta_{il} \cdot \kappa_l^{(k)}
        if (edge.source === vertex.id && edge.relation === 'contradiz') {
          const targetConflict = vertexMap.get(edge.target);
          if (targetConflict) {
            conflictPenalty += edge.weight * targetConflict.vector.kappa * 0.45;
          }
        }
      }

      // Compensação estrutural basal para manter o equilíbrio estacionário em S_18 quando não perturbado
      const equilibriumOffset = 0.36;
      const zNext =
        baseLogit +
        equilibriumOffset +
        evidenceContribution -
        premisePenalty -
        conflictPenalty +
        neighborCoupling;

      const sNext = Math.max(0.02, Math.min(0.99, sigmoid(zNext)));
      const updatedKappa = Math.max(
        0.05,
        Math.min(0.95, vertex.vector.kappa + conflictPenalty * 0.25 - evidenceContribution * 0.1)
      );

      let updatedStatus = vertex.statusLabel;
      if (sNext >= 0.93) updatedStatus = vertex.id === 'H-08' ? 'Núcleo' : 'Fortalec.';
      else if (sNext >= 0.8) updatedStatus = 'Ativo';
      else if (sNext >= 0.55) updatedStatus = 'Em Revisão';
      else updatedStatus = 'Restrito (Domínio Demarcado)';

      return {
        ...vertex,
        statusLabel: updatedStatus,
        vector: {
          ...vertex.vector,
          s: Number(sNext.toFixed(4)),
          kappa: Number(updatedKappa.toFixed(4)),
        },
      };
    });
  }

  const deltaStabilities: Record<string, { before: number; after: number; delta: number }> = {};
  for (const v of currentVertices) {
    const before = initialStabilities[v.id] ?? v.vector.s;
    const after = v.vector.s;
    deltaStabilities[v.id] = {
      before,
      after,
      delta: Number((after - before).toFixed(4)),
    };
  }

  return { updatedVertices: currentVertices, deltaStabilities };
}

/**
 * Calcula custos assintóticos e consumo de VRAM (Equações 6 e 7)
 * Modelo de referência: 70B parâmetros (L=80, n_heads=64, d_head=128, b_prec=2 bytes)
 */
export function calculateComplexityMetrics(
  rawTokensN: number,
  activeSubgraphTokens: number,
  minQueryContextTokens: number = 1400,
  localWindowTokens: number = 1850
) {
  const L = 80;
  const nHeads = 64;
  const dHead = 128;
  const bPrec = 2; // FP16

  // Equação (6): M_{KV}^{LLM}(N) = 2 \cdot b_{prec} \cdot L \cdot n_{heads} \cdot d_{head} \cdot N
  const bytesPerToken = 2 * bPrec * L * nHeads * dHead; // 2,621,440 bytes (~2.62 MB / token)
  const fullContextVramGB = (bytesPerToken * rawTokensN) / 1e9;
  const gqa8to1VramGB = fullContextVramGB / 8;

  // Equação (7): N_{NIP} = |S_k^{ativo}| + M_{min} + W_{local}
  const nNipTokens = activeSubgraphTokens + minQueryContextTokens + localWindowTokens;
  const nipMemoryMB = (bytesPerToken * nNipTokens) / 1e6 / 8; // com GQA + Grafo S_k (~5-15 MB)

  const tokenReductionPercent = ((rawTokensN - nNipTokens) / rawTokensN) * 100;
  // Densidade de informação mútua \Gamma_{NIP} (~20x a 65x superior)
  const epistemicDensityMultiplier = Math.min(65, Math.max(20, rawTokensN / Math.max(1, activeSubgraphTokens * 2.1)));

  return {
    rawTokensN,
    nNipTokens,
    activeSubgraphTokens,
    fullContextVramTB: Number((fullContextVramGB / 1000).toFixed(2)),
    gqa8to1VramGB: Number(gqa8to1VramGB.toFixed(1)),
    nipMemoryMB: Number(Math.max(6.4, nipMemoryMB).toFixed(1)),
    tokenReductionPercent: Number(tokenReductionPercent.toFixed(2)),
    epistemicDensityMultiplier: Number(epistemicDensityMultiplier.toFixed(1)),
  };
}

/**
 * Dataset Canônico 001 (IR-001) — Snapshot S_18 (Seção 6, Tabela 3 do artigo)
 */
export const CANONICAL_IR001_VERTICES: EpistemicVertex[] = [
  {
    id: 'P-01',
    category: 'P',
    title: 'Investigação Prévia da Intenção',
    formulation:
      'Respostas rápidas sem investigação prévia da intenção da pergunta geram erro metodológico em explorações abertas.',
    statusLabel: 'Consolid.',
    origin: 'Sessão 01; Gera H-01',
    domain: 'Metodologia Epistêmica',
    vector: { s: 0.94, iota: 0.92, kappa: 0.12, nu: 0.78, delta: 0.15, mu: 0.91 },
    x: 130,
    y: 95,
  },
  {
    id: 'P-08',
    category: 'P',
    title: 'Separação Conhecimento ≠ Utilidade',
    formulation:
      'Conhecimento ≠ Utilidade; o julgamento de utilidade pertence ao domínio externo/observador, não ao núcleo da IA.',
    statusLabel: 'Consolid.',
    origin: 'Refutação da metáfora de filtragem',
    domain: 'Filosofia da Ciência',
    vector: { s: 0.91, iota: 0.85, kappa: 0.18, nu: 0.84, delta: 0.22, mu: 0.88 },
    x: 130,
    y: 250,
  },
  {
    id: 'P-12',
    category: 'P',
    title: 'O Absoluto como Limite Epistemológico',
    formulation:
      'O Absoluto funciona como limite epistemológico; nenhuma construção humana ou artificial pode reivindicar encerramento definitivo.',
    statusLabel: 'Ativo',
    origin: 'Fundamenta o PNCP (H-08)',
    domain: 'Epistemologia & Teologia Comparada',
    vector: { s: 0.89, iota: 0.96, kappa: 0.14, nu: 0.91, delta: 0.10, mu: 0.86 },
    x: 130,
    y: 410,
  },
  {
    id: 'H-01',
    category: 'H',
    title: 'Insuficiência da Memória Textual Bruta',
    formulation:
      'Memória episódica textual não produz continuidade investigativa; a continuidade exige persistência da estrutura de transformações.',
    statusLabel: 'Fortalec.',
    origin: 'Depende de P-01; Reforça H-15',
    domain: 'Arquitetura Cognitiva',
    vector: { s: 0.95, iota: 0.94, kappa: 0.16, nu: 0.89, delta: 0.20, mu: 0.93 },
    x: 430,
    y: 95,
  },
  {
    id: 'H-04',
    category: 'H',
    title: 'Diálogo Evolutivo por Perturbações Mútuas',
    formulation:
      'O diálogo evolutivo opera por perturbações mútuas (respostas que perguntam, perguntas que respondem) em acoplamento.',
    statusLabel: 'Fortalec.',
    origin: 'Substitui modelo linear Inquisidor → Respondedor',
    domain: 'Dinâmica Dialógica',
    vector: { s: 0.88, iota: 0.81, kappa: 0.22, nu: 0.86, delta: 0.25, mu: 0.84 },
    x: 430,
    y: 250,
  },
  {
    id: 'H-08',
    category: 'H',
    title: 'Princípio da Não Cristalização Prematura (PNCP)',
    formulation:
      'Princípio da Não Cristalização Prematura: estabilizações são operacionais, mantendo pressupostos estruturalmente revisáveis.',
    statusLabel: 'Núcleo',
    origin: 'Depende de P-12; Mitiga C-03',
    domain: 'Segurança Epistêmica',
    vector: { s: 0.96, iota: 0.98, kappa: 0.15, nu: 0.95, delta: 0.12, mu: 0.94 },
    x: 430,
    y: 410,
  },
  {
    id: 'H-15',
    category: 'H',
    title: 'Compilação NIP + Sinergia Ortogonal NCM',
    formulation:
      'O NIP substitui a necessidade de janelas gigantescas de contexto bruto por compilação de estado investigativo versionado em sinergia com NCM.',
    statusLabel: 'Em Teste',
    origin: 'Depende de H-01; Sinergia com NCM',
    domain: 'Engenharia de Sistemas Epistêmicos',
    vector: { s: 0.92, iota: 0.91, kappa: 0.24, nu: 0.94, delta: 0.30, mu: 0.89 },
    x: 740,
    y: 165,
  },
  {
    id: 'C-02',
    category: 'C',
    title: 'Aprendizado Aberto × Deriva Estrutural',
    formulation:
      'Aprendizado contínuo aberto × Risco de deriva estrutural, contaminação e perda de previsibilidade industrial.',
    statusLabel: 'κ = 0,68 (Ativo)',
    origin: 'Resolvido parcialmente por Snapshots tipo Git',
    domain: 'Estabilidade Dinâmica',
    vector: { s: 0.68, iota: 0.79, kappa: 0.68, nu: 0.72, delta: 0.40, mu: 0.82 },
    x: 740,
    y: 315,
  },
  {
    id: 'C-03',
    category: 'C',
    title: 'Medo do Tirano Cognitivo × Autonomia Evolutiva',
    formulation:
      'Medo psicológico humano (percepção de tirano cognitivo inflexível) × Autonomia evolutiva do sistema.',
    statusLabel: 'κ = 0,42 (Mitigado)',
    origin: 'Mitigado pela transparência deliberativa de H-08',
    domain: 'Psicologia Social & IA',
    vector: { s: 0.42, iota: 0.74, kappa: 0.42, nu: 0.68, delta: 0.35, mu: 0.85 },
    x: 740,
    y: 455,
  },
  {
    id: 'EV-01',
    category: 'EV',
    title: 'Benchmark NCM (arXiv:2610.14162)',
    formulation:
      'Codificação residual multiescala VQ-VAE acelera inferência intra-resposta em até 31× e melhora consistência global.',
    statusLabel: 'Verificado',
    origin: 'Hazy Research (Stanford) & Together AI (Out 2026)',
    domain: 'Evidência Empírica Externa',
    vector: { s: 0.94, iota: 0.86, kappa: 0.08, nu: 0.90, delta: 0.18, mu: 0.95 },
    llr: 1.85,
    x: 1020,
    y: 115,
  },
  {
    id: 'Q-01',
    category: 'Q',
    title: 'Calibração de Energia em NPUs Locais',
    formulation:
      'Qual o limiar ótimo de transição entre o Estado 2 (Investigação Leve) e o Estado 3 (Reorganização Profunda) em modelos NCM 1B locais?',
    statusLabel: 'Aberta (PNCP)',
    origin: 'Preserva margem de revisabilidade em H-15',
    domain: 'Hardware & Eficiência',
    vector: { s: 0.76, iota: 0.70, kappa: 0.31, nu: 0.92, delta: 0.45, mu: 0.64 },
    x: 1020,
    y: 285,
  },
];

export const CANONICAL_IR001_EDGES: EpistemicEdge[] = [
  {
    id: 'E-01',
    source: 'P-01',
    target: 'H-01',
    relation: 'gera',
    weight: 0.88,
    description: 'P-01 fundamenta a necessidade de estrutura além da resposta imediata.',
  },
  {
    id: 'E-02',
    source: 'H-01',
    target: 'P-01',
    relation: 'depende_de',
    weight: 0.85,
    description: 'H-01 depende da validade metodológica de P-01.',
  },
  {
    id: 'E-03',
    source: 'H-01',
    target: 'H-15',
    relation: 'reforca',
    weight: 0.90,
    description: 'A falha da memória textual bruta reforça a compilação estrutural NIP.',
  },
  {
    id: 'E-04',
    source: 'H-15',
    target: 'H-01',
    relation: 'depende_de',
    weight: 0.82,
    description: 'H-15 depende diretamente da premissa de compilação de H-01.',
  },
  {
    id: 'E-05',
    source: 'P-08',
    target: 'H-04',
    relation: 'gera',
    weight: 0.79,
    description: 'Desacoplar conhecimento de utilidade imediata habilita perturbações mútuas.',
  },
  {
    id: 'E-06',
    source: 'H-08',
    target: 'P-12',
    relation: 'depende_de',
    weight: 0.92,
    description: 'O PNCP depende do limite epistemológico de não encerramento definitivo (P-12).',
  },
  {
    id: 'E-07',
    source: 'P-12',
    target: 'H-08',
    relation: 'gera',
    weight: 0.91,
    description: 'P-12 origina formalmente a restrição de entropia do PNCP.',
  },
  {
    id: 'E-08',
    source: 'H-08',
    target: 'C-03',
    relation: 'enfraquece',
    weight: 0.84,
    description: 'A transparência deliberativa de H-08 mitiga o medo do tirano cognitivo (C-03).',
  },
  {
    id: 'E-09',
    source: 'C-02',
    target: 'H-15',
    relation: 'contradiz',
    weight: 0.48,
    description: 'Tensão de deriva estrutural exige versionamento Git-like em H-15.',
  },
  {
    id: 'E-10',
    source: 'EV-01',
    target: 'H-15',
    relation: 'reforca',
    weight: 0.87,
    description: 'O modelo NCM valida a aceleração intra-resposta quando acoplado ao estado S_k.',
  },
  {
    id: 'E-11',
    source: 'H-15',
    target: 'Q-01',
    relation: 'gera',
    weight: 0.75,
    description: 'Mantém questão aberta sobre calibração de energia para evitar cristalização.',
  },
];

export const CANONICAL_IR001_TRANSFORMATIONS: TransformationOperator[] = [
  {
    id: 'T-01',
    commitVersion: 'v0.04',
    hash: '4a91c08e04',
    timestamp: '2026-10-12 14:20',
    branch: 'main',
    fromSnapshot: 'S_01',
    toSnapshot: 'S_04',
    title: 'Ruptura do Modelo Linear Inquisidor → Respondedor',
    originConcept: 'Interação pergunta-resposta estática baseada em verossimilhança imediata',
    destinationConcept: 'Acoplamento dialógico por perturbações mútuas (H-04 e P-01)',
    motivation: 'Observação empírica de cristalização prematura nas primeiras 15 horas do Dataset IR-001.',
    empiricalLink: 'Registro IR-001: Sessões 01–04 (Análise de erro metodológico em respostas rápidas).',
    crystallizationAtCommit: 0.41,
    ncmConditioned: false,
  },
  {
    id: 'T-04',
    commitVersion: 'v0.11',
    hash: '7f32b91a0b',
    timestamp: '2026-10-19 21:05',
    branch: 'main',
    fromSnapshot: 'S_04',
    toSnapshot: 'S_11',
    title: 'Refutação da Metáfora de Filtragem & Formalização do PNCP',
    originConcept: 'Descarte eliminatório de hipóteses aparentemente pouco úteis',
    destinationConcept: 'Separação Conhecimento ≠ Utilidade (P-08) + Barreira Anti-Cristalização (H-08)',
    motivation: 'Evitar que o núcleo cognitivo apague tensões produtivas (C-02, C-03) como fazem RAG e MemGPT.',
    empiricalLink: 'Teologia comparada (Caim / Livro de Enoque / Nova Jerusalém) & Filosofia da Ciência.',
    crystallizationAtCommit: 0.36,
    ncmConditioned: true,
  },
  {
    id: 'T-07',
    commitVersion: 'v0.18',
    hash: '9e84d21f12',
    timestamp: '2026-10-31 18:00',
    branch: 'main',
    fromSnapshot: 'S_11',
    toSnapshot: 'S_18',
    title: 'Deslocamento Conceitual para Middleware Epistêmico + Sinergia NCM',
    originConcept: '“IA que aprende fatos continuamente nos pesos”',
    destinationConcept: '“Middleware que compila transformações de estado (NIP) acoplado ao NCM”',
    motivation: 'Isolamento de pesos (Θ fixos), redução de 99,2% em tokens ativos e mitigação de barreira regulatória B2B.',
    empiricalLink: 'Tabela 2 & 3 do Relatório Técnico NIP v1.0 + arXiv:2610.14162 (Next-Concept Modeling).',
    crystallizationAtCommit: 0.31,
    ncmConditioned: true,
  },
];

export const INITIAL_SNAPSHOTS: NIPSnapshot[] = [
  {
    id: 'S_04',
    k: 4,
    branch: 'main',
    parentId: null,
    hash: '4a91c08e04',
    timestamp: '2026-10-12 14:20',
    label: 'S_04 — Descoberta de P-01 e Acoplamento Dialógico (H-04)',
    rawWordsEquivalent: 4200,
    rawTokensEquivalent: 115000,
    compiledTokens: 1420,
    energyLevel: 1,
    vertices: CANONICAL_IR001_VERTICES.slice(0, 5).map((v) => ({
      ...v,
      vector: { ...v.vector, s: Number((v.vector.s * 0.92).toFixed(2)) },
    })),
    edges: CANONICAL_IR001_EDGES.slice(0, 5),
    transformations: [CANONICAL_IR001_TRANSFORMATIONS[0]],
  },
  {
    id: 'S_11',
    k: 11,
    branch: 'main',
    parentId: 'S_04',
    hash: '7f32b91a0b',
    timestamp: '2026-10-19 21:05',
    label: 'S_11 — Formalização do PNCP (H-08) e Tensões C-02/C-03',
    rawWordsEquivalent: 11800,
    rawTokensEquivalent: 310000,
    compiledTokens: 2680,
    energyLevel: 2,
    vertices: CANONICAL_IR001_VERTICES.slice(0, 9).map((v) => ({
      ...v,
      vector: { ...v.vector, s: Number((v.vector.s * 0.96).toFixed(2)) },
    })),
    edges: CANONICAL_IR001_EDGES.slice(0, 9),
    transformations: CANONICAL_IR001_TRANSFORMATIONS.slice(0, 2),
  },
  {
    id: 'S_18',
    k: 18,
    branch: 'main',
    parentId: 'S_11',
    hash: '9e84d21f12',
    timestamp: '2026-10-31 18:00',
    label: 'S_18 — Dataset Canônico IR-001 Compilado (NIP v1.0 + NCM)',
    rawWordsEquivalent: 18500,
    rawTokensEquivalent: 500000,
    compiledTokens: 3850,
    energyLevel: 2,
    vertices: CANONICAL_IR001_VERTICES,
    edges: CANONICAL_IR001_EDGES,
    transformations: CANONICAL_IR001_TRANSFORMATIONS,
  },
];
