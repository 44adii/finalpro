import React, { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { ArrowLeft, ShieldCheck, Gavel, List, FileCheck, Book, Info, Lightbulb, AlertTriangle } from "lucide-react";
import ReactMarkdown from 'react-markdown';
import FindPoliceStation from "./components/FindPoliceStation";
import WitnessManagement from './components/WitnessManagement';

const LoadingSpinner = ({ text }) => (
    <div className="flex flex-col items-center justify-center space-y-4 py-12 animate-in fade-in zoom-in duration-300">
        <div className="relative h-16 w-16">
            <div className="absolute inset-0 rounded-full border-4 border-gray-700"></div>
            <div className="absolute inset-0 rounded-full border-4 border-t-indigo-500 animate-spin"></div>
        </div>
        <p className="text-gray-400 animate-pulse font-medium">{text}</p>
    </div>
);

export default function CaseDetails() {
    const { caseId } = useParams();
    const navigate = useNavigate();
    
    const [caseData, setCaseData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [drafting, setDrafting] = useState(false);
    const [existingDraft, setExistingDraft] = useState(null);
    const [error, setError] = useState("");
    
    const token = localStorage.getItem('token');

    useEffect(() => {
        if (!token) {
            navigate("/");
            return;
        }

        const fetchCaseAndDocument = async () => {
            try {
                // 1. Fetch Case Details
                const caseRes = await fetch(`http://localhost:8001/cases/${caseId}`, {
                    headers: { "Authorization": `Bearer ${token}` }
                });
                
                if (!caseRes.ok) {
                    if (caseRes.status === 404) throw new Error("Case not found");
                    if (caseRes.status === 403) throw new Error("Unauthorized access to this case");
                    throw new Error("Failed to load case details");
                }
                
                const cData = await caseRes.json();
                setCaseData(cData);

                // 2. Check for Existing Document
                const docRes = await fetch(`http://localhost:8001/cases/${caseId}/document`, {
                    headers: { "Authorization": `Bearer ${token}` }
                });
                if (docRes.ok) {
                    const dData = await docRes.json();
                    if (dData.exists) {
                        setExistingDraft(dData);
                    }
                }

            } catch (err) {
                setError(err.message);
            } finally {
                setLoading(false);
            }
        };
        
        fetchCaseAndDocument();
    }, [caseId, token, navigate]);

    if (loading) {
        return (
            <div className="min-h-screen bg-[#0f172a] text-gray-100 flex items-center justify-center">
                <LoadingSpinner text="Retrieving case details..." />
            </div>
        );
    }

    if (error) {
        return (
            <div className="min-h-screen bg-[#0f172a] text-gray-100 flex flex-col items-center justify-center">
                <div className="bg-red-900/20 border border-red-500/50 text-red-200 p-6 rounded-xl flex flex-col items-center gap-4 max-w-md text-center">
                    <AlertTriangle className="w-12 h-12 text-red-500" />
                    <div>
                        <h2 className="text-xl font-bold mb-2">Error Loading Case</h2>
                        <p>{error}</p>
                    </div>
                    <button 
                        onClick={() => navigate("/dashboard")}
                        className="mt-4 px-6 py-2 bg-gray-800 hover:bg-gray-700 rounded-lg transition-colors border border-gray-600"
                    >
                        Back to Dashboard
                    </button>
                </div>
            </div>
        );
    }

    if (!caseData) return null;

    // Helper formatter for IPC strings that might be dicts in older cases
    const formatIpc = (ipc) => {
        if (typeof ipc === 'string') return ipc;
        if (typeof ipc === 'object' && ipc.section) return `${ipc.section} - ${ipc.description || ''}`;
        return '';
    };
    const handleDownload = async (docId) => {
        try {
            const res = await fetch(`http://localhost:8001/documents/${docId}/download`, {
                headers: { "Authorization": `Bearer ${token}` }
            });
            if (!res.ok) throw new Error("Download failed");
            
            const blob = await res.blob();
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement("a");
            a.href = url;
            a.download = `legal_draft_${caseId.substring(0, 5)}.docx`;
            document.body.appendChild(a);
            a.click();
            a.remove();
        } catch (err) {
            alert(err.message);
        }
    };

    const handleGenerateDraft = async () => {
        setDrafting(true);
        try {
            const res = await fetch("http://localhost:8001/draft", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "Authorization": `Bearer ${token}`
                },
                body: JSON.stringify({
                    case_id: caseId,
                    case_summary: caseData.user_query,
                    advisory_analysis: JSON.stringify(caseData),
                    language_preference: "English"
                }),
            });

            if (res.status === 401) {
                setError("Session expired. Please login again.");
                localStorage.removeItem("token");
                setTimeout(() => navigate("/"), 2000);
                return;
            }

            if (!res.ok) throw new Error("Drafting failed");

            const data = await res.json();
            // Refresh to show the new draft
            const docCheck = await fetch(`http://localhost:8001/cases/${caseId}/document`, {
                headers: { "Authorization": `Bearer ${token}` }
            });
            if (docCheck.ok) {
                const dData = await docCheck.json();
                if (dData.exists) setExistingDraft(dData);
            }
        } catch (err) {
            alert("Drafting failed: " + err.message);
        } finally {
            setDrafting(false);
        }
    };

    return (
        <div className="min-h-screen bg-[#0f172a] text-gray-100 flex flex-col font-sans selection:bg-indigo-500/30">
            {/* Navbar */}
            <nav className="border-b border-gray-800 bg-gray-900/60 backdrop-blur-md px-6 py-4 flex items-center sticky top-0 z-50">
                <button 
                    onClick={() => navigate("/dashboard")}
                    className="flex items-center gap-2 text-gray-400 hover:text-white transition mr-auto"
                >
                    <ArrowLeft className="w-5 h-5" /> Back to Dashboard
                </button>
                <div className="flex items-center gap-2 absolute left-1/2 -translate-x-1/2">
                    <div className="h-8 w-8 bg-indigo-600 rounded-lg flex items-center justify-center shadow-lg shadow-indigo-500/20">
                        <Gavel className="text-white w-5 h-5" />
                    </div>
                    <h1 className="text-xl font-bold bg-gradient-to-r from-indigo-400 to-cyan-400 bg-clip-text text-transparent hidden sm:block">NyayaGPT</h1>
                </div>
            </nav>

            <main className="flex-grow flex flex-col items-center p-4 md:p-8 relative">
                <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-indigo-500/10 rounded-full blur-[100px] -z-10 pointer-events-none"></div>

                <div className="w-full max-w-4xl animate-in fade-in slide-in-from-bottom-5 duration-500">
                    <div className="mb-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
                        <div>
                            <h2 className="text-2xl font-bold text-white mb-2 line-clamp-2">"{caseData.user_query}"</h2>
                            <span className="text-gray-500 text-sm">
                                Analyzed on {new Date(caseData.created_at * 1000).toLocaleString()}
                            </span>
                        </div>
                        
                        <div className="flex items-center gap-3">
                            {existingDraft ? (
                                <>
                                    <div className="flex items-center gap-2 bg-green-500/10 border border-green-500/20 px-3 py-1.5 rounded-lg mr-2">
                                        <FileCheck className="w-4 h-4 text-green-400" />
                                        <span className="text-xs font-bold text-green-300 uppercase">Draft Ready</span>
                                    </div>
                                    <button
                                        onClick={() => handleDownload(existingDraft.document_id)}
                                        className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-500 text-white px-4 py-2 rounded-xl transition shadow-lg shadow-indigo-500/20 text-sm font-bold"
                                    >
                                        <FileCheck className="w-4 h-4" /> Download Draft
                                    </button>
                                </>
                            ) : (
                                <button
                                    onClick={handleGenerateDraft}
                                    disabled={drafting}
                                    className="flex items-center gap-2 bg-gray-800 hover:bg-gray-700 text-white px-5 py-2.5 rounded-xl transition border border-gray-600 shadow-xl disabled:opacity-50"
                                >
                                    {drafting ? (
                                        <div className="flex items-center gap-2">
                                            <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                                            <span>Drafting...</span>
                                        </div>
                                    ) : (
                                        <>
                                            <FileCheck className="w-5 h-5 text-indigo-400" /> Generate Document
                                        </>
                                    )}
                                </button>
                            )}
                        </div>
                    </div>

                    <div className="bg-gray-800 rounded-2xl p-8 border border-gray-700 shadow-2xl flex flex-col mb-8">
                        <h3 className="text-xl md:text-2xl font-bold text-white mb-6 flex items-center gap-2 border-b border-gray-700 pb-4">
                            <ShieldCheck className="w-6 h-6 text-indigo-400" /> Legal Strategy Summary
                        </h3>

                        <div className="space-y-6">
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                <div className="bg-red-500/10 border border-red-500/30 p-4 rounded-xl flex flex-col items-center justify-center text-center">
                                    <span className="text-red-400 text-xs uppercase tracking-widest font-bold mb-1">Severity</span>
                                    <span className="text-red-100 font-extrabold text-lg">{caseData.severity || 'Unknown'}</span>
                                </div>
                                <div className="bg-blue-500/10 border border-blue-500/30 p-4 rounded-xl flex flex-col items-center justify-center text-center">
                                    <span className="text-blue-400 text-xs uppercase tracking-widest font-bold mb-1">Type</span>
                                    <span className="text-blue-100 font-extrabold text-lg">{caseData.case_type || 'Unknown'}</span>
                                </div>
                                <div className="bg-green-500/10 border border-green-500/30 p-4 rounded-xl flex flex-col items-center justify-center text-center">
                                    <span className="text-green-400 text-xs uppercase tracking-widest font-bold mb-1">Action</span>
                                    <span className="text-green-100 font-extrabold text-lg">{caseData.recommended_action || 'None'}</span>
                                </div>
                            </div>

                            {caseData.immediate_steps && caseData.immediate_steps.length > 0 && (
                                <div className="mt-6">
                                    <h4 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
                                        <List className="w-5 h-5 text-indigo-400" /> Recommended Steps
                                    </h4>
                                    <ul className="space-y-3">
                                        {caseData.immediate_steps.map((step, idx) => (
                                            <li key={idx} className="flex items-start gap-3 bg-gray-900/50 p-4 rounded-lg border border-gray-700/50">
                                                <div className="bg-indigo-600 text-white rounded-full w-6 h-6 flex items-center justify-center font-bold text-sm shrink-0 mt-0.5">
                                                    {idx + 1}
                                                </div>
                                                <span className="text-gray-200">{step}</span>
                                            </li>
                                        ))}
                                    </ul>
                                </div>
                            )}

                            {caseData.evidence_checklist && caseData.evidence_checklist.length > 0 && (
                                <div className="mt-6">
                                    <h4 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
                                        <FileCheck className="w-5 h-5 text-indigo-400" /> Evidence Checklist
                                    </h4>
                                    <ul className="space-y-2 list-disc list-inside text-gray-200 bg-gray-900/50 p-4 rounded-lg border border-gray-700/50">
                                        {caseData.evidence_checklist.map((item, idx) => (
                                            <li key={idx}>{item}</li>
                                        ))}
                                    </ul>
                                </div>
                            )}

                            {caseData.ipc_sections && caseData.ipc_sections.length > 0 && (
                                <div className="mt-4">
                                    <h4 className="text-lg font-bold text-white mb-3 flex items-center gap-2">
                                        <Book className="w-5 h-5 text-indigo-400" /> Applicable IPC Sections
                                    </h4>
                                    <div className="flex flex-col gap-2">
                                        {caseData.ipc_sections.map((ipc, idx) => {
                                            const formatted = formatIpc(ipc);
                                            return formatted ? (
                                                <div key={idx} className="bg-indigo-500/10 border border-indigo-500/20 px-4 py-3 rounded-lg text-sm text-indigo-100">
                                                    {formatted}
                                                </div>
                                            ) : null;
                                        })}
                                    </div>
                                </div>
                            )}

                            <div className="space-y-4 mt-6">
                                {caseData.legal_explanation && (
                                    <div className="bg-gray-900 border border-gray-700 p-5 rounded-xl">
                                        <h4 className="font-bold text-cyan-400 mb-2 flex items-center gap-2">
                                            <Info className="w-5 h-5" /> Explanation
                                        </h4>
                                        <p className="text-gray-300 leading-relaxed text-sm md:text-base">
                                            {caseData.legal_explanation}
                                        </p>
                                    </div>
                                )}

                                {caseData.pro_tip && (
                                    <div className="bg-amber-500/10 border border-amber-500/30 p-5 rounded-xl">
                                        <h4 className="font-bold text-amber-500 mb-2 flex items-center gap-2">
                                            <Lightbulb className="w-5 h-5" /> Pro Tip / Advice
                                        </h4>
                                        <p className="text-gray-200 font-medium leading-relaxed text-sm md:text-base">
                                            {caseData.pro_tip}
                                        </p>
                                    </div>
                                )}
                            </div>
                            
                            {(caseData.police_procedure || caseData.escalation_options || caseData.legal_strategy) && (
                                <div className="space-y-4 pt-4 border-t border-gray-700 border-dashed">
                                    {caseData.legal_strategy && (
                                        <div className="bg-gray-900/50 border border-gray-700 p-4 rounded-xl text-sm">
                                            <span className="font-bold text-white block mb-1">Legal Strategy:</span>
                                            <span className="text-gray-400">{caseData.legal_strategy}</span>
                                        </div>
                                    )}
                                    {caseData.police_procedure && (
                                        <div className="bg-gray-900/50 border border-gray-700 p-4 rounded-xl text-sm">
                                            <span className="font-bold text-white block mb-1">Police Procedure:</span>
                                            <span className="text-gray-400">{caseData.police_procedure}</span>
                                        </div>
                                    )}
                                    {caseData.escalation_options && (
                                        <div className="bg-gray-900/50 border border-gray-700 p-4 rounded-xl text-sm">
                                            <span className="font-bold text-white block mb-1">Escalation Options:</span>
                                            <span className="text-gray-400">{caseData.escalation_options}</span>
                                        </div>
                                    )}
                                </div>
                            )}

                        </div>
                    </div>
                </div>
            </main>

            {/* ── Find Nearest Police Station ── shown once draft is ready ── */}
            {existingDraft && (
                <section className="flex justify-center px-4 pb-12">
                    <div className="w-full max-w-4xl bg-gray-800/60 border border-gray-700 rounded-2xl p-6 shadow-xl">
                        <FindPoliceStation />
                    </div>
                </section>
            )}

            {/* ── Witness Management ── shown always if it's a case ── */}
            <section className="flex justify-center px-4 pb-12">
                <div className="w-full max-w-4xl bg-gray-800/60 border border-gray-700 rounded-2xl shadow-xl p-4">
                    <WitnessManagement caseId={caseId} />
                </div>
            </section>
        </div>
    );
}
