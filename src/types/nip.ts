export type EntityCategory = 'H' | 'P' | 'C' | 'Q' | 'EV';

export type RelationType =
  | 'depende_de'
  | 'reforca'
  | 'enfraquece'
  | 'contradiz'
  | 'gera'
  | 'substitui';

export interface StateVector6D {
  /** s_i: Estabilidade Operacional [0, 1] */
  s: number;
  /** \iota_i: Influência Estrutural [0, 1] */
  iota: number;
  /** \kappa_i: Índice de Conflito/Tensão [0, 1] */
  kappa: number;
  /** \nu_i: Potencial de Novidade [0, 1] */
  nu: number;
  /** \delta_i: Grau de Dependência Externa [0, 1] */
  delta: number;
  /** \mu_i: Maturidade Empírica [0, 1] */
  mu: number;
}

export interface EpistemicVertex {
  id: string;
  category: EntityCategory;
  title: string;
  formulation: string;
  statusLabel: string;
  origin: string;
  domain: string;
  vector: StateVector6D;
  /** Razão de verossimilhança logarítmica LLR(e_m | h_i) para nós de evidência EV */
  llr?: number;
  /** Verdadeiro quando o LLR não foi fornecido explicitamente e foi estimado a partir de s_i */
  llrEstimated?: boolean;
  /** Posição no canvas do hipergrafo */
  x: number;
  y: number;
}

export interface EpistemicEdge {
  id: string;
  source: string;
  target: string;
  relation: RelationType;
  /** Peso de acoplamento (\alpha_{im}, \gamma_{ij} ou \beta_{il}) */
  weight: number;
  description?: string;
}

export interface TransformationOperator {
  id: string;
  commitVersion: string;
  hash: string;
  timestamp: string;
  branch: string;
  fromSnapshot: string;
  toSnapshot: string;
  title: string;
  originConcept: string;
  destinationConcept: string;
  motivation: string;
  empiricalLink: string;
  crystallizationAtCommit: number;
  ncmConditioned: boolean;
}

export type EnergyStateLevel = 0 | 1 | 2 | 3 | 4;

export interface NIPSnapshot {
  id: string;
  k: number;
  branch: string;
  parentId: string | null;
  hash: string;
  timestamp: string;
  label: string;
  /** Palavras do diálogo real compilado (ex.: 18.500 palavras no IR-001 S_18) */
  rawWordsEquivalent: number;
  /** Estimativa de tokens do diálogo real: Math.round(rawWordsEquivalent * 1.35) */
  dialogueTokens: number;
  /** Tokens acumulados do cenário longitudinal da Tabela 2 (ex.: 500k tokens / 100h) */
  scenarioCumulativeTokens: number;
  /** Tokens do estado compilado N_NIP */
  compiledTokens: number;
  energyLevel: EnergyStateLevel;
  vertices: EpistemicVertex[];
  edges: EpistemicEdge[];
  transformations: TransformationOperator[];
}

export interface PNCPParameters {
  /** \epsilon_{min}: Margem mínima de revisabilidade epistêmica (> 0) */
  epsilonMin: number;
  /** \eta: Amplificador de cautela em alta irreversibilidade (> 0) */
  eta: number;
  /** I(a): Grau de irreversibilidade estimado da decisão/consolidação [0, 1] */
  irreversibility: number;
  /** \tau_{mat}: Coeficiente de ponderação da maturidade empírica */
  tauMat: number;
  /** \lambda: Fator de retenção temporal (0, 1] na Equação (3) */
  lambda: number;
}

export interface PNCPFormulaMeta {
  blendWeights: [number, number];
  confidenceExponent: number;
  confidenceOffset: number;
  questionDampingPerQ: number;
  questionDampingCap: number;
  clampMin: number;
  clampMax: number;
  version: string;
}

export interface PNCPMetrics {
  probabilities: Record<string, number>;
  shannonEntropy: number;
  maxEntropy: number;
  /** Eq. (4) pura do artigo: X_k^{(d)} = 1 - H(H_k^{(d)}) / log2(M) */
  crystallizationIndex: number;
  /** Métrica auxiliar: pressão de cristalização conjunta (blend heurístico documentado em formulaMeta) */
  crystallizationPressure: number;
  /** Metadados completos e reproduzíveis dos parâmetros da métrica auxiliar */
  formulaMeta: PNCPFormulaMeta;
  /** Eq. (5) pura sem piso artificial: \tau_{crit} = 1 - \epsilon_{min} * exp(\eta * I(a) - \tau_{mat} * \bar{\mu}_k) */
  criticalThreshold: number;
  /** Indica se a barreira Eq. (5) é satisfazível (\tau_{crit} >= 0) com os parâmetros atuais */
  barrierSatisfiable: boolean;
  meanEmpiricalMaturity: number;
  /** Calculado sobre crystallizationIndex (Eq. 4) vs. criticalThreshold (Eq. 5), ou verdadeiro se !barrierSatisfiable */
  barrierViolated: boolean;
  /** Margem restante: criticalThreshold - crystallizationIndex */
  marginRemaining: number;
  dominantHypothesisId: string | null;
}

