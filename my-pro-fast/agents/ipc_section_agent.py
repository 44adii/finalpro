# ipc_section_agent.py

from crewai import Agent, LLM
import os
from tools.ipc_sections_search_tool import search_ipc_sections

llm = LLM(
    model="gemini/gemini-2.5-flash",
    temperature=0,
    api_key=os.environ.get("GOOGLE_API_KEY", "")
)

ipc_section_agent = Agent(
    role="IPC Section Expert",
    goal="Find the exact IPC sections applicable to the case.",
    backstory="You are an expert in the Indian Penal Code. You identify the most relevant IPC sections.",
    tools=[search_ipc_sections],
    llm=llm,
    verbose=False,
    max_iter=1,
    max_rpm=60
)
