---
id: GOV-005
title: "Protocolo de Adoção em Projetos Legados (Brownfield)"
version: 1.0.0
status: active
scope: brownfield
compliance_refs: ["ISO-42001", "NIST-AI-RMF", "LGPD"]
enforcement: mandatory
last_reviewed: 2026-11-30
---

# 05 — Projetos Legados (Brownfield)

Quando `.agent/` é instalado em um projeto existente, a governança é adotada de
forma **gradual e não destrutiva**. O objetivo é evoluir sem quebrar o legado.

## Fase 1 — Observação (mapear sem refatorar)

- Mapear arquitetura, fluxos, dependências e pontos de risco existentes.
- **Não** refatorar em massa. Entender antes de tocar.
- Registrar descobertas em `docs/` (mapa de arquitetura, dívidas técnicas).
- Identificar áreas Critical (auth, dados, pagamentos) e cercá-las.

## Fase 2 — Estabilização (rede de segurança)

- Criar **testes de caracterização** antes de tocar em código legado crítico.
- Travar comportamento atual com testes que documentam o que o código faz hoje.
- Só então iniciar mudanças, sempre com a rede de testes cobrindo o trecho.
- Qualquer mudança em área Critical exige HITL duplo (`02-*.md`).

## Fase 3 — Estrangulamento/Evolução (Contract-First seletivo)

- Aplicar **Contract-First** apenas nos **módulos novos ou alterados**
  (`03-*.md`); o legado intocado permanece como está.
- **Boy Scout Rule controlada**: melhore o código que tocar, mas sem varredura
  global; mudanças amplas viram specs próprias.
- Preferir padrão *strangler fig*: envolver o legado com nova interface e migrar
  aos poucos.
- Cada migração de dados é Critical: spec, backup e rollback documentados.

## Regras de ouro

1. Legado não é desculpa para pular gates de segurança.
2. Toda mudança em área Critical tem teste de caracterização + HITL.
3. Evolução incremental, reversível e rastreável.