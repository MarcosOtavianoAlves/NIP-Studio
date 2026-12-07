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
  rawWordsEquivalent: number;
  rawTokensEquivalent: number;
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

export interface PNCPMetrics {
  probabilities: Record<string, number>;
  shannonEntropy: number;
  maxEntropy: number;
  crystallizationIndex: number;
  criticalThreshold: number;
  meanEmpiricalMaturity: number;
  barrierViolated: boolean;
  marginRemaining: number;
  dominantHypothesisId: string | null;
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

export interface NCMExecutionOutput {
  mode: 'NIP_Plus_NCM' | 'NIP_Autoregressive';
  coarseConceptCodes: NCMCoarseCode[];
  residualBridges: NCMResidualBridge[];
  synthesizedResponse: string;
  ttftSeconds: number;
  speedupVsAutoregressive: number;
  activeTokensCount: number;
  rawEquivalentTokens: number;
  epistemicCompressionGain: number;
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

export interface PerturbationSimulationResult {
  updatedVertices: EpistemicVertex[];
  newVerticesAdded: EpistemicVertex[];
  newEdgesAdded: EpistemicEdge[];
  deltaStabilities: Record<string, { before: number; after: number; delta: number }>;
  pncpBefore: PNCPMetrics;
  pncpAfter: PNCPMetrics;
  injectedQuestions: EpistemicVertex[];
  proposedOperator: TransformationOperator;
  pipelineStages: PipelineStageExecution[];
  ncmOutput: NCMExecutionOutput;
  prunedNoisePercentage: number;
}

export interface BCILBenchmarkResult {
  experimentId: 'EXP_1_REENTRY' | 'EXP_2_CROSS_MODEL' | 'EXP_3_DOGMA_PROBE';
  title: string;
  subtitle: string;
  metricName: string;
  ragBaselineValue: string;
  rawContextValue: string;
  nipIsolatedValue: string;
  nipPlusNcmValue: string;
  klDivergence?: number;
  causalAuditScore: number;
  affectedSubgraphNodes: string[];
  auditFinding: string;
  timestamp: string;
}
