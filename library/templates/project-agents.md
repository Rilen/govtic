---
id: TPL-AGENTS
title: "Template de AGENTS.md para Projeto-Alvo"
version: 1.1.0
status: active
scope: global
enforcement: recommended
last_reviewed: 2026-12-01
---

<!--
Este é o TEMPLATE. O instalador (scripts/install-agent-gov.sh) copia este
conteúdo para <projeto>/AGENTS.md e substitui os placeholders:
  {{PROJECT_NAME}} -> nome do projeto-alvo
  {{MODE}}         -> greenfield | brownfield
  {{INSTALLED_AT}} -> data ISO da instalação
-->

# AGENTS.md — {{PROJECT_NAME}}

Ponto de entrada governança para agentes de IA neste projeto.
Modo de adoção: **{{MODE}}**. Instalado em: {{INSTALLED_AT}}.

## Protocolo de Inicialização (obrigatório)

1. Ler `.agent/rules.md` (constituição operacional) e as regras em `.agent/rules/*.md`
   — obrigatoriamente `.agent/rules/doc-boundary.md`.
2. Ler `.agent/00-manifesto-e-principios.md` até `.agent/06-auditoria-e-incidentes.md`.
3. Consultar `.agent/charters/` (AGT-001/002/003) e respeitar o papel e seus limites.
4. Classificar o risco da tarefa (`.agent/01-trilhas-de-risco.md`).
5. Confirmar contrato em `./docs/` antes de alterar código de negócio
   (`.agent/03-spec-driven-e-contratos.md`).

## Fronteira de Documentação e Gatilho `"Agente, documentar!"`

- **Regra obrigatória:** `.agent/rules/doc-boundary.md`.
- **Bloqueio absoluto a `../docs/`:** é estritamente proibido listar, ler, criar,
  editar ou remover arquivos fora da raiz deste repositório (especialmente `../docs/`,
  `../docs/diario/` e `../docs/bagagem/`), mesmo sob pedido acidental no prompt. Em
  caso de solicitação externa, recusar com o aviso padronizado e registrar apenas em
  `./docs/` interno.
- **Gatilho `"Agente, documentar!"` / `"documentar"`:** atua exclusivamente em
  `./docs/` na raiz do projeto (inicializando `arquitetura.md`, `contrato.md` e
  `regras.md` se ausentes), lendo antes de editar, preservando qualquer seção
  `## Invariantes Inegociáveis` e escrevendo Markdown cirúrgico com frontmatter mínimo
  (`title`, `updated_at`) para leitura e auditoria de *Diff* no **Atenuous**.

## Regras do projeto

- Gates de aprovação humana (HITL) antes de merge, push em branch protegida,
  alteração de schema, migração destrutiva ou deploy (`.agent/02-gates-e-hitl.md`).
- Zero segredos; nunca versionar `.env` ou credenciais (`.agent/04-*.md`).
- Em modo **brownfield**, seguir `.agent/05-projetos-legados.md` (observação →
  estabilização → evolução Contract-First seletiva).

<!-- BEGIN GOVERNANCE -->
Bloco gerenciado pelo instalador. Não editar manualmente.
<!-- END GOVERNANCE -->