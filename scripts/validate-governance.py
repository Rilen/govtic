#!/usr/bin/env python3
"""validate-governance.py — Valida o YAML frontmatter do repositório de governança.

Varre `library/` e `dev/`, extrai o YAML frontmatter de cada documento e o
valida contra os schemas em `schemas/`.

Dependências:
  - pyyaml     (obrigatório)
  - jsonschema (opcional; se ausente, usa um validador manual equivalente)

Uso:
  python3 scripts/validate-governance.py [--root <raiz>]

O script retorna código 0 se tudo passar, 1 caso contrário.
"""

from __future__ import annotations

import argparse
import datetime
import json
import re
import sys
from pathlib import Path

try:
    import yaml
except ImportError:
    sys.stderr.write(
        "ERRO: pyyaml não está instalado. Instale com 'pip install pyyaml'.\n"
    )
    sys.exit(2)

try:
    import jsonschema  # type: ignore

    _HAS_JSONSCHEMA = True
except ImportError:
    _HAS_JSONSCHEMA = False


# --------------------------------------------------------------------------- #
# Extração de frontmatter
# --------------------------------------------------------------------------- #
def _normalize(value):
    """Converte date/datetime do YAML em string ISO (datas sem aspas viram date)."""
    if isinstance(value, (datetime.datetime, datetime.date)):
        return value.isoformat()
    if isinstance(value, dict):
        return {k: _normalize(v) for k, v in value.items()}
    if isinstance(value, list):
        return [_normalize(v) for v in value]
    return value


def split_frontmatter(text: str):
    """Retorna (dict, ok, erro). Aceita apenas frontmatter iniciado em '---'."""
    if not text.startswith("---"):
        return None, False, "sem frontmatter (não inicia com '---')"
    lines = text.splitlines()
    if lines[0].strip() != "---":
        return None, False, "primeira linha não é '---'"
    end = None
    for i in range(1, len(lines)):
        if lines[i].strip() == "---":
            end = i
            break
    if end is None:
        return None, False, "frontmatter não fechado (falta '---')"
    block = "\n".join(lines[1:end])
    try:
        data = yaml.safe_load(block)
    except yaml.YAMLError as exc:
        return None, False, f"YAML inválido: {exc}"
    if data is None:
        return None, False, "frontmatter vazio"
    if not isinstance(data, dict):
        return None, False, "frontmatter não é um mapeamento (dict)"
    return _normalize(data), True, ""


# --------------------------------------------------------------------------- #
# Validador manual (fallback quando jsonschema não está disponível)
# --------------------------------------------------------------------------- #
_TYPE_MAP = {
    "string": str,
    "array": list,
    "object": dict,
    "boolean": bool,
    "integer": int,
    "number": (int, float),
}


def _check_type(value, tname: str) -> bool:
    py = _TYPE_MAP.get(tname)
    if py is None:
        return True
    if tname in ("integer", "number") and isinstance(value, bool):
        return False
    return isinstance(value, py)


def manual_validate(instance, schema, path="$") -> list[str]:
    errors: list[str] = []

    tname = schema.get("type")
    if tname and not _check_type(instance, tname):
        errors.append(f"{path}: esperado tipo '{tname}', obtido '{type(instance).__name__}'")
        return errors  # tipos incompatíveis: não aprofundar

    if "enum" in schema and instance not in schema["enum"]:
        errors.append(f"{path}: valor '{instance}' não está em {schema['enum']}")

    if isinstance(instance, str):
        if "pattern" in schema and not re.search(schema["pattern"], instance):
            errors.append(f"{path}: '{instance}' não casa o padrão {schema['pattern']}")
        if "minLength" in schema and len(instance) < schema["minLength"]:
            errors.append(f"{path}: string menor que minLength {schema['minLength']}")

    if isinstance(instance, (int, float)) and not isinstance(instance, bool):
        if "minimum" in schema and instance < schema["minimum"]:
            errors.append(f"{path}: {instance} < minimum {schema['minimum']}")

    if isinstance(instance, list):
        if "minItems" in schema and len(instance) < schema["minItems"]:
            errors.append(f"{path}: lista com {len(instance)} itens < minItems {schema['minItems']}")
        if schema.get("uniqueItems") and len(instance) != len(set(map(str, instance))):
            errors.append(f"{path}: itens não são únicos")
        item_schema = schema.get("items")
        if item_schema:
            for i, item in enumerate(instance):
                errors.extend(manual_validate(item, item_schema, f"{path}[{i}]"))

    if isinstance(instance, dict):
        for req in schema.get("required", []):
            if req not in instance:
                errors.append(f"{path}: campo obrigatório ausente '{req}'")
        props = schema.get("properties", {})
        if schema.get("additionalProperties") is False:
            for key in instance:
                if key not in props:
                    errors.append(f"{path}: propriedade não permitida '{key}'")
        for key, sub in props.items():
            if key in instance:
                errors.extend(manual_validate(instance[key], sub, f"{path}.{key}"))

    return errors


