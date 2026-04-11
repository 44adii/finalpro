from crewai import Agent, Task, Crew
from langchain_google_genai import ChatGoogleGenerativeAI
import os

def enhance_to_legalese(casual_input: str) -> str:
    llm = ChatGoogleGenerativeAI(model="gemini-2.5-flash", temperature=0.1)

    language_enhancer = Agent(
        role='Legal Language Specialist',
        goal='Convert casual/emotional transcript descriptions into formal, legally precise English language',
        backstory='''You are a senior Indian legal drafter who transforms witness statements 
        and casual descriptions into court-admissible language. You add legal precision 
        while preserving factual accuracy. You NEVER add facts not present in the original input.''',
        llm=llm,
        verbose=True
    )
    
    enhancement_task = Task(
        description=f"""
        Given this casual user input:
        "{casual_input}"
        
        Transform it into formal legal English language suitable for an FIR or court document.
        
        Requirements:
        1. Replace casual phrases with legal equivalents:
           - "my car was stolen" -> "the vehicle was unlawfully removed"
           - "he hit me" -> "the accused assaulted the complainant"
        2. Keep it strictly focused on the facts. No fluff.
        3. Do NOT add new details not mentioned by the user. If a time is missing, do not add one.
        4. Output ONLY the resulting formal paragraph.
        """,
        expected_output="Legally formatted English text",
        agent=language_enhancer
    )
    
    crew = Crew(
        agents=[language_enhancer],
        tasks=[enhancement_task]
    )
    
    result = crew.kickoff()
    return str(result).strip()
