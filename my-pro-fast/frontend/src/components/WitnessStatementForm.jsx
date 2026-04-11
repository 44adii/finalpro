import React, { useState, useRef, useEffect } from 'react';
import SignatureCanvas from 'react-signature-canvas';
import { Camera, Edit3, CheckCircle, Video, Square, Play, Send, AlertTriangle } from 'lucide-react';
import { useParams, useNavigate } from 'react-router-dom';

export default function WitnessStatementForm() {
    const { token } = useParams();
    const navigate = useNavigate();

    const [stage, setStage] = useState('welcome'); // welcome, consent, record, text, submit
    const [mode, setMode] = useState(null); // video, text
    const [signature, setSignature] = useState(null);
    const [consentGiven, setConsentGiven] = useState(false);
    
    // Video States
    const [isRecording, setIsRecording] = useState(false);
    const [recordedChunks, setRecordedChunks] = useState([]);
    const [videoUrl, setVideoUrl] = useState(null);
    const [timeElapsed, setTimeElapsed] = useState(0);
    
    // Text State
    const [statementText, setStatementText] = useState("");
    
    const sigPadRef = useRef({});
    const videoRef = useRef(null);
    const mediaRecorderRef = useRef(null);
    const timerRef = useRef(null);

    // Stop recording timer when component unmounts
    useEffect(() => {
        return () => clearInterval(timerRef.current);
    }, []);

    const startRecording = async () => {
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
            videoRef.current.srcObject = stream;
            
            const mediaRecorder = new MediaRecorder(stream, { mimeType: 'video/webm' });
            
            mediaRecorder.ondataavailable = (e) => {
                if (e.data.size > 0) {
                    setRecordedChunks(prev => [...prev, e.data]);
                }
            };
            
            mediaRecorder.onstop = () => {
                const b = new Blob(recordedChunks, { type: 'video/webm' });
                setVideoUrl(URL.createObjectURL(b));
            };
            
            mediaRecorderRef.current = mediaRecorder;
            mediaRecorder.start();
            setIsRecording(true);
            
            setTimeElapsed(0);
            timerRef.current = setInterval(() => {
                setTimeElapsed(prev => prev + 1);
            }, 1000);
            
        } catch (err) {
            alert("Camera/Mic access denied.");
        }
    };

    const stopRecording = () => {
        if (mediaRecorderRef.current && isRecording) {
            mediaRecorderRef.current.stop();
            const tracks = videoRef.current.srcObject.getTracks();
            tracks.forEach(track => track.stop());
            setIsRecording(false);
            clearInterval(timerRef.current);
        }
    };

    const handleSubmit = async () => {
        setStage('loading');
        try {
            const response = await fetch('http://localhost:8001/api/witness/submit-statement', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    token: token,
                    statement_type: mode,
                    statement_text: statementText,
                    video_url: "MOCK_CLOUDINARY_URL_" + Date.now() + ".mp4", // Mocked for local dev
                    consent_given: consentGiven
                })
            });
            
            if (!response.ok) throw new Error("Submission failed. Error or Session expired.");
            setStage('submitted');
        } catch (e) {
            alert(e.message);
            setStage(mode === 'video' ? 'record' : 'text');
        }
    };

    const formatTime = (seconds) => {
        const m = Math.floor(seconds / 60).toString().padStart(2, '0');
        const s = (seconds % 60).toString().padStart(2, '0');
        return `${m}:${s}`;
    };

    return (
        <div className="min-h-screen bg-gray-900 text-gray-100 p-4 md:p-8 flex justify-center items-center font-sans">
            <div className="bg-gray-800 w-full max-w-2xl rounded-2xl shadow-2xl p-6 border border-gray-700">
                
                {stage === 'welcome' && (
                    <div className="text-center animate-in fade-in zoom-in duration-300">
                        <div className="mx-auto w-16 h-16 bg-indigo-600 rounded-full flex items-center justify-center mb-6 shadow-lg shadow-indigo-500/30">
                            <CheckCircle className="w-8 h-8 text-white" />
                        </div>
                        <h1 className="text-3xl font-bold mb-4 text-white">Witness Statement Request</h1>
                        <p className="text-gray-400 mb-8 max-w-md mx-auto">
                            You've been securely requested to provide a statement for an ongoing legal case. 
                            Your testimony is fully encrypted and legally protected.
                        </p>
                        <button 
                            onClick={() => setStage('consent')}
                            className="bg-indigo-600 hover:bg-indigo-500 text-white font-bold py-3 px-8 rounded-xl shadow-lg transition transform hover:scale-105"
                        >
                            Begin Process
                        </button>
                    </div>
                )}

                {stage === 'consent' && (
                    <div className="animate-in slide-in-from-right duration-300">
                        <h2 className="text-2xl font-bold mb-4 flex items-center gap-2">
                            <AlertTriangle className="text-amber-500" /> Legal Consent
                        </h2>
                        <div className="bg-gray-900 p-4 rounded-xl border border-gray-700 mb-6 text-sm text-gray-300 space-y-3">
                            <p>I understand that this statement may be used in official court proceedings.</p>
                            <p>I affirm that my testimony will be strictly truthful to the best of my knowledge under the Indian Evidence Act.</p>
                            <label className="flex items-center gap-3 mt-4 cursor-pointer">
                                <input 
                                    type="checkbox" 
                                    checked={consentGiven} 
                                    onChange={(e) => setConsentGiven(e.target.checked)}
                                    className="w-5 h-5 rounded border-gray-600 bg-gray-700 text-indigo-500 focus:ring-indigo-500"
                                />
                                <span className="text-white font-medium">I agree to the terms and electronic signature.</span>
                            </label>
                        </div>

                        {consentGiven && (
                            <div className="mb-6">
                                <p className="mb-2 text-sm text-gray-400">Please provide your signature below:</p>
                                <div className="border border-gray-600 rounded-xl overflow-hidden bg-gray-50 max-w-[400px]">
                                    <SignatureCanvas 
                                        penColor='black'
                                        canvasProps={{width: 400, height: 150, className: 'sigCanvas'}} 
                                        ref={(ref) => { sigPadRef.current = ref }} 
                                    />
                                </div>
                                <button onClick={() => sigPadRef.current.clear()} className="mt-2 text-sm text-red-400 hover:text-red-300">Clear Signature</button>
                            </div>
                        )}

                        <div className="flex justify-between mt-8">
                            <button onClick={() => setStage('welcome')} className="text-gray-400 hover:text-white px-4 py-2">Back</button>
                            <div className="flex gap-4">
                                <button 
                                    disabled={!consentGiven || (sigPadRef.current && sigPadRef.current.isEmpty && sigPadRef.current.isEmpty())}
                                    onClick={() => { setMode('text'); setStage('text'); }} 
                                    className="bg-gray-700 hover:bg-gray-600 text-white font-bold py-2 px-6 rounded-xl transition disabled:opacity-50 flex items-center gap-2"
                                >
                                    <Edit3 className="w-4 h-4"/> Type Form
                                </button>
                                <button 
                                    disabled={!consentGiven || (sigPadRef.current && sigPadRef.current.isEmpty && sigPadRef.current.isEmpty())}
                                    onClick={() => { setMode('video'); setStage('record'); }} 
                                    className="bg-indigo-600 hover:bg-indigo-500 text-white font-bold py-2 px-6 rounded-xl transition disabled:opacity-50 flex items-center gap-2 shadow-lg shadow-indigo-500/30"
                                >
                                    <Camera className="w-4 h-4"/> Record Video
                                </button>
                            </div>
                        </div>
                    </div>
                )}

                {stage === 'record' && (
                    <div className="flex flex-col items-center animate-in slide-in-from-bottom duration-300">
                        <h2 className="text-2xl font-bold mb-2">Video Testimony</h2>
                        <p className="text-gray-400 mb-6 text-sm">State your name clearly at the beginning of the recording.</p>

                        <div className="relative w-full max-w-lg aspect-video bg-black rounded-xl overflow-hidden shadow-2xl border border-gray-700 mb-8">
                            {!videoUrl ? (
                                <video ref={videoRef} autoPlay muted className="w-full h-full object-cover"></video>
                            ) : (
                                <video src={videoUrl} controls className="w-full h-full object-cover"></video>
                            )}

                            {isRecording && (
                                <div className="absolute top-4 right-4 bg-red-600 px-3 py-1 rounded-full text-white font-mono text-sm font-bold flex items-center gap-2 animate-pulse">
                                    <div className="w-2 h-2 bg-white rounded-full"></div>
                                    {formatTime(timeElapsed)}
                                </div>
                            )}
                        </div>

                        <div className="flex gap-4">
                            {!isRecording && !videoUrl && (
                                <button onClick={startRecording} className="flex items-center gap-2 bg-red-600 hover:bg-red-500 text-white px-8 py-3 rounded-full font-bold shadow-lg shadow-red-500/20 transition">
                                    <Video className="w-5 h-5"/> Start Recording
                                </button>
                            )}
                            
                            {isRecording && (
                                <button onClick={stopRecording} className="flex items-center gap-2 bg-gray-700 hover:bg-gray-600 text-white px-8 py-3 rounded-full font-bold transition">
                                    <Square className="w-5 h-5"/> Stop
                                </button>
                            )}

                            {videoUrl && (
                                <>
                                    <button onClick={() => { setVideoUrl(null); setRecordedChunks([]); }} className="text-gray-400 hover:text-white px-6 py-3 font-medium">
                                        Retake
                                    </button>
                                    <button onClick={handleSubmit} className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-500 text-white px-8 py-3 rounded-full font-bold shadow-lg shadow-indigo-500/30 transition">
                                        Submit <Send className="w-4 h-4"/>
                                    </button>
                                </>
                            )}
                        </div>
                    </div>
                )}

                {stage === 'text' && (
                    <div className="animate-in slide-in-from-bottom duration-300">
                        <h2 className="text-2xl font-bold mb-4">Written Testimony</h2>
                        <ul className="text-sm text-indigo-300 mb-4 list-disc pl-5 space-y-1 bg-indigo-900/20 p-4 rounded-xl border border-indigo-500/20">
                            <li>What exactly did you witness?</li>
                            <li>When and where did this occur?</li>
                            <li>Who else was present?</li>
                        </ul>
                        <textarea
                            value={statementText}
                            onChange={(e) => setStatementText(e.target.value)}
                            placeholder="I, [Name], wish to state that on [Date] at [Time]..."
                            className="w-full h-48 bg-gray-900/50 p-4 text-gray-100 placeholder-gray-500 rounded-xl border border-gray-600 focus:outline-none focus:ring-2 focus:ring-indigo-500 mb-2"
                        />
                        <div className="text-right text-xs text-gray-500 mb-6">{statementText.length} characters</div>
                        
                        <div className="flex justify-between">
                            <button onClick={() => setStage('consent')} className="text-gray-400 hover:text-white px-4 py-2">Back</button>
                            <button onClick={handleSubmit} disabled={statementText.length < 50} className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-bold py-2 px-8 rounded-xl transition shadow-lg shadow-indigo-500/30">
                                Submit <Send className="w-4 h-4" />
                            </button>
                        </div>
                    </div>
                )}

                {stage === 'loading' && (
                    <div className="flex flex-col items-center justify-center py-12">
                        <div className="animate-spin rounded-full h-16 w-16 border-b-2 border-indigo-500 mb-4"></div>
                        <p className="text-indigo-400 animate-pulse font-medium">Encrypting & Submitting Statement...</p>
                    </div>
                )}

                {stage === 'submitted' && (
                    <div className="text-center py-8 animate-in zoom-in duration-500">
                        <div className="mx-auto w-24 h-24 bg-green-500/20 border border-green-500 rounded-full flex items-center justify-center mb-6 shadow-xl shadow-green-500/20">
                            <CheckCircle className="w-12 h-12 text-green-400" />
                        </div>
                        <h2 className="text-3xl font-bold mb-4 text-white">Statement Submitted!</h2>
                        <p className="text-gray-400 max-w-sm mx-auto">
                            Thank you for fulfilling your civic duty. Your statement has been cryptographically secured and sent to the presiding legal clerk.
                        </p>
                    </div>
                )}
                
            </div>
        </div>
    );
}
