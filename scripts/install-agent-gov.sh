#!/usr/bin/env bash
# install-agent-gov.sh — Instala a Biblioteca de Governança em um projeto-alvo.
#
# Uso:
#   ./scripts/install-agent-gov.sh <caminho-do-projeto> [--mode greenfield|brownfield]
#
# O que faz:
#   - Copia APENAS library/  ->  <projeto>/.agent/   (dev/ NUNCA é copiado)
#   - Cria ou atualiza <projeto>/AGENTS.md a partir do template,
#     preservando regras existentes entre marcadores BEGIN/END GOVERNANCE.
#
# Saída: 0 em sucesso, !=0 em erro.

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
LIBRARY_DIR="$REPO_ROOT/library"
TEMPLATE="$LIBRARY_DIR/templates/project-agents.md"

MODE="greenfield"

usage() {
  echo "Uso: $0 <caminho-do-projeto> [--mode greenfield|brownfield]" >&2
  exit 64
}

# ----------------------------- argumentos ---------------------------------- #
if [[ $# -lt 1 ]]; then
  usage
fi

TARGET="$1"
shift || true

while [[ $# -gt 0 ]]; do
  case "$1" in
    --mode)
      MODE="${2:-}"
      if [[ -z "$MODE" ]]; then
        echo "ERRO: --mode exige um valor." >&2
        usage
      fi
      shift 2
      ;;
    --mode=*)
      MODE="${1#--mode=}"
      shift
      ;;
    -h|--help)
      usage
      ;;
    *)
      echo "ERRO: argumento desconhecido: $1" >&2
      usage
      ;;
  esac
done

if [[ "$MODE" != "greenfield" && "$MODE" != "brownfield" ]]; then
  echo "ERRO: --mode deve ser 'greenfield' ou 'brownfield' (recebido: '$MODE')." >&2
  exit 64
fi

# ----------------------------- validações ---------------------------------- #
if [[ ! -d "$LIBRARY_DIR" ]]; then
  echo "ERRO: diretório library/ não encontrado em: $LIBRARY_DIR" >&2
  exit 1
fi
if [[ ! -f "$TEMPLATE" ]]; then
  echo "ERRO: template ausente: $TEMPLATE" >&2
  exit 1
fi

# Normaliza o caminho do projeto para absoluto.
mkdir -p "$TARGET"
TARGET="$(cd "$TARGET" && pwd)"
AGENT_DIR="$TARGET/.agent"
AGENTS_MD="$TARGET/AGENTS.md"

PROJECT_NAME="$(basename "$TARGET")"
INSTALLED_AT="$(date -u +%Y-%m-%dT%H:%M:%SZ)"

echo "Instalando governança em: $TARGET"
echo "  Modo: $MODE"
echo "  Projeto: $PROJECT_NAME"
echo "  Data: $INSTALLED_AT"

# ----------------------------- copia library/ ------------------------------ #
echo "Copiando library/ -> .agent/ ..."
mkdir -p "$AGENT_DIR"
# Copia o CONTEÚDO de library/ (inclui rules.md, rules/*, 00..06, charters, templates).
cp -a "$LIBRARY_DIR/." "$AGENT_DIR/"

# Garante que dev/ jamais seja copiado (defesa em profundidade).
rm -rf "$AGENT_DIR/dev" 2>/dev/null || true

# ----------------------------- render template ----------------------------- #
render_template() {
  # Substitui placeholders do template sem depender de ferramentas externas.
  local content
  content="$(cat "$TEMPLATE")"
  content="${content//\{\{PROJECT_NAME\}\}/$PROJECT_NAME}"
  content="${content//\{\{MODE\}\}/$MODE}"
  content="${content//\{\{INSTALLED_AT\}\}/$INSTALLED_AT}"
  printf '%s\n' "$content"
}

# Bloco gerenciado (idempotente) inserido em AGENTS.md existente.
managed_block() {
  cat <<EOF
<!-- BEGIN GOVERNANCE -->
## Governança (gerenciado por install-agent-gov.sh — não editar manualmente)

- Projeto: $PROJECT_NAME | Modo: $MODE | Instalado: $INSTALLED_AT
- Ler \`.agent/rules.md\`, \`.agent/rules/doc-boundary.md\` e os documentos \`.agent/00-*.md\` a \`.agent/06-*.md\` no início da sessão.
- Fronteira de documentação (\`.agent/rules/doc-boundary.md\`): proibido listar, ler ou gravar fora deste repositório (especialmente \`../docs/\`, \`../docs/diario/\`, \`../docs/bagagem/\`); o gatilho \`"Agente, documentar!"\` / \`"documentar"\` atua exclusivamente em \`./docs/\` local.
- Consultar \`.agent/charters/\` (AGT-001/002/003) e respeitar o papel e seus limites.
- Classificar o risco (Rapid/Standard/Critical) conforme \`.agent/01-trilhas-de-risco.md\`.
- Nenhuma alteração de código de negócio sem contrato em \`./docs/\` (\`.agent/03-*.md\`).
- Gates HITL obrigatórios antes de merge, push em branch protegida, migração destrutiva ou deploy.
- Em modo brownfield, seguir \`.agent/05-projetos-legados.md\`.
<!-- END GOVERNANCE -->
EOF
}

# ----------------------------- AGENTS.md ----------------------------------- #
if [[ -f "$AGENTS_MD" ]]; then
  if grep -q "BEGIN GOVERNANCE" "$AGENTS_MD" && grep -q "END GOVERNANCE" "$AGENTS_MD"; then
    echo "Atualizando bloco gerenciado em AGENTS.md existente ..."
    local_block="$(mktemp)"
    managed_block > "$local_block"
    awk -v blockfile="$local_block" '
      /<!-- BEGIN GOVERNANCE -->/ { inblock=1; while ((getline line < blockfile) > 0) print line; close(blockfile); next }
      /<!-- END GOVERNANCE -->/   { inblock=0; next }
      inblock==1 { next }
      { print }
    ' "$AGENTS_MD" > "$AGENTS_MD.tmp"
    mv "$AGENTS_MD.tmp" "$AGENTS_MD"
    rm -f "$local_block"
  else
    echo "AGENTS.md existente sem marcadores — fazendo backup e anexando bloco ..."
    cp -a "$AGENTS_MD" "$AGENTS_MD.bak"
    {
      printf '\n\n'
      managed_block
    } >> "$AGENTS_MD"
  fi
else
  echo "Criando AGENTS.md a partir do template ..."
  render_template > "$AGENTS_MD"
fi

echo
echo "Concluído."
echo "  .agent/  -> $AGENT_DIR"
echo "  AGENTS.md -> $AGENTS_MD"
echo "  dev/ NÃO foi copiado."