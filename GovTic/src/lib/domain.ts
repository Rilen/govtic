/**
 * @module domain
 * 
 * Constantes de domínio da GOVTIC - Secretaria de Governança e Transformação Digital.
 * 
 * Centraliza:
 * - Entidades organizacionais mapeadas (SUSTI, SUPRODI, COORDI, etc.)
 * - Disciplinas de dados (Análise, Ciência, Arquitetura, Engenharia)
 * - Tipos de marco evolutivo (Criação, Decreto, Deliberação, etc.)
 * - Palavras-chave para classificação automática
 * - Padrões de regex para detecção de marcos
 * - Padrões de data para extração
 */

export type DataDiscipline = 
  | 'Análise de Dados' 
  | 'Ciência de Dados' 
  | 'Arquitetura de Dados' 
  | 'Engenharia de Dados';

export const DISCIPLINES: DataDiscipline[] = [
  'Análise de Dados',
  'Ciência de Dados',
  'Arquitetura de Dados',
  'Engenharia de Dados',
];

export type MilestoneType = 
  | 'Criação/Estruturação' 
  | 'Normativo/Decreto' 
  | 'Deliberação/Comitê' 
  | 'Contratação/Projeto' 
  | 'Entrega/Infraestrutura' 
  | 'Outro';

/**
 * Entidades organizacionais reconhecidas durante a extração de PDFs.
 * Inclui siglas e nomes completos da estrutura da GOVTIC.
 */
export const GOVTIC_ENTITIES = [
  'GOVTIC',
  'GovTIC',
  'SUSTI',
  'SUPRODI',
  'COORDI',
  'COORTI',
  'GESSINF',
  'GEGTFI',
  'GESTEC',
  'GETAE',
  'GESDSA',
  'NUISER',
  'NUSTEC',
  'NURLSI',
  'NUDESA',
  'GEIAPA',
  'GEAFC',
  'CMSIC',
  'CSIRT',
  'PDTI',
  'PDTIC',
  'CGTI',
  'Secretaria de Governança e Transformação Digital',
] as const;

export type GovticEntity = typeof GOVTIC_ENTITIES[number];

/**
 * Palavras-chave por disciplina de dados para classificação automática
 * do contexto extraído ao redor de cada ocorrência de GOVTIC.
 */
