import React, { useState } from 'react';
import { UploadCloud, Globe, CheckCircle, FileText, Download, ArrowRight, Briefcase } from 'lucide-react';
import Select from 'react-select';

export default function DocumentTranslator() {
    const [file, setFile] = useState(null);
    const [text, setText] = useState("");
    const [sourceLang, setSourceLang] = useState({ value: 'en', label: 'English' });
    const [targetLang, setTargetLang] = useState({ value: 'hi', label: 'Hindi (हिंदी)' });
    const [docType, setDocType] = useState('FIR');
    const [certify, setCertify] = useState(false);
    
    const [isTranslating, setIsTranslating] = useState(false);
    const [result, setResult] = useState(null);
    const [error, setError] = useState(null);

    const languages = [
        { value: 'en', label: 'English' },
        { value: 'hi', label: 'Hindi (हिंदी)' },
        { value: 'mr', label: 'Marathi (मराठी)' },
        { value: 'ta', label: 'Tamil (தமிழ்)' },
        { value: 'bn', label: 'Bengali (বাংলা)' },
        { value: 'gu', label: 'Gujarati (ગુજરાતી)' },
        { value: 'te', label: 'Telugu (తెలుగు)' }
    ];

    const styles = {
        control: (base) => ({ ...base, backgroundColor: '#1F2937', borderColor: '#374151', color: '#FFF' }),
        singleValue: (base) => ({ ...base, color: '#FFF' }),
        menu: (base) => ({ ...base, backgroundColor: '#1F2937' }),
        option: (base, state) => ({ ...base, backgroundColor: state.isFocused ? '#374151' : '#1F2937', color: '#FFF' })
    };

    const handleTranslate = async () => {
        if (!text) return alert("Please enter text or upload a document first.");
        setIsTranslating(true);
        setError(null);
        try {
            const res = await fetch(`http://localhost:8001/api/translate/document`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    document_text: text,
                    source_language: sourceLang.value,
                    target_language: targetLang.value,
                    document_type: docType,
                    certification_required: certify,
                    preserve_formatting: true
                })
            });
            if (!res.ok) throw new Error("Translation failed.");
            const data = await res.json();
            setResult(data);
        } catch (e) {
            setError(e.message);
        } finally {
            setIsTranslating(false);
        }
    };

    const handleFileUpload = (e) => {
        const file = e.target.files[0];
        if (file) {
            setFile(file.name);
            // Simulate reading text from file for demo
            const reader = new FileReader();
            reader.onload = (evt) => setText(evt.target.result);
            reader.readAsText(file);
        }
    };

    return (
        <div className="bg-gray-800 rounded-2xl border border-gray-700 shadow-xl overflow-hidden mt-8 w-full max-w-6xl mx-auto">
            <div className="bg-gradient-to-r from-gray-900 to-gray-800 border-b border-gray-700 px-6 py-5 flex items-center gap-3">
                <Globe className="text-blue-400 w-6 h-6" />
                <h3 className="text-xl font-bold text-white tracking-wide">Multilingual Legal Translator</h3>
            </div>
            
            <div className="p-6 md:p-8 grid md:grid-cols-2 gap-8">
                {/* LEFT: Input Settings */}
                <div className="space-y-6">
                    <div>
                        <label className="text-xs text-gray-400 font-bold uppercase block mb-2">1. Upload Document or Paste Text</label>
                        <div className="border-2 border-dashed border-gray-600 rounded-xl p-6 text-center hover:border-blue-500 transition cursor-pointer relative bg-gray-900/50 group">
                            <input type="file" onChange={handleFileUpload} accept=".txt" className="absolute inset-0 w-full h-full opacity-0 cursor-pointer" />
                            <UploadCloud className="w-8 h-8 text-gray-500 mx-auto mb-2 group-hover:text-blue-400 transition" />
                            {file ? <p className="text-blue-400 font-medium">{file}</p> : <p className="text-gray-400 text-sm">Drag & Drop or Click to upload legal document (.txt)</p>}
                        </div>
                        <textarea
                            value={text}
                            onChange={(e) => setText(e.target.value)}
                            className="mt-4 w-full h-32 bg-gray-900 border border-gray-700 rounded-xl p-4 text-gray-200 placeholder-gray-600 focus:ring-2 focus:ring-blue-500 outline-none"
                            placeholder="Alternatively, paste the strict legal text here..."
                        />
                    </div>

                    <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-4">
                        <div>
                            <label className="text-xs text-gray-400 font-bold uppercase block mb-2">From</label>
                            <Select options={languages} value={sourceLang} onChange={setSourceLang} styles={styles} />
                        </div>
                        <div className="pt-6">
                            <button className="bg-gray-700 p-2 rounded-full hover:bg-gray-600 text-gray-300">
                                <ArrowRight className="w-4 h-4" />
                            </button>
                        </div>
                        <div>
                            <label className="text-xs text-gray-400 font-bold uppercase block mb-2">To</label>
                            <Select options={languages} value={targetLang} onChange={setTargetLang} styles={styles} />
                        </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <label className="text-xs text-gray-400 font-bold uppercase block mb-2">Document Category</label>
                            <select value={docType} onChange={e=>setDocType(e.target.value)} className="w-full bg-gray-900 border border-gray-700 rounded-lg p-2.5 text-white outline-none">
                                <option value="FIR">FIR (First Information Report)</option>
                                <option value="Notice">Legal Notice</option>
                                <option value="CourtOrder">Court Order</option>
                                <option value="Petition">Petition</option>
                                <option value="General">General Law Text</option>
                            </select>
                        </div>
                    </div>

                    <label className="flex items-start gap-3 p-4 border border-blue-900/50 bg-blue-900/10 rounded-xl cursor-pointer hover:bg-blue-900/20 transition">
                        <input type="checkbox" checked={certify} onChange={e=>setCertify(e.target.checked)} className="mt-1 bg-gray-700 border-gray-600 text-blue-500 rounded focus:ring-blue-500 w-4 h-4" />
                        <div>
                            <span className="text-white font-medium block">Generate Certified Translation</span>
                            <span className="text-xs text-blue-300 block mt-1">Issues a digitally signed PDF bridging the regional script to English legally accepted by Indian Courts.</span>
                        </div>
                    </label>

                    <button 
                        onClick={handleTranslate} 
                        disabled={isTranslating || !text}
                        className="w-full bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-bold py-4 rounded-xl shadow-lg transition-all transform hover:scale-[1.02] disabled:opacity-50 disabled:scale-100 flex justify-center items-center gap-2"
                    >
                        {isTranslating ? (
                            <><div className="w-5 h-5 border-2 border-t-white border-white/20 rounded-full animate-spin"/> Processing Legal Nuances...</>
                        ) : (
                            <><Globe className="w-5 h-5"/> Translate Authorized Document</>
                        )}
                    </button>
                    {error && <p className="text-red-400 text-sm">{error}</p>}
                </div>

                {/* RIGHT: Results Display */}
                <div className="h-full">
                    {!result ? (
                        <div className="h-full flex flex-col items-center justify-center border border-gray-700 border-dashed rounded-xl p-8 bg-gray-900/30">
                            <Briefcase className="w-12 h-12 text-gray-600 mb-4" />
                            <p className="text-gray-500 text-center font-medium">Translation preview and certification will appear here.</p>
                        </div>
                    ) : (
                        <div className="h-full flex flex-col space-y-4 animate-in fade-in slide-in-from-right-4 duration-500">
                            <div className="flex-1 bg-gray-900 border border-gray-700 p-5 rounded-xl overflow-y-auto max-h-[400px]">
                                <h4 className="text-sm font-bold text-gray-400 uppercase tracking-wider mb-3 flex items-center gap-2">
                                    <FileText className="w-4 h-4 text-blue-400"/> Translated Output ({targetLang.label})
                                </h4>
                                <p className="text-gray-200 text-sm leading-relaxed whitespace-pre-wrap">{result.translated_text}</p>
                            </div>

                            <div className="bg-gray-800 border border-gray-700 rounded-xl p-4">
                                <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">Translation Metrics</h4>
                                <div className="grid grid-cols-2 gap-4">
                                    <div className="bg-gray-900 p-3 rounded-lg">
                                        <div className="text-gray-500 text-xs uppercase mb-1">AI Confidence</div>
                                        <div className="text-green-400 font-bold font-mono">{(result.confidence_score * 100).toFixed(1)}%</div>
                                    </div>
                                    <div className="bg-gray-900 p-3 rounded-lg">
                                        <div className="text-gray-500 text-xs uppercase mb-1">Legal Terms Preserved</div>
                                        <div className="text-white font-bold">{result.terminology_preserved?.length || 0} Terms</div>
                                    </div>
                                </div>
                            </div>

                            {result.certification_id && (
                                <div className="bg-green-900/20 border border-green-500/30 p-4 rounded-xl flex items-center justify-between">
                                    <div>
                                        <span className="text-green-400 font-bold flex items-center gap-2"><CheckCircle className="w-4 h-4"/> Certified Copy Rendered</span>
                                        <span className="text-xs text-green-300 block mt-1">ID: NYGPT-TRANS-{result.certification_id}</span>
                                    </div>
                                    <a 
                                        href={result.pdf_url} 
                                        target="_blank"
                                        rel="noreferrer"
                                        className="bg-green-600 hover:bg-green-500 text-white px-4 py-2 rounded-lg text-sm font-bold shadow-md transition flex items-center gap-2"
                                    >
                                        <Download className="w-4 h-4" /> Fetch PDF
                                    </a>
                                </div>
                            )}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
