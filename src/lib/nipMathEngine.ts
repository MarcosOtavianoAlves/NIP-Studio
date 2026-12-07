import { sha256 } from 'js-sha256';
import {
  ContradictionValidationResult,
  EpistemicEdge,
  EpistemicVertex,
  GraphIRImportAuditResult,
  NIPSnapshot,
  PNCPFormulaMeta,
  PNCPMetrics,
  PNCPParameters,
  PropagationParams,
  TransformationOperator,
} from '../types/nip';

export const ENGINE_VERSION = 'nip-engine-1.1.0' as const;
export const HASH_ALGORITHM = 'sha256-12' as const;

/**
 * Fator documentado de conversão de palavras em pt-BR para tokens BPE (~1,3–1,5).
 * Usado para separar o diálogo real tokenizado do cenário acumulado da Tabela 2.
 */
export const DIALOGUE_TOKEN_FACTOR = 1.35;

export const DEFAULT_PNCP_PARAMS: PNCPParameters = {
  epsilonMin: 0.18,
  eta: 0.85,
  irreversibility: 0.35,
  tauMat: 0.42,
  lambda: 0.92,
};

export const DEFAULT_PNCP_FORMULA_META: PNCPFormulaMeta = {
  blendWeights: [0.55, 0.45],
  confidenceExponent: 1.4,
  confidenceOffset: 0.65,
  questionDampingPerQ: 0.06,
  questionDampingCap: 0.25,
  clampMin: 0.05,
  clampMax: 0.995,
  version: 'nip-x-1.0',
};

/**
 * Coeficientes explícitos e documentados da equação de propagação amortecida (Eq. 3).
 * equilibriumOffset = 0 por padrão (sem calibração circular da semente S_18).
 */
export const DEFAULT_PROPAGATION_PARAMS: PropagationParams = {
  equilibriumOffset: 0,
  evidenceScale: 0.45,
  premiseGenerationScale: 0.9,
  incomingConflictScale: 0.55,
  outgoingConflictScale: 0.45,
  neighborDependencyBaseline: 0.78,
  neighborDependencyScale: 0.85,
  neighborReinforceBaseline: 0.75,
  neighborReinforceScale: 0.6,
  llrFallbackMultiplier: 2.4,
  kappaConflictRate: 0.25,
  kappaEvidenceRate: 0.1,
  hops: 3,
};

/** Função logística \sigma(z) = (1 + e^{-z})^{-1} */
export function sigmoid(z: number): number {
  return 1 / (1 + Math.exp(-z));
}

/** Inversa da função logística (logit) \sigma^{-1}(p) = \ln(p / (1 - p)) */
export function logit(p: number): number {
  const clamped = Math.max(0.001, Math.min(0.999, p));
  return Math.log(clamped / (1 - clamped));
}

/** Calcula tokens do diálogo real com o fator documentado (1,35 tok/palavra em pt-BR) */
export function estimateDialogueTokens(words: number): number {
  return Math.round(words * DIALOGUE_TOKEN_FACTOR);
}

/** Calcula percentuais de redução separados para diálogo real e cenário acumulado (Tabela 2) */
export function calculateTokenReductions(snapshot: {
  dialogueTokens: number;
  scenarioCumulativeTokens: number;
  compiledTokens: number;
}) {
  const reductionVsDialoguePercent =
    snapshot.dialogueTokens > 0
      ? Number(
          (
            ((snapshot.dialogueTokens - snapshot.compiledTokens) /
              snapshot.dialogueTokens) *
            100
          ).toFixed(2)
        )
      : 0;

  const reductionVsScenarioPercent =
    snapshot.scenarioCumulativeTokens > 0
      ? Number(
          (
            ((snapshot.scenarioCumulativeTokens - snapshot.compiledTokens) /
              snapshot.scenarioCumulativeTokens) *
            100
          ).toFixed(2)
        )
      : 0;

  return {
    reductionVsDialoguePercent,
    reductionVsScenarioPercent,
  };
}

/**
 * Hash determinístico SHA-256 truncado em 12 hexadecimais ('sha256-12').
 * Cobre o estado COMPLETO do snapshot: k, todos os vértices (id, category, 6 dimensões
 * com 4 casas decimais), todas as arestas (id, source, target, relation, weight com
 * 4 casas decimais) e todos os IDs dos operadores de transformação T_k.
 */
export function computeSnapshotHash(
  k: number,
  vertices: EpistemicVertex[],
  edges: EpistemicEdge[],
  transformationIds: string[] = []
): string {
  const verticesCanonical = [...vertices]
    .sort((a, b) => a.id.localeCompare(b.id))
    .map((v) => {
      const vec = v.vector;
      return `${v.id}:${v.category}:${vec.s.toFixed(4)},${vec.iota.toFixed(4)},${vec.kappa.toFixed(4)},${vec.nu.toFixed(4)},${vec.delta.toFixed(4)},${vec.mu.toFixed(4)}`;
    })
    .join('|');

  const edgesCanonical = [...edges]
    .sort((a, b) => a.id.localeCompare(b.id))
    .map(
      (e) =>
        `${e.id}:${e.source}->${e.target}:${e.relation}:${e.weight.toFixed(4)}`
    )
    .join('|');

  const transformsCanonical = [...transformationIds].sort().join(',');

  const payload = `${HASH_ALGORITHM}|k=${k}|V=[${verticesCanonical}]|E=[${edgesCanonical}]|T=[${transformsCanonical}]`;
  return sha256(payload).slice(0, 12);
}

