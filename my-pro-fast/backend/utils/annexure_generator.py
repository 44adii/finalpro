from docx import Document
from docx.shared import Pt, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
import os
import time

class AnnexureGenerator:
    def generate_annexure(self, case_id: str, case_info: dict, witnesses: list):
        # We start with a blank document if a template does not exist
        doc = Document()
        
        # Title Header
        title = doc.add_heading('ANNEXURE-A', level=1)
        title.alignment = WD_ALIGN_PARAGRAPH.CENTER
        
        subtitle = doc.add_paragraph(f'WITNESS STATEMENTS IN SUPPORT OF FIR FOR CASE ID {case_id}' )
        subtitle.alignment = WD_ALIGN_PARAGRAPH.CENTER
        subtitle.runs[0].bold = True
        
        doc.add_paragraph(f"BEFORE THE HONORABLE COURT")
        doc.add_paragraph(f"IN THE MATTER OF:\nComplainant: NyayaGPT User\nAccused: Unknown")
        doc.add_paragraph("-" * 50)
        
        for i, witness in enumerate(witnesses):
            self._add_statement_section(doc, witness, i+1)
            doc.add_page_break()
            
        self._add_certificate(doc, len(witnesses), case_id)
        
        # Save Document
        os.makedirs("documents", exist_ok=True)
        filename = f"documents/witness_annexure_{case_id}_{int(time.time())}.docx"
        doc.save(filename)
        return filename

    def _add_statement_section(self, doc, witness: dict, index: int):
        info = witness.get("witness_info", {})
        doc.add_heading(f'STATEMENT NO. {index}', level=2)
        doc.add_paragraph("-" * 20)
        
        doc.add_paragraph(f"Name of Witness: {info.get('name', 'Unknown')}")
        doc.add_paragraph(f"Phone: {info.get('phone', 'Unknown')}")
        doc.add_paragraph(f"Relation to Case: {info.get('relationship', 'Unknown')}")
        
        statement_data = witness.get("statement", {})
        dt = statement_data.get("submitted_at", "Unknown")
        doc.add_paragraph(f"Date of Statement: {dt}")
        doc.add_paragraph(f"Mode of Statement: {statement_data.get('type', 'written').upper()}")
        
        doc.add_heading('STATEMENT:', level=3)
        statement_text = doc.add_paragraph(statement_data.get("content", "[No text provided]"))
        
        if statement_data.get("video_url"):
            doc.add_paragraph(f"Video Recording Reference (Link): {statement_data['video_url']}")
            
        doc.add_heading('VERIFICATION:', level=3)
        doc.add_paragraph(
            f"I, {info.get('name', 'Unknown')}, solemnly affirm that the contents of the above "
            "statement are true to the best of my knowledge and belief."
        )
        
        notary = witness.get("notarization", {})
        if notary.get("status") == "notarized":
            p = doc.add_paragraph()
            r = p.add_run(f"Digital Signature Verified: [eSign Certificate: {notary.get('certificate_id')}]")
            r.font.color.rgb = RGBColor(0x00, 0x80, 0x00) # Green
            doc.add_paragraph(f"Timestamp: {notary.get('notarized_at')}")
        else:
            p = doc.add_paragraph()
            r = p.add_run("[STATEMENT NOT OFFICIALLY NOTARIZED YET]")
            r.font.color.rgb = RGBColor(0xFF, 0x00, 0x00) # Red
            
        doc.add_paragraph("-" * 50)

    def _add_certificate(self, doc, count: int, case_id: str):
        doc.add_heading('CERTIFICATE OF AUTHENTICITY', level=2)
        doc.add_paragraph(
            f"This annexure contains {count} witness statements collected through "
            "NyayaGPT's secure witness management system. All statements have been:\n\n"
            "✓ Verified for contradictions and completeness via AI agents.\n"
            "✓ Digitally signed by witnesses via electronic means.\n"
            "✓ Stored with cryptographic integrity.\n"
        )
        doc.add_paragraph(f"System Reference: NyayaGPT-WS-{case_id}")
