import React, { useState, useEffect } from 'react';
import { UserPlus, Clock, AlertCircle, FileText, CheckCircle, Shield, Link as LinkIcon, RefreshCw } from 'lucide-react';

export default function WitnessManagement({ caseId }) {
    const [witnesses, setWitnesses] = useState([]);
    const [loading, setLoading] = useState(false);
    const [adding, setAdding] = useState(false);
    
    // Add Witness Form
    const [name, setName] = useState("");
    const [phone, setPhone] = useState("");
    const [rel, setRel] = useState("eyewitness");

    const fetchWitnesses = async () => {
        setLoading(true);
        try {
            const res = await fetch(`http://localhost:8001/api/witness/status/${caseId}`);
            if (res.ok) {
                const data = await res.json();
                setWitnesses(data.witnesses);
            }
        } catch (e) {
            console.error(e);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchWitnesses();
    }, [caseId]);

    const handleAddWitness = async () => {
        if (!name || !phone) return alert("Fill required fields");
        try {
            const res = await fetch(`http://localhost:8001/api/witness/add`, {
                method: "POST",
                headers: {"Content-Type": "application/json"},
                body: JSON.stringify({
                    case_id: caseId,
                    witness_name: name,
                    phone_number: phone,
                    relationship: rel,
                    language_preference: "en"
                })
            });
            if (res.ok) {
                setAdding(false);
                setName(""); setPhone("");
                fetchWitnesses();
            }
        } catch (e) {
            alert(e.message);
        }
    };

    const handleRemind = async (wId) => {
        await fetch(`http://localhost:8001/api/witness/send-reminder/${wId}`, { method: "POST" });
        alert("Reminder sent via SMS!");
    };
    
    const handleVerifyAI = async (wId) => {
        alert("Sending to CrewAI Agent for Admissibility Verification...");
        try {
            await fetch(`http://localhost:8001/api/witness/verify-statement/${wId}`, { method: "POST" });
            fetchWitnesses();
        } catch (e) {
            console.error(e);
        }
    };

    const handleNotarize = async (wId) => {
        alert("Initiating Mock DigiLocker e-Sign process...");
        try {
            await fetch(`http://localhost:8001/api/witness/request-notarization/${wId}`, { method: "POST" });
            fetchWitnesses();
        } catch (e) {
            console.error(e);
        }
    };

    const generateAnnexure = async () => {
        try {
            const res = await fetch(`http://localhost:8001/api/witness/generate-annexure/${caseId}`, { method: "POST" });
            if (res.ok) {
                const data = await res.json();
                window.open(data.document_url, "_blank");
            } else {
                const err = await res.json();
                alert(err.detail || "Generation failed.");
            }
        } catch (e) {
            console.error(e);
        }
    };

    return (
        <div className="bg-gray-800 rounded-2xl border border-gray-700 shadow-xl overflow-hidden mt-8">
            <div className="bg-gray-900 border-b border-gray-700 px-6 py-4 flex justify-between items-center">
                <h3 className="text-xl font-bold flex items-center gap-2 text-white">
                    <Shield className="text-indigo-400 w-5 h-5"/> Witness Management System
                </h3>
                <button onClick={fetchWitnesses} className="text-gray-400 hover:text-white transition">
                    <RefreshCw className={`w-4 h-4 ${loading && "animate-spin"}`} />
                </button>
            </div>
            
            <div className="p-6">
                <div className="flex justify-between items-center mb-6">
                    <p className="text-gray-400 text-sm">Securely collect and verify witness statements before court submission.</p>
                    <button 
                        onClick={() => setAdding(!adding)}
                        className="bg-indigo-600 hover:bg-indigo-500 text-white px-4 py-2 rounded-lg text-sm font-bold flex items-center gap-2 shadow-sm shadow-indigo-500/20 transition"
                    >
                        <UserPlus className="w-4 h-4"/> Add Witness
                    </button>
                </div>

                {adding && (
                    <div className="bg-gray-900/50 p-4 rounded-xl border border-gray-700 mb-6 flex flex-wrap gap-4 items-end animate-in fade-in slide-in-from-top-2">
                        <div className="flex-1 min-w-[200px]">
                            <label className="text-xs text-gray-500 font-bold uppercase block mb-1">Full Name</label>
                            <input value={name} onChange={e=>setName(e.target.value)} type="text" className="w-full bg-gray-800 border border-gray-600 rounded-lg p-2 text-white" placeholder="Rahul Kumar" />
                        </div>
                        <div className="flex-1 min-w-[200px]">
                            <label className="text-xs text-gray-500 font-bold uppercase block mb-1">WhatsApp / Phone</label>
                            <input value={phone} onChange={e=>setPhone(e.target.value)} type="tel" className="w-full bg-gray-800 border border-gray-600 rounded-lg p-2 text-white" placeholder="+91 9999999999" />
                        </div>
                        <div className="flex-1 min-w-[200px]">
                            <label className="text-xs text-gray-500 font-bold uppercase block mb-1">Relationship</label>
                            <select value={rel} onChange={e=>setRel(e.target.value)} className="w-full bg-gray-800 border border-gray-600 rounded-lg p-2 text-white outline-none">
                                <option value="eyewitness">Eyewitness</option>
                                <option value="character">Character Witness</option>
                                <option value="expert">Expert Witness</option>
                            </select>
                        </div>
                        <button onClick={handleAddWitness} className="bg-green-600 hover:bg-green-500 text-white px-6 py-2 h-[42px] rounded-lg font-bold transition">Send Secure Link</button>
                    </div>
                )}

                <div className="space-y-4">
                    {witnesses.length === 0 && !loading && (
                        <div className="text-center py-8 text-gray-500">No witnesses added to this case yet.</div>
                    )}
                    
                    {witnesses.map(w => (
                        <div key={w._id} className="bg-gray-900 border border-gray-700 rounded-xl p-4 flex flex-col md:flex-row justify-between md:items-center gap-4 transition hover:border-gray-600">
                            <div>
                                <div className="flex items-center gap-2 mb-1">
                                    <h4 className="font-bold text-gray-100">{w.witness_info.name}</h4>
                                    <span className="bg-gray-800 text-gray-400 text-[10px] px-2 py-0.5 rounded-full uppercase tracking-wider">{w.witness_info.relationship}</span>
                                </div>
                                <div className="text-sm text-gray-500 flex items-center gap-4">
                                    <span>{w.witness_info.phone}</span>
                                </div>
                            </div>

                            <div className="flex items-center gap-4 flex-wrap">
                                {w.status === 'link_sent' && (
                                    <>
                                        <span className="text-amber-500 text-sm flex items-center gap-1 font-medium"><Clock className="w-4 h-4"/> Pending</span>
                                        <button onClick={() => handleRemind(w.id)} className="text-xs bg-gray-800 hover:bg-gray-700 text-gray-300 border border-gray-600 px-3 py-1.5 rounded-lg">Resend Link</button>
                                        <a href={`http://localhost:5173/witness/${w.secure_token}`} target="_blank" className="text-xs flex items-center gap-1 text-indigo-400 hover:underline"><LinkIcon className="w-3 h-3"/> Test URL</a>
                                    </>
                                )}

                                {w.status === 'submitted' && (
                                    <>
                                        <span className="text-blue-400 text-sm flex items-center gap-1 font-medium"><FileText className="w-4 h-4"/> Submitted</span>
                                        <button onClick={() => handleVerifyAI(w.id)} className="text-xs bg-indigo-600 hover:bg-indigo-500 text-white px-3 py-1.5 rounded-lg shadow-md">Verify via AI Agent</button>
                                    </>
                                )}

                                {w.status === 'needs_clarification' && (
                                    <>
                                        <span className="text-red-400 text-sm flex items-center gap-1 font-medium"><AlertCircle className="w-4 h-4"/> Issues Found</span>
                                        <button className="text-xs bg-red-900/40 border border-red-500/50 hover:bg-red-900/60 text-red-200 px-3 py-1.5 rounded-lg">View Contradictions</button>
                                        <button onClick={() => handleVerifyAI(w.id)} className="text-xs bg-gray-800 hover:bg-gray-700 text-gray-300 border border-gray-600 px-3 py-1.5 rounded-lg">Re-Verify</button>
                                    </>
                                )}

                                {(w.status === 'verified' || w.status === 'notarized') && (
                                    <>
                                        <span className="text-green-400 text-sm flex items-center gap-1 font-medium"><CheckCircle className="w-4 h-4"/> Verified</span>
                                        {w.status === 'verified' ? (
                                            <button onClick={() => handleNotarize(w.id)} className="text-xs bg-green-600 hover:bg-green-500 text-white px-3 py-1.5 rounded-lg shadow-md">Request eSign Notarization</button>
                                        ) : (
                                            <div className="bg-green-900/20 border border-green-500/30 text-green-300 text-xs px-3 py-1.5 rounded-lg cursor-default">
                                                ✓ eSigned: {w.notarization?.certificate_number.split("-")[1]}
                                            </div>
                                        )}
                                    </>
                                )}
                            </div>
                        </div>
                    ))}
                </div>

                {witnesses.filter(w => w.status === 'notarized').length > 0 && witnesses.filter(w => w.status !== 'notarized').length === 0 && (
                    <div className="mt-8 pt-6 border-t border-gray-700 text-center">
                        <button onClick={generateAnnexure} className="bg-gradient-to-r from-blue-600 to-indigo-600 hover:scale-105 transition-all text-white font-bold py-3 px-8 rounded-xl shadow-lg shadow-indigo-500/20 text-sm md:text-base">
                            📄 Generate Court-Ready Annexure Doc
                        </button>
                    </div>
                )}
            </div>
        </div>
    );
}
