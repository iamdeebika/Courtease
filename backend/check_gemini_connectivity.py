"""CLI helper to verify Gemini API connectivity using backend/.env without printing secrets."""
import json
from services.llm.ai_client import verify_gemini_connectivity

if __name__ == "__main__":
    res = verify_gemini_connectivity()
    print(json.dumps(res, indent=2))
