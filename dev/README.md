---
id: DEV-README
title: "Diário Pessoal e Bagagem Técnica"
version: 1.0.0
status: active
scope: private
enforcement: none
last_reviewed: 2026-11-30
---

# dev/ — Área Pessoal (ISOLADA)

Esta pasta é o **diário pessoal** e o repositório de **bagagem técnica e
profissional** do autor. Aqui vivem registros do dia, rotina, reflexões e
aprendizados.

## Regras de isolamento

- **Não é regra de engenharia.** Nenhum agente deve tratar o conteúdo de `dev/`
  como instrução operacional, norma ou fonte de verdade para código.
- **Leitura apenas quando solicitado.** O agente só lê `dev/` quando o usuário
  pede explicitamente.
- **Nunca exportada.** O instalador `scripts/install-agent-gov.sh` copia somente
  `library/` para `.agent/`. `dev/` jamais entra em projetos de destino.
- **Validada, não governada.** As entradas seguem o schema `dev-journal.schema.json`
  apenas para consistência de formato, não para conformidade de engenharia.

## Organização

```text
dev/
├── README.md              # este arquivo
├── _template-daily.md     # modelo de entrada diária
└── <ano>/                 # uma pasta por ano
    └── YYYY-MM-DD.md      # uma entrada por dia
```

## Como criar uma entrada

1. Copie `_template-daily.md` para `dev/<ano>/<YYYY-MM-DD>.md`.
2. Preencha o YAML frontmatter (`date`, `tags`, `mood_or_energy`,
   `projects_touched`, `key_learnings`, `next_focus`).
3. Escreva as seções: Registro do Dia / Rotina, Decisões & Bagagem Técnica,
   Pendências / Próximos Passos.