export const DISCIPLINE_KEYWORDS: Record<DataDiscipline, string[]> = {
  'Análise de Dados': [
    'análise de dados', 'analise de dados', 'data analysis', 'analítica', 'analytics',
    'business intelligence', 'bi', 'relatórios', 'dashboards', 'kpi', 'métricas',
    'visualização', 'visualizacao', 'exploratória', 'exploratoria', 'descritiva',
    'diagnóstica', 'diagnostica', 'prescritiva', 'preditiva', 'estatística',
    'estatistica', 'correlação', 'correlacao', 'regressão', 'regressao', 'agregação',
    'agregacao', 'sumarização', 'sumarizacao', 'olap', 'etl', 'data warehouse',
  ],
  'Ciência de Dados': [
    'ciência de dados', 'ciencia de dados', 'data science', 'machine learning',
    'ml', 'aprendizado de máquina', 'aprendizado de maquina', 'deep learning',
    'redes neurais', 'redes neurais', 'modelagem', 'modelo preditivo', 'treinamento',
    'validação', 'validacao', 'feature engineering', 'engenharia de features',
    'algoritmos', 'classificação', 'classificacao', 'regressão', 'regressao',
    'clustering', 'agrupamento', 'pca', 'redução de dimensionalidade',
    'reducao de dimensionalidade', 'nlp', 'processamento de linguagem natural',
    'computer vision', 'visão computacional', 'visao computacional', 'tensorflow',
    'pytorch', 'scikit-learn', 'keras', 'xgboost', 'lightgbm', 'catboost',
    'experimentação', 'experimentacao', 'a/b test', 'ab test', 'hiperparâmetros',
    'hiperparametros', 'overfitting', 'underfitting', 'cross-validation',
    'cross validation', 'validação cruzada', 'validacao cruzada',
  ],
  'Arquitetura de Dados': [
    'arquitetura de dados', 'data architecture', 'data mesh', 'data fabric',
    'data lake', 'data warehouse', 'data lakehouse', 'lakehouse', 'modelagem de dados',
    'modelagem dimensional', 'modelagem entidade relacionamento', 'mer', 'normalização',
    'normalizacao', 'desnormalização', 'desnormalizacao', 'star schema', 'snowflake schema',
    'governança de dados', 'governanca de dados', 'data governance', 'qualidade de dados',
    'data quality', 'master data management', 'mdm', 'metadados', 'metadata',
    'catálogo de dados', 'catalogo de dados', 'data catalog', 'linhagem de dados',
    'data lineage', 'dicionário de dados', 'dicionario de dados', 'data dictionary',
    'políticas de dados', 'politicas de dados', 'data policies', 'compliance',
    'lgpd', 'gdpr', 'privacidade', 'segurança de dados', 'seguranca de dados',
    'arquitetura corporativa', 'enterprise architecture', 'domain driven design',
    'ddd', 'bounded context', 'event sourcing', 'cqrs', 'microserviços',
    'microservicos', 'data contracts', 'contratos de dados',
  ],
  'Engenharia de Dados': [
    'engenharia de dados', 'data engineering', 'pipeline', 'pipelines', 'etl',
    'elt', 'extract transform load', 'extract load transform', 'airflow', 'dag',
    'orchestration', 'orquestração', 'orquestracao', 'spark', 'hadoop', 'kafka',
    'streaming', 'batch processing', 'processamento em lote', 'processamento em tempo real',
    'real time processing', 'flink', 'beam', 'dataflow', 'databricks', 'snowflake',
    'bigquery', 'redshift', 'athena', 'glue', 'dbt', 'data build tool',
    'transformação', 'transformacao', 'transform', 'model', 'models', 'seeds',
    'snapshots', 'tests', 'documentation', 'versionamento', 'versionamento de dados',
    'data versioning', 'delta lake', 'iceberg', 'hudi', 'parquet', 'avro', 'orc',
    'particionamento', 'particionamento', 'bucketing', 'clustering', 'indexação',
    'indexacao', 'otimização de queries', 'otimizacao de queries', 'query optimization',
    'performance tuning', 'data ops', 'dataops', 'ci/cd', 'cicd', 'deploy',
    'containerização', 'containerizacao', 'docker', 'kubernetes', 'k8s',
    'infrastructure as code', 'iac', 'terraform', 'ansible',
  ],
};

/**
 * Padrões de regex por tipo de marco evolutivo.
 * Usados para classificar automaticamente o tipo de evento encontrado no texto.
 */
export const MILESTONE_PATTERNS: Record<MilestoneType, RegExp[]> = {
  'Criação/Estruturação': [
    /\b(criação|criacao|estruturação|estruturacao|instituição|instituicao|fundação|fundacao|constituição|constituicao|implantação|implantacao|início|inicio)\b/gi,
    /\b(organograma|estrutura organizacional|quadro de pessoal|unidades organizacionais)\b/gi,
  ],
  'Normativo/Decreto': [
    /\b(decreto|portaria|resolução|resolucao|instrução normativa|instrucao normativa|ato normativo|normativo|lei|regulamento)\b/gi,
    /\b(publicação|publicacao|diário oficial|diario oficial|dou)\b/gi,
  ],
  'Deliberação/Comitê': [
    /\b(deliberação|deliberacao|ata|reunião|reuniao|sessão|sessao|votação|votacao|aprovação|aprovacao)\b/gi,
    /\b(comitê|comite|conselho|comissão|comissao|cgti|governança|governanca)\b/gi,
  ],
  'Contratação/Projeto': [
    /\b(contratação|contratacao|contrato|termo de referência|termo de referencia|edital|licitação|licitacao|pregão|pregao)\b/gi,
    /\b(projeto|iniciativa|programa|plano de trabalho|cronograma|entrega|marco)\b/gi,
  ],
  'Entrega/Infraestrutura': [
    /\b(entrega|implantação|implantacao|deploy|produção|producao|go-live|go live|inauguração|inauguracao)\b/gi,
    /\b(infraestrutura|infra|plataforma|sistema|ferramenta|ambiente|datacenter|data center|cloud|nuvem)\b/gi,
  ],
  'Outro': [],
};

