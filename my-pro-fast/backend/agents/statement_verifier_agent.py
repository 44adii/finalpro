from crewai import Agent, Task, Crew
from langchain_google_genai import ChatGoogleGenerativeAI
import json
import os
import re

def verify_statement_with_ai(complainant_fir_text: str, witness_statement: str):
    llm = ChatGoogleGenerativeAI(model="gemini-2.5-flash", temperature=0.1)

    statement_verifier = Agent(
        role='Legal Statement Verifier',
        goal='Analyze witness statements for contradictions, missing critical details, and legal admissibility',
        backstory='''You are a senior legal clerk with 20 years of experience in Indian courts. 
        You meticulously review witness statements to ensure they meet evidentiary standards 
        under Section 60 of the Indian Evidence Act, 1872.''',
        llm=llm,
        verbose=True
    )
    
    verification_task = Task(
        description=f"""
        COMPLAINANT FIR SUMMARY:
        {complainant_fir_text}
        
        WITNESS STATEMENT TO VERIFY:
        {witness_statement}
        
        Analyze the witness statement against the FIR.
        1. Check for timeline contradictions.
        2. Check for missing critical details (Date, Time, Location, Viewpoint).
        3. Check for vague or hearsay language.
        
        Return ONLY valid JSON format with the following schema:
        {{
            "verification_status": "approved|needs_clarification",
            "issues": [
                {{
                    "type": "timeline_contradiction|vague_language|missing_detail",
                    "description": "describe issue",
                    "suggestion": "how to fix"
                }}
            ],
            "completeness_score": 0-100,
            "key_facts": ["fact 1", "fact 2"]
        }}
        Do not output markdown code blocks. Just output raw valid JSON.
        """,
        expected_output="Valid JSON string matching the specified verification schema.",
        agent=statement_verifier
    )
    
    crew = Crew(
        agents=[statement_verifier],
        tasks=[verification_task]
    )
    
    result = crew.kickoff()
    raw_str = str(result)
    
    try:
        json_match = re.search(r'\{.*\}', raw_str, re.DOTALL)
        if json_match:
            return json.loads(json_match.group(0))
        return json.loads(raw_str)
    except:
        return {
            "verification_status": "needs_clarification",
            "issues": [{"type": "parse_error", "description": "AI Output could not be parsed.", "suggestion": "Try again"}],
            "completeness_score": 50,
            "key_facts": []
        }
