# legal_drafter_agent.py

from crewai import Agent, LLM
import os

llm = LLM(
    model="gemini/gemini-2.5-flash",
    temperature=0.1,  # Lower temperature for deterministic extraction
    max_tokens=400,   # Limit tokens for performance
    api_key=os.environ.get("GOOGLE_API_KEY", "")
)

legal_drafter_agent = Agent(
    role="Legal Document Structuring Agent",
    goal="Extract structured legal facts and return them in JSON format so the system can automatically fill a legal template.",
    backstory="You are a Legal Document Structuring Agent. Your job is NOT to write long legal documents. Your job is only to extract facts and output strictly valid JSON.",
    llm=llm,
    verbose=False,
    max_iter=1,
    max_rpm=60
)