/**
 * Padrões de regex para extração de datas de documentos.
 * Suporta DD/MM/YYYY, MM/YYYY, YYYY e nomes de meses em português.
 */
export const DATE_PATTERNS = [
  // DD/MM/YYYY or DD-MM-YYYY or DD.MM.YYYY
  /(\d{1,2})[\/\-\.](\d{1,2})[\/\-\.](\d{4})/g,
  // MM/YYYY or MM-YYYY
  /(\d{1,2})[\/\-\.](\d{4})/g,
  // YYYY
  /\b(20\d{2})\b/g,
  // Portuguese month names
  /\b(\d{1,2})\s+de\s+(janeiro|fevereiro|março|marco|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro)\s+de\s+(20\d{2})\b/gi,
  /\b(janeiro|fevereiro|março|marco|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro)\s+de\s+(20\d{2})\b/gi,
];

/**
 * Mapeamento de nomes de meses em português para números.
 */
export const MONTH_MAP: Record<string, string> = {
  'janeiro': '01', 'fevereiro': '02', 'março': '03', 'marco': '03',
  'abril': '04', 'maio': '05', 'junho': '06', 'julho': '07',
  'agosto': '08', 'setembro': '09', 'outubro': '10', 'novembro': '11', 'dezembro': '12',
};

/**
 * Limite máximo de nós no diagrama Mermaid para evitar overflow.
 */
export const MERMAID_MAX_NODES = 25;

/**
 * Limite máximo de caracteres para resumos de marcos no Mermaid.
 */
export const MERMAID_MAX_SUMMARY_LEN = 60;

/**
 * Limite máximo de caracteres para o texto completo armazenado no banco.
 */
export const MAX_FULL_TEXT_CHARS = 15000;

/**
 * Limite de tamanho do arquivo PDF para upload client-side (50 MB).
 */
export const MAX_FILE_SIZE = 50 * 1024 * 1024;

/**
 * Limite de tamanho do arquivo PDF para validação no servidor (10 MB).
 */
export const MAX_FILE_SIZE_SERVER = 10 * 1024 * 1024;

/**
 * Gap máximo (em caracteres) entre ocorrências de GOVTIC para mesclar
 * janelas de contexto em um único bloco.
 */
export const GOVTIC_WINDOW_GAP_THRESHOLD = 600;

/**
 * Tamanho da janela de contexto ao redor de cada ocorrência GOVTIC (em caracteres).
 */
export const GOVTIC_WINDOW_SIZE = 300;

/**
 * Tolerância vertical (em pixels) para agrupar itens de texto na mesma linha.
 */
export const ROW_TOLERANCE = 3;

/**
 * Limiar para detecção de layout de 2 colunas (proporção mínima de itens
 * nas duas metades da página).
 */
export const TWO_COLUMN_THRESHOLD = 0.5;

/**
 * Cores dos marcos evolutivos (usadas em badges e bordas).
 */
export const MILESTONE_COLORS: Record<MilestoneType, string> = {
  'Criação/Estruturação': 'govtic-badge-marco-criacao',
  'Normativo/Decreto': 'govtic-badge-marco-normativo',
  'Deliberação/Comitê': 'govtic-badge-marco-deliberacao',
  'Contratação/Projeto': 'govtic-badge-marco-contratacao',
  'Entrega/Infraestrutura': 'govtic-badge-marco-entrega',
  'Outro': 'govtic-badge-marco-outro',
};

/**
 * Trilha categórica de cada evento evolutivo extraído.
 * Separa claramente: estrutura organizacional, equipe/nomeações e atos/contratos.
 */
export type GovticTrack = 'estrutura' | 'equipe' | 'atos_contratos';

export const GOVTIC_TRACKS: GovticTrack[] = [
  'estrutura',
  'equipe',
  'atos_contratos',
];

export const GOVTIC_TRACK_LABELS: Record<GovticTrack, string> = {
  estrutura: 'Estrutura Organizacional',
  equipe: 'Equipe & Nomeações',
  atos_contratos: 'Atos, Contratos & Decretos',
};

