# ipc_section_task.py

from crewai import Task
from agents.ipc_section_agent import ipc_section_agent
from tasks.case_intake_task import case_intake_task

ipc_section_task = Task(
    agent=ipc_section_agent,
    async_execution=True,
    description=(
        "Analyze the case summary and legal domain provided in the context from the Intake Agent.\n\n"
        "Your MUST provide FAST and EASY-TO-UNDERSTAND legal guidance.\n"
        "RULES:\n"
        "- Keep total output under 150 words.\n"
        "- Avoid long paragraphs.\n"
        "- Use simple English or Hinglish.\n"
        "- No complex legal jargon. Explain like talking to a common person.\n\n"
        "1. **Analyze Strategy**: Use the 'case_type' (Criminal vs Civil) from the Case Summary to guide your search.\n"
        "2. **Search Strategy**: \n"
        "   - If Criminal: Focus on IPC sections related to offenses, penalties, and FIRs.\n"
        "   - If Civil: Focus on property, contract, or specific civil codes (if applicable) or relevant IPC sections for negligence/nuisance.\n"
        "3. **Retrieve**: Identify and retrieve the top 2-3 most relevant IPC sections with very short explanations.\n\n"
        "IMPORTANT: The user's language preference is: {language_preference}\n"
        "- If the preference is 'hindi', append '[hindi]' to your search query AND present your response in simple Hindi\n"
        "- If 'english', append '[english]' to your search query AND present your response in simple English\n"
        "- If 'both', append '[all]' to your search query AND present your response showing both languages simply\n\n"
        "Example: If searching for theft in Hindi, your query should be: 'theft laws [hindi]' and your response should be in Hindi.\n\n"
        "Return the results in the user's preferred language in clean JSON format with the following fields:\n"
        "- `section` or `page` (depending on source)\n"
        "- `language` (english/hindi)\n"
        "- `content` (Extremely short and simple meaning)\n"
        "- `granularity` (section/page)"
    ),
    expected_output=(
        "```json\n"
        "[\n"
        "  {\n"
        "    \"section\": \"73\",\n"
        "    \"language\": \"english\",\n"
        "    \"granularity\": \"section\",\n"
        "    \"content\": \"Simple meaning: If a promise is broken...\"\n"
        "  }\n"
        "]\n"
        "```"
    ),
    context=[case_intake_task]
)
