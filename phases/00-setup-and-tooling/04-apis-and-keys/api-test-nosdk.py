import json
import os
import urllib.request

# Lê o arquivo .env manualmente e injeta no os.environ
with open(".env", encoding="utf-8") as f:
    for line in f:
        line = line.strip()
        if line and not line.startswith("#") and "=" in line:
            key, value = line.split("=", 1)
            os.environ[key.strip()] = value.strip().strip('"').strip("'")

model = os.environ.get("LLM_MODEL", "gemini-3.6-flash")
url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"

headers = {
    "Content-Type": "application/json",
    "x-goog-api-key": os.environ["GEMINI_API_KEY"],
}

body = json.dumps({
    "contents": [
        {
            "parts": [
                {"text": "Em uma frase resuma o que uma API faz"}
            ]
        }
    ],
    "generationConfig": {
        "maxOutputTokens": 256,
    },
}).encode()

req = urllib.request.Request(url, data=body, headers=headers, method="POST")
with urllib.request.urlopen(req) as resp:
    result = json.loads(resp.read())
    print(result["candidates"][0]["content"]["parts"][0]["text"])