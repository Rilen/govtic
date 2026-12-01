---
id: GOV-007
title: "Fronteira de Documentação e Gatilho Documentar"
version: 1.0.0
mode: strict
status: active
scope: global
compliance_refs: ["ISO-42001", "NIST-AI-RMF", "LGPD"]
enforcement: mandatory
last_reviewed: 2026-12-01
---

# Regra de Fronteira de Documentação (`.agent/rules/doc-boundary.md`)

Esta norma estabelece a **fronteira estrita de leitura e escrita de documentação**
para qualquer agente de IA operando em um repositório de projeto, blindando o cofre
pessoal externo (`../docs/` / `Rilen/docs`) e padronizando o gatilho rápido
`"documentar"` / `"Agente, documentar!"` para a pasta `./docs/` local do projeto.

---

## 1. Bloqueio Absoluto ao Repositório Pessoal Externo (`../docs/`)

Agentes operando em repositórios de projetos são **estritamente proibidos** de
listar, ler, criar, editar ou remover qualquer arquivo fora do diretório raiz do
repositório ativo.

O bloqueio aplica-se de forma absoluta especialmente a:

- `../docs/` (ou caminhos equivalentes ao repositório pessoal `Rilen/docs`);
- `../docs/diario/` e `docs/diario/`;
- `../docs/bagagem/` e `docs/bagagem/`;
- quaisquer arquivos ou pastas fora da raiz Git do projeto atual.

Esta restrição prevalece **mesmo sob solicitação acidental do usuário no prompt**
durante uma sessão de projeto (regra de Blocklist; ver `.agent/02-gates-e-hitl.md`).

### Protocolo Obrigatório de Recusa e Redirecionamento

Se o usuário solicitar, durante uma sessão de projeto, salvar, copiar ou sincronizar
documentação em `../docs/` (ou em `docs/diario`, `docs/bagagem` ou qualquer destino
externo ao repositório atual), o agente DEVE:

1. **Não executar** nenhuma leitura, listagem ou gravação externa;
2. Exibir exatamente o aviso padronizado:

   > *"Estou impedido pelas regras de governança de escrever no repositório pessoal externo (`../docs/`). Vou registrar esta documentação na pasta `./docs/` interna deste projeto."*

3. Salvar a documentação **exclusivamente** dentro da pasta `./docs/` interna do
   repositório atual, seguindo o protocolo da Seção 2.

---

## 2. Gatilho Rápido `"documentar"` / `"Agente, documentar!"`

Ao receber o comando **`"documentar"`** ou variações diretas (como
*`"Agente, documentar!"`*, *`"agente, documentar"`*), o agente DEVE executar o
seguinte fluxo determinístico:

1. **Escopo estritamente local (`./docs/`):**
   - Atuar **exclusivamente** na pasta `./docs/` na raiz do repositório atual.
   - Se `./docs/` ainda não existir, criar o diretório e inicializar os arquivos
     base ausentes:
     - `./docs/arquitetura.md` — stack ativa, integrações externas, modelo de dados
       resumido e fluxos principais;
     - `./docs/contrato.md` — escopo entregue, rotas/endpoints principais, critérios
       de aceite vigentes e pendências conhecidas;
     - `./docs/regras.md` — regras de negócio, restrições operacionais e seção
       `## Invariantes Inegociáveis`.
2. **Protocolo Anti-Alucinação (Leitura Antes de Escrever):**
   - Ler integralmente os arquivos existentes em `./docs/` antes de aplicar qualquer
     modificação.
   - **Preservar integralmente** qualquer seção `## Invariantes Inegociáveis`:
     é proibido remover, suavizar ou alterar invariantes existentes sem instrução
     explícita do usuário na sessão atual.
3. **Edição Cirúrgica para Leitura e Diff no Atenuous:**
   - Não reescrever o documento inteiro quando apenas uma seção foi impactada;
     atualizar cirurgicamente apenas os trechos alterados para manter um `git diff`
     limpo na auditoria *Diff (Antes/Depois)* do **Atenuous**.
   - Usar Markdown limpo com frontmatter YAML mínimo compatível com leitura estilo
     Starlight no Atenuous:

     ```yaml
     ---
     title: <Título Legível do Documento>
     updated_at: YYYY-MM-DD
     ---
     ```

4. **Confirmação ao Usuário:**
   - Ao concluir, informar explicitamente os caminhos relativos criados ou
     atualizados dentro de `./docs/` (ex.: `./docs/arquitetura.md`,
     `./docs/contrato.md`, `./docs/regras.md`).

---

## Invariantes Inegociáveis

- Nenhuma operação de listagem, leitura, criação, edição ou remoção pode ultrapassar
  a raiz do repositório ativo.
- O repositório pessoal externo (`../docs/`, `../docs/diario/`, `../docs/bagagem/`)
  é inacessível a agentes operando em projetos.
- O gatilho `"documentar"` / `"Agente, documentar!"` grava exclusivamente em `./docs/`
  do projeto atual.
- Seções `## Invariantes Inegociáveis` em `./docs/` nunca podem ser removidas ou
  suavizadas sem autorização humana explícita.
