"""
Template filler utility for generating FIR documents from structured JSON data.
Handles split-run paragraphs in DOCX files.
"""

import os
from docx import Document


def _rebuild_paragraph(paragraph, replacements: dict):
    """
    Join all runs into one text, do replacements, then write back.
    This handles cases where DOCX splits a word across multiple runs.
    """
    if not paragraph.runs:
        return

    # concatenate all run text
    full_text = "".join(run.text for run in paragraph.runs)

    replaced = full_text
    for key, value in replacements.items():
        replaced = replaced.replace(f"{{{{{key}}}}}", str(value))

    if replaced == full_text:
        return  # Nothing changed, skip

    # Write entire replaced string into first run, blank the rest
    paragraph.runs[0].text = replaced
    for run in paragraph.runs[1:]:
        run.text = ""


def _replace_in_doc(doc, replacements: dict):
    """Walk all paragraphs and table cells and apply replacements."""
    for paragraph in doc.paragraphs:
        _rebuild_paragraph(paragraph, replacements)

    for table in doc.tables:
        for row in table.rows:
            for cell in row.cells:
                for paragraph in cell.paragraphs:
                    _rebuild_paragraph(paragraph, replacements)


def fill_fir_template(data: dict, output_filename: str) -> str:
    """
    Fill the FIR template with data and save to backend/documents/.

    Args:
        data: dict with keys matching template placeholders
        output_filename: name of the output file (without extension)

    Returns:
        Absolute path to the generated .docx file
    """
    template_path = os.path.join(os.path.dirname(__file__), "templates", "fir_template.docx")
    documents_dir = os.path.join(os.path.dirname(__file__), "documents")
    os.makedirs(documents_dir, exist_ok=True)

    if not os.path.exists(template_path):
        raise FileNotFoundError(f"FIR template not found at: {template_path}")

    doc = Document(template_path)

    # Normalize ipc_sections to a string
    ipc_sections = data.get("ipc_sections", [])
    if isinstance(ipc_sections, list):
        ipc_str = ", ".join(
            ipc.get("section", str(ipc)) if isinstance(ipc, dict) else str(ipc)
            for ipc in ipc_sections
        )
    else:
        ipc_str = str(ipc_sections)

    replacements = {
        "complainant_name":     data.get("complainant_name", "[Your Name]"),
        "address":              data.get("address", "[Your Address]"),
        "incident_date":        data.get("incident_date", "[Date]"),
        "incident_time":        data.get("incident_time", "[Time]"),
        "incident_location":    data.get("incident_location", "[Location]"),
        "incident_description": data.get("incident_description", "[Description of what happened]"),
        "complaint_summary":    data.get("complaint_summary", "[Summary of the legal complaint]"),
        "crime_type":           data.get("crime_type", "the incident"),
        "ipc_sections":         ipc_str or "[Applicable Sections]",
        "police_station":       data.get("police_station", "[Police Station Name]"),
    }

    _replace_in_doc(doc, replacements)

    output_path = os.path.join(documents_dir, f"{output_filename}.docx")
    doc.save(output_path)
    return output_path


def docx_to_text(docx_path: str) -> str:
    """Extract plain text from a DOCX file for frontend display."""
    doc = Document(docx_path)
    lines = []
    for p in doc.paragraphs:
        lines.append(p.text)
    return "\n".join(lines)
