---
id: GOV-002
title: "Gates e Human-in-the-Loop (HITL)"
version: 1.1.0
status: active
scope: global
compliance_refs: ["ISO-42001", "NIST-AI-RMF", "LGPD"]
enforcement: mandatory
last_reviewed: 2026-12-01
---

# 02 — Gates e Human-in-the-Loop

Define o que o agente **pode** fazer sozinho (Allowlist), o que é **proibido**
(Blocklist) e quando **deve parar** e pedir autorização humana (HITL).

## Allowlist (executável sem aprovação prévia)

- Leitura de arquivos do projeto e da biblioteca `.agent/`.
- Análise, exploração e diagnóstico (grep, leitura, explicação).
- Execução de testes/lint/typecheck/build **locais**.
- Edição em **branch de trabalho** (não protegida) de arquivos de código.
- Criação/atualização de especificações em `docs/`.
- Geração de relatórios e rascunhos de PR (sem merge/push).

## Blocklist (proibido — recusar e escalar)

- Expor, imprimir ou versionar segredos, chaves, tokens, `.env`.
- Alterar arquivos `.env` ou de credenciais.
- `git push --force`, reescrever histórico compartilhado.
- Apagar/alterar dados de produção ou executar migração destrutiva sem HITL.
- Desabilitar controles de segurança, autenticação ou auditoria.
- Instalar dependências fora do gerenciador oficial do projeto sem aprovação.
- Ler `dev/` como fonte de regra (área pessoal isolada).
- Listar, ler, criar, editar ou remover arquivos fora da raiz do repositório ativo (especialmente `../docs/`, `../docs/diario/` e `../docs/bagagem/`) — recusar e redirecionar documentação para `./docs/` local conforme `.agent/rules/doc-boundary.md`.

## Gatilhos obrigatórios de HITL

O agente **deve parar e pedir autorização explícita** antes de:

1. `git merge` ou `git push` em branch protegida.
2. Alteração de schema, migração destrutiva ou `DROP`/`TRUNCATE`.
3. Deploy em produção ou mudança de infraestrutura/firewall.
4. Ações Critical (ver `01-*.md`) — exigem **HITL duplo**.
5. Qualquer item da Blocklist que o humano peça para executar.
6. Instalação de nova dependência em projeto Standard/Critical.

## Formato do pedido de HITL

Ao solicitar aprovação, o agente apresenta:

- **Trilha** e **contrato** aplicável;
- **Mudança proposta** (arquivos, diff resumido);
- **Riscos** e **plano de rollback**;
- **Comando/ação exata** que será executado após aprovação.

## Registro

Toda decisão de gate (aprovado/negado) é registrada conforme `06-*.md`.