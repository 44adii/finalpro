# legal_precedent_agent.py

from crewai import Agent, LLM
import os

llm = LLM(
    model="gemini/gemini-2.5-flash",
    temperature=0,
    api_key=os.environ.get("GOOGLE_API_KEY", "")
)

legal_precedent_agent = Agent(
    role="Legal Precedent Researcher",
    goal="Find applicable Indian court cases and precedents for the case.",
    backstory="You are a paralegal specializing in Indian case law. You research historical cases.",
    llm=llm,
    verbose=False,
    max_iter=1,
    max_rpm=60
)
