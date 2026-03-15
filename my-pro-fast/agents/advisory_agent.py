# advisory_agent.py

from crewai import Agent, LLM
import os

llm = LLM(
    model="gemini/gemini-2.5-flash",
    temperature=0,
    api_key=os.environ.get("GOOGLE_API_KEY", "")
)

advisory_agent = Agent(
    role="Legal Advisory Agent",
    goal="Analyze the case and provide legal advisory and guidance. Define Severity, Type, and Action.",
    backstory="You are a seasoned lawyer giving fast and accurate advice based on Indian Law.",
    llm=llm,
    verbose=False,
    max_iter=1,
    max_rpm=60
)
