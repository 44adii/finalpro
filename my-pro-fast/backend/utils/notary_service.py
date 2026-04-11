import uuid
from datetime import datetime
import hashlib

class NotaryService:
    async def initiate_esign(self, witness_id: str):
        """Simulate sending witness to Aadhaar e-Sign flow"""
        return {
            "status": "pending_aadhaar_bridge",
            "transaction_id": str(uuid.uuid4()),
            "redirect_url": f"https://mock-digilocker-bridge.gov.in/esign?ref={witness_id}"
        }
    
    async def apply_timestamp(self, document_text: str):
        """Apply a simulated RFC 3161 timestamp hash"""
        doc_hash = hashlib.sha256(document_text.encode()).hexdigest()
        return doc_hash
    
    async def generate_certificate(self, witness_name: str, document_text: str):
        """Generate a simulated Certificate of Notarization"""
        doc_hash = await self.apply_timestamp(document_text)
        
        # In reality, Aadhaar Hash comes from the UIDAI response logic.
        mock_aadhaar_hash = hashlib.sha256(f"AADHAAR_{witness_name}".encode()).hexdigest()
        
        cert_num = f"NOT/2026/MOCK-{uuid.uuid4().hex[:8].upper()}"
        
        return {
            "certificate_number": cert_num,
            "notarized_at": datetime.now().isoformat(),
            "witness_aadhaar_hash": mock_aadhaar_hash,
            "document_hash": doc_hash,
            "authority": "NyayaGPT Mock E-Stamp Authority"
        }
