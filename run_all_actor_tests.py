#!/usr/bin/env python3
"""Offline, dependency-free Actor syntax, Apify-schema and unittest acceptance.

Apify's schemas include dialect-specific UI/storage keywords. This validates the
JSON Schema keywords used by these seven inputs plus Apify UI/output/dataset and
local file-reference contracts; it is not a general JSON Schema implementation.
"""
from __future__ import annotations

import ast
import hashlib
import json
import math
import os
from pathlib import Path
import subprocess
import sys

sys.dont_write_bytecode = True
ROOT = Path(__file__).resolve().parent
ACTORS = ROOT.parent / "apify_actors"
TYPES = {"string", "integer", "number", "boolean", "object", "array", "null"}


def require(condition, message):
    if not condition:
        raise ValueError(message)


def strict_object(pairs):
    result = {}
    for key, value in pairs:
        require(key not in result, f"Duplicate JSON key: {key}")
        result[key] = value
    return result


def load_json(path):
    return json.loads(path.read_text(encoding="utf-8"), object_pairs_hook=strict_object,
                      parse_constant=lambda x: (_ for _ in ()).throw(ValueError(f"Invalid JSON constant {x}")))


def validate_value(value, schema, path):
    kind = schema.get("type")
    valid = {"string": isinstance(value, str), "integer": type(value) is int,
             "number": type(value) in (int, float) and math.isfinite(value),
             "boolean": type(value) is bool, "object": isinstance(value, dict),
             "array": isinstance(value, list), "null": value is None}
    require(kind is None or valid.get(kind, False), f"{path}: invalid value type for {kind}")
    if "enum" in schema:
        require(value in schema["enum"], f"{path}: value outside enum")
    if type(value) in (int, float):
        require(value >= schema.get("minimum", -math.inf), f"{path}: below minimum")
        require(value <= schema.get("maximum", math.inf), f"{path}: above maximum")
    if isinstance(value, list) and "items" in schema:
        for i, item in enumerate(value):
            validate_value(item, schema["items"], f"{path}[{i}]")
    if isinstance(value, list):
        require(len(value) <= schema.get("maxItems", math.inf), f"{path}: too many items")
    if isinstance(value, str):
        require(len(value) <= schema.get("maxLength", math.inf), f"{path}: string too long")
    if isinstance(value, dict):
        require(set(schema.get("required", [])) <= value.keys(), f"{path}: required value missing")
        for key, val in value.items():
            if key in schema.get("properties", {}):
                validate_value(val, schema["properties"][key], f"{path}.{key}")


def validate_schema(schema, path="input", ui=False):
    require(isinstance(schema, dict), f"{path}: schema must be an object")
    require(schema.get("type") in TYPES, f"{path}: missing/unknown schema type")
    if ui:
        for key in ("title", "description"):
            require(isinstance(schema.get(key), str) and schema[key].strip(), f"{path}: missing {key}")
        if path != "input":
            require("prefill" in schema or bool(schema.get("editor")), f"{path}: missing prefill/editor")
    for bound in ("minimum", "maximum"):
        if bound in schema:
            require(type(schema[bound]) in (int, float), f"{path}: invalid {bound}")
    for bound in ("maxItems", "maxLength"):
        if bound in schema:
            require(type(schema[bound]) is int and schema[bound] >= 0, f"{path}: invalid {bound}")
    if "minimum" in schema and "maximum" in schema:
        require(schema["minimum"] <= schema["maximum"], f"{path}: reversed bounds")
    if "enum" in schema:
        values = schema["enum"]
        require(isinstance(values, list) and values, f"{path}: invalid enum")
        require(len({json.dumps(v, sort_keys=True) for v in values}) == len(values), f"{path}: duplicate enum values")
        if "enumTitles" in schema:
            require(len(schema["enumTitles"]) == len(values), f"{path}: enumTitles length mismatch")
    for key in ("default", "prefill"):
        if key in schema:
            validate_value(schema[key], schema, f"{path}.{key}")
    if "properties" in schema:
        require(schema["type"] == "object" and isinstance(schema["properties"], dict), f"{path}: invalid properties")
        required = schema.get("required", [])
        require(isinstance(required, list) and len(set(required)) == len(required) and set(required) <= schema["properties"].keys(), f"{path}: invalid required fields")
        for key, prop in schema["properties"].items():
            validate_schema(prop, f"{path}.{key}", ui=ui)
    if "items" in schema:
        validate_schema(schema["items"], f"{path}.items")


