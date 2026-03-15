import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Lock, Scale, Phone, Mail, User, MapPin } from 'lucide-react';

export default function Login() {
    const [isLoginView, setIsLoginView] = useState(true);
    const [isLoading, setIsLoading] = useState(false);
    const [errorMsg, setErrorMsg] = useState("");

    // Form states
    const [email, setEmail] = useState('');
    const [phone, setPhone] = useState('');
    const [password, setPassword] = useState('');
    const [name, setName] = useState('');
    const [address, setAddress] = useState('');

    const navigate = useNavigate();

    const handleAuth = async (e) => {
        e.preventDefault();
        setIsLoading(true);
        setErrorMsg("");

        try {
            if (isLoginView) {
                // Login API
                const response = await fetch('http://localhost:8001/auth/login', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ email, password })
                });

                if (!response.ok) {
                    const errStr = await response.text();
                    throw new Error(errStr.includes("Invalid") ? "Invalid Credentials" : "Login Failed");
                }

                const data = await response.json();
                localStorage.setItem('token', data.access_token);
                navigate('/dashboard');

            } else {
                // Register API
                const response = await fetch('http://localhost:8001/auth/register', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ email, phone, password, name, address })
                });

                if (!response.ok) {
                    const errStr = await response.text();
                    throw new Error(errStr.includes("already registered") ? "Email already exists" : "Registration Failed");
                }

                // Immediately switch to login view
                setIsLoginView(true);
                setErrorMsg("Registration successful! Please login.");
                setTimeout(() => setErrorMsg(""), 3000);
            }
        } catch (error) {
            setErrorMsg(error.message);
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="flex min-h-screen items-center justify-center bg-gray-900 p-4 font-sans text-gray-100">
            <div className="w-full max-w-md rounded-xl bg-gray-800 p-8 shadow-2xl border border-gray-700">
                <div className="mb-8 text-center">
                    <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-indigo-600 shadow-lg shadow-indigo-500/30">
                        <Scale className="h-8 w-8 text-white" />
                    </div>
                    <h1 className="text-3xl font-bold tracking-tight text-white">NyayaGPT</h1>
                    <p className="mt-2 text-sm text-gray-400">
                        {isLoginView ? 'Welcome Back - Login below' : 'Create your free account'}
                    </p>
                </div>

                {errorMsg && (
                    <div className={`mb-4 rounded px-3 py-2 text-center text-sm font-medium ${errorMsg.includes('successful') ? 'bg-green-900/50 text-green-300' : 'bg-red-900/50 text-red-300'}`}>
                        {errorMsg}
                    </div>
                )}

                <div className="flex justify-center mb-6">
                    <div className="bg-gray-700/50 p-1 rounded-lg flex space-x-2">
                        <button
                            type="button"
                            onClick={() => { setIsLoginView(true); setErrorMsg(""); }}
                            className={`px-4 py-2 rounded-md text-sm font-medium transition ${isLoginView ? 'bg-indigo-600 text-white shadow-md' : 'text-gray-400 hover:text-white'}`}
                        >
                            Log In
                        </button>
                        <button
                            type="button"
                            onClick={() => { setIsLoginView(false); setErrorMsg(""); }}
                            className={`px-4 py-2 rounded-md text-sm font-medium transition ${!isLoginView ? 'bg-indigo-600 text-white shadow-md' : 'text-gray-400 hover:text-white'}`}
                        >
                            Register
                        </button>
                    </div>
                </div>

                <form onSubmit={handleAuth} className="space-y-4">
                    {!isLoginView && (
                        <>
                            <div>
                                <label className="mb-1 block text-sm font-medium text-gray-300">Full Name</label>
                                <div className="relative">
                                    <input type="text" value={name} onChange={(e) => setName(e.target.value)} required={!isLoginView} className="w-full rounded-lg border border-gray-600 bg-gray-700/50 p-3 pl-10 text-white placeholder-gray-500 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500" placeholder="Rahul Sharma" />
                                    <User className="absolute left-3 top-3.5 h-5 w-5 text-gray-500" />
                                </div>
                            </div>
                            <div>
                                <label className="mb-1 block text-sm font-medium text-gray-300">Phone Number</label>
                                <div className="relative">
                                    <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} required={!isLoginView} className="w-full rounded-lg border border-gray-600 bg-gray-700/50 p-3 pl-10 text-white placeholder-gray-500 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500" placeholder="+91 98765 43210" />
                                    <Phone className="absolute left-3 top-3.5 h-5 w-5 text-gray-500" />
                                </div>
                            </div>
                            <div>
                                <label className="mb-1 block text-sm font-medium text-gray-300">Address</label>
                                <div className="relative">
                                    <input type="text" value={address} onChange={(e) => setAddress(e.target.value)} required={!isLoginView} className="w-full rounded-lg border border-gray-600 bg-gray-700/50 p-3 pl-10 text-white placeholder-gray-500 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500" placeholder="Mumbai, India" />
                                    <MapPin className="absolute left-3 top-3.5 h-5 w-5 text-gray-500" />
                                </div>
                            </div>
                        </>
                    )}

                    <div>
                        <label className="mb-1 block text-sm font-medium text-gray-300">Email Address</label>
                        <div className="relative">
                            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required className="w-full rounded-lg border border-gray-600 bg-gray-700/50 p-3 pl-10 text-white placeholder-gray-500 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500" placeholder="user@example.com" />
                            <Mail className="absolute left-3 top-3.5 h-5 w-5 text-gray-500" />
                        </div>
                    </div>

                    <div>
                        <label className="mb-1 block text-sm font-medium text-gray-300">Password</label>
                        <div className="relative">
                            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={6} className="w-full rounded-lg border border-gray-600 bg-gray-700/50 p-3 pl-10 text-white placeholder-gray-500 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500" placeholder="••••••••" />
                            <Lock className="absolute left-3 top-3.5 h-5 w-5 text-gray-500" />
                        </div>
                    </div>

                    <button disabled={isLoading} type="submit" className="w-full mt-6 rounded-lg bg-indigo-600 py-3 font-semibold text-white shadow-lg transition hover:bg-indigo-500 hover:shadow-indigo-500/25 active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed">
                        {isLoading ? 'Processing...' : (isLoginView ? 'Sign In' : 'Create Account')}
                    </button>
                </form>
            </div>
        </div>
    );
}
