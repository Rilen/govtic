---
id: GOV-ROOT
title: "Ponto de Entrada Universal de Governança"
version: 1.1.0
status: active
scope: global
compliance_refs: ["ISO-42001", "NIST-AI-RMF", "LGPD"]
enforcement: mandatory
last_reviewed: 2026-12-01
---

# AGENTS.md — Ponto de Entrada Universal

Este arquivo é lido automaticamente por qualquer agente de IA que abra este
repositório. Ele é a **porta de entrada obrigatória** da Biblioteca de Governança.

## Protocolo de Inicialização (obrigatório)

Antes de propor, escrever ou executar qualquer código, o agente DEVE:

1. **Ler a constituição operacional**: ler integralmente `library/rules.md` e as regras
   em `library/rules/*.md` (incluindo `library/rules/doc-boundary.md`).
2. **Ler as normas**: ler todos os documentos `library/00-*.md` até `library/06-*.md`.
3. **Ler as fichas de agente**: consultar `library/charters/` para saber qual papel
   (AGT-001, AGT-002, AGT-003) se aplica à tarefa e respeitar seus limites.
4. **Classificar o risco** da tarefa conforme `library/01-trilhas-de-risco.md`
   (Rapid, Standard ou Critical) antes de agir.
5. **Confirmar contrato**: nenhuma alteração de código de negócio sem especificação
   prévia em `docs/` (ver `library/03-spec-driven-e-contratos.md`).

## Regras de convivência

- `dev/` é o **diário pessoal** do autor. É tratado como leitura privada e **nunca**
  como regra de engenharia. Só deve ser lido quando o usuário pedir explicitamente.
- A Biblioteca de Governança é todo o restante do repositório (fora `dev/`): é o
  conteúdo portátil que pode ser clonado/injetado em `.agent/` de outros projetos.
- **Fronteira de documentação (`library/rules/doc-boundary.md`)**: agentes operando em
  projetos são proibidos de acessar `../docs/` (ou `../docs/diario/`, `../docs/bagagem/`).
  O gatilho `"Agente, documentar!"` / `"documentar"` atua exclusivamente em `./docs/` local.
- **Gates de aprovação humana (HITL)** são obrigatórios antes de: commit destrutivo,
  merge, alteração de schema, migração destrutiva, push em branch protegida ou deploy
  em produção. Ver `library/02-gates-e-hitl.md`.

## Instalação em outro projeto

```bash
./scripts/install-agent-gov.sh /caminho/do/projeto --mode greenfield|brownfield
```

O instalador copia **apenas** `library/` para `<projeto>/.agent/` e gera/atualiza
`<projeto>/AGENTS.md`. A pasta `dev/` nunca é copiada.