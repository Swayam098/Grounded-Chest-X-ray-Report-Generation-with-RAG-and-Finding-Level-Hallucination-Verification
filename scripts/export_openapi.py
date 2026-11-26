#!/usr/bin/env python
"""Export OpenAPI schema to openapi.json."""

import json
import sys
from pathlib import Path

# Add app to path
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "apps" / "api"))

from app.main import create_app

app = create_app()
openapi_schema = app.openapi()

output_path = Path(__file__).resolve().parents[1] / "openapi.json"
with open(output_path, "w") as f:
    json.dump(openapi_schema, f, indent=2)

print(f"OpenAPI schema exported to {output_path}")