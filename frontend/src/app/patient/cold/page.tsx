"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

export default function ColdQuestionsPage() {
    const router = useRouter();
    const [currentStep, setCurrentStep] = useState(1);
    const [selectedAnswer, setSelectedAnswer] = useState<string | null>(null);
    const [queueNumber, setQueueNumber] = useState<number>(1);
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
        const hasSymptomSelection = sessionStorage.getItem("selectedSymptom");
        if (!hasSymptomSelection || hasSymptomSelection !== "cold") {
            router.push("/patient");
            return;
        }

        const storedQueueNumber = sessionStorage.getItem("nextQueueNumber");
        if (storedQueueNumber) {
            setQueueNumber(parseInt(storedQueueNumber));
        }

        setIsLoading(false);
    }, [router]);

    const handleAnswerSelect = (answer: string) => {
        setSelectedAnswer(answer);

        // Store answer in session storage
        const existingFlow = JSON.parse(
            sessionStorage.getItem("questionFlow") || "{}",
        );

        if (currentStep === 1) {
            // Q1: COVID exposure
            const updatedFlow = {
                ...existingFlow,
                covidExposure: answer,
            };
            sessionStorage.setItem("questionFlow", JSON.stringify(updatedFlow));

            if (answer === "yes") {
                // Go directly to success page if exposed to COVID
                router.push("/patient/cold/success");
            } else {
                // Go to next question if not exposed
                setCurrentStep(2);
                setSelectedAnswer(null);
            }
        } else if (currentStep === 2) {
            // Q2: Additional symptoms (fever, muscle soreness, tiredness, sore throat)
            const updatedFlow = {
                ...existingFlow,
                additionalSymptoms: answer,
            };
            sessionStorage.setItem("questionFlow", JSON.stringify(updatedFlow));

            if (answer === "yes") {
                // Go to Q3: Mild and gradual?
                setCurrentStep(3);
                setSelectedAnswer(null);
            } else {
                // Go to Q4: Allergen exposure?
                setCurrentStep(4);
                setSelectedAnswer(null);
            }
        } else if (currentStep === 3) {
            // Q3: Mild and gradual symptoms?
            const updatedFlow = {
                ...existingFlow,
                mildAndGradual: answer,
            };
            sessionStorage.setItem("questionFlow", JSON.stringify(updatedFlow));
            // Both yes and no go to success page
            router.push("/patient/cold/success");
        } else if (currentStep === 4) {
            // Q4: Allergen exposure?
            const updatedFlow = {
                ...existingFlow,
                allergenExposure: answer,
            };
            sessionStorage.setItem("questionFlow", JSON.stringify(updatedFlow));
            // Both yes and no go to success page
            router.push("/patient/cold/success");
        }
    };

    const handleBack = () => {
        if (currentStep > 1) {
            // Special handling for step 4 (allergen) - should go back to step 2, not step 3
            if (currentStep === 4) {
                setCurrentStep(2);
            } else {
                setCurrentStep(currentStep - 1);
            }
            setSelectedAnswer(null);
        } else {
            router.push("/patient");
        }
    };

    const renderQuestion = () => {
        // Q1: COVID exposure
        if (currentStep === 1) {
            return (
                <>
                    <div className="text-center mb-12">
                        <h1 className="text-4xl md:text-5xl font-normal text-cyan-600 mb-4 leading-tight">
                            Na-expose ka ba sa COVID-19 karon bag-o?
                        </h1>
                        <p className="text-xl md:text-2xl text-cyan-600 italic">
                            Have you been exposed to COVID-19 recently?
                        </p>
                    </div>

                    <div className="flex flex-wrap justify-center gap-2 max-w-2xl mx-auto">
                        <button
                            onClick={() => handleAnswerSelect("yes")}
                            className="border-2 border-cyan-500 rounded-full px-12 py-1 hover:bg-cyan-50 transition-colors hover:cursor-pointer"
                        >
                            <div className="text-center">
                                <div className="text-xl text-cyan-600 font-normal">
                                    Oo
                                </div>
                                <div className="text-xs text-cyan-600">
                                    (Yes)
                                </div>
                            </div>
                        </button>

                        <button
                            onClick={() => handleAnswerSelect("no")}
                            className="border-2 border-cyan-500 rounded-full px-12 py-1 hover:bg-cyan-50 transition-colors hover:cursor-pointer"
                        >
                            <div className="text-center">
                                <div className="text-xl text-cyan-600 font-normal">
                                    Dili
                                </div>
                                <div className="text-xs text-cyan-600">
                                    (No)
                                </div>
                            </div>
                        </button>
                    </div>
                </>
            );
        }

        // Q2: Additional symptoms (fever, muscle soreness, tiredness, sore throat)
        else if (currentStep === 2) {
            return (
                <>
                    <div className="text-center mb-12">
                        <h1 className="text-4xl md:text-5xl font-normal text-cyan-600 mb-4 leading-tight">
                            Nakasinati ka ba niini?
                        </h1>
                        <p className="text-xl md:text-2xl text-cyan-600 italic mb-8">
                            Have you experienced these?
                        </p>
                        <ul className="text-left text-cyan-600 text-xl mb-8 space-y-3 max-w-md mx-auto">
                            <li>• Hilanat (Fever)</li>
                            <li>• Sakit sa Lawas (Muscle Soreness)</li>
                            <li>• Gikapoy (Tiredness/Exhaustion)</li>
                            <li>• Sakit sa Tutunlan (Sore Throat)</li>
                        </ul>
                    </div>

                    <div className="flex flex-wrap justify-center gap-2 max-w-2xl mx-auto">
                        <button
                            onClick={() => handleAnswerSelect("yes")}
                            className="border-2 border-cyan-500 rounded-full px-12 py-1 hover:bg-cyan-50 transition-colors hover:cursor-pointer"
                        >
                            <div className="text-center">
                                <div className="text-xl text-cyan-600 font-normal">
                                    Oo
                                </div>
                                <div className="text-xs text-cyan-600">
                                    (Yes)
                                </div>
                            </div>
                        </button>

                        <button
                            onClick={() => handleAnswerSelect("no")}
                            className="border-2 border-cyan-500 rounded-full px-12 py-1 hover:bg-cyan-50 transition-colors hover:cursor-pointer"
                        >
                            <div className="text-center">
                                <div className="text-xl text-cyan-600 font-normal">
                                    Dili
                                </div>
                                <div className="text-xs text-cyan-600">
                                    (No)
                                </div>
                            </div>
                        </button>
                    </div>
                </>
            );
        }

        // Q3: Mild and gradual symptoms? (only shown if Q2 was Yes)
        else if (currentStep === 3) {
            return (
                <>
                    <div className="text-center mb-12">
                        <h1 className="text-4xl md:text-5xl font-normal text-cyan-600 mb-4 leading-tight">
                            Hinay ra ba ug anam-anam lang ba ni nga nag-develop?
                        </h1>
                        <p className="text-xl md:text-2xl text-cyan-600 italic">
                            Are they mild and did they develop gradually?
                        </p>
                    </div>

                    <div className="flex flex-wrap justify-center gap-2 max-w-2xl mx-auto">
                        <button
                            onClick={() => handleAnswerSelect("yes")}
                            className="border-2 border-cyan-500 rounded-full px-12 py-1 hover:bg-cyan-50 transition-colors hover:cursor-pointer"
                        >
                            <div className="text-center">
                                <div className="text-xl text-cyan-600 font-normal">
                                    Oo
                                </div>
                                <div className="text-xs text-cyan-600">
                                    (Yes)
                                </div>
                            </div>
                        </button>

                        <button
                            onClick={() => handleAnswerSelect("no")}
                            className="border-2 border-cyan-500 rounded-full px-12 py-1 hover:bg-cyan-50 transition-colors hover:cursor-pointer"
                        >
                            <div className="text-center">
                                <div className="text-xl text-cyan-600 font-normal">
                                    Dili
                                </div>
                                <div className="text-xs text-cyan-600">
                                    (No)
                                </div>
                            </div>
                        </button>
                    </div>
                </>
            );
        }

        // Q4: Allergen exposure? (only shown if Q2 was No)
        else if (currentStep === 4) {
            return (
                <>
                    <div className="text-center mb-12">
                        <h1 className="text-4xl md:text-5xl font-normal text-cyan-600 mb-4 leading-tight">
                            Na-expose ka ba sa bisan unsang allergen?
                        </h1>
                        <p className="text-xl md:text-2xl text-cyan-600 italic mb-4">
                            Have you been exposed to any type of allergen?
                        </p>
                        <p className="text-lg text-cyan-600 italic">
                            (e.g. pollen, dust, chemicals or animal fur)
                        </p>
                    </div>

                    <div className="flex flex-wrap justify-center gap-2 max-w-2xl mx-auto">
                        <button
                            onClick={() => handleAnswerSelect("yes")}
                            className="border-2 border-cyan-500 rounded-full px-12 py-1 hover:bg-cyan-50 transition-colors hover:cursor-pointer"
                        >
                            <div className="text-center">
                                <div className="text-xl text-cyan-600 font-normal">
                                    Oo
                                </div>
                                <div className="text-xs text-cyan-600">
                                    (Yes)
                                </div>
                            </div>
                        </button>

                        <button
                            onClick={() => handleAnswerSelect("no")}
                            className="border-2 border-cyan-500 rounded-full px-12 py-1 hover:bg-cyan-50 transition-colors hover:cursor-pointer"
                        >
                            <div className="text-center">
                                <div className="text-xl text-cyan-600 font-normal">
                                    Dili
                                </div>
                                <div className="text-xs text-cyan-600">
                                    (No)
                                </div>
                            </div>
                        </button>
                    </div>
                </>
            );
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
                    {queueNumber.toString().padStart(2, "0")}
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

            <div className="absolute bottom-10 left-10">
                <Link
                    href="/"
                    className="w-16 h-16 bg-cyan-600 rounded-full flex items-center justify-center"
                >
                    <span className="text-white text-sm font-bold">OTC</span>
                </Link>
            </div>

            {/* Main Content */}
            <div className="flex flex-col items-center justify-center min-h-screen px-8">
                {renderQuestion()}

                <div className="mt-3">
                    <button
                        onClick={handleBack}
                        className="border-2 border-gray-600 text-gray-700 rounded-full px-26 py-1 hover:bg-gray-100 transition-colors hover:cursor-pointer"
                    >
                        <div className="text-center">
                            <div className="text-lg font-normal">Balik</div>
                            <div className="text-xs">(Back)</div>
                        </div>
                    </button>
                </div>
            </div>
        </div>
    );
}
