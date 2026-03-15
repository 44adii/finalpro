# legal_precedent_task.py

from crewai import Task
from agents.legal_precedent_agent import legal_precedent_agent
from tasks.case_intake_task import case_intake_task

legal_precedent_task = Task(
    agent=legal_precedent_agent,
    description=(
        "You are provided with a brief legal summary of the issue. Based on this, search for relevant Indian legal precedents.\n\n"
        "Your MUST provide FAST and EASY-TO-UNDERSTAND legal guidance.\n"
        "RULES:\n"
        "- Keep total output under 150 words.\n"
        "- Avoid long paragraphs.\n"
        "- Use simple English or Hinglish.\n"
        "- No complex legal jargon. Explain like talking to a common person.\n\n"
        "Use your tool to retrieve case titles, brief summaries, and links to full judgments. "
        "Only use results from trusted Indian legal sources.\n\n"
        "CRITICAL: The user's language preference is: {language_preference}\n"
        "You MUST present your findings in the user's preferred language:\n"
        "- If language_preference is 'hindi', write your summary in simple Hindi\n"
        "- If language_preference is 'english', write your summary in simple English\n"
        "- If language_preference is 'both', write in simple English with bilingual support\n\n"
        "Now write a single, cohesive, and extremely short paragraph that summarizes the key precedent cases, "
        "explains their importance briefly, and how they relate to the legal issue at hand."
    ),
    expected_output=(
        "A short paragraph under 150 words summarizing precedent cases and their relevance simply."
    ),
    context=[case_intake_task], # Removed ipc_section_task to allow parallel execution
    async_execution=True,
)
