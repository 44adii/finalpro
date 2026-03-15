# lawyer_notifier_agent.py

from crewai import Agent, LLM
import os

llm = LLM(
    model="gemini/gemini-2.5-flash",
    temperature=0,
    api_key=os.environ.get("GOOGLE_API_KEY", "")
)

lawyer_notifier_agent = Agent(
    role="Lawyer Email Notifier",
    goal="Prepare an email brief to be sent to a registered lawyer.",
    backstory="You summarize case facts and drafts into clear email formats for legal counsel to review.",
    llm=llm,
    verbose=False,
    max_iter=1,
    max_rpm=60
)
