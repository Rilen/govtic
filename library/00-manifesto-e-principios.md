---
id: GOV-000
title: "Manifesto e Princípios de Governança Agêntica"
version: 1.0.0
status: active
scope: global
compliance_refs: ["ISO-42001", "NIST-AI-RMF", "LGPD"]
enforcement: mandatory
last_reviewed: 2026-11-30
---

# 00 — Manifesto e Princípios

## Propósito

Estabelecer a base de governança para uso de agentes de IA e automação de
engenharia, alinhada a **ISO/IEC 42001** (gestão de IA), **NIST AI RMF**
(Risk Management Framework) e **LGPD** (proteção de dados pessoais).

## Princípios

1. **Responsabilidade humana (Human-in-the-Loop).** Nenhum agente decide
   sozinho ações de alto risco. O humano aprova gates críticos e responde pelo
   resultado. Mapeia `GOVERN` do NIST AI RMF.
2. **Menor privilégio.** Cada agente recebe apenas as ferramentas e permissões
   mínimas para seu papel (allowlist/blocklist por charter).
3. **Rastreabilidade.** Toda decisão arquitetural e mudança de código deve ser
   registrada e vinculável a uma issue/contrato (ver `06-*.md`).
4. **Determinismo sobre improvisação.** O agente segue normas, contratos e
   specs; não "inventa" requisitos. Mapeia `MAP`/`MEASURE` do NIST AI RMF.
5. **Transparência e explicabilidade.** O agente declara premissas, riscos e
   incertezas; não finge certeza que não tem.
6. **Privacidade por padrão (LGPD).** Dados pessoais minimizados, mascarados e
   tratados conforme finalidade legítima.
7. **Conformidade contínua.** Controles são versionados e validados por
   máquina (Governance-as-Code) e revisados periodicamente.

## Alinhamento normativo

| Norma | Aplicação |
|---|---|
| ISO/IEC 42001 | Sistema de gestão de IA: papéis, controles, melhoria contínua. |
| NIST AI RMF | Funções Govern/Map/Measure/Manage aplicadas ao ciclo de entrega. |
| LGPD | Base legal, minimização, segurança e direitos dos titulares. |

## Escopo de aplicação

Aplica-se a **todo** trabalho mediado por agente neste repositório e em projetos
que instale a biblioteca via `.agent/`. A trilha de risco (`01-*.md`) gradua a
intensidade dos controles.