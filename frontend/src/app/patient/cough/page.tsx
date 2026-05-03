"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

export default function CoughQuestionsPage() {
    const router = useRouter();
    const [currentStep, setCurrentStep] = useState(0);
    const [coughType, setCoughType] = useState<string | null>(null);
    const [selectedAnswer, setSelectedAnswer] = useState<string | null>(null);
    const [queueNumber, setQueueNumber] = useState<number>(1);
    const [isLoading, setIsLoading] = useState(true);
    const [previousStep, setPreviousStep] = useState<number>(0);

    useEffect(() => {
        const hasSymptomSelection = sessionStorage.getItem("selectedSymptom");
        if (!hasSymptomSelection || hasSymptomSelection !== "cough") {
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

        const existingFlow = JSON.parse(
            sessionStorage.getItem("questionFlow") || "{}",
        );

        setPreviousStep(currentStep);

        if (currentStep === 0) {
            // Step 0: Cough with phlegm? (branching question)
            const type = answer === "yes" ? "productive" : "dry";
            const updatedFlow = { ...existingFlow, coughType: type };
            sessionStorage.setItem("questionFlow", JSON.stringify(updatedFlow));
            setCoughType(type);
            setCurrentStep(1);
            setSelectedAnswer(null);
        } else if (currentStep === 1) {
            // Q1: COVID exposure
            const updatedFlow = { ...existingFlow, covidExposure: answer };
            sessionStorage.setItem("questionFlow", JSON.stringify(updatedFlow));
            if (answer === "yes") {
                router.push("/patient/cough/success");
            } else {
                const type = coughType || existingFlow.coughType;
                if (type === "dry") {
                    setCurrentStep(20);
                } else {
                    setCurrentStep(2);
                }
                setSelectedAnswer(null);
            }
        } else if (currentStep === 2) {
            // Q2: Dust/fumes/smoke/swallowed objects
            const updatedFlow = { ...existingFlow, dustFumesExposure: answer };
            sessionStorage.setItem("questionFlow", JSON.stringify(updatedFlow));
            if (answer === "yes") {
                setCurrentStep(3);
            } else {
                setCurrentStep(4);
            }
            setSelectedAnswer(null);
        } else if (currentStep === 3) {
            // Q3: Sneezing/runny nose/nasal congestion
            const updatedFlow = { ...existingFlow, sneezing: answer };
            sessionStorage.setItem("questionFlow", JSON.stringify(updatedFlow));
            router.push("/patient/cough/success");
        } else if (currentStep === 4) {
            // Q4: Blood + symptoms
            const updatedFlow = { ...existingFlow, bloodSymptoms: answer };
            sessionStorage.setItem("questionFlow", JSON.stringify(updatedFlow));
            if (answer === "yes") {
                router.push("/patient/cough/success");
            } else {
                setCurrentStep(5);
                setSelectedAnswer(null);
            }
        } else if (currentStep === 5) {
            // Q5: Heart conditions/pink mucus
            const updatedFlow = { ...existingFlow, heartConditions: answer };
            sessionStorage.setItem("questionFlow", JSON.stringify(updatedFlow));
            if (answer === "yes") {
                router.push("/patient/cough/success");
            } else {
                setCurrentStep(6);
                setSelectedAnswer(null);
            }
        } else if (currentStep === 6) {
            // Q6: Shortness of breath
            const updatedFlow = { ...existingFlow, shortnessOfBreath: answer };
            sessionStorage.setItem("questionFlow", JSON.stringify(updatedFlow));
            if (answer === "yes") {
                setCurrentStep(7);
            } else {
                setCurrentStep(10);
            }
            setSelectedAnswer(null);
        } else if (currentStep === 7) {
            // Q7: Wheezing
            const updatedFlow = { ...existingFlow, wheezing: answer };
            sessionStorage.setItem("questionFlow", JSON.stringify(updatedFlow));
            if (answer === "yes") {
                setCurrentStep(8);
            } else {
                setCurrentStep(9);
            }
            setSelectedAnswer(null);
        } else if (currentStep === 8) {
            // Q8: Feverish/chills/malaise
            const updatedFlow = { ...existingFlow, feverishChills: answer };
            sessionStorage.setItem("questionFlow", JSON.stringify(updatedFlow));
            router.push("/patient/cough/success");
        } else if (currentStep === 9) {
            // Q9: Chest pain during cough/deep breath
            const updatedFlow = { ...existingFlow, chestPain: answer };
            sessionStorage.setItem("questionFlow", JSON.stringify(updatedFlow));
            if (answer === "yes") {
                setCurrentStep(11);
                setSelectedAnswer(null);
            } else {
                router.push("/patient/cough/success");
            }
        } else if (currentStep === 10) {
            // Q10: Sore throat/fever/runny nose/headache
            const updatedFlow = { ...existingFlow, soreThroatFever: answer };
            sessionStorage.setItem("questionFlow", JSON.stringify(updatedFlow));
            if (answer === "yes") {
                router.push("/patient/cough/success");
            } else {
                setCurrentStep(12);
                setSelectedAnswer(null);
            }
        } else if (currentStep === 11) {
            // Q11: Night sweats/cough up blood
            const updatedFlow = { ...existingFlow, nightSweatsBlood: answer };
            sessionStorage.setItem("questionFlow", JSON.stringify(updatedFlow));
            router.push("/patient/cough/success");
        } else if (currentStep === 12) {
            // Q12: Taking medication (productive cough)
            const updatedFlow = { ...existingFlow, takingMedication: answer };
            sessionStorage.setItem("questionFlow", JSON.stringify(updatedFlow));
            router.push("/patient/cough/success");
        }
        // ── DRY COUGH PATH ─────────────────────────────────
        else if (currentStep === 20) {
            // Dry Q2: Dust/fumes/smoke exposure
            const updatedFlow = { ...existingFlow, dustFumesExposure: answer };
            sessionStorage.setItem("questionFlow", JSON.stringify(updatedFlow));
            if (answer === "yes") {
                setCurrentStep(21);
            } else {
                setCurrentStep(23);
            }
            setSelectedAnswer(null);
        } else if (currentStep === 21) {
            // Dry Q3: Sneezing/runny nose/nasal congestion
            const updatedFlow = { ...existingFlow, sneezing: answer };
            sessionStorage.setItem("questionFlow", JSON.stringify(updatedFlow));
            if (answer === "yes") {
                setCurrentStep(22);
                setSelectedAnswer(null);
            } else {
                router.push("/patient/cough/success");
            }
        } else if (currentStep === 22) {
            // Dry Q3a: Family history of asthma
            const updatedFlow = { ...existingFlow, asthmaHistory: answer };
            sessionStorage.setItem("questionFlow", JSON.stringify(updatedFlow));
            router.push("/patient/cough/success");
        } else if (currentStep === 23) {
            // Dry Q4: Fever, runny nose, & sore throat
            const updatedFlow = { ...existingFlow, soreThroatFever: answer };
            sessionStorage.setItem("questionFlow", JSON.stringify(updatedFlow));
            if (answer === "yes") {
                router.push("/patient/cough/success");
            } else {
                setCurrentStep(24);
                setSelectedAnswer(null);
            }
        } else if (currentStep === 24) {
            // Dry Q5: Taking medication
            const updatedFlow = { ...existingFlow, takingMedication: answer };
            sessionStorage.setItem("questionFlow", JSON.stringify(updatedFlow));
            router.push("/patient/cough/success");
        }
    };

    const handleBack = () => {
        if (currentStep === 0) {
            router.push("/patient");
        } else if (currentStep === 1) {
            setCurrentStep(0);
            setSelectedAnswer(null);
        }
        // Productive cough back navigation
        else if (currentStep === 3 || currentStep === 4) {
            setCurrentStep(2);
            setSelectedAnswer(null);
        } else if (currentStep === 7 || currentStep === 10) {
            setCurrentStep(6);
            setSelectedAnswer(null);
        } else if (currentStep === 8 || currentStep === 9) {
            setCurrentStep(7);
            setSelectedAnswer(null);
        } else if (currentStep === 11) {
            setCurrentStep(9);
            setSelectedAnswer(null);
        } else if (currentStep === 12) {
            setCurrentStep(10);
            setSelectedAnswer(null);
        }
        // Dry cough back navigation
        else if (currentStep === 20) {
            setCurrentStep(1);
            setSelectedAnswer(null);
        } else if (currentStep === 21 || currentStep === 23) {
            setCurrentStep(20);
            setSelectedAnswer(null);
        } else if (currentStep === 22) {
            setCurrentStep(21);
            setSelectedAnswer(null);
        } else if (currentStep === 24) {
            setCurrentStep(23);
            setSelectedAnswer(null);
        }
        // Default back (for productive cough sequential steps like 2→1, 5→4, 6→5)
        else {
            setCurrentStep(currentStep - 1);
            setSelectedAnswer(null);
        }
    };

    const renderQuestion = () => {
        const renderButtons = () => (
            <div className="flex flex-wrap justify-center gap-2 max-w-2xl mx-auto">
                <button
                    onClick={() => handleAnswerSelect("yes")}
                    className="border-2 border-cyan-500 rounded-full px-12 py-1 hover:bg-cyan-50 transition-colors hover:cursor-pointer"
                >
                    <div className="text-center">
                        <div className="text-xl text-cyan-600 font-normal">
                            Oo
                        </div>
                        <div className="text-xs text-cyan-600">(Yes)</div>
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
                        <div className="text-xs text-cyan-600">(No)</div>
                    </div>
                </button>
            </div>
        );

        // Step 0: Cough type branching (phlegm question)
        if (currentStep === 0) {
            return (
                <>
                    <div className="text-center mb-12">
                        <h1 className="text-4xl md:text-5xl font-normal text-cyan-600 mb-4 leading-tight">
                            Ubo nga adunay hukal?
                        </h1>
                        <p className="text-xl md:text-2xl text-cyan-600 italic">
                            Cough with phlegm?
                        </p>
                    </div>
                    {renderButtons()}
                </>
            );
        }
        // Q1: COVID exposure
        else if (currentStep === 1) {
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
                    {renderButtons()}
                </>
            );
        }
        // Q2: Dust/fumes/smoke/swallowed objects (productive step 2 / dry step 20)
        else if (currentStep === 2 || currentStep === 20) {
            return (
                <>
                    <div className="text-center mb-12">
                        <h1 className="text-4xl md:text-5xl font-normal text-cyan-600 mb-4 leading-tight">
                            Na-expose ka ba o nakaginhawa ka ba sa abog, aso, o
                            sigarilyo? O nakatulon ka ba sa gagmay nga butang o
                            pagkaon?
                        </h1>
                        <p className="text-xl md:text-2xl text-cyan-600 italic">
                            Were you exposed to or did you inhale dust, fumes,
                            or cigarette smoke? Or did you swallow small objects
                            or food particles?
                        </p>
                    </div>
                    {renderButtons()}
                </>
            );
        }
        // Q3: Sneezing/runny nose/nasal congestion (productive step 3 / dry step 21)
        else if (currentStep === 3 || currentStep === 21) {
            return (
                <>
                    <div className="text-center mb-12">
                        <h1 className="text-4xl md:text-5xl font-normal text-cyan-600 mb-4 leading-tight">
                            Nay-an ka ba, nag-agos ang ilong, o nagsul-ob ang
                            ilong?
                        </h1>
                        <p className="text-xl md:text-2xl text-cyan-600 italic">
                            Is it accompanied by sneezing, runny nose, or nasal
                            congestion?
                        </p>
                    </div>
                    {renderButtons()}
                </>
            );
        }
        // Q4: Blood + symptoms
        else if (currentStep === 4) {
            return (
                <>
                    <div className="text-center mb-12">
                        <h1 className="text-4xl md:text-5xl font-normal text-cyan-600 mb-4 leading-tight">
                            Dunay dugo ang imo ubo ug nakasinati ka ba niini?
                        </h1>
                        <p className="text-xl md:text-2xl text-cyan-600 italic mb-8">
                            Was the coughing accompanied by blood and any of the
                            following symptoms?
                        </p>
                        <ul className="text-left text-cyan-600 text-xl mb-8 space-y-3 max-w-md mx-auto">
                            <li>• Sakit sa Dughan (Sharp chest pains)</li>
                            <li>• Paspas nga Pitik (Rapid heartbeat)</li>
                            <li>• Hubag sa mga Tiil (Swelling of the legs)</li>
                            <li>
                                • Kalit nga Lisud Pagginhawa (Sudden shortness
                                of breath)
                            </li>
                        </ul>
                    </div>
                    {renderButtons()}
                </>
            );
        }
        // Q5: Heart conditions/pink mucus
        else if (currentStep === 5) {
            return (
                <>
                    <div className="text-center mb-12">
                        <h1 className="text-4xl md:text-5xl font-normal text-cyan-600 mb-4 leading-tight">
                            May sakit ka ba sa kasingkasing, o nag-igwa ang
                            imong ubo ug pink nga laway o plema?
                        </h1>
                        <p className="text-xl md:text-2xl text-cyan-600 italic">
                            Are you suffering from any heart conditions, or did
                            your cough produce pink mucus or phlegm?
                        </p>
                    </div>
                    {renderButtons()}
                </>
            );
        }
        // Q6: Shortness of breath
        else if (currentStep === 6) {
            return (
                <>
                    <div className="text-center mb-12">
                        <h1 className="text-4xl md:text-5xl font-normal text-cyan-600 mb-4 leading-tight">
                            Lisud ka ba pagginhawa kung nag-ubo ka?
                        </h1>
                        <p className="text-xl md:text-2xl text-cyan-600 italic">
                            Are your coughs accompanied by shortness of breath?
                        </p>
                    </div>
                    {renderButtons()}
                </>
            );
        }
        // Q7: Wheezing
        else if (currentStep === 7) {
            return (
                <>
                    <div className="text-center mb-12">
                        <h1 className="text-4xl md:text-5xl font-normal text-cyan-600 mb-4 leading-tight">
                            Nagahingal-hingal ka ba kung nag-ubo?
                        </h1>
                        <p className="text-xl md:text-2xl text-cyan-600 italic">
                            Are your coughs accompanied by wheezing?
                        </p>
                    </div>
                    {renderButtons()}
                </>
            );
        }
        // Q8: Feverish/chills/malaise
        else if (currentStep === 8) {
            return (
                <>
                    <div className="text-center mb-12">
                        <h1 className="text-4xl md:text-5xl font-normal text-cyan-600 mb-4 leading-tight">
                            Gibati nimo nga nag-hilanat, nag-kalagtok, o
                            nag-malaise ug kakulangan sa komportable?
                        </h1>
                        <p className="text-xl md:text-2xl text-cyan-600 italic">
                            Do you feel feverish, experience chills, or have
                            malaise and discomfort?
                        </p>
                    </div>
                    {renderButtons()}
                </>
            );
        }
        // Q9: Chest pain during cough/deep breath
        else if (currentStep === 9) {
            return (
                <>
                    <div className="text-center mb-12">
                        <h1 className="text-4xl md:text-5xl font-normal text-cyan-600 mb-4 leading-tight">
                            Nakasinati ka ba ug sakit sa dughan kung nag-ubo o
                            nagginhawa og lawom?
                        </h1>
                        <p className="text-xl md:text-2xl text-cyan-600 italic">
                            Do you experience chest pain during coughing or when
                            taking a deep breath?
                        </p>
                    </div>
                    {renderButtons()}
                </>
            );
        }
        // Q10: Sore throat/fever/runny nose/headache
        else if (currentStep === 10) {
            return (
                <>
                    <div className="text-center mb-12">
                        <h1 className="text-4xl md:text-5xl font-normal text-cyan-600 mb-4 leading-tight">
                            May sakit ka ba sa tutunlan, hilanat, nag-agos ang
                            ilong, o sakit sa ulo?
                        </h1>
                        <p className="text-xl md:text-2xl text-cyan-600 italic">
                            Do you have a sore throat, fever, runny nose, or
                            headache?
                        </p>
                    </div>
                    {renderButtons()}
                </>
            );
        }
        // Q11: Night sweats/cough up blood
        else if (currentStep === 11) {
            return (
                <>
                    <div className="text-center mb-12">
                        <h1 className="text-4xl md:text-5xl font-normal text-cyan-600 mb-4 leading-tight">
                            Nag-hingwa ka ba og sobra sa gabii o nag-ubo ka ug
                            dugo?
                        </h1>
                        <p className="text-xl md:text-2xl text-cyan-600 italic">
                            Do you sweat excessively at night or cough up blood?
                        </p>
                    </div>
                    {renderButtons()}
                </>
            );
        }
        // Q12: Taking medication (productive step 12 / dry step 24)
        else if (currentStep === 12 || currentStep === 24) {
            return (
                <>
                    <div className="text-center mb-12">
                        <h1 className="text-4xl md:text-5xl font-normal text-cyan-600 mb-4 leading-tight">
                            Nag-inom ka ba ug bisan unsang tambal karon?
                        </h1>
                        <p className="text-xl md:text-2xl text-cyan-600 italic">
                            Are you taking any medication?
                        </p>
                    </div>
                    {renderButtons()}
                </>
            );
        }
        // Dry Q3a: Family history of asthma (step 22)
        else if (currentStep === 22) {
            return (
                <>
                    <div className="text-center mb-12">
                        <h1 className="text-4xl md:text-5xl font-normal text-cyan-600 mb-4 leading-tight">
                            Naa ba kay kapamilya nga adunay asthma?
                        </h1>
                        <p className="text-xl md:text-2xl text-cyan-600 italic">
                            Do you have a family history of asthma?
                        </p>
                    </div>
                    {renderButtons()}
                </>
            );
        }
        // Dry Q4: Fever, runny nose, & sore throat (step 23)
        else if (currentStep === 23) {
            return (
                <>
                    <div className="text-center mb-12">
                        <h1 className="text-4xl md:text-5xl font-normal text-cyan-600 mb-4 leading-tight">
                            Aduna ba kay hilanat, sip-on, og sakit sa
                            tutunlan?
                        </h1>
                        <p className="text-xl md:text-2xl text-cyan-600 italic">
                            Do you have fever, runny nose, & sore throat?
                        </p>
                    </div>
                    {renderButtons()}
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
