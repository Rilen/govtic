/**
 * @module lib/domain
 *
 * Constantes de domínio da GOVTIC. Os tipos estão em `@/types`.
 */

import type {
  DataDiscipline,
  MilestoneType,
  GovticTrack,
  GovticOrgUnit,
} from '@/types';

export type { GovticOrgUnit };

/** Disciplinas de dados reconhecidas. */
export const DISCIPLINES: DataDiscipline[] = [
  'Análise de Dados',
  'Ciência de Dados',
  'Arquitetura de Dados',
  'Engenharia de Dados',
];

/** Entidades organizacionais reconhecidas durante a extração de PDFs. */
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
 */
export const DATE_PATTERNS = [
  /(\d{1,2})[\/\-\.](\d{1,2})[\/\-\.](\d{4})/g,
  /(\d{1,2})[\/\-\.](\d{4})/g,
  /\b(20\d{2})\b/g,
  /\b(\d{1,2})\s+de\s+(janeiro|fevereiro|março|marco|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro)\s+de\s+(20\d{2})\b/gi,
  /\b(janeiro|fevereiro|março|marco|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro)\s+de\s+(20\d{2})\b/gi,
];

/** Mapeamento de nomes de meses em português para números. */
export const MONTH_MAP: Record<string, string> = {
  'janeiro': '01', 'fevereiro': '02', 'março': '03', 'marco': '03',
  'abril': '04', 'maio': '05', 'junho': '06', 'julho': '07',
  'agosto': '08', 'setembro': '09', 'outubro': '10', 'novembro': '11', 'dezembro': '12',
};

/** Limite máximo de nós no diagrama Mermaid para evitar overflow. */
export const MERMAID_MAX_NODES = 25;

/** Limite máximo de caracteres para resumos de marcos no Mermaid. */
export const MERMAID_MAX_SUMMARY_LEN = 60;

/** Limite máximo de caracteres para o texto completo armazenado no banco. */
export const MAX_FULL_TEXT_CHARS = 15000;

/** Limite de tamanho do arquivo PDF para upload client-side (50 MB). */
export const MAX_FILE_SIZE = 50 * 1024 * 1024;

/** Limite de tamanho do arquivo PDF para validação no servidor (10 MB). */
export const MAX_FILE_SIZE_SERVER = 10 * 1024 * 1024;

/** Gap máximo (em caracteres) entre ocorrências de GOVTIC para mesclar janelas. */
export const GOVTIC_WINDOW_GAP_THRESHOLD = 600;

/** Tamanho da janela de contexto ao redor de cada ocorrência GOVTIC (em caracteres). */
export const GOVTIC_WINDOW_SIZE = 300;

/** Tolerância vertical (em pixels) para agrupar itens de texto na mesma linha. */
export const ROW_TOLERANCE = 3;

/** Limiar para detecção de layout de 2 colunas. */
export const TWO_COLUMN_THRESHOLD = 0.5;

/** Cores dos marcos evolutivos (usadas em badges e bordas). */
export const MILESTONE_COLORS: Record<MilestoneType, string> = {
  'Criação/Estruturação': 'govtic-badge-marco-criacao',
  'Normativo/Decreto': 'govtic-badge-marco-normativo',
  'Deliberação/Comitê': 'govtic-badge-marco-deliberacao',
  'Contratação/Projeto': 'govtic-badge-marco-contratacao',
  'Entrega/Infraestrutura': 'govtic-badge-marco-entrega',
  'Outro': 'govtic-badge-marco-outro',
};

/**
 * Árvore hierárquica oficial da GOVTIC.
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

export const GOVTIC_ORG_BY_ID: Record<string, GovticOrgUnit> = (() => {
  const map: Record<string, GovticOrgUnit> = {};
  for (const u of GOVTIC_ORG_TREE) {
    map[u.id] = u;
  }
  return map;
})();

/** Cores das trilhas para uso em badges/UI. */
export const GOVTIC_TRACK_COLORS: Record<GovticTrack, string> = {
  estrutura: 'govtic-track-estrutura',
  equipe: 'govtic-track-equipe',
  atos_contratos: 'govtic-track-atos',
};
