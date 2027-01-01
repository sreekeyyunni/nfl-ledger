"""One bounded Helium request. Never log headers, credentials or model text."""
import json
import os
import sys
import urllib.error
import urllib.request

URL = "https://www.youtube.com/watch?v=016LXFHpFCk"  # NFL, Super Bowl LI highlights
ENDPOINT = "https://generativelanguage.googleapis.com/v1/interactions"


def http_failure(error):
    # Only read the two public diagnostics, never headers or the raw body.
    prefix = f"Gemini HTTP {error.code}"
    try:
        body = json.load(error)
    except (OSError, ValueError):
        return prefix + " (no JSON error details)"
    detail = body.get("error", body) if isinstance(body, dict) else {}
    if not isinstance(detail, dict):
        return prefix
    fields = [detail.get("status"), detail.get("message")]
    key = os.environ["GEMINI_API_KEY"]
    safe = [json.dumps(v.replace(key, "[redacted]")) for v in fields if isinstance(v, str)]
    return " ".join([prefix, *safe])


def main():
    if os.getenv("GITHUB_ACTIONS") != "true" or not os.getenv("GEMINI_API_KEY"):
        sys.exit("GitHub Actions with GEMINI_API_KEY required")
    payload = {
        "model": "gemini-helium",
        "store": False,
        "generation_config": {"max_output_tokens": 256, "thinking_level": "minimal"},
        "input": [
            {"type": "video", "uri": URL, "resolution": "high",
             "processing": {"type": "static", "start_offset": "60s", "end_offset": "72s",
                            "fps": 4, "content_layers": ["frames"]}},
            {"type": "text", "text": "Identify the sport in these frames in one word."},
        ],
    }
    request = urllib.request.Request(
        ENDPOINT, data=json.dumps(payload).encode(),
        headers={"Content-Type": "application/json", "x-goog-api-key": os.environ["GEMINI_API_KEY"]},
    )
    try:
        with urllib.request.urlopen(request, timeout=120) as response:
            result = json.load(response)
    except urllib.error.HTTPError as error:
        sys.exit(http_failure(error))
    except (OSError, ValueError):
        sys.exit("No usable Gemini response. No retry.")
    usage = result.get("usage") or {}
    parts = usage.get("input_tokens_by_modality") or []
    counts = {k: sum(p["tokens"] for p in parts if p["modality"].lower() == k)
              for k in ("video", "audio", "text", "image")}
    print("Input tokens by modality:", counts)
    for field in ("total_input_tokens", "total_output_tokens", "total_thought_tokens", "total_tokens"):
        print(field, usage.get(field))
    if result.get("status") != "completed" or counts["audio"] or not 12000 <= counts["video"] <= 13800:
        sys.exit("Could not verify 48 high-resolution frames. Stop.")
    print("12s at 4 FPS, frames only: usage consistent with 48 frames.")


if __name__ == "__main__":
    main()
