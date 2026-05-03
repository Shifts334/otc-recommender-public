"use client";

import Link from "next/link";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";

export default function PatientPage() {
    const [selectedSymptom, setSelectedSymptom] = useState<string | null>(null);
    const [nextQueueNumber, setNextQueueNumber] = useState<number>(1);
    const [isLoading, setIsLoading] = useState(true);
    const router = useRouter();

    useEffect(() => {
        // Check if age was entered
        const patientAge = sessionStorage.getItem("patientAge");
        if (!patientAge) {
            router.push("/patient/age");
            return;
        }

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

    const handleSymptomSelect = (symptom: string) => {
        setSelectedSymptom(symptom);
        // Store in session storage to validate later
        sessionStorage.setItem("selectedSymptom", symptom);
        sessionStorage.setItem(
            "questionFlow",
            JSON.stringify({
                symptom: symptom,
                timestamp: Date.now(),
            }),
        );

        // Route to the appropriate symptom page
        if (symptom === "cough") {
            router.push("/patient/cough");
        } else if (symptom === "cold") {
            router.push("/patient/cold");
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
        <div className="min-h-screen bg-gradient-to-b from-blue-100 via-white to-white relative ">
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

            {/* Placeholder for now */}
            <div className="absolute bottom-10 left-10">
                <Link
                    href="/"
                    className="w-16 h-16 bg-cyan-600 rounded-full flex items-center justify-center"
                >
                    <span className="text-white text-sm font-bold">OTC</span>
                </Link>
            </div>

            <div className="flex flex-col items-center justify-center min-h-screen px-8">
                <div className="text-center mb-12">
                    <h1 className="text-5xl font-normal text-cyan-600 mb-2">
                        Gipamati nga sakit
                    </h1>
                    <p className="text-xl text-cyan-600">(Ailment)</p>
                </div>

                <div className="flex flex-wrap justify-center gap-6 max-w-4xl">
                    <button
                        onClick={() => handleSymptomSelect("cold")}
                        className={`hover:cursor-pointer border-2 border-cyan-500 rounded-full px-20 py-4 hover:bg-cyan-50 transition-colors ${
                            selectedSymptom === "cold"
                                ? "bg-cyan-50"
                                : "bg-transparent"
                        }`}
                    >
                        <div className="text-center">
                            <div className="text-xl text-cyan-600 font-normal">
                                Sip-on
                            </div>
                            <div className="text-sm text-cyan-600">(Cold)</div>
                        </div>
                    </button>

                    <button
                        onClick={() => handleSymptomSelect("cough")}
                        className={`hover:cursor-pointer border-2 border-cyan-500 rounded-full px-20 py-4 hover:bg-cyan-50 transition-colors ${
                            selectedSymptom === "cough"
                                ? "bg-cyan-50"
                                : "bg-transparent"
                        }`}
                    >
                        <div className="text-center">
                            <div className="text-xl text-cyan-600 font-normal">
                                Ubo
                            </div>
                            <div className="text-sm text-cyan-600">(Cough)</div>
                        </div>
                    </button>
                </div>
            </div>
        </div>
    );
}
