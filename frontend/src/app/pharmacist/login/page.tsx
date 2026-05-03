"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase";

export default function PharmacistLoginPage() {
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);
    const [checking, setChecking] = useState(true);
    const [imageLoaded, setImageLoaded] = useState(false);
    const router = useRouter();
    const supabase = createClient();

    // Preload background image
    useEffect(() => {
        const img = new Image();
        img.src = "/pharmacy.jpg";
        img.onload = () => setImageLoaded(true);
    }, []);

    // Check if user is already logged in
    useEffect(() => {
        const checkSession = async () => {
            const {
                data: { session },
            } = await supabase.auth.getSession();

            if (session) {
                // User is already logged in, redirect to dashboard
                router.push("/pharmacist");
            } else {
                setChecking(false);
            }
        };

        checkSession();
    }, [router, supabase]);

    const handleLogin = async (e: React.FormEvent) => {
        e.preventDefault();
        setError("");
        setLoading(true);

        const { data, error } = await supabase.auth.signInWithPassword({
            email,
            password,
        });

        if (error) {
            setError(error.message);
            setLoading(false);
            return;
        }

        // Redirect to pharmacist dashboard
        router.push("/pharmacist");
    };

    // Show loading animation while checking session or loading image
    if (checking || !imageLoaded) {
        return (
            <div className="min-h-screen bg-white flex items-center justify-center">
                <div className="text-center">
                    <div className="relative w-16 h-16 mb-4 inline-block">
                        {[...Array(12)].map((_, i) => (
                            <div
                                key={i}
                                className="absolute w-1 h-4 bg-cyan-600 rounded-full left-1/2 top-0 -translate-x-1/2 origin-[center_32px]"
                                style={{
                                    transform: `rotate(${i * 30}deg) translate(-50%, 0)`,
                                    opacity: 1 - i * 0.08,
                                    animation: `fade 1.2s linear infinite`,
                                    animationDelay: `${i * 0.1}s`,
                                }}
                            />
                        ))}
                    </div>
                    <style jsx>{`
                        @keyframes fade {
                            0%,
                            100% {
                                opacity: 1;
                            }
                            50% {
                                opacity: 0.3;
                            }
                        }
                    `}</style>
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen flex flex-col lg:flex-row">
            <div
                className="hidden lg:flex lg:w-[35%] flex-col items-center justify-center p-8 relative overflow-hidden bg-cover bg-center"
                style={{ backgroundImage: "url(/pharmacy.jpg)" }}
            >
                {/* Fade overlay with gradient */}
                <div className="absolute inset-0 bg-cyan-600/50"></div>
                
                {/* Logo */}
                <div className="relative z-10 text-center">
                    <div className="inline-flex items-center justify-center w-32 h-32 rounded-full bg-gradient-to-br from-cyan-500 to-cyan-600 mb-6 shadow-2xl border border-cyan-500">
                        <span className="text-white text-4xl font-bold">
                            OTC
                        </span>
                    </div>
                    <h2 className="text-white text-3xl font-bold mb-3">
                        OTC Recommender
                    </h2>
                </div>
            </div>

            <div className="w-full lg:w-[65%] bg-white flex items-center justify-center p-8">
                <div className="w-full max-w-md">
                    {/* Mobile Logo */}
                    <div className="lg:hidden text-center mb-6">
                        <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-gradient-to-br from-cyan-500 to-cyan-600 mb-4 shadow-lg">
                            <span className="text-white text-2xl font-bold">
                                OTC
                            </span>
                        </div>
                    </div>

                    {/* Header */}
                    <div className="mb-8 text-center">
                        <h1 className="text-3xl font-bold text-gray-800 mb-2">
                            Pharmacist Login
                        </h1>
                    </div>

                    {/* Login Form */}
                    <form onSubmit={handleLogin} className="space-y-4">
                        {error && (
                            <div className="bg-red-50 border-l-4 border-red-500 text-red-700 px-4 py-3 rounded">
                                <p className="font-medium">Error</p>
                                <p className="text-sm">{error}</p>
                            </div>
                        )}

                        <div>
                            <label className="block text-gray-700 text-sm font-semibold mb-2">
                                Email Address
                            </label>
                            <input
                                type="email"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                required
                                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-cyan-500 focus:border-transparent transition-all"
                                placeholder="pharmacist@example.com"
                            />
                        </div>

                        <div className="mb-8">
                            <label className="block text-gray-700 text-sm font-semibold mb-2">
                                Password
                            </label>
                            <input
                                type="password"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                required
                                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-cyan-500 focus:border-transparent transition-all"
                                placeholder="Enter your password"
                            />
                        </div>

                        <button
                            type="submit"
                            disabled={loading}
                            className="w-full bg-cyan-500 hover:bg-cyan-600 text-white font-semibold py-3.5 rounded-lg transition-all shadow-lg hover:shadow-xl disabled:opacity-50 disabled:cursor-auto hover:cursor-pointer"
                        >
                            Login
                        </button>
                    </form>

                    {/* Footer */}
                    <div className="mt-8 pt-6 border-t border-gray-200">
                        <p className="text-center text-gray-600 text-sm">
                            Don't have an account?{" "}
                            {/* <span className="text-cyan-600 font-medium"> */}
                            <span className="text-gray-600 font-medium">
                                Contact your administrator
                            </span>
                        </p>
                    </div>
                </div>
            </div>
        </div>
    );
}
