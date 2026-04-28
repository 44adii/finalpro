import React, { useState, useRef, useEffect } from "react";
import { jsPDF } from "jspdf";
import { LogOut, Mic, Send, FileText, StopCircle, RefreshCw, AlertTriangle, ShieldCheck, Gavel, FileCheck, List, Book, ChevronUp, ChevronDown, Info, Lightbulb, User, Clock, FileKey, Database, Globe } from "lucide-react";
import { useNavigate } from "react-router-dom";
import ReactMarkdown from 'react-markdown';
import FindPoliceStation from './components/FindPoliceStation';
import DocumentTranslator from './components/DocumentTranslator';
import VoiceTranslationWidget from './components/VoiceTranslationWidget';

const parseAdvisory = (text) => {
    if (!text) return null;

    try {
        const data = typeof text === "string" ? JSON.parse(text) : text;
        
        return {
            severity: data.severity || "Unknown",
            type: data.case_type || "Unknown",
            action: data.recommended_action || "None",
            steps: data.immediate_steps || [],
            evidence: data.evidence_checklist || [],
            ipc: data.ipc_sections ? data.ipc_sections.map(i => typeof i === 'string' ? i : `${i.section || ''} - ${i.description || ''}`) : [],
            explanation: data.legal_explanation || "",
            advice: data.pro_tip || ""
        };
    } catch (e) {
        console.error("Parse error", e);
        return null;
    }
};

// --- Components ---

const LoadingSpinner = ({ text }) => (
    <div className="flex flex-col items-center justify-center space-y-4 py-12 animate-in fade-in zoom-in duration-300">
        <div className="relative h-16 w-16">
            <div className="absolute inset-0 rounded-full border-4 border-gray-700"></div>
            <div className="absolute inset-0 rounded-full border-4 border-t-indigo-500 animate-spin"></div>
        </div>
        <p className="text-gray-400 animate-pulse font-medium">{text}</p>
    </div>
);

// --- Main Dashboard ---