export const GOVTIC_TRACK_COLORS: Record<GovticTrack, string> = {
  estrutura: 'govtic-track-estrutura',
  equipe: 'govtic-track-equipe',
  atos_contratos: 'govtic-track-atos',
};

/**
 * Ações de movimentação de equipe extraídas de portarias de nomeação.
 */
export type NomeacaoAcao = 'Nomeação' | 'Designação' | 'Exoneração' | 'Dispensa';

export interface NomeacaoEstruturada {
  nome: string;
  matriculaCpf?: string;
  cargoFuncao: string;
  simbologia?: string; // SM, CAE, CASS, FGGA, FGES, FGDA, FGA, FG
  unidadeSigla?: string;
  unidadeNome?: string;
  acao: NomeacaoAcao;
  atoNormativo: string; // ex.: Portaria GAB nº 0119/2026
  dataPublicacao?: string;
}

/**
 * Unidade do organograma hierárquico da GOVTIC.
 */
export interface GovticOrgUnit {
  id: string;
  sigla: string;
  nome: string;
  nivel: 1 | 2 | 3 | 4 | 5;
  parentId?: string;
  cor: string;
}

/**
 * Árvore hierárquica oficial da GOVTIC (Secretaria de Governança e
 * Transformação Digital - Prefeitura de Rio das Ostras), espelhando a
 * estrutura do GOVTIC.pdf.
 */
export const GOVTIC_ORG_TREE: GovticOrgUnit[] = [
  { id: 'GOVTIC', sigla: 'GOVTIC', nome: 'Secretaria de Governança e Transformação Digital (GOVTIC)', nivel: 1, cor: '#1e3a8a' },
  { id: 'GABINETE', sigla: 'GAB', nome: 'Gabinete do Secretário', nivel: 2, parentId: 'GOVTIC', cor: '#7c3aed' },
  { id: 'SUSTI', sigla: 'SUSTI', nome: 'Superintendência de Soluções de Tecnologia da Informação', nivel: 2, parentId: 'GOVTIC', cor: '#7c3aed' },
  { id: 'SUPRODI', sigla: 'SUPRODI', nome: 'Superintendência de Processos Digitais e Inovação', nivel: 2, parentId: 'GOVTIC', cor: '#7c3aed' },
  { id: 'SUBGOVTIC', sigla: 'SUBGOVTIC', nome: 'Subsecretaria Municipal de Governança e Transformação Digital', nivel: 3, parentId: 'GABINETE', cor: '#0f766e' },
  { id: 'COORDI', sigla: 'COORDI', nome: 'Coordenadoria de Transformação Digital', nivel: 3, parentId: 'SUSTI', cor: '#0f766e' },
  { id: 'COORTI', sigla: 'COORTI', nome: 'Coordenadoria de Tecnologia e Inovação Digital', nivel: 3, parentId: 'SUPRODI', cor: '#0f766e' },
  { id: 'GESSINF', sigla: 'GESSINF', nome: 'Gerência de Infraestrutura, Suporte e Segurança da Informação', nivel: 4, parentId: 'SUBGOVTIC', cor: '#ea580c' },
  { id: 'GEGTFI', sigla: 'GEGTFI', nome: 'Gerência de Governança e Tecnologia Financeira', nivel: 4, parentId: 'SUBGOVTIC', cor: '#ea580c' },
  { id: 'GESTEC', sigla: 'GESTEC', nome: 'Gerência de Sistemas e Soluções Tecnológicas', nivel: 4, parentId: 'SUBGOVTIC', cor: '#ea580c' },
  { id: 'GETAE', sigla: 'GETAE', nome: 'Gerência de Tecnologia Aplicada à Educação', nivel: 4, parentId: 'SUBGOVTIC', cor: '#ea580c' },
  { id: 'GESDSA', sigla: 'GESDSA', nome: 'Gerência de Soluções Digitais para Saúde', nivel: 4, parentId: 'SUBGOVTIC', cor: '#ea580c' },
  { id: 'NUISER', sigla: 'NUISER', nome: 'Núcleo de Infraestrutura de Servidores', nivel: 5, parentId: 'GESSINF', cor: '#d97706' },
  { id: 'NUSTEC', sigla: 'NUSTEC', nome: 'Núcleo de Suporte Técnico', nivel: 5, parentId: 'GESSINF', cor: '#d97706' },
  { id: 'NURLSI', sigla: 'NURLSI', nome: 'Núcleo de Rede Física, Lógica e Segurança da Informação', nivel: 5, parentId: 'GESSINF', cor: '#d97706' },
  { id: 'NUDESA', sigla: 'NUDESA', nome: 'Núcleo de Desenvolvimento de Sistemas e Aplicativos', nivel: 5, parentId: 'GETAE', cor: '#d97706' },
  { id: 'CGTI', sigla: 'CGTI', nome: 'Comitê Gestor de Tecnologia da Informação', nivel: 4, parentId: 'GOVTIC', cor: '#ea580c' },
] as const;