/**
 * Equações (4) e (5) do artigo NIP v1.0:
 * - crystallizationIndex: X_k^{(d)} = 1 - H(H_k^{(d)}) / log2(M) (Eq. 4 pura).
 * - crystallizationPressure: métrica auxiliar de pressão de cristalização conjunta
 *   (blend heurístico com parâmetros totalmente documentados em formulaMeta).
 * - criticalThreshold: \tau_{crit} = 1 - \epsilon_{min} \cdot exp(\eta \cdot I(a) - \tau_{mat} \cdot \bar{\mu}_k)
 *   SEM piso artificial de 0,25. Quando \tau_{crit} < 0, barrierSatisfiable = false.
 * - barrierViolated e marginRemaining são calculados sobre X_k^{(d)} da Eq. (4).
 */
export function calculatePNCPMetrics(
  vertices: EpistemicVertex[],
  params: PNCPParameters,
  formulaMeta: PNCPFormulaMeta = DEFAULT_PNCP_FORMULA_META
): PNCPMetrics {
  const hypotheses = vertices.filter((v) => v.category === 'H');
  const evidences = vertices.filter((v) => v.category === 'EV');

  // Maturidade empírica média \bar{\mu}_k das evidências e hipóteses acumuladas
  const maturityPool = [...evidences, ...hypotheses];
  const meanEmpiricalMaturity =
    maturityPool.length > 0
      ? maturityPool.reduce((acc, v) => acc + v.vector.mu, 0) /
        maturityPool.length
      : 0.5;

  // Equação (5) pura, sem piso que relaxe a barreira em alta irreversibilidade / baixa maturidade.
  // Pela Proposição 3.1, como \epsilon_{min} > 0 e exp(\cdot) > 0, \tau_{crit} < 1 estritamente
  // para quaisquer valores reais finitos de \bar{\mu}_k.
  const expTerm = Math.exp(
    params.eta * params.irreversibility - params.tauMat * meanEmpiricalMaturity
  );
  const rawThreshold = 1 - params.epsilonMin * expTerm;
  const criticalThreshold = rawThreshold;
  const barrierSatisfiable = rawThreshold >= 0;

  const M = hypotheses.length;
  if (M <= 1) {
    const singleCrystallization = M === 1 ? 1 : 0;
    return {
      probabilities: M === 1 ? { [hypotheses[0].id]: 1 } : {},
      shannonEntropy: 0,
      maxEntropy: M === 1 ? 0 : 1,
      crystallizationIndex: singleCrystallization,
      crystallizationPressure: singleCrystallization,
      formulaMeta: { ...formulaMeta },
      criticalThreshold,
      barrierSatisfiable,
      meanEmpiricalMaturity,
      barrierViolated: !barrierSatisfiable || singleCrystallization > criticalThreshold,
      marginRemaining: criticalThreshold - singleCrystallization,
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

  // Equação (4): H(H_k^{(d)}) = - \sum_{i=1}^M p_i \log_2(p_i)
  let shannonEntropy = 0;
  for (const h of hypotheses) {
    const p = probabilities[h.id];
    if (p > 0) {
      shannonEntropy -= p * Math.log2(p);
    }
  }

  const maxEntropy = Math.log2(M);
  const normalizedEntropyRatio = Math.min(1, Math.max(0, shannonEntropy / maxEntropy));

  // Equação (4) pura: X_k^{(d)} = 1 - H(H_k^{(d)}) / log_2(M)
  const crystallizationIndex = Math.max(0, Math.min(1, 1 - normalizedEntropyRatio));

  // Métrica auxiliar separada: pressão de cristalização conjunta (parâmetros em formulaMeta)
  const maxProb = Math.max(...Object.values(probabilities));
  const meanHypothesisConfidence =
    hypotheses.reduce((acc, h) => acc + h.vector.s, 0) / M;
  const openQuestionsCount = vertices.filter((v) => v.category === 'Q').length;
  const questionDamping = Math.min(
    formulaMeta.questionDampingCap,
    openQuestionsCount * formulaMeta.questionDampingPerQ
  );

  const [wEnt, wConf] = formulaMeta.blendWeights;
  const rawPressure =
    wEnt * crystallizationIndex +
    wConf *
      Math.pow(
        meanHypothesisConfidence * (formulaMeta.confidenceOffset + maxProb),
        formulaMeta.confidenceExponent
      ) -
    questionDamping;

  const crystallizationPressure = Math.max(
    formulaMeta.clampMin,
    Math.min(formulaMeta.clampMax, rawPressure)
  );

  const barrierViolated =
    !barrierSatisfiable || crystallizationIndex > criticalThreshold;
  const marginRemaining = criticalThreshold - crystallizationIndex;

  return {
    probabilities,
    shannonEntropy,
    maxEntropy,
    crystallizationIndex,
    crystallizationPressure,
    formulaMeta: { ...formulaMeta },
    criticalThreshold,
    barrierSatisfiable,
    meanEmpiricalMaturity,
    barrierViolated,
    marginRemaining,
    dominantHypothesisId: dominantId,
  };
}

/**
 * Identifica o subgrafo causalmente dependente dentro de `maxHops` saltos a partir de
 * um conjunto de vértices perturbados (Seção 5.1 Estágio 5: d <= 3 saltos).
 * Segue:
 *  - arestas diretas saindo de um nó afetado (gera, reforca, enfraquece, contradiz, substitui)
 *  - arestas inversas onde uma hipótese `depende_de` um nó afetado
 */
export function findAffectedSubgraphIds(
  sourceIds: string[],
  edges: EpistemicEdge[],
  maxHops: number
): Set<string> {
  const visited = new Set<string>(sourceIds);
  let frontier = [...sourceIds];

  for (let hop = 0; hop < maxHops && frontier.length > 0; hop++) {
    const nextFrontier: string[] = [];
    for (const currentId of frontier) {
      for (const edge of edges) {
        // Fluxo direto: currentId -> target (ex: P-01 gera H-01, H-01 reforca H-15, EV -> H-15, C -> H-15)
        if (
          edge.source === currentId &&
          edge.relation !== 'depende_de' &&
          !visited.has(edge.target)
        ) {
          visited.add(edge.target);
          nextFrontier.push(edge.target);
        }
        // Fluxo de dependência: source depende_de currentId (ex: H-01 depende_de P-01, H-15 depende_de H-01)
        if (
          edge.target === currentId &&
          edge.relation === 'depende_de' &&
          !visited.has(edge.source)
        ) {
          visited.add(edge.source);
          nextFrontier.push(edge.source);
        }
      }
    }
    frontier = nextFrontier;
  }

  return visited;
}

/**
 * Equação (3) do artigo NIP v1.0:
 * Executa a propagação amortecida de estado (d <= 3 saltos) para hipóteses h_i \in H_k:
 * s_i^{(k+1)} = \sigma( \lambda \cdot \sigma^{-1}(s_i^{(k)})
 *   + equilibriumOffset (default 0)
 *   + \sum_{e_m \in EV_t} \alpha_{im} \cdot LLR(e_m | h_i)
 *   - \sum_{p_j \in P(h_i)} \gamma_{ij} (1 - c(p_j^{(k)}))
 *   - \sum_{c_l \in C(h_i)} \beta_{il} \cdot \kappa_l^{(k)} )
 *
 * Quando `perturbedSourceIds` é informado, a propagação atua localmente sobre o
 * subgrafo alcançável em até `params.hops` saltos (mantendo ramos independentes intactos).
 * Se um nó de evidência EV não tiver `llr` explícito, marca `llrEstimated: true`.
 */
export function propagateEpistemicState(
  vertices: EpistemicVertex[],
  edges: EpistemicEdge[],
  lambda: number,
  params: PropagationParams = DEFAULT_PROPAGATION_PARAMS,
  perturbedSourceIds?: string[]
): {
  updatedVertices: EpistemicVertex[];
  deltaStabilities: Record<string, { before: number; after: number; delta: number }>;
  affectedIds: string[];
} {
  let currentVertices = vertices.map((v) => ({
    ...v,
    vector: { ...v.vector },
  }));

  // Marca explicitamente nós EV sem LLR fornecido (nunca fabrica silenciosamente)
  const estimatedEvIds = new Set<string>();
  currentVertices = currentVertices.map((v) => {
    if (v.category === 'EV' && v.llr === undefined) {
      estimatedEvIds.add(v.id);
      return { ...v, llrEstimated: true };
    }
    return v;
  });

  const affectedSet =
    perturbedSourceIds && perturbedSourceIds.length > 0
      ? findAffectedSubgraphIds(perturbedSourceIds, edges, params.hops)
      : null;

  const initialStabilities: Record<string, number> = {};
  for (const v of currentVertices) {
    initialStabilities[v.id] = v.vector.s;
  }

  for (let hop = 0; hop < params.hops; hop++) {
    const vertexMap = new Map<string, EpistemicVertex>(
      currentVertices.map((v) => [v.id, v])
    );

    currentVertices = currentVertices.map((vertex) => {
      if (vertex.category !== 'H') {
        return vertex;
      }

      // Em propagação local dirigida por perturbação, preserva intactos os ramos independentes
      if (affectedSet && !affectedSet.has(vertex.id)) {
        return vertex;
      }

      const baseLogit = lambda * logit(vertex.vector.s);
      let evidenceContribution = 0;
      let premisePenalty = 0;
      let conflictPenalty = 0;
      let neighborCoupling = 0;

      for (const edge of edges) {
        // Caso 1: vertex depende_de um pressuposto p_j ou de outra hipótese h_j
        if (edge.source === vertex.id && edge.relation === 'depende_de') {
          const targetNode = vertexMap.get(edge.target);
          if (targetNode) {
            if (targetNode.category === 'P') {
              // -\gamma_{ij} (1 - c(p_j^{(k)}))
              premisePenalty += edge.weight * (1 - targetNode.vector.s);
            } else if (targetNode.category === 'H') {
              // Penalidade proporcional de dependência estrutural entre hipóteses: -\gamma_{ij}(1 - s_j)
              premisePenalty +=
                edge.weight *
                (1 - targetNode.vector.s) *
                params.neighborDependencyScale;
            }
          }
        }

        // Caso 2: Aresta incidente em vertex (EV_t, P, C, H)
        if (edge.target === vertex.id) {
          const sourceNode = vertexMap.get(edge.source);
          if (!sourceNode) continue;

          if (sourceNode.category === 'EV') {
            // Na Eq. (3), EV_t representa evidência entrante no turno t (aplicada 1x no hop 0
            // quando faz parte do conjunto perturbado ou em propagação global).
            const isActiveTurnEvidence =
              hop === 0 &&
              (!perturbedSourceIds ||
                perturbedSourceIds.length === 0 ||
                perturbedSourceIds.includes(sourceNode.id));
            if (isActiveTurnEvidence) {
              const llr =
                sourceNode.llr !== undefined
                  ? sourceNode.llr
                  : (sourceNode.vector.s - 0.5) * params.llrFallbackMultiplier;
              const sign =
                edge.relation === 'enfraquece' || edge.relation === 'contradiz'
                  ? -1
                  : 1;
              evidenceContribution +=
                sign * edge.weight * llr * params.evidenceScale;
            }
          } else if (sourceNode.category === 'P' && edge.relation === 'gera') {
            premisePenalty +=
              edge.weight *
              (1 - sourceNode.vector.s) *
              params.premiseGenerationScale;
          } else if (
            sourceNode.category === 'C' ||
            edge.relation === 'contradiz'
          ) {
            const kappa =
              sourceNode.category === 'C'
                ? sourceNode.vector.kappa
                : sourceNode.vector.s;
            conflictPenalty +=
              edge.weight * kappa * params.incomingConflictScale;
          } else if (
            sourceNode.category === 'H' &&
            edge.relation === 'reforca'
          ) {
            neighborCoupling +=
              edge.weight *
              (sourceNode.vector.s - params.neighborReinforceBaseline) *
              params.neighborReinforceScale;
          }
        }

        // Caso 3: Hipótese em contradição explícita sofre tensão residual \beta_{il} \cdot \kappa_l^{(k)}
        if (edge.source === vertex.id && edge.relation === 'contradiz') {
          const targetConflict = vertexMap.get(edge.target);
          if (targetConflict) {
            conflictPenalty +=
              edge.weight *
              targetConflict.vector.kappa *
              params.outgoingConflictScale;
          }
        }
      }

      const zNext =
        baseLogit +
        params.equilibriumOffset +
        evidenceContribution -
        premisePenalty -
        conflictPenalty +
        neighborCoupling;

      const sNext = Math.max(0.02, Math.min(0.99, sigmoid(zNext)));
      const updatedKappa = Math.max(
        0.05,
        Math.min(
          0.95,
          vertex.vector.kappa +
            conflictPenalty * params.kappaConflictRate -
            evidenceContribution * params.kappaEvidenceRate
        )
      );

      let updatedStatus = vertex.statusLabel;
      if (sNext >= 0.93)
        updatedStatus = vertex.id === 'H-08' ? 'Núcleo' : 'Fortalec.';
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

  const deltaStabilities: Record<
    string,
    { before: number; after: number; delta: number }
  > = {};
  for (const v of currentVertices) {
    const before = initialStabilities[v.id] ?? v.vector.s;
    const after = v.vector.s;
    deltaStabilities[v.id] = {
      before,
      after,
      delta: Number((after - before).toFixed(4)),
    };
  }

  return {
    updatedVertices: currentVertices,
    deltaStabilities,
    affectedIds: affectedSet
      ? Array.from(affectedSet)
      : currentVertices.filter((v) => v.category === 'H').map((v) => v.id),
  };
}

/**
 * Teste executável de validação da Seção 6 / Item 7(d):
 * Aplica contradição ao pressuposto P-01 (reduzindo c(P-01) para 0,20) com equilibriumOffset = 0.
 * Verifica que H-01 e H-15 decaem proporcionalmente a \gamma_{ij} enquanto H-08 e P-12 permanecem intactos.
 */
export function runPremiseContradictionValidation(
  snapshot: NIPSnapshot,
  lambda: number,
  params: PropagationParams = DEFAULT_PROPAGATION_PARAMS
): ContradictionValidationResult {
  const p01 = snapshot.vertices.find((v) => v.id === 'P-01');
  const h01 = snapshot.vertices.find((v) => v.id === 'H-01');
  const h15 = snapshot.vertices.find((v) => v.id === 'H-15');
  const h08 = snapshot.vertices.find((v) => v.id === 'H-08');
  const p12 = snapshot.vertices.find((v) => v.id === 'P-12');

  const premiseBefore = p01?.vector.s ?? 0.94;
  const premiseAfter = 0.2;

  const perturbedVertices = snapshot.vertices.map((v) =>
    v.id === 'P-01'
      ? {
          ...v,
          vector: { ...v.vector, s: premiseAfter },
        }
      : { ...v, vector: { ...v.vector } }
  );

  const zeroOffsetParams: PropagationParams = {
    ...params,
    equilibriumOffset: 0,
  };

  const { updatedVertices, affectedIds } = propagateEpistemicState(
    perturbedVertices,
    snapshot.edges,
    lambda,
    zeroOffsetParams,
    ['P-01']
  );

  const nextH01 = updatedVertices.find((v) => v.id === 'H-01')?.vector.s ?? 0;
  const nextH15 = updatedVertices.find((v) => v.id === 'H-15')?.vector.s ?? 0;
  const nextH08 = updatedVertices.find((v) => v.id === 'H-08')?.vector.s ?? 0;
  const nextP12 = updatedVertices.find((v) => v.id === 'P-12')?.vector.s ?? 0;

  const h01Before = h01?.vector.s ?? 0;
  const h15Before = h15?.vector.s ?? 0;
  const h08Before = h08?.vector.s ?? 0;
  const p12Before = p12?.vector.s ?? 0;

  const h01Decayed = nextH01 < h01Before - 0.05;
  const h15Decayed = nextH15 < h15Before - 0.02;
  const h08Intact = Math.abs(nextH08 - h08Before) < 1e-6;
  const p12Intact = Math.abs(nextP12 - p12Before) < 1e-6;
  const passed = h01Decayed && h15Decayed && h08Intact && p12Intact;

  return {
    passed,
    premiseId: 'P-01',
    premiseBefore,
    premiseAfter,
    affectedBranchIds: affectedIds,
    h01Before,
    h01After: nextH01,
    h15Before,
    h15After: nextH15,
    h08Before,
    h08After: nextH08,
    p12Before,
    p12After: nextP12,
    summary: passed
      ? `APROVADO (offset=0): contradição em P-01 (${premiseBefore.toFixed(2)} → ${premiseAfter.toFixed(2)}) decaiu H-01 (${h01Before.toFixed(2)} → ${nextH01.toFixed(2)}) e H-15 (${h15Before.toFixed(2)} → ${nextH15.toFixed(2)}), preservando H-08 (${nextH08.toFixed(2)}) e P-12 (${nextP12.toFixed(2)}) intactos.`
      : `FALHA NA VALIDAÇÃO: verifique as arestas de dependência entre P-01, H-01 e H-15.`,
  };
}

/**
 * Auditoria completa de um arquivo Graph-IR importado (Item 11).
 * Recalcula hash SHA-256 e métricas PNCP a partir do estado importado e lista
 * todas as divergências encontradas (nunca aceita silenciosamente arquivos adulterados).
 */
export function auditImportedGraphIr(
  rawJsonText: string,
  fallbackPncpParams: PNCPParameters,
  fallbackPropagationParams: PropagationParams
): GraphIRImportAuditResult {
  try {
    const parsed = JSON.parse(rawJsonText);
    const snapCandidate = parsed.snapshot || parsed;
    if (
      !snapCandidate ||
      !Array.isArray(snapCandidate.vertices) ||
      !Array.isArray(snapCandidate.edges)
    ) {
      return {
        parsedOk: false,
        verified: false,
        discrepancies: [
          'Estrutura JSON inválida: é necessário conter snapshot.vertices e snapshot.edges.',
        ],
      };
    }

    const discrepancies: string[] = [];

    const importedPncpParams: PNCPParameters = {
      ...fallbackPncpParams,
      ...(parsed.pncpParameters || {}),
    };

    const importedFormulaMeta: PNCPFormulaMeta = {
      ...DEFAULT_PNCP_FORMULA_META,
      ...(parsed.formulaMeta || parsed.pncpMetrics?.formulaMeta || {}),
    };

    const importedPropagationParams: PropagationParams = {
      ...fallbackPropagationParams,
      ...(parsed.propagationParams || {}),
    };

    const transformations: TransformationOperator[] = Array.isArray(
      snapCandidate.transformations
    )
      ? snapCandidate.transformations
      : [];

    const kVal = typeof snapCandidate.k === 'number' ? snapCandidate.k : 18;
    const recalculatedHash = computeSnapshotHash(
      kVal,
      snapCandidate.vertices,
      snapCandidate.edges,
      transformations.map((t) => t.id)
    );

    const exportedHash =
      typeof snapCandidate.hash === 'string' ? snapCandidate.hash : undefined;

    if (exportedHash && exportedHash !== recalculatedHash) {
      discrepancies.push(
        `Hash SHA-256 divergente: exportado "${exportedHash}" ≠ recalculado "${recalculatedHash}".`
      );
    }

    if (parsed.hashAlgorithm && parsed.hashAlgorithm !== HASH_ALGORITHM) {
      discrepancies.push(
        `Algoritmo de hash diferente: arquivo usa "${parsed.hashAlgorithm}", motor atual usa "${HASH_ALGORITHM}".`
      );
    }

    const recalculatedMetrics = calculatePNCPMetrics(
      snapCandidate.vertices,
      importedPncpParams,
      importedFormulaMeta
    );

    if (parsed.pncpMetrics) {
      const exp = parsed.pncpMetrics;
      if (
        typeof exp.crystallizationIndex === 'number' &&
        Math.abs(exp.crystallizationIndex - recalculatedMetrics.crystallizationIndex) >
          1e-4
      ) {
        discrepancies.push(
          `Índice de Cristalização X_k (Eq. 4) divergente: exportado ${exp.crystallizationIndex.toFixed(6)} ≠ recalculado ${recalculatedMetrics.crystallizationIndex.toFixed(6)}.`
        );
      }
      if (
        typeof exp.crystallizationPressure === 'number' &&
        Math.abs(
          exp.crystallizationPressure - recalculatedMetrics.crystallizationPressure
        ) > 1e-4
      ) {
        discrepancies.push(
          `Pressão de Cristalização auxiliar divergente: exportado ${exp.crystallizationPressure.toFixed(6)} ≠ recalculado ${recalculatedMetrics.crystallizationPressure.toFixed(6)}.`
        );
      }
      if (
        typeof exp.criticalThreshold === 'number' &&
        Math.abs(exp.criticalThreshold - recalculatedMetrics.criticalThreshold) >
          1e-4
      ) {
        discrepancies.push(
          `Limiar PNCP τ_crit (Eq. 5) divergente: exportado ${exp.criticalThreshold.toFixed(6)} ≠ recalculado ${recalculatedMetrics.criticalThreshold.toFixed(6)}.`
        );
      }
      if (
        typeof exp.shannonEntropy === 'number' &&
        Math.abs(exp.shannonEntropy - recalculatedMetrics.shannonEntropy) > 1e-4
      ) {
        discrepancies.push(
          `Entropia de Shannon H(H_k) divergente: exportado ${exp.shannonEntropy.toFixed(6)} ≠ recalculado ${recalculatedMetrics.shannonEntropy.toFixed(6)}.`
        );
      }
    }

    // Normaliza campos de tokens (compatível também com JSONs legados)
    const rawWords =
      typeof snapCandidate.rawWordsEquivalent === 'number'
        ? snapCandidate.rawWordsEquivalent
        : 18500;
    const dialogueTokens =
      typeof snapCandidate.dialogueTokens === 'number'
        ? snapCandidate.dialogueTokens
        : estimateDialogueTokens(rawWords);
    const scenarioCumulativeTokens =
      typeof snapCandidate.scenarioCumulativeTokens === 'number'
        ? snapCandidate.scenarioCumulativeTokens
        : typeof snapCandidate.rawTokensEquivalent === 'number'
        ? snapCandidate.rawTokensEquivalent
        : 500000;

    if (dialogueTokens / Math.max(1, rawWords) > 2) {
      discrepancies.push(
        `Razão dialogueTokens/palavras anômala (${(dialogueTokens / Math.max(1, rawWords)).toFixed(2)} tok/palavra > 2,0).`
      );
    }

    const normalizedSnapshot: NIPSnapshot = {
      id: snapCandidate.id || `S_${kVal}`,
      k: kVal,
      branch: snapCandidate.branch || 'imported',
      parentId: snapCandidate.parentId ?? null,
      hash: recalculatedHash,
      timestamp: snapCandidate.timestamp || new Date().toISOString(),
      label: snapCandidate.label || `Snapshot Importado ${snapCandidate.id || `S_${kVal}`}`,
      rawWordsEquivalent: rawWords,
      dialogueTokens,
      scenarioCumulativeTokens,
      compiledTokens:
        typeof snapCandidate.compiledTokens === 'number'
          ? snapCandidate.compiledTokens
          : 3850,
      energyLevel:
        typeof snapCandidate.energyLevel === 'number'
          ? snapCandidate.energyLevel
          : 2,
      vertices: snapCandidate.vertices,
      edges: snapCandidate.edges,
      transformations,
    };

    return {
      parsedOk: true,
      verified: discrepancies.length === 0,
      discrepancies,
      snapshotId: normalizedSnapshot.id,
      exportedHash,
      recalculatedHash,
      recalculatedMetrics,
      recalculatedSnapshot: normalizedSnapshot,
      importedPncpParams,
      importedPropagationParams,
    };
  } catch (err: any) {
    return {
      parsedOk: false,
      verified: false,
      discrepancies: [
        `Erro ao interpretar JSON Graph-IR: ${err?.message || 'sintaxe inválida'}.`,
      ],
    };
  }
}

/**
 * Calcula custos assintóticos teóricos e consumo de VRAM (Equações 6 e 7)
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
  const bytesPerToken = 2 * bPrec * L * nHeads * dHead;
  const fullContextVramGB = (bytesPerToken * rawTokensN) / 1e9;
  const gqa8to1VramGB = fullContextVramGB / 8;

  // Equação (7): N_{NIP} = |S_k^{ativo}| + M_{min} + W_{local}
  const nNipTokens = activeSubgraphTokens + minQueryContextTokens + localWindowTokens;
  const nipMemoryMB = (bytesPerToken * nNipTokens) / 1e6 / 8;

  const tokenReductionPercent = ((rawTokensN - nNipTokens) / rawTokensN) * 100;
  const epistemicDensityMultiplier = Math.min(
    65,
    Math.max(20, rawTokensN / Math.max(1, activeSubgraphTokens * 2.1))
  );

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
    vector: { s: 0.89, iota: 0.96, kappa: 0.14, nu: 0.91, delta: 0.1, mu: 0.86 },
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
    vector: { s: 0.95, iota: 0.94, kappa: 0.16, nu: 0.89, delta: 0.2, mu: 0.93 },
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
    vector: { s: 0.92, iota: 0.91, kappa: 0.24, nu: 0.94, delta: 0.3, mu: 0.89 },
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
    vector: { s: 0.68, iota: 0.79, kappa: 0.68, nu: 0.72, delta: 0.4, mu: 0.82 },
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
      'Codificação residual multiescala VQ-VAE acelera inferência intra-resposta em até 31× (referência do paper NCM) e melhora consistência global.',
    statusLabel: 'Verificado',
    origin: 'Hazy Research (Stanford) & Together AI (Out 2026)',
    domain: 'Evidência Empírica Externa',
    vector: { s: 0.94, iota: 0.86, kappa: 0.08, nu: 0.9, delta: 0.18, mu: 0.95 },
    llr: 1.85,
    llrEstimated: false,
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
    vector: { s: 0.76, iota: 0.7, kappa: 0.31, nu: 0.92, delta: 0.45, mu: 0.64 },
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
    weight: 0.9,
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

// Construção determinística dos Snapshots canônicos S_04, S_11 e S_18 SEM hashes hardcoded:
// Todos os hashes são derivados do estado completo via computeSnapshotHash('sha256-12').
const S04_VERTICES: EpistemicVertex[] = CANONICAL_IR001_VERTICES.slice(0, 5).map(
  (v) => ({
    ...v,
    vector: { ...v.vector, s: Number((v.vector.s * 0.92).toFixed(4)) },
  })
);
const S04_EDGES: EpistemicEdge[] = CANONICAL_IR001_EDGES.slice(0, 5);
const S04_TRANSFORM_IDS = ['T-01'];
const S04_HASH = computeSnapshotHash(4, S04_VERTICES, S04_EDGES, S04_TRANSFORM_IDS);
const S04_PNCP = calculatePNCPMetrics(S04_VERTICES, DEFAULT_PNCP_PARAMS);

const S11_VERTICES: EpistemicVertex[] = CANONICAL_IR001_VERTICES.slice(0, 9).map(
  (v) => ({
    ...v,
    vector: { ...v.vector, s: Number((v.vector.s * 0.96).toFixed(4)) },
  })
);
const S11_EDGES: EpistemicEdge[] = CANONICAL_IR001_EDGES.slice(0, 9);
const S11_TRANSFORM_IDS = ['T-01', 'T-04'];
const S11_HASH = computeSnapshotHash(11, S11_VERTICES, S11_EDGES, S11_TRANSFORM_IDS);
const S11_PNCP = calculatePNCPMetrics(S11_VERTICES, DEFAULT_PNCP_PARAMS);

const S18_TRANSFORM_IDS = ['T-01', 'T-04', 'T-07'];
const S18_HASH = computeSnapshotHash(
  18,
  CANONICAL_IR001_VERTICES,
  CANONICAL_IR001_EDGES,
  S18_TRANSFORM_IDS
);
const S18_PNCP = calculatePNCPMetrics(CANONICAL_IR001_VERTICES, DEFAULT_PNCP_PARAMS);

export const CANONICAL_IR001_TRANSFORMATIONS: TransformationOperator[] = [
  {
    id: 'T-01',
    commitVersion: 'v0.04',
    hash: S04_HASH,
    timestamp: '2026-10-12 14:20',
    branch: 'main',
    fromSnapshot: 'S_01',
    toSnapshot: 'S_04',
    title: 'Ruptura do Modelo Linear Inquisidor → Respondedor',
    originConcept:
      'Interação pergunta-resposta estática baseada em verossimilhança imediata',
    destinationConcept:
      'Acoplamento dialógico por perturbações mútuas (H-04 e P-01)',
    motivation:
      'Observação empírica de cristalização prematura nas primeiras 15 horas do Dataset IR-001.',
    empiricalLink:
      'Registro IR-001: Sessões 01–04 (Análise de erro metodológico em respostas rápidas).',
    crystallizationAtCommit: Number(S04_PNCP.crystallizationIndex.toFixed(6)),
    ncmConditioned: false,
  },
  {
    id: 'T-04',
    commitVersion: 'v0.11',
    hash: S11_HASH,
    timestamp: '2026-10-19 21:05',
    branch: 'main',
    fromSnapshot: 'S_04',
    toSnapshot: 'S_11',
    title: 'Refutação da Metáfora de Filtragem & Formalização do PNCP',
    originConcept:
      'Descarte eliminatório de hipóteses aparentemente pouco úteis',
    destinationConcept:
      'Separação Conhecimento ≠ Utilidade (P-08) + Barreira Anti-Cristalização (H-08)',
    motivation:
      'Evitar que o núcleo cognitivo apague tensões produtivas (C-02, C-03) como fazem RAG e MemGPT.',
    empiricalLink:
      'Teologia comparada (Caim / Livro de Enoque / Nova Jerusalém) & Filosofia da Ciência.',
    crystallizationAtCommit: Number(S11_PNCP.crystallizationIndex.toFixed(6)),
    ncmConditioned: true,
  },
  {
    id: 'T-07',
    commitVersion: 'v0.18',
    hash: S18_HASH,
    timestamp: '2026-10-31 18:00',
    branch: 'main',
    fromSnapshot: 'S_11',
    toSnapshot: 'S_18',
    title: 'Deslocamento Conceitual para Middleware Epistêmico + Sinergia NCM',
    originConcept: '“IA que aprende fatos continuamente nos pesos”',
    destinationConcept:
      '“Middleware que compila transformações de estado (NIP) acoplado ao NCM”',
    motivation:
      'Isolamento de pesos (Θ fixos), redução de tokens ativos e mitigação de barreira regulatória B2B.',
    empiricalLink:
      'Tabela 2 & 3 do Relatório Técnico NIP v1.0 + arXiv:2610.14162 (Next-Concept Modeling).',
    crystallizationAtCommit: Number(S18_PNCP.crystallizationIndex.toFixed(6)),
    ncmConditioned: true,
  },
];

export const INITIAL_SNAPSHOTS: NIPSnapshot[] = [
  {
    id: 'S_04',
    k: 4,
    branch: 'main',
    parentId: null,
    hash: S04_HASH,
    timestamp: '2026-10-12 14:20',
    label: 'S_04 — Descoberta de P-01 e Acoplamento Dialógico (H-04)',
    rawWordsEquivalent: 4200,
    dialogueTokens: estimateDialogueTokens(4200), // 5.670 tokens (1,35 tok/palavra)
    scenarioCumulativeTokens: 115000, // Cenário acumulado Tabela 2
    compiledTokens: 1420,
    energyLevel: 1,
    vertices: S04_VERTICES,
    edges: S04_EDGES,
    transformations: [CANONICAL_IR001_TRANSFORMATIONS[0]],
  },
  {
    id: 'S_11',
    k: 11,
    branch: 'main',
    parentId: 'S_04',
    hash: S11_HASH,
    timestamp: '2026-10-19 21:05',
    label: 'S_11 — Formalização do PNCP (H-08) e Tensões C-02/C-03',
    rawWordsEquivalent: 11800,
    dialogueTokens: estimateDialogueTokens(11800), // 15.930 tokens (1,35 tok/palavra)
    scenarioCumulativeTokens: 310000, // Cenário acumulado Tabela 2
    compiledTokens: 2680,
    energyLevel: 2,
    vertices: S11_VERTICES,
    edges: S11_EDGES,
    transformations: CANONICAL_IR001_TRANSFORMATIONS.slice(0, 2),
  },
  {
    id: 'S_18',
    k: 18,
    branch: 'main',
    parentId: 'S_11',
    hash: S18_HASH,
    timestamp: '2026-10-31 18:00',
    label: 'S_18 — Dataset Canônico IR-001 Compilado (NIP v1.0 + NCM)',
    rawWordsEquivalent: 18500,
    dialogueTokens: estimateDialogueTokens(18500), // 24.975 tokens (1,35 tok/palavra)
    scenarioCumulativeTokens: 500000, // Cenário acumulado Tabela 2 (100h / 500k tokens)
    compiledTokens: 3850,
    energyLevel: 2,
    vertices: CANONICAL_IR001_VERTICES,
    edges: CANONICAL_IR001_EDGES,
    transformations: CANONICAL_IR001_TRANSFORMATIONS,
  },
];
