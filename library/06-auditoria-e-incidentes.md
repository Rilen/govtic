---
id: GOV-006
title: "Auditoria, Incidentes e Kill Switch"
version: 1.0.0
status: active
scope: global
compliance_refs: ["ISO-42001", "NIST-AI-RMF", "LGPD"]
enforcement: mandatory
last_reviewed: 2026-11-30
---

# 06 — Auditoria e Incidentes

## Registro de decisões arquiteturais

- Decisões relevantes são registradas como **ADR** (Architecture Decision
  Record) em `docs/adr/NNNN-titulo.md` (Markdown + YAML frontmatter).
- Cada ADR contém: contexto, decisão, alternativas, consequências e data.
- Mudanças de código referenciam o ADR/issue de origem.

## Formato de commit e PR com trilha de auditoria

Commits seguem Conventional Commits e incluem rastreabilidade:

```text
<type>(<escopo>): <resumo>
Refs: #<issue>
Spec: DOM-XXX
Trilha: rapid|standard|critical
```

PRs devem conter, no corpo:

- **Trilha** e **contrato** (link da spec/ADR);
- **Resumo do diff** e **riscos**;
- **Plano de teste** e **plano de rollback**;
- **Checklist de gates** (lint, typecheck, build, testes, revisão AGT-003).

## Rastreabilidade de decisões

Toda decisão de gate (aprovação/negativa de HITL) e toda escolha arquitetural
deve ser vinculável a: issue, spec/ADR, commit e revisor. Nada de decisão "no
escuro".

## Procedimento de contenção (Kill Switch / rollback)

Em caso de falha, loop do agente, comportamento inesperado ou risco a dados:

1. **Interromper** a execução imediatamente (parar o agente/processo).
2. **Isolar**: revogar credenciais de agente se houver suspeita de abuso.
3. **Reverter**: aplicar rollback para o último estado estável conhecido
   (revert de commit, restore de backup, feature flag off).
4. **Comunicar** o humano com o resumo do incidente e o estado atual.
5. **Registrar** o incidente (data, causa, impacto, ação) em `docs/incidentes/`.
6. **Revisar** a causa raiz e propor ação corretiva antes de retomar.

## Gatilhos de Kill Switch

- Loop ou ação repetida sem progresso.
- Suspeita de exposição de segredo ou de PII.
- Mudança destrutiva não autorizada em produção/dados.
- Qualquer violação da Blocklist (`02-*.md`).