export default function Dashboard() {
    const navigate = useNavigate();

    // State
    const [activeTab, setActiveTab] = useState("new_case"); // "new_case" or "history"
    const [profile, setProfile] = useState(null);
    const [historyData, setHistoryData] = useState({ cases: [], documents: [] });

    const [input, setInput] = useState("");
    const [isRecording, setIsRecording] = useState(false);
    const [loading, setLoading] = useState(false);
    const [loadingText, setLoadingText] = useState("");
    const [stage, setStage] = useState("input"); // input, analyzed, drafted
    const [showExplain, setShowExplain] = useState(false);

    // Data State
    const [advisory, setAdvisory] = useState(null);
    const [currentCaseId, setCurrentCaseId] = useState(null);
    const [caseSummary, setCaseSummary] = useState("");
    const [source, setSource] = useState("llm"); // "llm" or "database"
    const [error, setError] = useState("");
    const [finalDoc, setFinalDoc] = useState("");
    const [language, setLanguage] = useState("English");

    const mediaRecorderRef = useRef(null);
    const chunksRef = useRef([]);

    const token = localStorage.getItem('token');

    useEffect(() => {
        if (!token) {
            navigate("/");
        }
        if (activeTab === "history") {
            fetchProfileAndHistory();
        }
    }, [activeTab, token, navigate]);

    const fetchProfileAndHistory = async () => {
        try {
            const pRes = await fetch("http://localhost:8001/auth/profile", {
                headers: { "Authorization": `Bearer ${token}` }
            });
            if (pRes.ok) setProfile(await pRes.json());

            const hRes = await fetch("http://localhost:8001/cases/history", {
                headers: { "Authorization": `Bearer ${token}` }
            });
            if (hRes.ok) setHistoryData(await hRes.json());
        } catch (e) {
            console.error(e);
        }
    };

    // --- Auth ---
    const handleLogout = () => {
        localStorage.removeItem("token");
        navigate("/");
    };

    const handleReset = () => {
        setStage("input");
        setInput("");
        setAdvisory(null);
        setCaseSummary("");
        setFinalDoc("");
        setError("");
        setShowExplain(false);
    };

    // --- Voice Logic (File Upload) ---
    const startRecording = async () => {
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            mediaRecorderRef.current = new MediaRecorder(stream, { mimeType: 'audio/webm' });
            chunksRef.current = [];

            mediaRecorderRef.current.ondataavailable = (e) => {
                if (e.data.size > 0) chunksRef.current.push(e.data);
            };

            mediaRecorderRef.current.onstop = handleStopRecording;
            mediaRecorderRef.current.start();
            setIsRecording(true);
        } catch (err) {
            console.error("Mic Error:", err);
            setError("Microphone access denied. Please check permissions.");
        }
    };

    const stopRecording = () => {
        if (mediaRecorderRef.current && isRecording) {
            mediaRecorderRef.current.stop();
            setIsRecording(false);
        }
    };

    const handleStopRecording = async () => {
        const blob = new Blob(chunksRef.current, { type: "audio/webm" });
        const formData = new FormData();
        formData.append("file", blob, "recording.webm");

        setLoading(true);
        setLoadingText("Transcribing audio (Local Model)...");

        try {
            const res = await fetch("http://localhost:8001/transcribe", {
                method: "POST",
                headers: {
                    "Authorization": `Bearer ${token}`
                },
                body: formData,
            });

            if (!res.ok) throw new Error("Transcription server error.");

            const data = await res.json();
            setInput((prev) => (prev ? prev + " " + data.text : data.text));
        } catch (err) {
            setError(err.message || "Failed to transcribe. Backend might be overloaded.");
        } finally {
            setLoading(false);
        }
    };

    // --- API Calls ---

    const handleAnalyze = async () => {
        if (!input.trim()) return;
        setLoading(true);
        setLoadingText("Thinking... (Analyzing Legal Strategy)");
        setError("");

        try {
            const res = await fetch("http://localhost:8001/analyze", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "Authorization": `Bearer ${token}`
                },
                body: JSON.stringify({ user_input: input }),
            });

            if (!res.ok) throw new Error("Analysis failed");

            const data = await res.json();
            setAdvisory(data.advisory_json);
            setCaseSummary(data.case_summary);
            setCurrentCaseId(data.case_id);
            setSource(data.source || "llm");
            setStage("analyzed");
        } catch (err) {
            console.error(err);
            let errorMessage = err.message;
            if (errorMessage.includes("Failed to fetch")) {
                errorMessage = "Cannot connect to Backend Server. Please ensure 'uvicorn' is running on port 8001.";
            }
            setError(errorMessage);
        } finally {
            setLoading(false);
        }
    };

    const handleDraft = async () => {
        setLoading(true);
        setLoadingText("Drafting Legal Document... (Researching IPC & Precedents)");

        try {
            const res = await fetch("http://localhost:8001/draft", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "Authorization": `Bearer ${token}`
                },
                body: JSON.stringify({
                    case_summary: caseSummary,
                    advisory_analysis: JSON.stringify(advisory),
                    case_id: currentCaseId,
                    language_preference: language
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
            setFinalDoc(data.document);
            setStage("drafted");
        } catch (err) {
            setError("Drafting failed. " + err.message);
        } finally {
            setLoading(false);
        }
    };

    // --- Document Handlers ---
    const handleDownloadPDF = () => {
        const doc = new jsPDF();
        const splitText = doc.splitTextToSize(finalDoc, 180);
        doc.setFont("times", "normal");
        doc.setFontSize(12);
        doc.text(splitText, 15, 20);
        doc.save("Legal_Draft_NyayaGPT.pdf");
    };

    const handleEmail = () => {
        alert("Draft sent to lawyer (demo-lawyer@legal.in) successfully!");
    };

    // --- Render Helpers ---

    const renderInputStage = () => (
        <div className="w-full max-w-3xl mx-auto animate-in slide-in-from-bottom-5 duration-500">
            <div className="text-center mb-8">
                <h2 className="text-4xl md:text-5xl font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 via-purple-400 to-cyan-400 mb-4">
                    How can I help you today?
                </h2>
                <p className="text-gray-400 text-lg">
                    Describe your situation. I'll analyze if it's civil or criminal, check severity, and guide you.
                </p>
            </div>

            <div className="bg-gray-800 rounded-2xl shadow-2xl overflow-hidden border border-gray-700 focus-within:ring-2 focus-within:ring-indigo-500 transition-all">
                <textarea
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    placeholder="e.g., My neighbor is playing loud music at night and threatening me..."
                    className="w-full h-40 bg-gray-900/50 p-6 text-lg text-gray-200 placeholder-gray-500 focus:outline-none resize-none"
                />

                <div className="bg-gray-800 p-4 flex items-center justify-between border-t border-gray-700">
                    <div className="flex items-center space-x-4">
                        <button
                            onClick={isRecording ? stopRecording : startRecording}
                            className={`flex items-center gap-2 px-4 py-2 rounded-full font-semibold transition-all shadow-lg ${isRecording
                                ? "bg-red-500/20 text-red-400 hover:bg-red-500/30 animate-pulse border border-red-500/50"
                                : "bg-gray-700 text-gray-300 hover:bg-gray-600 border border-gray-600"
                                }`}
                        >
                            {isRecording ? <StopCircle className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
                            {isRecording ? "Listening..." : "Voice Input"}
                        </button>
                    </div>

                    <button
                        onClick={handleAnalyze}
                        disabled={!input.trim()}
                        className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-500 text-white px-6 py-2.5 rounded-full font-bold shadow-lg shadow-indigo-500/25 transition-all active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                        Analyze <Send className="w-4 h-4" />
                    </button>
                </div>
            </div>

            {error && (
                <div className="mt-4 p-4 rounded-lg bg-red-900/20 border border-red-500/50 text-red-200 flex items-center gap-2 animate-pulse">
                    <AlertTriangle className="w-5 h-5" /> {error}
                </div>
            )}
        </div>
    );

    const renderAdvisoryStage = () => {
        const parsedData = parseAdvisory(advisory);

        return (
            <div className="w-full max-w-4xl mx-auto animate-in slide-in-from-bottom-10 fade-in duration-500">
                <div className="mb-8 flex items-center justify-center">
                    <div className="bg-green-500/10 text-green-400 px-4 py-1.5 rounded-full border border-green-500/20 text-sm font-medium flex items-center gap-2">
                        <ShieldCheck className="w-4 h-4" /> Initial Assessment Complete
                    </div>
                    {source === "database" && (
                        <div className="flex items-center gap-2 bg-indigo-500/10 border border-indigo-500/20 px-3 py-1.5 rounded-full ml-4">
                            <Database className="w-3.5 h-3.5 text-indigo-400" />
                            <span className="text-[10px] font-bold text-indigo-300 uppercase tracking-widest">Retrieved from History</span>
                        </div>
                    )}
                </div>

                <div className="bg-gray-800 rounded-2xl p-8 border border-gray-700 shadow-2xl mb-8 flex flex-col">
                    <h3 className="text-xl md:text-2xl font-bold text-white mb-6 flex items-center gap-2 border-b border-gray-700 pb-4">
                        <Gavel className="w-6 h-6 text-indigo-400" /> Legal Strategy Summary
                    </h3>

                    {parsedData ? (
                        <div className="space-y-6">
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                <div className="bg-red-500/10 border border-red-500/30 p-4 rounded-xl flex flex-col items-center justify-center text-center">
                                    <span className="text-red-400 text-xs uppercase tracking-widest font-bold mb-1">Severity</span>
                                    <span className="text-red-100 font-extrabold text-lg">{parsedData.severity}</span>
                                </div>
                                <div className="bg-blue-500/10 border border-blue-500/30 p-4 rounded-xl flex flex-col items-center justify-center text-center">
                                    <span className="text-blue-400 text-xs uppercase tracking-widest font-bold mb-1">Type</span>
                                    <span className="text-blue-100 font-extrabold text-lg">{parsedData.type}</span>
                                </div>
                                <div className="bg-green-500/10 border border-green-500/30 p-4 rounded-xl flex flex-col items-center justify-center text-center">
                                    <span className="text-green-400 text-xs uppercase tracking-widest font-bold mb-1">Action</span>
                                    <span className="text-green-100 font-extrabold text-lg">{parsedData.action}</span>
                                </div>
                            </div>

                            {parsedData.steps.length > 0 && (
                                <div className="mt-6">
                                    <h4 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
                                        <List className="w-5 h-5 text-indigo-400" /> Recommended Steps
                                    </h4>
                                    <ul className="space-y-3">
                                        {parsedData.steps.map((step, idx) => (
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

                            {parsedData.evidence && parsedData.evidence.length > 0 && (
                                <div className="mt-6">
                                    <h4 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
                                        <FileCheck className="w-5 h-5 text-indigo-400" /> Evidence Checklist
                                    </h4>
                                    <ul className="space-y-2 list-disc list-inside text-gray-200 bg-gray-900/50 p-4 rounded-lg border border-gray-700/50">
                                        {parsedData.evidence.map((item, idx) => (
                                            <li key={idx}>{item}</li>
                                        ))}
                                    </ul>
                                </div>
                            )}

                            {parsedData.ipc.length > 0 && (
                                <div className="mt-4">
                                    <h4 className="text-lg font-bold text-white mb-3 flex items-center gap-2">
                                        <Book className="w-5 h-5 text-indigo-400" /> Applicable IPC Sections
                                    </h4>
                                    <div className="flex flex-col gap-2">
                                        {parsedData.ipc.map((ipc, idx) => (
                                            <div key={idx} className="bg-indigo-500/10 border border-indigo-500/20 px-4 py-3 rounded-lg text-sm text-indigo-100">
                                                {ipc}
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {(parsedData.explanation || parsedData.advice) && (
                                <button
                                    onClick={() => setShowExplain(!showExplain)}
                                    className="w-full flex items-center justify-center gap-2 py-3 mt-4 rounded-xl bg-gray-700 hover:bg-gray-600 border border-gray-600 text-white transition-all font-semibold"
                                >
                                    {showExplain ? (
                                        <><ChevronUp className="w-5 h-5" /> Hide Details</>
                                    ) : (
                                        <><ChevronDown className="w-5 h-5" /> Explain More</>
                                    )}
                                </button>
                            )}

                            {showExplain && (
                                <div className="space-y-4 mt-4 animate-in slide-in-from-top-2 fade-in duration-300">
                                    {parsedData.explanation && (
                                        <div className="bg-gray-900 border border-gray-700 p-5 rounded-xl">
                                            <h4 className="font-bold text-cyan-400 mb-2 flex items-center gap-2">
                                                <Info className="w-5 h-5" /> Explanation
                                            </h4>
                                            <p className="text-gray-300 leading-relaxed text-sm md:text-base">
                                                {parsedData.explanation}
                                            </p>
                                        </div>
                                    )}

                                    {parsedData.advice && (
                                        <div className="bg-amber-500/10 border border-amber-500/30 p-5 rounded-xl">
                                            <h4 className="font-bold text-amber-500 mb-2 flex items-center gap-2">
                                                <Lightbulb className="w-5 h-5" /> Pro Tip / Advice
                                            </h4>
                                            <p className="text-gray-200 font-medium leading-relaxed text-sm md:text-base">
                                                {parsedData.advice}
                                            </p>
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>
                    ) : (
                        <div className="prose prose-lg prose-indigo prose-invert max-w-none text-gray-300 leading-relaxed whitespace-pre-wrap">
                            {advisory || "No guidance generated."}
                        </div>
                    )}
                </div>

                <div className="bg-gray-800 rounded-2xl p-8 border border-gray-700 shadow-2xl mb-8 flex flex-col">
                    <FindPoliceStation />
                </div>

                <div className="flex flex-col md:flex-row gap-4 justify-center">
                    <button
                        onClick={handleReset}
                        className="px-6 py-3 rounded-xl border border-gray-600 text-gray-300 hover:bg-gray-800 transition font-medium text-sm md:text-base"
                    >
                        Try Another Case
                    </button>
                    <button
                        onClick={handleDraft}
                        className="flex items-center justify-center gap-2 px-8 py-3 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 text-white font-bold shadow-lg shadow-indigo-500/30 hover:shadow-indigo-500/50 hover:scale-105 transition-all"
                    >
                        <FileText className="w-5 h-5" /> Generate Document
                    </button>
                </div>
            </div>
        );
    };

    const renderFinalStage = () => (
        <div className="w-full max-w-4xl mx-auto animate-in zoom-in-95 duration-500">
            <div className="flex justify-between items-center mb-8">
                <h2 className="text-3xl font-bold text-white flex items-center gap-3">
                    <ShieldCheck className="text-indigo-400 w-8 h-8" /> Analysis Results
                </h2>
                <button
                    onClick={handleReset}
                    className="text-gray-400 hover:text-white flex items-center gap-1 text-sm bg-gray-800 px-3 py-1.5 rounded-lg hover:bg-gray-700 transition"
                >
                    <RefreshCw className="w-4 h-4" /> Start Over
                </button>
            </div>

            <div className="bg-white text-gray-900 rounded-xl shadow-2xl p-8 md:p-12 overflow-y-auto max-h-[70vh] prose prose-lg prose-indigo max-w-none">
                <pre className="whitespace-pre-wrap font-serif text-sm md:text-base leading-relaxed">
                    {finalDoc.replace(/```markdown/g, '').replace(/```/g, '')}
                </pre>
            </div>


            <div className="mt-8 flex justify-center gap-4">
                <button
                    onClick={handleDownloadPDF}
                    className="bg-gray-800 hover:bg-gray-700 text-gray-200 px-6 py-3 rounded-lg font-medium transition border border-gray-700 flex items-center gap-2"
                >
                    <FileText className="w-4 h-4" /> Download PDF
                </button>
                <button
                    onClick={handleEmail}
                    className="bg-indigo-600 hover:bg-indigo-700 text-white px-6 py-3 rounded-lg font-medium transition shadow-lg flex items-center gap-2"
                >
                    <Send className="w-4 h-4" /> Email to Lawyer
                </button>
            </div>

            <div className="mt-8 border-t border-gray-700 pt-8">
                <FindPoliceStation />
            </div>
        </div>
    );

    const renderHistoryTab = () => (
        <div className="w-full max-w-5xl animate-in fade-in duration-500 space-y-8">
            {/* Profile Section */}
            {profile && (
                <div className="bg-gray-800 rounded-2xl p-6 border border-gray-700 shadow-xl flex items-center gap-6">
                    <div className="h-20 w-20 bg-indigo-600 rounded-full flex items-center justify-center text-3xl font-bold text-white shadow-lg">
                        {profile.name.charAt(0)}
                    </div>
                    <div>
                        <h2 className="text-2xl font-bold text-white mb-1">{profile.name}</h2>
                        <div className="text-gray-400 flex items-center gap-4 text-sm mt-2">
                            <span className="flex items-center gap-1"><User className="w-4 h-4" /> {profile.email}</span>
                            <span className="flex items-center gap-1"><Info className="w-4 h-4" /> {profile.phone}</span>
                        </div>
                    </div>
                </div>
            )}

            {/* Cases History */}
            <div>
                <h3 className="text-xl font-bold text-white mb-4 flex items-center gap-2 border-b border-gray-700 pb-2">
                    <Clock className="w-5 h-5 text-indigo-400" /> Past Legal Cases
                </h3>
                {historyData.cases.length === 0 ? (
                    <p className="text-gray-500">No cases analyzed yet.</p>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {historyData.cases.map(c => (
                            <div 
                                key={c.id} 
                                onClick={() => navigate(`/case/${c.id}`)}
                                className="bg-gray-800 p-5 rounded-xl border border-gray-700 hover:border-indigo-500 cursor-pointer transition-colors shadow-sm hover:shadow-indigo-500/20"
                            >
                                <p className="text-gray-300 text-sm mb-3 line-clamp-2">"{c.user_query}"</p>
                                <div className="flex flex-wrap gap-2 text-xs font-semibold">
                                    <span className="bg-red-500/20 text-red-300 px-2 py-1 rounded">Sev: {c.severity}</span>
                                    <span className="bg-blue-500/20 text-blue-300 px-2 py-1 rounded">Type: {c.case_type}</span>
                                </div>
                                <div className="mt-3 text-xs text-gray-500 flex justify-between">
                                    <span>Action: {c.recommended_action}</span>
                                    <span>{new Date(c.created_at * 1000).toLocaleDateString()}</span>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>

            {/* Documents History */}
            <div>
                <h3 className="text-xl font-bold text-white mb-4 flex items-center gap-2 border-b border-gray-700 pb-2">
                    <FileKey className="w-5 h-5 text-green-400" /> Generated Documents
                </h3>
                {historyData.documents.length === 0 ? (
                    <p className="text-gray-500">No documents drafted yet. Click "Generate Document" after analyzing a case.</p>
                ) : (
                    <div className="flex flex-col gap-3">
                        {historyData.documents.map(d => (
                            <div key={d.id} className="bg-gray-800 p-5 rounded-xl border border-gray-700 hover:border-green-500/50 transition-colors">
                                <div className="flex justify-between items-start">
                                    <div className="flex items-start gap-4">
                                        <div className="bg-green-500/10 border border-green-500/20 rounded-xl p-3">
                                            <FileText className="text-green-400 w-6 h-6" />
                                        </div>
                                        <div>
                                            <span className="text-white font-bold text-base block">{d.document_type || "Legal Draft"}</span>
                                            <span className="text-gray-400 text-xs mt-1 block">
                                                📅 {new Date(d.created_at * 1000).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
                                            </span>
                                        </div>
                                    </div>
                                    <a
                                        href={`http://localhost:8001/documents/${d.id}/download`}
                                        download
                                        onClick={e => {
                                            e.stopPropagation();
                                        }}
                                        className="flex items-center gap-2 text-sm font-semibold bg-green-600 hover:bg-green-500 text-white px-4 py-2 rounded-lg transition-all shadow-md hover:shadow-green-500/30 active:scale-95"
                                        target="_blank"
                                        rel="noreferrer"
                                    >
                                        <FileText className="w-4 h-4" /> Download
                                    </a>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );

    return (
        <div className="min-h-screen bg-[#0f172a] text-gray-100 flex flex-col font-sans selection:bg-indigo-500/30">
            {/* Navbar */}
            <nav className="border-b border-gray-800 bg-gray-900/60 backdrop-blur-md px-6 py-4 flex justify-between items-center sticky top-0 z-50">
                <div className="flex items-center gap-2">
                    <div className="h-8 w-8 bg-indigo-600 rounded-lg flex items-center justify-center shadow-lg shadow-indigo-500/20">
                        <Gavel className="text-white w-5 h-5" />
                    </div>
                    <h1 className="text-xl font-bold bg-gradient-to-r from-indigo-400 to-cyan-400 bg-clip-text text-transparent">NyayaGPT</h1>
                </div>

                <div className="flex gap-4">
                    <button
                        onClick={() => setActiveTab("new_case")}
                        className={`text-sm px-4 py-2 rounded-full transition flex items-center gap-2 ${activeTab === "new_case" ? "bg-indigo-600 text-white shadow-lg" : "text-gray-400 hover:text-white"}`}
                    >
                        <Gavel className="w-4 h-4" /> New Case
                    </button>
                    <button
                        onClick={() => setActiveTab("history")}
                        className={`text-sm px-4 py-2 rounded-full transition flex items-center gap-2 ${activeTab === "history" ? "bg-indigo-600 text-white shadow-lg" : "text-gray-400 hover:text-white"}`}
                    >
                        <Book className="w-4 h-4" /> History
                    </button>
                    <button
                        onClick={() => setActiveTab("translation")}
                        className={`text-sm px-4 py-2 rounded-full transition flex items-center gap-2 ${activeTab === "translation" ? "bg-blue-600 text-white shadow-lg" : "text-gray-400 hover:text-white"}`}
                    >
                        <Globe className="w-4 h-4" /> Translation Suite
                    </button>
                </div>

                <button
                    onClick={handleLogout}
                    className="flex items-center gap-2 text-sm text-gray-400 hover:text-white transition bg-gray-800/50 hover:bg-gray-800 px-4 py-2 rounded-full"
                >
                    <LogOut className="w-4 h-4" /> Sign Out
                </button>
            </nav>

            {/* Main Content Area - CENTERED */}
            <main className={`flex-grow flex flex-col items-center border-box ${activeTab === "history" || activeTab === "translation" ? "pt-12 p-4 md:p-8" : "justify-center p-4 md:p-8"} relative`}>
                {/* Background Gradients */}
                <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-indigo-500/10 rounded-full blur-[100px] -z-10 pointer-events-none"></div>

                {loading ? (
                    <LoadingSpinner text={loadingText} />
                ) : (
                    <div className="w-full">
                        {activeTab === "new_case" && stage === "input" && renderInputStage()}
                        {activeTab === "new_case" && stage === "analyzed" && renderAdvisoryStage()}
                        {activeTab === "new_case" && stage === "drafted" && renderFinalStage()}

                        {activeTab === "history" && renderHistoryTab()}

                        {activeTab === "translation" && (
                            <div className="w-full max-w-6xl mx-auto space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500 pb-12">
                                <DocumentTranslator />
                                <VoiceTranslationWidget />
                            </div>
                        )}
                    </div>
                )}
            </main>
        </div>
    );
}
