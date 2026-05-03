"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

export default function CoughSuccessPage() {
    const router = useRouter();
    const [queueNumber, setQueueNumber] = useState<number | null>(null);
    const [isSubmitting, setIsSubmitting] = useState(false);

    // Validate and submit to backend
    useEffect(() => {
        const questionFlow = sessionStorage.getItem("questionFlow");
        if (!questionFlow) {
            router.push("/patient");
            return;
        }

        const flow = JSON.parse(questionFlow);
        const timeDiff = Date.now() - flow.timestamp;

        // Invalidate if session is too old (e.g., 30 minutes)
        if (timeDiff > 30 * 60 * 1000 || flow.symptom !== "cough") {
            sessionStorage.clear();
            router.push("/patient");
            return;
        }

        // Submit to backend
        const submitToQueue = async () => {
            setIsSubmitting(true);
            // Set flag BEFORE making the request to prevent duplicate submissions
            sessionStorage.setItem("successViewed", "true");

            // Get patient age
            const patientAge = sessionStorage.getItem("patientAge");

            try {
                const response = await fetch(
                    `${process.env.NEXT_PUBLIC_API_URL}/api/queue/submit`,
                    {
                        method: "POST",
                        headers: {
                            "Content-Type": "application/json",
                        },
                        body: JSON.stringify({
                            symptom: flow.symptom,
                            age: patientAge ? parseInt(patientAge) : null,
                            coughType: flow.coughType,
                            covidExposure: flow.covidExposure,
                            dustFumesExposure: flow.dustFumesExposure,
                            sneezing: flow.sneezing,
                            asthmaHistory: flow.asthmaHistory,
                            bloodSymptoms: flow.bloodSymptoms,
                            heartConditions: flow.heartConditions,
                            shortnessOfBreath: flow.shortnessOfBreath,
                            wheezing: flow.wheezing,
                            feverishChills: flow.feverishChills,
                            chestPain: flow.chestPain,
                            soreThroatFever: flow.soreThroatFever,
                            nightSweatsBlood: flow.nightSweatsBlood,
                            takingMedication: flow.takingMedication,
                        }),
                    },
                );

                const data = await response.json();
                if (data.success) {
                    setQueueNumber(data.queueNumber);
                    sessionStorage.setItem("patientId", data.patientId);
                } else {
                    console.error("Failed to submit to queue:", data);
                }
            } catch (error) {
                console.error("Error submitting to queue:", error);
            } finally {
                setIsSubmitting(false);
            }
        };

        // Only submit once
        if (!sessionStorage.getItem("successViewed")) {
            submitToQueue();
        } else {
            // If already viewed, just get the queue number from sessionStorage
            const storedQueueNumber = sessionStorage.getItem("nextQueueNumber");
            if (storedQueueNumber) {
                setQueueNumber(parseInt(storedQueueNumber));
            }
        }
    }, [router]);

    if (isSubmitting || queueNumber === null) {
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
            {/* Top Left - Patient Queue Number */}
            <div className="absolute top-10 left-10 flex items-center gap-3">
                <div className="bg-cyan-600 text-white text-3xl font-bold px-6 py-3 rounded">
                    {queueNumber ? String(queueNumber).padStart(2, "0") : "..."}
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

            {/* Bottom Left - Logo Placeholder */}
            <div className="absolute bottom-10 left-10">
                <Link
                    href="/"
                    className="w-16 h-16 bg-cyan-600 rounded-full flex items-center justify-center"
                >
                    <span className="text-white text-sm font-bold">OTC</span>
                </Link>
            </div>

            <div className="flex flex-col items-center justify-center min-h-screen">
                <div className="text-center max-w-5xl space-y-4">
                    <h1 className="text-4xl md:text-5xl font-normal text-cyan-600 leading-tight">
                        Palihug duol sa pharmacist. Daghang salamat
                    </h1>
                    <h2 className="text-3xl md:text-4xl font-normal text-cyan-600 leading-tight">
                        Isa ka sa mga naa sa pila. Matawag ra ka tiud-tiud.
                        <br />
                        Daghang salamat sa paghulat.
                    </h2>
                    <p className="text-2xl text-cyan-600 italic">
                        Please proceed to the pharmacist. Thank you.
                    </p>
                    <p className="text-xl text-cyan-600 italic">
                        You're now in the queue. You will be called shortly,
                        thank you for waiting!
                    </p>
                </div>

                {/* Back Button */}
                <div
                    className="mt-10 mx-auto"
                    style={{ width: "calc(2 * (4rem + 12ch) + 1.5rem)" }}
                >
                    <button
                        onClick={() => {
                            sessionStorage.clear();
                            router.push("/");
                        }}
                        className="w-full border-2 border-gray-600 text-gray-700 rounded-full py-4 hover:bg-gray-100 transition-colors hover:cursor-pointer"
                    >
                        <div className="text-center">
                            <div className="text-xl font-normal">Balik</div>
                            <div className="text-sm">(Back)</div>
                        </div>
                    </button>
                </div>
            </div>
        </div>
    );
}
