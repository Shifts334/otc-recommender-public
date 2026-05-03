"use client";

import Link from "next/link";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";

export default function AgePage() {
    const [age, setAge] = useState("");
    const [nextQueueNumber, setNextQueueNumber] = useState<number>(1);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const router = useRouter();

    useEffect(() => {
        const fetchQueueNumber = async () => {
            try {
                const response = await fetch(
                    `${process.env.NEXT_PUBLIC_API_URL}/api/queue`,
                );
                const patients = await response.json();

                let queueNum = 1;
                if (patients.length > 0) {
                    const maxQueueNumber = Math.max(
                        ...patients.map((p: any) => p.queueNumber),
                    );
                    queueNum = maxQueueNumber + 1;
                }

                setNextQueueNumber(queueNum);
                // Store in sessionStorage for other pages to use
                sessionStorage.setItem("nextQueueNumber", queueNum.toString());
            } catch (error) {
                console.error("Failed to fetch queue number:", error);
                setNextQueueNumber(1);
                sessionStorage.setItem("nextQueueNumber", "1");
            } finally {
                setIsLoading(false);
            }
        };

        fetchQueueNumber();
    }, []);

    const handleSubmit = () => {
        const ageNum = parseInt(age);
        
        if (!age.trim()) {
            setError("Palihog isulod ang imong edad (Please enter your age)");
            return;
        }
        
        if (isNaN(ageNum) || ageNum < 1 || ageNum > 100) {
            setError("Palihog isulod ang balido nga edad (Please enter a valid age between 1-100)");
            return;
        }

        // Store age in sessionStorage
        sessionStorage.setItem("patientAge", age);
        
        // Navigate to symptom selection
        router.push("/patient");
    };

    const handleKeyPress = (e: React.KeyboardEvent) => {
        if (e.key === "Enter") {
            handleSubmit();
        }
    };

    if (isLoading) {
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
        <div className="min-h-screen bg-gradient-to-b from-blue-100 via-white to-white relative">
            <div className="absolute top-10 left-10 flex items-center gap-3">
                <div className="bg-cyan-600 text-white text-3xl font-bold px-6 py-3 rounded">
                    {nextQueueNumber.toString().padStart(2, "0")}
                </div>
                <div className="text-gray-800">
                    <div className="text-xl font-normal leading-tight">
                        Patient
                    </div>
                    <div className="text-xl font-normal leading-tight">
                        Queue
                    </div>
                </div>
            </div>

            {/* Logo */}
            <div className="absolute bottom-10 left-10">
                <Link
                    href="/"
                    className="w-16 h-16 bg-cyan-600 rounded-full flex items-center justify-center"
                >
                    <span className="text-white text-sm font-bold">OTC</span>
                </Link>
            </div>

            <div className="flex flex-col items-center justify-center min-h-screen px-8">
                <div className="text-center mb-8">
                    <h1 className="text-5xl font-normal text-cyan-600 mb-2">
                        Pila ang imong edad?
                    </h1>
                    <p className="text-xl text-cyan-600">(What is your age?)</p>
                </div>

                <div className="w-full max-w-md">
                    <input
                        type="number"
                        value={age}
                        onChange={(e) => {
                            setAge(e.target.value);
                            setError(null);
                        }}
                        onKeyPress={handleKeyPress}
                        placeholder="Isulod ang edad (Enter age)"
                        className="w-full text-center text-2xl border-2 border-cyan-500 rounded-full px-8 py-4 focus:outline-none focus:ring-2 focus:ring-cyan-400 text-cyan-600 placeholder-cyan-300"
                        min="1"
                        max="100"
                    />
                    
                    {error && (
                        <p className="text-red-500 text-center mt-3">{error}</p>
                    )}

                    <button
                        onClick={handleSubmit}
                        className="w-full mt-6 bg-cyan-600 hover:bg-cyan-700 text-white text-xl font-medium py-4 rounded-full transition-colors hover:cursor-pointer"
                    >
                        Padayon (Continue)
                    </button>
                </div>
            </div>
        </div>
    );
}