export interface PropagationParams {
  /** Offset aditivo de equilíbrio por hop (default 0 — sem calibração circular) */
  equilibriumOffset: number;
  /** Escala de contribuição da evidência EV_t (\alpha_{im} * LLR) */
  evidenceScale: number;
  /** Fator de penalidade quando pressuposto gera hipótese */
  premiseGenerationScale: number;
  /** Fator de penalidade para conflito/tensão incidente */
  incomingConflictScale: number;
  /** Fator de penalidade para conflito/tensão originado (contradiz) */
  outgoingConflictScale: number;
  /** Referência neutra de acoplamento de dependência entre hipóteses */
  neighborDependencyBaseline: number;
  /** Escala de acoplamento de dependência entre hipóteses */
  neighborDependencyScale: number;
  /** Referência neutra de acoplamento de reforço entre hipóteses */
  neighborReinforceBaseline: number;
  /** Escala de acoplamento de reforço entre hipóteses */
  neighborReinforceScale: number;
  /** Multiplicador de estimação de LLR quando ausente: (s - 0.5) * llrFallbackMultiplier */
  llrFallbackMultiplier: number;
  /** Taxa de atualização de \kappa_i por penalidade de conflito */
  kappaConflictRate: number;
  /** Taxa de amortecimento de \kappa_i por evidência */
  kappaEvidenceRate: number;
  /** Número máximo de saltos de propagação local (d <= 3) */
  hops: number;
}

export interface ContradictionValidationResult {
  passed: boolean;
  premiseId: string;
  premiseBefore: number;
  premiseAfter: number;
  affectedBranchIds: string[];
  h01Before: number;
  h01After: number;
  h15Before: number;
  h15After: number;
  h08Before: number;
  h08After: number;
  p12Before: number;
  p12After: number;
  summary: string;
}

export interface NCMCoarseCode {
  codeId: string;
  scaleIndex: number;
  conceptCluster: string;
  conditionedByVertices: string[];
  residualEntropy: number;
  summary: string;
}

export interface NCMResidualBridge {
  stepId: string;
  fromCode: string;
  toCode: string;
  logicalConstraint: string;
  preservedTensionId: string | null;
}

export interface PipelineStageExecution {
  stageNumber: number;
  code:
    | 'READ_STATE'
    | 'INGEST_INTERACTION'
    | 'EXTRACT_DELTA'
    | 'PRUNE_CONTEXT'
    | 'SIMULATE_IMPACT'
    | 'CHECK_TENSIONS'
    | 'VERIFY_PNCP'
    | 'PROPOSE_COMMIT'
    | 'VALIDATE_INVARIANTS'
    | 'COMMIT_SNAPSHOT'
    | 'SERVE_MIN_CONTEXT';
  name: string;
  invariantRef: string;
  status: 'completed' | 'warning_pncp' | 'active';
  summary: string;
  formulaOrMetric: string;
  durationMs: number;
}

export interface TokenUsageRecord {
  promptTokens: number;
  candidatesTokens: number;
  totalTokens: number;
  measured: boolean;
}

export interface ExtractionCostEntry {
  id: string;
  timestamp: string;
  snapshotId: string;
  source: string;
  tokensUsed: TokenUsageRecord;
  /** Economia estimada de reentrada (dialogueTokens - compiledTokens) para esta sessão */
  estimatedReentrySavingsTokens: number;
}

export interface BCILAuditQuestion {
  id: string;
  question: string;
  focusNodes: string[];
  keyPoints: string[];
}

export type JudgeVerdict = 'correct' | 'partial' | 'incorrect';

export interface BCILExp1QuestionEvaluation {
  questionId: string;
  question: string;
  focusNodes: string[];
  answerA: string;
  answerB: string;
  verdictA: JudgeVerdict;
  scoreA: number;
  reasonA: string;
  verdictB: JudgeVerdict;
  scoreB: number;
  reasonB: string;
}

export interface BCILExp1MeasuredResult {
  measured: true;
  executedAt: string;
  model: string;
  snapshotId: string;
  totalQuestions: number;
  groupA: {
    label: string;
    accuracyPercent: number;
    correct: number;
    partial: number;
    incorrect: number;
    contextTokensEstimated: number;
    tokensUsed: TokenUsageRecord;
  };
  groupB: {
    label: string;
    accuracyPercent: number;
    correct: number;
    partial: number;
    incorrect: number;
    contextTokensEstimated: number;
    tokensUsed: TokenUsageRecord;
  };
  judgeTokensUsed: TokenUsageRecord;
  totalTokensUsed: TokenUsageRecord;
  questionResults: BCILExp1QuestionEvaluation[];
}

export interface BCILBenchmarkProjection {
  experimentId: 'EXP_1_REENTRY' | 'EXP_2_CROSS_MODEL' | 'EXP_3_DOGMA_PROBE';
  title: string;
  subtitle: string;
  metricName: string;
  ragBaselineValue: string;
  rawContextValue: string;
  nipIsolatedValue: string;
  nipPlusNcmValue: string;
  affectedSubgraphNodes: string[];
  auditFinding: string;
}

export interface GraphIRExportPayload {
  protocol: string;
  referenceModel: string;
  engineVersion: string;
  hashAlgorithm: string;
  exportedAt: string;
  ncmModeEnabled: boolean;
  dialogueTokenFactor: number;
  tokenAccounting: {
    dialogueWords: number;
    dialogueTokens: number;
    scenarioCumulativeTokens: number;
    compiledTokens: number;
    reductionVsDialoguePercent: number;
    reductionVsScenarioPercent: number;
  };
  pncpParameters: PNCPParameters;
  pncpMetrics: PNCPMetrics;
  formulaMeta: PNCPFormulaMeta;
  propagationParams: PropagationParams;
  snapshot: NIPSnapshot;
}

export interface GraphIRImportAuditResult {
  parsedOk: boolean;
  verified: boolean;
  discrepancies: string[];
  snapshotId?: string;
  exportedHash?: string;
  recalculatedHash?: string;
  recalculatedMetrics?: PNCPMetrics;
  recalculatedSnapshot?: NIPSnapshot;
  importedPncpParams?: PNCPParameters;
  importedPropagationParams?: PropagationParams;
}
