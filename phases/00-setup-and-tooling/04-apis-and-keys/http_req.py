import os
import urllib.request
import json

from dotenv import load_dotenv

load_dotenv()

url = "https://api.groq.com/openai/v1/chat/completions"

headers = {
    "Content-Type": "application/json",
    "Authorization": f"Bearer {os.environ['GROQ_API_KEY']}",
    "User-Agent": "ai-engineering-from-scratch/1.0",
}

body = json.dumps({
    "model": os.environ.get("LLM_MODEL", "openai/gpt-oss-120b"),
    "max_tokens": 256,
    "messages": [
        {
            "role": "user",
            "content": "What is a neural network in one sentence?"
        }
    ],
}).encode()

req = urllib.request.Request(
    url,
    data=body,
    headers=headers,
    method="POST"
)

try:
    with urllib.request.urlopen(req, timeout=60) as resp:
        result = json.loads(resp.read())
        print(result["choices"][0]["message"]["content"])

except urllib.error.HTTPError as e:
    print("HTTP Error:", e.code)
    print("Details:", e.read().decode())

except urllib.error.URLError as e:
    print("Connection Error:", e.reason)