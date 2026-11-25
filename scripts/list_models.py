"""Print the NVIDIA models callable with the key pool in .env. Never prints a key."""
import os
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "backend"))
os.environ.pop("AI_MODE", None)
from app.ai.client import AIClient  # noqa: E402
from app.config import load_settings  # noqa: E402

for model_id in AIClient(load_settings()).list_models():
    print(model_id)
