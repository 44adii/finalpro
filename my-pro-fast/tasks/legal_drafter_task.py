# legal_drafter_task.py

from crewai import Task

from agents.legal_drafter_agent import legal_drafter_agent
from tasks.ipc_section_task import ipc_section_task
from tasks.legal_precedent_task import legal_precedent_task

legal_drafter_task = Task(
    agent=legal_drafter_agent,
    description=(
        "Review the following Case Summary and Advisory Analysis:\n"
        "CASE SUMMARY: {case_summary}\n"
        "ADVISORY ANALYSIS: {advisory_analysis}\n\n"
        "Extract the following facts from the text and return ONLY a valid JSON object. "
        "Do NOT write any explanations or paragraphs. If a field is missing, return an empty string.\n\n"
        "Your MUST output strictly in this JSON format:\n"
        "{{\n"
        "  \"complainant_name\": \"{user_name}\",\n"
        "  \"address\": \"{user_address}\",\n"
        "  \"incident_date\": \"\",\n"
        "  \"incident_time\": \"\",\n"
        "  \"incident_location\": \"\",\n"
        "  \"incident_description\": \"\",\n"
        "  \"crime_type\": \"\",\n"
        "  \"ipc_sections\": [],\n"
        "  \"police_station\": \"\",\n"
        "  \"requested_action\": \"\"\n"
        "}}\n"
    ),
    expected_output=(
        "Strictly valid JSON block containing extracted facts. No other text."
    ),
    context=[ipc_section_task, legal_precedent_task]
)
