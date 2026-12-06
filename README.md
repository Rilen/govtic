---
id: GOV-README
title: "Biblioteca de Governança de IA e Engenharia"
version: 1.1.0
status: active
scope: global
enforcement: recommended
last_reviewed: 2026-12-01
---

# governance — Biblioteca de Governança de IA e Engenharia

Repositório autocontido de **Governança-as-Code** para agentes de IA e engenharia
de software. Fornece regras operacionais, fichas de autorização de agentes,
templates, schemas de validação e automação CLI para implantar governança em
projetos novos (greenfield) ou legados (brownfield).

## Filosofia

1. **Docs & Governance-as-Code**: todo documento normativo usa Markdown com YAML
   frontmatter, separando metadados validáveis por máquina das regras legíveis.
2. **Separação absoluta** entre a área pessoal (`dev/`) e a biblioteca portátil
   (todo o resto). `dev/` nunca é regra de engenharia e nunca é exportada.
3. **Descoberta automática**: o agente parte sempre de `AGENTS.md` (raiz) e, em
   projetos de destino, de `.agent/rules.md`.

## Estrutura

| Caminho | Papel |
|---|---|
| `AGENTS.md` | Ponto de entrada lido automaticamente pelos agentes. |
| `library/` | Núcleo portátil exportado para `<projeto>/.agent/`. |
| `library/rules.md` | Constituição operacional (Protocolo de Inicialização). |
| `library/rules/` | Regras portáteis específicas (ex.: `doc-boundary.md` — fronteira `./docs/` e gatilho `"Agente, documentar!"`). |
| `library/00..06-*.md` | Normas: princípios, trilhas, gates, contratos, segurança, legado, auditoria. |
| `library/charters/` | Fichas de autorização por papel (AGT-001..003). |
| `library/templates/` | Templates copiáveis para projetos-alvo. |
| `schemas/` | Schemas JSON Draft-07 para validar os YAML frontmatter. |
| `scripts/` | Automação: instalação e validação. |
| `dev/` | **[ISOLADO]** Diário pessoal e bagagem técnica do autor. |

## Uso rápido

### 1. Validar a biblioteca

```bash
python3 scripts/validate-governance.py
```

Varre `library/` e `dev/`, extrai o YAML frontmatter e valida contra `schemas/`.
Requer `pyyaml` (obrigatório) e usa `jsonschema` quando disponível; caso
contrário, aplica um validador manual equivalente.

### 2. Instalar em um projeto

```bash
./scripts/install-agent-gov.sh /caminho/do/projeto --mode greenfield
./scripts/install-agent-gov.sh /caminho/do/projeto --mode brownfield
```

Copia `library/` → `<projeto>/.agent/` e cria/atualiza `<projeto>/AGENTS.md`
dentro de marcadores `<!-- BEGIN GOVERNANCE -->` / `<!-- END GOVERNANCE -->`,
preservando regras existentes. `dev/` nunca é copiado.

## Conformidade

Alinhado a **ISO/IEC 42001** (sistemas de gestão de IA), **NIST AI RMF** e
**LGPD**. Ver `library/00-manifesto-e-principios.md`.