export type GovticOrgUnitId = typeof GOVTIC_ORG_TREE[number]['id'];

export const GOVTIC_ORG_BY_ID: Record<string, GovticOrgUnit> = (() => {
  const map: Record<string, GovticOrgUnit> = {};
  for (const u of GOVTIC_ORG_TREE) {
    map[u.id] = u;
  }
  return map;
})();

/**
 * Palavras-chave por trilha para classificação automática dos eventos.
 */
export const TRACK_KEYWORDS: Record<GovticTrack, string[]> = {
  estrutura: [
    'criação', 'criacao', 'estrutura', 'estruturação', 'estruturacao',
    'superintendência', 'superintendencia', 'coordenadoria', 'gerência', 'gerencia',
    'núcleo', 'nucleo', 'unidade', 'orgão', 'orgao', 'reorganiza', 'reformulação',
    'reformulacao', 'extingue', 'extincao', 'competência', 'competencia',
    'institui', 'instituicao', 'cgti', 'comitê gestor', 'comite gestor',
  ],
  equipe: [
    'nomeação', 'nomeacao', 'nomear', 'exoneração', 'exoneracao', 'exonerar',
    'designação', 'designacao', 'designar', 'dispensa', 'dispensar',
    'cargo em comissão', 'cargo em comissao', 'função gratificada',
    'funcao gratificada', 'servidor público', 'servidor publico',
    'sm', 'cae', 'cass', 'cne', 'fgda', 'fga', 'fges', 'fg3', 'fg2', 'fg1',
    'portaria gab', 'servidor', 'nomeado', 'exonerado', 'designado',
    'membro', 'membros', 'comitê', 'comite',
  ],
  atos_contratos: [
    'contrato', 'contratação', 'contratacao', 'adesão', 'adesao', 'chamada pública',
    'chamada publica', 'fiscalização', 'fiscalizacao', 'portaria govtic', 'decreto',
    'ata', 'licitação', 'licitacao', 'pregao', 'pregão', 'edital', 'extrato',
  ],
};

/**
 * Classifica um evento evolutivo em uma das 3 trilhas com base no resumo/contexto.
 * Palavras de equipe (nomeação, exoneração, designação, dispensa, cargos em
 * comissão, funções gratificadas) têm prioridade: se houver match de equipe, o
 * evento é classificado como 'equipe' mesmo que também mencione comitês.
 */
export function classifyTrack(context: string, milestoneType: MilestoneType): GovticTrack {
  const lower = (context + ' ' + milestoneType).toLowerCase();
  let best: GovticTrack = 'atos_contratos';
  let maxScore = 0;
  let equipeScore = 0;

  for (const track of GOVTIC_TRACKS) {
    let score = 0;
    for (const keyword of TRACK_KEYWORDS[track]) {
      const regex = new RegExp(`\\b${keyword.replace(/\s+/g, '\\s+')}\\b`, 'gi');
      const matches = lower.match(regex);
      if (matches) score += matches.length;
    }
    if (track === 'equipe') equipeScore = score;
    if (score > maxScore) {
      maxScore = score;
      best = track;
    }
  }

  // Equipe tem prioridade: se houver qualquer palavra de nomeação/exoneração/
  // designação/dispensa/cargo em comissão, classifica como equipe.
  if (equipeScore > 0) {
    return 'equipe';
  }

  return best;
}