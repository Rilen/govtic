---
id: GOV-001
title: "Trilhas de Risco"
version: 1.0.0
status: active
scope: global
compliance_refs: ["ISO-42001", "NIST-AI-RMF", "LGPD"]
enforcement: mandatory
last_reviewed: 2026-11-30
---

# 01 — Trilhas de Risco

Toda tarefa é classificada em **uma** trilha antes da execução. A trilha define
quais gates (`02-*.md`) e qual autonomia (`charters/`) se aplicam.

## Matriz das Trilhas

| Trilha | Risco | Exemplos | Exigências |
|---|---|---|---|
| **Rapid** | Baixo | Ajustes visuais, textos, comentários, refatoração isolada sem impacto em contrato/dados. | Spec dispensada; lint/typecheck/build/testes locais; revisão leve. |
| **Standard** | Médio | Nova funcionalidade, endpoint, mudança de estado, dependência nova. | Spec atualizada em `docs/`; testes automatizados; revisão AGT-003. |
| **Critical** | Alto | Auth/RBAC, pagamentos/financeiro, exclusão/migração de banco, PII/LGPD, infra/firewall. | Spec **aprovada**; revisão de segurança; **HITL duplo**; plano de rollback. |

## Critérios de classificação

- Se houver **qualquer** item Critical, a tarefa é Critical (o maior risco prevalece).
- Dúvida entre Standard e Critical → tratar como **Critical**.
- A classificação deve ser registrada no PR/commit (ver `06-*.md`).

## Regras por trilha

### Rapid
- Sem contrato prévio obrigatório.
- Pode atuar em branch de trabalho com autonomia L2 (ver AGT-002).
- Ainda sujeito a lint/typecheck/build/testes locais.

### Standard
- Exige especificação/contrato em `docs/` **antes** do código.
- Requer testes automatizados cobrindo a mudança.
- Revisão por AGT-003 antes de merge.

### Critical
- Spec aprovada por humano; sem contrato, **parar**.
- Revisão de segurança obrigatória (AGT-003 + humano).
- **HITL duplo**: autorização explícita antes de executar e antes de integrar.
- Plano de rollback/kill switch documentado (`06-*.md`).