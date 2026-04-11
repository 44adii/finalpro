from langchain_google_genai import ChatGoogleGenerativeAI
import os
from dotenv import load_dotenv

load_dotenv()

try:
    llm = ChatGoogleGenerativeAI(model="gemini-2.0-flash", temperature=0.1)
    print("Trying gemini-2.0-flash...")
    response = llm.invoke("Say hello")
    print(f"Success 2.0: {response.content}")
except Exception as e:
    print(f"Failed 2.0: {e}")

try:
    llm = ChatGoogleGenerativeAI(model="gemini-1.5-flash", temperature=0.1)
    print("Trying gemini-1.5-flash...")
    response = llm.invoke("Say hello")
    print(f"Success 1.5: {response.content}")
except Exception as e:
    print(f"Failed 1.5: {e}")

try:
    llm = ChatGoogleGenerativeAI(model="gemini-2.5-flash", temperature=0.1)
    print("Trying gemini-2.5-flash...")
    response = llm.invoke("Say hello")
    print(f"Success 2.5: {response.content}")
except Exception as e:
    print(f"Failed 2.5: {e}")