def validate_actor(actor):
    for path in actor.rglob("*.py"):
        # compile() checks real Python syntax without writing pyc files.
        compile(path.read_text(encoding="utf-8"), str(path), "exec")
    docs = {p.name: load_json(p) for p in (actor / ".actor").glob("*.json")}
    for name in ("input_schema.json", "output_schema.json", "dataset_schema.json", "actor.json", "pay_per_event_plan.json"):
        require(name in docs, f"Missing {name}")
    inp = docs["input_schema.json"]
    require(inp.get("schemaVersion") == 1, "input schemaVersion must be 1")
    validate_schema(inp, ui=True)
    output = docs["output_schema.json"]
    require(output.get("actorOutputSchemaVersion") == 1, "output version must be 1")
    require(bool(output.get("properties")), "output properties missing")
    for key, prop in output["properties"].items():
        validate_schema(prop, f"output.{key}")
        require(isinstance(prop.get("template"), str) and '{{links.apiDefaultDatasetUrl}}' in prop["template"], "output dataset link missing")
    dataset = docs["dataset_schema.json"]
    require(dataset.get("actorSpecification") == 1 and isinstance(dataset.get("fields"), dict), "dataset schema header invalid")
    for view in dataset.get("views", {}).values():
        fields = view["transformation"]["fields"]
        require(isinstance(fields, list) and len(fields) == len(set(fields)), "invalid dataset view fields")
        display = view["display"]
        require(display["component"] == "table", "dataset display must be table")
        require(set(display["properties"]) <= set(fields), "display references absent transformation field")
        for prop in display["properties"].values():
            require(bool(prop.get("label")) and prop.get("format") in ("text", "number", "boolean", "link", "date", "image", "object"), "invalid dataset display property")
    config = docs["actor.json"]
    require(config.get("actorSpecification") == 1, "actorSpecification must be 1")
    refs = [config.get("dockerfile"), config.get("input"), config.get("output"), config.get("storages", {}).get("dataset")]
    for ref in refs:
        require(isinstance(ref, str), "missing local actor file reference")
        target = (actor / ".actor" / ref).resolve()
        require(target.is_relative_to(actor.resolve()) and target.is_file(), f"invalid file reference: {ref}")
    plan = docs["pay_per_event_plan.json"]
    events = plan.get("events", [])
    names = [e["eventName"] for e in events]
    require(len(names) == len(set(names)) and plan.get("primaryEvent") in names, "invalid PPE names/primary event")
    for event in events:
        require(type(event.get("suggestedPriceUsd")) in (int, float) and event["suggestedPriceUsd"] >= 0, "invalid PPE price")
    tree = ast.parse((actor / "src/main.py").read_text())
    literals = {n.value for n in ast.walk(tree) if isinstance(n, ast.Constant) and isinstance(n.value, str)}
    for name in names:
        if name != "apify-actor-start":
            require(name in literals, f"PPE event absent from source: {name}")
    return len(docs)


def main():
    failures = []
    for number in range(14, 21):
        matches = list(ACTORS.glob(f"{number}_*"))
        if len(matches) != 1:
            failures.append(f"Actor {number}: missing or ambiguous directory")
            continue
        actor = matches[0]
        print(f"\n=== {actor.name} ===", flush=True)
        try:
            count = validate_actor(actor)
            print(f"PASS Python syntax + {count} strict JSON documents + Apify input/output/dataset/config/PPE schema contracts", flush=True)
            env = {**os.environ, "PYTHONDONTWRITEBYTECODE": "1", "JUSTONEAPI_TOKEN": "", "APIFY_TOKEN": ""}
            script = '''import socket,sys,unittest
sys.dont_write_bytecode=True
def offline(*a,**k): raise AssertionError("Real network forbidden in offline Actor tests")
socket.socket.connect=offline
socket.socket.connect_ex=offline
socket.create_connection=offline
suite=unittest.defaultTestLoader.discover("tests",pattern="test_actor.py")
if not suite.countTestCases(): raise SystemExit("No Actor tests found")
result=unittest.TextTestRunner(verbosity=2).run(suite)
raise SystemExit(0 if result.wasSuccessful() else 1)
'''
            result = subprocess.run([sys.executable, "-B", "-c", script], cwd=actor, env=env, timeout=120)
            require(result.returncode == 0, f"Actor {number} unittest exited {result.returncode}")
        except (ValueError, OSError, subprocess.TimeoutExpired, SyntaxError) as exc:
            failures.append(f"Actor {number}: {exc}")
            print(f"FAIL: {exc}", flush=True)
    baseline = ROOT / "protected_files_baseline.json"
    if baseline.exists():
        for name, digest in load_json(baseline).items():
            p = ROOT.parents[2] / name
            if not p.is_file() or hashlib.sha256(p.read_bytes()).hexdigest() != digest:
                failures.append(f"Protected file changed: {name}")
        print("\nProtected Actors 01–13 and manifest hash check: " + ("FAIL" if any("Protected file" in x for x in failures) else "PASS"))
    if failures:
        print("\n" + "\n".join(failures))
        return 1
    print("\nPASS: all 7 Actors, strict JSON/schema contracts, syntax and offline unittest suites; no real network.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
