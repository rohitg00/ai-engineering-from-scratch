import os

from dotenv import load_dotenv
from groq import Groq

load_dotenv()

client = Groq(api_key=os.environ.get("GROQ_API_KEY"))

MODEL = os.environ.get("LLM_MODEL", "llama-3.3-70b-versatile")

response = client.chat.completions.create(
    model=MODEL,
    max_tokens=256,
    messages=[
        {
            "role":"user",
            "content":"What is neural network in one sentence?"
        }
    ]
)

print(response.choices[0].message.content)