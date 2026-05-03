"use client";

import Link from "next/link";
import { useState, useEffect } from "react";

export default function Home() {
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        setLoading(false);
    }, []);

    if (loading) {
        return (
            <div className="min-h-screen bg-gradient-to-b from-blue-100 via-white to-white flex items-center justify-center">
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
        <div className="min-h-screen bg-gradient-to-b from-blue-100 via-white to-white">
            <div className="flex flex-col items-center justify-center min-h-screen px-8">
                <h1 className="text-6xl font-light text-cyan-600 mb-16 tracking-wide">
                    OTC Recommender
                </h1>

                <div className="flex flex-col gap-6 w-full max-w-md">
                    <Link
                        href="/patient/age"
                        className="border-2 border-cyan-500 text-cyan-600 font-normal text-lg px-12 py-4 rounded-full text-center hover:bg-cyan-50 transition-colors"
                    >
                        Start
                    </Link>

                    <Link
                        href="/how-to-use"
                        className="border-2 border-cyan-500 text-cyan-600 font-normal text-lg px-12 py-4 rounded-full text-center hover:bg-cyan-50 transition-colors"
                    >
                        How to Use
                    </Link>
                </div>
            </div>
        </div>
    );
}
