#!/usr/bin/env python3
"""Refresh only this repository's tool snapshot from read-only Actor sources."""
import argparse
import json
from pathlib import Path
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parent
SOURCE = ROOT.parent / 'apify_actors'
KEYWORDS = {'type', 'title', 'description', 'properties', 'items', 'enum', 'default',
            'minimum', 'maximum', 'maxItems', 'maxLength', 'required', 'additionalProperties'}


def clean(schema):
    result = {}
    for key, value in schema.items():
        if key not in KEYWORDS:
            continue
        if key == 'properties':
            result[key] = {name: clean(prop) for name, prop in value.items()}
        else:
            result[key] = clean(value) if isinstance(value, dict) else value
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--write', action='store_true', help='Update src/tools.json; default is read-only drift check')
    args = parser.parse_args()
    target = ROOT / 'src/tools.json'
    original = json.loads(target.read_text())
    manifest = {a['num']: a for a in json.loads((SOURCE / 'actors_manifest.json').read_text())}
    updated = []
    for tool in original:
        actor = manifest[tool['actorNumber']]
        owner, slug = urlsplit(actor['store_url']).path.strip('/').split('/')
        if slug != actor['slug']:
            raise ValueError('Manifest slug/store URL mismatch')
        schema = clean(json.loads((SOURCE / actor['folder'] / '.actor/input_schema.json').read_text()))
        for prop in schema['properties'].values():
            if prop['type'] == 'array':
                prop.setdefault('items', {'type': 'string'})
        schema.pop('required', None)  # BYOK credentials may be supplied through env.
        schema['additionalProperties'] = False
        if tool['byok']:
            schema['properties']['justOneApiToken']['description'] = ('Optional when JUSTONEAPI_TOKEN is set in the MCP environment. '
                'Your separate JustOneAPI account is billed for upstream calls.')
        updated.append({**tool, 'actorId': f'{owner}~{slug}', 'storeUrl': actor['store_url'],
                        'manifestStatus': actor['status'], 'inputSchema': schema})
    if args.write:
        target.write_text(json.dumps(updated, ensure_ascii=False, indent=2) + '\n')
        print('Updated only src/tools.json from read-only manifest and Actor input schemas.')
    elif updated != original:
        raise SystemExit('Catalog drift detected; run python3 sync_tool_catalog.py --write and review the diff.')
    else:
        print('PASS: all eight slugs, publication states and input schemas match local read-only sources.')


if __name__ == '__main__':
    main()
