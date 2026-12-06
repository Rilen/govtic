---
id: GOV-003
title: "Governança Orientada a Contratos (Spec-Driven)"
version: 1.0.0
status: active
scope: global
compliance_refs: ["ISO-42001", "NIST-AI-RMF", "LGPD"]
enforcement: mandatory
last_reviewed: 2026-11-30
---

# 03 — Spec-Driven e Contratos

## Regra Contract-First

**Nenhuma feature nasce no código sem contrato/especificação em `docs/`.**

- Para tarefas **Standard** e **Critical**, a spec deve existir e estar aprovada
  antes de qualquer alteração de código de negócio.
- Para tarefas **Rapid**, a spec é dispensada, mas a intenção deve ser clara no
  commit/PR.

## O que é um contrato

Um contrato descreve, de forma verificável, **o que** será entregue e **como**
será validado. Use o template `templates/domain-spec.md` (DOM-XXX). Um contrato
contém, no mínimo:

1. **Objetivo** e problema a resolver.
2. **Escopo** (o que entra e o que não entra).
3. **Interface** (API/CLI/eventos/contratos de dados).
4. **Critérios de aceitação** testáveis.
5. **Riscos** e **plano de rollback**.
6. **Rastreabilidade**: issue de origem e documentação relacionada.

## Rastreabilidade

- Toda spec referencia a **issue** de origem (ex.: `Refs: #123`).
- Toda mudança de código referencia a spec (ex.: `Spec: DOM-007`).
- Spec e código são atualizados **sincronizadamente**: mudança de comportamento
  sem atualização da spec é rejeitada na revisão (AGT-003).

## Ciclo de vida

```text
Issue → Spec (docs/) → Aprovação (HITL se Critical) → Código → Testes → Revisão → Merge
```

## Exceções

- Hotfix de segurança Critical pode pular a spec **desde que** a spec seja criada
  retroativamente no mesmo PR e haja HITL duplo.
- Refatorações Rapid sem mudança de contrato não exigem spec.