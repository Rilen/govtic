# Changelog

Todas as mudanças notáveis deste repositório (`Rilen/governance`) são documentadas neste arquivo.

O formato segue o [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/) e adere
ao [Versionamento Semântico](https://semver.org/lang/pt-BR/).

## [Unreleased]

### Added
- **Regra de Fronteira de Documentação (`library/rules/doc-boundary.md`, `GOV-007`)**:
  - Estabelece bloqueio absoluto de listagem, leitura, criação, edição ou remoção fora da raiz do repositório ativo (especialmente `../docs/`, `../docs/diario/` e `../docs/bagagem/`), mesmo sob solicitação acidental no prompt, com protocolo obrigatório de recusa e redirecionamento para `./docs/` local.
  - Define o gatilho rápido `"documentar"` / `"Agente, documentar!"` atuando exclusivamente em `./docs/` na raiz do projeto (inicializando `arquitetura.md`, `contrato.md` e `regras.md` se ausentes), com leitura prévia, preservação integral de `## Invariantes Inegociáveis` e edição cirúrgica em Markdown limpo (`title`, `updated_at`) otimizada para leitura e auditoria de *Diff* no Atenuous.
- **ADR-0001** em `docs/adr/0001-fronteira-documentacao-e-gatilho-documentar.md` registrando a decisão arquitetural da fronteira de documentação e do gatilho `"documentar"`.

### Changed
- **Template portátil `library/templates/project-agents.md`** (`1.1.0`): incluída referência obrigatória a `.agent/rules/doc-boundary.md`, proibição de acesso a `../docs/` e contrato do gatilho `"Agente, documentar!"`.
- **Constituição operacional e gates (`library/rules.md`, `library/02-gates-e-hitl.md`)** (`1.1.0`): incorporadas a leitura de `.agent/rules/*.md` no Passo 1, a fronteira de repositório como princípio inegociável e a proibição de acesso externo na Blocklist.
- **Índices e manifestos (`AGENTS.md`, `README.md`)**: documentada a pasta `library/rules/` e a norma `doc-boundary.md`.
- **Validador e instalador (`scripts/validate-governance.py`, `schemas/rule-document.schema.json`, `scripts/install-agent-gov.sh`)**: validação automática de `library/rules/*.md` contra `rule-document.schema.json` e propagação da regra e do gatilho no bloco gerenciado (`BEGIN/END GOVERNANCE`) para instalações *greenfield* e *brownfield*.

## [1.0.0] - 2026-11-30

### Added
- Bootstrap da biblioteca portátil de governança (`AGENTS.md`, `library/rules.md`, normas `00..06`, charters `AGT-001..003`, templates, schemas JSON Draft-07 e scripts `install-agent-gov.sh` / `validate-governance.py`), com isolamento de `dev/`.
