---
title: "ADR-0001: Fronteira de Documentação e Gatilho Documentar"
updated_at: 2026-12-01
---

# ADR-0001: Fronteira de Documentação e Gatilho `"documentar"`

- **Status:** aceito
- **Data:** 2026-12-01
- **Norma associada:** `library/rules/doc-boundary.md` (`GOV-007`)

## Contexto

Agentes operando em repositórios de projetos poderiam tentar sincronizar ou consultar
documentação em um repositório pessoal externo (`../docs/`, `../docs/diario/`,
`../docs/bagagem/` ou `Rilen/docs`), criando risco de vazamento de contexto entre
projetos e violando o isolamento do cofre pessoal.

Ao mesmo tempo, projetos precisam de um comando simples e repetível (`"documentar"` /
`"Agente, documentar!"`) para registrar arquitetura, contratos e regras em `./docs/`
local de forma compatível com leitura estilo Starlight e auditoria de *Diff (Antes/Depois)*
no **Atenuous**.

## Decisão

1. Criar a regra portátil `library/rules/doc-boundary.md` (`GOV-007`), copiada
   automaticamente para `<projeto>/.agent/rules/doc-boundary.md` pelo
   `scripts/install-agent-gov.sh`.
2. Bloquear de forma absoluta listagem, leitura, criação, edição ou remoção fora da
   raiz do repositório ativo — em especial `../docs/`, `../docs/diario/` e
   `../docs/bagagem/` — com aviso padronizado de recusa e redirecionamento para
   `./docs/` interno.
3. Instituir o gatilho `"documentar"` / `"Agente, documentar!"` restrito a `./docs/`
   local (arquivos base `arquitetura.md`, `contrato.md` e `regras.md`), com leitura
   prévia obrigatória, preservação integral de `## Invariantes Inegociáveis` e edição
   cirúrgica com frontmatter mínimo (`title`, `updated_at`).
4. Atualizar `library/templates/project-agents.md`, `library/rules.md`,
   `library/02-gates-e-hitl.md`, `AGENTS.md`, `README.md`, `schemas/rule-document.schema.json`,
   `scripts/validate-governance.py` e `scripts/install-agent-gov.sh` para propagar e
   validar a regra nos modos *greenfield* e *brownfield*.

## Alternativas Consideradas

- **Sincronização direta em `../docs/<projeto>/`**: rejeitada por quebrar o
  isolamento entre projetos e expor o cofre pessoal (`../docs/diario/`, `../docs/bagagem/`)
  a agentes de projeto.
- **Documentação apenas no `AGENTS.md` sem regra dedicada**: rejeitada porque diluiria
  o contrato operacional e impediria validação estruturada via schema JSON.

## Consequências

- Todos os projetos que instalarem a biblioteca via `install-agent-gov.sh` passam a
  receber `.agent/rules/doc-boundary.md` e o resumo explícito em `AGENTS.md`.
- `scripts/validate-governance.py` passa a validar automaticamente todos os arquivos em
  `library/rules/*.md` contra `schemas/rule-document.schema.json`.
- A pasta pessoal `dev/` do `Rilen/governance` permanece completamente isolada e nunca
  é exportada.
