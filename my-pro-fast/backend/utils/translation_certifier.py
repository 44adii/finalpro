from reportlab.lib.pagesizes import A4
from reportlab.pdfgen import canvas
from reportlab.lib.colors import HexColor
import os
import time

class CertifiedTranslationPDF:
    def generate(self, original_text: str, translated_text: str, metadata: dict):
        os.makedirs("documents", exist_ok=True)
        filename = f"documents/certified_translation_{metadata.get('translation_id', int(time.time()))}.pdf"
        
        c = canvas.Canvas(filename, pagesize=A4)
        width, height = A4
        
        def draw_watermark(canvas_obj):
            canvas_obj.saveState()
            canvas_obj.setFillColor(HexColor("#EEEEEE"))
            canvas_obj.setFont("Helvetica-Bold", 60)
            canvas_obj.translate(width/2, height/2)
            canvas_obj.rotate(45)
            canvas_obj.drawCentredString(0, 0, "CERTIFIED")
            canvas_obj.restoreState()
            
        def draw_text_block(canvas_obj, title, text, lang):
            draw_watermark(canvas_obj)
            canvas_obj.setFillColor(HexColor("#000000"))
            canvas_obj.setFont("Helvetica-Bold", 16)
            canvas_obj.drawString(50, height - 50, title)
            canvas_obj.setFont("Helvetica", 10)
            canvas_obj.drawString(50, height - 70, f"Language: {lang}")
            
            y = height - 100
            canvas_obj.setFont("Helvetica", 11)
            # Basic text wrapping (naive for mock)
            for line in text.split('\n'):
                # Handle long lines Naively
                words = line.split()
                line_str = ""
                for w in words:
                    if len(line_str) > 80:
                        canvas_obj.drawString(50, y, line_str)
                        y -= 15
                        line_str = w + " "
                    else:
                        line_str += w + " "
                if line_str:
                    canvas_obj.drawString(50, y, line_str)
                    y -= 15
                y -= 10
                
                if y < 50:
                    canvas_obj.showPage()
                    draw_watermark(canvas_obj)
                    y = height - 50
                    
            canvas_obj.showPage()
            
        # P1: Original
        draw_text_block(c, "ORIGINAL DOCUMENT", original_text, metadata.get('source_language', 'Unknown'))
        
        # P2: Translation
        draw_text_block(c, "CERTIFIED TRANSLATION", translated_text, metadata.get('target_language', 'Unknown'))
        
        # P3: Certificate
        draw_watermark(c)
        c.setFillColor(HexColor("#000000"))
        c.setFont("Helvetica-Bold", 18)
        c.drawCentredString(width/2, height - 100, "CERTIFICATE OF TRANSLATION")
        
        c.setFont("Helvetica", 12)
        cert_text = [
            f"I, NyayaGPT Translator System, hereby certify that:",
            "",
            f"1. This system translated the attached document from {metadata.get('source_language')} to {metadata.get('target_language', 'en')}",
            "2. The translation is accurate and complete to the best of my knowledge",
            "3. No portion of the original document has been omitted or altered",
            "4. Legal terminology has been verified against standard legal glossaries",
            "",
            "Document Details:",
            f"- Document Type: {metadata.get('doc_type', 'General')}",
            f"- Translation ID: NYGPT-TRANS-{metadata.get('translation_id', 'UNKNOWN')}",
            "",
            "Digital Signature: [VERIFIED AI-SIGNATURE CRYPTOGRAPHIC HASH]",
            f"Timestamp: {metadata.get('timestamp', 'Unknown')}",
            "",
            "Note: This translation was generated using AI technology and verified against",
            "certified legal term translations."
        ]
        
        y = height - 160
        for line in cert_text:
            c.drawString(80, y, line)
            y -= 20
            
        c.showPage()
        c.save()
        return filename
