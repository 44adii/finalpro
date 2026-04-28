from crewai import Task
from agents.advisory_agent import advisory_agent
from tasks.ipc_section_task import ipc_section_task

advisory_task = Task(
    description=(
        "Analyze the user's legal issue listed freely below:\n"
        "{user_input}\n\n"
        "Your MUST provide a professional, structured legal consultation.\n\n"
        "IMPORTANT: You MUST incorporate the specific IPC sections found by the IPC Section Expert into your JSON response.\n\n"
        "RULES:\n"
        "- Connect all advice to Indian Law.\n"
        "- The output MUST be strictly valid JSON according to the schema below.\n"
        "- DO NOT wrap the output in markdown code blocks like ```json or ```.\n"
        "- The response must start IMMEDIATELY with { and end IMMEDIATELY with }.\n"
        "- DO NOT write any explanations or conversational text outside the JSON.\n\n"
        "JSON STRUCTURE:\n"
        "{{\n"
        "  \"severity\": \"HIGH, MEDIUM, or LOW\",\n"
        "  \"case_type\": \"Criminal, Civil, Corporate, or Consumer\",\n"
        "  \"recommended_action\": \"Short action tag like FIR, Notice, Consultation\",\n"
        "  \"legal_strategy\": \"Explain why this case qualifies as a legal offence and what the core legal issue is.\",\n"
        "  \"immediate_steps\": [\"Step 1\", \"Step 2\", \"Step 3\"],\n"
        "  \"evidence_checklist\": [\"Item 1\", \"Item 2\"],\n"
        "  \"ipc_sections\": [\n"
        "    {{\"section\": \"Number\", \"description\": \"Short meaning\"}}\n"
        "  ],\n"
        "  \"police_procedure\": \"Explain what happens after FIR is filed, or initial authority process.\",\n"
        "  \"escalation_options\": \"Explain what user can do if police refuse to register FIR or next legal steps if ignored.\",\n"
        "  \"legal_explanation\": \"Explain the legal reasoning in simple language.\",\n"
        "  \"pro_tip\": \"Practical expert advice for the user.\"\n"
        "}}\n"
    ),
    expected_output=(
        "A strictly valid JSON block containing an advanced, multi-field legal analysis, starting with { and ending with }, with NO markdown formatting."
    ),
    agent=advisory_agent,
    context=[ipc_section_task]
)
