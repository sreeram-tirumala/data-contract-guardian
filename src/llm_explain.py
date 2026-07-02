"""
The LLM explanation layer (Claude API).

Important: the LLM does NOT decide whether data is valid — the contract engine
already did that deterministically. The model's only job is to turn the
structured result into a plain-English review note for the human in the queue.

Docs: https://docs.claude.com/en/api/overview
"""
import os
import json

import anthropic

# Fast + inexpensive, good for short explanations.
# Swap to "claude-sonnet-4-6" if you want richer write-ups.
MODEL = "claude-haiku-4-5-20251001"


def explain(result, table_name):
    """Return a plain-English review note, or None if no API key is configured."""
    api_key = os.environ.get("ANTHROPIC_API_KEY")
    if not api_key:
        return None

    client = anthropic.Anthropic(api_key=api_key)

    prompt = (
        "You are a data-quality assistant. A data contract was checked against an "
        f"incoming batch for the table '{table_name}'. Here is the structured result:\n\n"
        f"{json.dumps(result, indent=2, default=str)}\n\n"
        "Respond using EXACTLY this format — no deviations:\n\n"
        "**Summary:** One sentence describing what passed or failed.\n\n"
        "**Root Cause:** One sentence on the single most likely cause.\n\n"
        "**Recommended Actions:**\n"
        "- Action item 1\n"
        "- Action item 2\n"
        "- Action item 3\n\n"
        "Do not invent details beyond what is in the result. Keep each section concise."
    )

    try:
        message = client.messages.create(
            model=MODEL,
            max_tokens=400,
            messages=[{"role": "user", "content": prompt}],
        )
    except anthropic.APIError:
        return None
    return "".join(block.text for block in message.content if block.type == "text")
