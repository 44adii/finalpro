import React, { useState, useRef } from 'react';
import { Mic, MicOff, Settings, ArrowRight, Activity, Code, Shield } from 'lucide-react';
import Select from 'react-select';

export default function VoiceTranslationWidget() {
    const [isRecording, setIsRecording] = useState(false);
    const [transcript, setTranscript] = useState("");
    const [enhancedText, setEnhancedText] = useState("");
    const [isProcessing, setIsProcessing] = useState(false);
    const [sourceLang, setSourceLang] = useState({ value: 'hi', label: 'Hindi' });
    
    const mediaRecorderRef = useRef(null);
    const recognitionRef = useRef(null);

    const languages = [
        { value: 'hi', label: 'Hindi' },
        { value: 'mr', label: 'Marathi' },
        { value: 'ta', label: 'Tamil' },
        { value: 'bn', label: 'Bengali' },
    ];

    const styles = {
        control: (base) => ({ ...base, backgroundColor: '#1F2937', borderColor: '#374151', color: '#FFF', minHeight: '32px' }),
        singleValue: (base) => ({ ...base, color: '#FFF', fontSize: '12px' }),
        menu: (base) => ({ ...base, backgroundColor: '#1F2937' }),
        option: (base, state) => ({ ...base, backgroundColor: state.isFocused ? '#374151' : '#1F2937', color: '#FFF', fontSize: '12px' })
    };

    const toggleRecording = () => {
        if (isRecording) {
            stopRecording();
        } else {
            startRecording();
        }
    };

    const startRecording = () => {
        // Use standard Web Speech API for the rough casual transcript
        const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
        if (!SpeechRecognition) {
            alert("Speech Recognition is not supported in this browser. Try Chrome.");
            return;
        }

        const recognition = new SpeechRecognition();
        recognition.lang = sourceLang.value + '-IN';
        recognition.continuous = true;
        recognition.interimResults = true;

        recognition.onresult = (event) => {
            let currentTranscript = "";
            for (let i = event.resultIndex; i < event.results.length; i++) {
                currentTranscript += event.results[i][0].transcript;
            }
            setTranscript(currentTranscript);
        };

        recognition.onend = () => {
            if (isRecording) recognition.start();
        };

        recognitionRef.current = recognition;
        recognition.start();
        setIsRecording(true);
        setTranscript("");
        setEnhancedText("");
    };

    const stopRecording = () => {
        if (recognitionRef.current) {
            recognitionRef.current.onend = null;
            recognitionRef.current.stop();
        }
        setIsRecording(false);
    };

    const handleEnhance = async () => {
        if (!transcript) return;
        setIsProcessing(true);
        try {
            const res = await fetch(`http://localhost:8001/api/translate/realtime`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    text: transcript,
                    source_language: sourceLang.value,
                    target_language: "en"
                })
            });
            const data = await res.json();
            setEnhancedText(data.translated_text);
        } catch (e) {
            console.error(e);
            alert("Translation enhancement failed.");
        } finally {
            setIsProcessing(false);
        }
    };

    return (
        <div className="bg-gray-800 rounded-xl border border-gray-700 overflow-hidden mt-6">
            <div className="bg-gradient-to-r from-gray-900 to-indigo-900 border-b border-gray-700 px-4 py-3 flex justify-between items-center">
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                    <Mic className="w-4 h-4 text-indigo-400" /> Voice-to-Legal Engine
                </h3>
                <div className="w-[120px]">
                    <Select options={languages} value={sourceLang} onChange={setSourceLang} styles={styles} />
                </div>
            </div>

            <div className="p-4 space-y-4">
                <div className="flex gap-4">
                    <button 
                        onClick={toggleRecording}
                        className={`flex-1 py-3 rounded-lg font-bold flex justify-center items-center gap-2 transition ${isRecording ? 'bg-red-600/20 text-red-400 hover:bg-red-600/30 border border-red-500/50 animate-pulse' : 'bg-gray-700 text-gray-300 hover:bg-gray-600 hover:text-white'}`}
                    >
                        {isRecording ? <><MicOff className="w-5 h-5"/> Stop Dictating</> : <><Mic className="w-5 h-5"/> Start Speaking</>}
                    </button>
                    <button 
                        onClick={handleEnhance}
                        disabled={!transcript || isProcessing || isRecording}
                        className="flex-1 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 disabled:bg-indigo-600 text-white font-bold py-3 rounded-lg flex justify-center items-center gap-2 transition shadow-lg shadow-indigo-500/20"
                    >
                        {isProcessing ? <Activity className="w-5 h-5 animate-spin"/> : <Shield className="w-5 h-5"/>} Enhance to Legalese
                    </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="bg-gray-900/50 border border-gray-700 rounded-lg p-3 min-h-[100px]">
                        <span className="text-[10px] uppercase text-gray-500 font-bold tracking-widest mb-1 block">Live Casual Transcript ({sourceLang.label})</span>
                        <p className="text-sm text-gray-300 italic">{transcript || "Start speaking to see transcript..."}</p>
                    </div>
                    
                    <div className="bg-indigo-900/20 border border-indigo-500/30 rounded-lg p-3 relative min-h-[100px]">
                        <span className="text-[10px] uppercase text-indigo-400 font-bold tracking-widest mb-1 block">Court-Admissible Output (EN)</span>
                        <p className="text-sm text-gray-100 font-medium">
                            {enhancedText || "The enhanced legal English text will appear here."}
                        </p>
                    </div>
                </div>
            </div>
        </div>
    );
}
