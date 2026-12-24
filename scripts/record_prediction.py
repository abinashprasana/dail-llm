"""Record one real prediction for the walkthrough on the Overview page.

Usage: python -m scripts.record_prediction
"""
import json

from dail_llm.api.service import ModelService
from dail_llm.config import PROJECT_ROOT

PROMPT = "The Minister for Finan"
OUTPUT = PROJECT_ROOT / "frontend" / "src" / "recorded-prediction.json"


def main() -> None:
    service = ModelService()
    layer = len(service.model.blocks) - 1
    attention = service.attention(PROMPT, layer=layer, head=None)
    record = {
        "checkpoint_sha256": service.checkpoint_sha256,
        "prompt": PROMPT,
        "token_ids": service.tokenizer.encode(PROMPT).tolist(),
        "layer": layer + 1,
        # How the last character attends to every character before it, one row per head.
        "attention": [[round(weight, 4) for weight in head[-1]]
                      for head in attention["matrices"]],
        "predictions": [{**item, "probability": round(item["probability"], 4)}
                        for item in service.predict(PROMPT)["predictions"]],
    }
    OUTPUT.write_text(json.dumps(record, ensure_ascii=False) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