def validate(instance, schema) -> list[str]:
    if _HAS_JSONSCHEMA:
        try:
            jsonschema.validate(instance, schema)
            return []
        except jsonschema.ValidationError as exc:  # type: ignore[attr-defined]
            loc = ".".join(str(p) for p in exc.absolute_path) or "$"
            return [f"{loc}: {exc.message}"]
    return manual_validate(instance, schema)


# --------------------------------------------------------------------------- #
# Seleção de arquivos e schemas
# --------------------------------------------------------------------------- #
def classify(rel: Path, root: Path):
    """Retorna (schema_path, skip_reason). schema_path None => pular."""
    parts = rel.parts
    name = rel.name

    # library/templates/* -> templates, não governados por schema
    if "library" in parts and "templates" in parts:
        return None, "template (não validado)"
    # library/charters/*.md -> agent-charter
    if "library" in parts and "charters" in parts and name.endswith(".md"):
        return root / "schemas" / "agent-charter.schema.json", None
    # library/rules/*.md -> rule-document
    if "library" in parts and "rules" in parts and name.endswith(".md"):
        return root / "schemas" / "rule-document.schema.json", None
    # library/rules.md e library/NN-*.md -> rule-document
    if "library" in parts and len(parts) == 2 and name.endswith(".md"):
        if name == "rules.md" or re.match(r"^\d{2}-.*\.md$", name):
            return root / "schemas" / "rule-document.schema.json", None
        return None, "documento de library não normativo"
    # dev/** -> dev-journal (exceto README e _template)
    if "dev" in parts and name.endswith(".md"):
        if name == "README.md" or name.startswith("_"):
            return None, "arquivo de apoio do diário (não validado)"
        return root / "schemas" / "dev-journal.schema.json", None
    return None, "fora do escopo"


def main() -> int:
    ap = argparse.ArgumentParser(description="Valida frontmatter da governança.")
    ap.add_argument(
        "--root",
        default=str(Path(__file__).resolve().parent.parent),
        help="Raiz do repositório (padrão: pai de scripts/).",
    )
    args = ap.parse_args()
    root = Path(args.root).resolve()

    schemas_cache: dict[Path, dict] = {}

    def load_schema(p: Path) -> dict:
        if p not in schemas_cache:
            schemas_cache[p] = json.loads(p.read_text(encoding="utf-8"))
        return schemas_cache[p]

    targets = []
    for base in ("library", "dev"):
        d = root / base
        if d.exists():
            targets.extend(sorted(d.rglob("*.md")))

    mode = "jsonschema" if _HAS_JSONSCHEMA else "manual (fallback)"
    print(f"Validador de governança — modo: {mode}")
    print(f"Raiz: {root}\n")

    ok = 0
    skipped = 0
    failed = 0

    for f in targets:
        rel = f.relative_to(root)
        schema_path, skip_reason = classify(rel, root)
        if schema_path is None:
            skipped += 1
            print(f"[SKIP] {rel}  ({skip_reason})")
            continue
        if not schema_path.exists():
            failed += 1
            print(f"[FAIL] {rel}  (schema ausente: {schema_path.name})")
            continue

        text = f.read_text(encoding="utf-8")
        data, good, err = split_frontmatter(text)
        if not good:
            failed += 1
            print(f"[FAIL] {rel}  ({err})")
            continue

        errors = validate(data, load_schema(schema_path))
        if errors:
            failed += 1
            print(f"[FAIL] {rel}  ({schema_path.name})")
            for e in errors:
                print(f"       - {e}")
        else:
            ok += 1
            print(f"[ OK ] {rel}  ({schema_path.name})")

    print(f"\nResumo: {ok} OK, {failed} FALHAS, {skipped} ignorados.")
    if failed:
        print("RESULTADO: FALHOU")
        return 1
    print("RESULTADO: TUDO VÁLIDO")
    return 0


if __name__ == "__main__":
    sys.exit(main())