"""
Run this script ONCE to regenerate the structured FIR template with {{placeholders}}.
Each line is a separate paragraph to ensure clean placeholder replacement.
"""
from docx import Document
from docx.shared import Pt
from docx.enum.text import WD_ALIGN_PARAGRAPH
import os

doc = Document()

def bold_para(doc, text, center=False):
    p = doc.add_paragraph()
    if center:
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    run = p.add_run(text)
    run.bold = True
    run.font.size = Pt(14 if center else 11)
    return p

def field_para(doc, label, placeholder):
    p = doc.add_paragraph()
    run = p.add_run(f"{label}: ")
    run.bold = True
    p.add_run(placeholder)
    return p

def plain(doc, text):
    doc.add_paragraph(text)

# Header
bold_para(doc, "FIRST INFORMATION REPORT (FIR)", center=True)
bold_para(doc, "Under Section 154 Cr.P.C.", center=True)
plain(doc, "")

# Addressee
plain(doc, "To,")
plain(doc, "The Station House Officer,")
field_para(doc, "Police Station", "{{police_station}}")
plain(doc, "")

# Subject
p = doc.add_paragraph()
p.add_run("Subject: ").bold = True
p.add_run("Complaint regarding {{crime_type}} under Sections {{ipc_sections}} IPC")
plain(doc, "")

# Salutation
plain(doc, "Sir/Madam,")
plain(doc, "I beg to draw your kind attention to the following facts:")
plain(doc, "")

# Complainant
field_para(doc, "Name of Complainant", "{{complainant_name}}")
field_para(doc, "Address", "{{address}}")
plain(doc, "")

# Incident Details header
bold_para(doc, "Details of the Incident:")
field_para(doc, "Date", "{{incident_date}}")
field_para(doc, "Time", "{{incident_time}}")
field_para(doc, "Location", "{{incident_location}}")
plain(doc, "")

plain(doc, "Description:")
plain(doc, "{{incident_description}}")
plain(doc, "")

# IPC
p = doc.add_paragraph()
p.add_run("Applicable IPC Sections: ").bold = True
p.add_run("{{ipc_sections}}")
plain(doc, "")

# Prayer
plain(doc, "In view of the above, I respectfully request you to register an FIR and take appropriate legal action against the accused under the relevant provisions of the Indian Penal Code and other applicable laws.")
plain(doc, "")
plain(doc, "Thanking you.")
plain(doc, "")
plain(doc, "Yours faithfully,")
plain(doc, "{{complainant_name}}")

# Save
output_dir = os.path.join(os.path.dirname(__file__), "templates")
os.makedirs(output_dir, exist_ok=True)
output_path = os.path.join(output_dir, "fir_template.docx")
doc.save(output_path)
print(f"✅ Template saved to: {output_path}")
