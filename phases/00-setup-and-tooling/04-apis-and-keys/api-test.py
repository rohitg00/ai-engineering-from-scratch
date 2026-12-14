from google import genai
import os
from dotenv import load_dotenv
load_dotenv()
# Importa a chave usando o módulo os

client = genai.Client()
MODEL = os.environ.get("LLM_MODEL", "gemini-3.6-flash")


response = client.models.generate_content(
    model=MODEL,
    contents="Explique em uma frase como funciona uma API.",
)

print(response.text)