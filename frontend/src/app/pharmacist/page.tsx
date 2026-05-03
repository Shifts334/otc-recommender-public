"use client";

import Link from "next/link";
import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase";

interface Patient {
    id: string;
    queueNumber: number;
    symptom: string;
    age?: number;
    // Cold-specific fields
    covidExposure?: string;
    additionalSymptoms?: string;
    mildAndGradual?: string;
    allergenExposure?: string;
    // Cough-specific fields
    coughType?: string;
    dustFumesExposure?: string;
    sneezing?: string;
    asthmaHistory?: string;
    bloodSymptoms?: string;
    heartConditions?: string;
    shortnessOfBreath?: string;
    wheezing?: string;
    feverishChills?: string;
    chestPain?: string;
    soreThroatFever?: string;
    nightSweatsBlood?: string;
    takingMedication?: string;
    timestamp: number;
    status: string;
}

export default function PharmacistDashboard() {
    const [user, setUser] = useState<any>(null);
    const [authLoading, setAuthLoading] = useState(true);
    const router = useRouter();
    const supabase = createClient();

    const [isChatOpen, setIsChatOpen] = useState(() => {
        // Initialize from localStorage, default to true if not set
        if (typeof window !== "undefined") {
            const saved = localStorage.getItem("pharmacist_chat_open");
            return saved !== null ? saved === "true" : true;
        }
        return true;
    });
    const [isQueueOpen, setIsQueueOpen] = useState(() => {
        // Initialize from localStorage, default to true if not set
        if (typeof window !== "undefined") {
            const saved = localStorage.getItem("pharmacist_queue_open");
            return saved !== null ? saved === "true" : true;
        }
        return true;
    });
    const [patients, setPatients] = useState<Patient[]>([]);
    const [selectedPatient, setSelectedPatient] = useState<Patient | null>(
        null,
    );
    const [selectedPatientId, setSelectedPatientId] = useState<string | null>(
        () => {
            // Initialize from localStorage
            if (typeof window !== "undefined") {
                return localStorage.getItem("pharmacist_selected_patient");
            }
            return null;
        },
    );
    const [loading, setLoading] = useState(true);
    const [showCompleteModal, setShowCompleteModal] = useState(false);
    const [completing, setCompleting] = useState(false);
    const [currentPage, setCurrentPage] = useState(() => {
        // Initialize from localStorage
        if (typeof window !== "undefined") {
            const saved = localStorage.getItem("pharmacist_current_page");
            return saved ? parseInt(saved, 10) : 1;
        }
        return 1;
    });
    const patientsPerPage = 10;
    const [showLogoPopover, setShowLogoPopover] = useState(false);
    const [showSettingsModal, setShowSettingsModal] = useState(false);
    const [selectedSettingsTab, setSelectedSettingsTab] = useState<
        "patients" | "ai" | "account"
    >("patients");
    const [allPatients, setAllPatients] = useState<Patient[]>([]);

    // Account settings state
    const [accountView, setAccountView] = useState<
        "main" | "email" | "password"
    >("main");
    const [newEmail, setNewEmail] = useState("");
    const [currentPassword, setCurrentPassword] = useState("");
    const [newPassword, setNewPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [accountError, setAccountError] = useState<string | null>(null);
    const [accountSuccess, setAccountSuccess] = useState<string | null>(null);
    const [accountLoading, setAccountLoading] = useState(false);

    // AI Recommendation state
    interface AIRecommendation {
        recommendedMedication: string;
        medicationDetails: string;
        recommendedOptions: Array<{ name: string; dose: string }>;
        referToDoctor: boolean;
        referralReason: string;
    }
    const [aiRecommendation, setAiRecommendation] = useState<AIRecommendation | null>(null);
    const [recommendationLoading, setRecommendationLoading] = useState(false);
    const [recommendationError, setRecommendationError] = useState<string | null>(null);

    // Chat state
    interface ChatMessage {
        role: "user" | "assistant";
        content: string;
        timestamp: number;
    }
    const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
    const [isChatLoading, setIsChatLoading] = useState(false);
    const [chatInput, setChatInput] = useState("");
    const messagesEndRef = useRef<HTMLDivElement>(null);
    const isInitialLoad = useRef(true);
    const prevSymptom = useRef<string | undefined>(undefined);
    const [shouldAnimate, setShouldAnimate] = useState(false);

    // Dynamic premade questions based on patient symptom
    const getPremadeQuestions = () => {
        return [
            "What is the pediatric dose?",
            "What is the maximum dose in a day?",
            "What food and other drugs should be avoided?",
        ];
    };

    const premadeQuestions = getPremadeQuestions();

    // Check authentication on mount
    useEffect(() => {
        const checkUser = async () => {
            const {
                data: { session },
            } = await supabase.auth.getSession();

            if (!session) {
                router.push("/pharmacist/login");
                return;
            }

            setUser(session.user);
            setAuthLoading(false);
        };

        checkUser();

        // Listen for auth changes
        const {
            data: { subscription },
        } = supabase.auth.onAuthStateChange((_event, session) => {
            if (!session) {
                router.push("/pharmacist/login");
            } else {
                setUser(session.user);
                setAuthLoading(false);
            }
        });

        return () => subscription.unsubscribe();
    }, [router, supabase]);

    // Track symptom changes for animation
    useEffect(() => {
        if (isInitialLoad.current) {
            isInitialLoad.current = false;
            prevSymptom.current = selectedPatient?.symptom;
            return;
        }

        if (prevSymptom.current !== selectedPatient?.symptom) {
            setShouldAnimate(true);
            prevSymptom.current = selectedPatient?.symptom;
            // Reset animation state after animation completes
            const timer = setTimeout(() => {
                setShouldAnimate(false);
            }, 600); // Slightly longer than animation duration
            return () => clearTimeout(timer);
        }
    }, [selectedPatient?.symptom]);

    // Save chat state to localStorage whenever it changes
    useEffect(() => {
        localStorage.setItem("pharmacist_chat_open", String(isChatOpen));
    }, [isChatOpen]);

    // Save queue state to localStorage whenever it changes
    useEffect(() => {
        localStorage.setItem("pharmacist_queue_open", String(isQueueOpen));
    }, [isQueueOpen]);

    // Save current page to localStorage whenever it changes
    useEffect(() => {
        localStorage.setItem("pharmacist_current_page", String(currentPage));
    }, [currentPage]);

    // Fetch patients from backend
    useEffect(() => {
        const fetchPatients = async () => {
            try {
                const response = await fetch(
                    `${process.env.NEXT_PUBLIC_API_URL}/api/queue`,
                );
                const data = await response.json();
                setPatients(data);

                // Preserve selected patient across refreshes
                if (selectedPatientId) {
                    const stillExists = data.find(
                        (p: Patient) => p.id === selectedPatientId,
                    );
                    if (stillExists) {
                        setSelectedPatient(stillExists);
                    } else {
                        // Selected patient was completed/removed, select first patient
                        if (data.length > 0) {
                            setSelectedPatient(data[0]);
                            setSelectedPatientId(data[0].id);
                            localStorage.setItem(
                                "pharmacist_selected_patient",
                                data[0].id,
                            );
                        } else {
                            setSelectedPatient(null);
                            setSelectedPatientId(null);
                            localStorage.removeItem(
                                "pharmacist_selected_patient",
                            );
                        }
                    }
                } else if (data.length > 0 && !selectedPatient) {
                    // First load, select first patient
                    setSelectedPatient(data[0]);
                    setSelectedPatientId(data[0].id);
                    localStorage.setItem(
                        "pharmacist_selected_patient",
                        data[0].id,
                    );
                }
            } catch (error) {
                console.error("Error fetching patients:", error);
            } finally {
                setLoading(false);
            }
        };

        fetchPatients();
        // Poll every 5 seconds for updates
        const interval = setInterval(fetchPatients, 5000);
        return () => clearInterval(interval);
    }, [selectedPatientId]);

    // Fetch AI recommendation when selectedPatient changes (for auto-selection cases)
    useEffect(() => {
        if (selectedPatient && !aiRecommendation && !recommendationLoading) {
            fetchAIRecommendation(selectedPatient);
        }
    }, [selectedPatient?.id]);

    // Fetch chat history when selectedPatient changes
    useEffect(() => {
        if (selectedPatient) {
            fetchPatientChatHistory(selectedPatient.id);
        } else {
            setChatMessages([]);
        }
    }, [selectedPatient?.id]);

    // Fetch AI recommendation when patient is selected
    const fetchAIRecommendation = async (patient: Patient) => {
        setRecommendationLoading(true);
        setRecommendationError(null);
        setAiRecommendation(null);
        
        try {
            const response = await fetch(
                `${process.env.NEXT_PUBLIC_API_URL}/api/queue/recommend`,
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                    },
                    body: JSON.stringify({ patient }),
                }
            );
            
            const data = await response.json();
            
            if (data.success) {
                setAiRecommendation(data.recommendation);
            } else {
                setRecommendationError(data.error || "Failed to get recommendation");
            }
        } catch (error) {
            console.error("Error fetching AI recommendation:", error);
            setRecommendationError("Unable to connect to recommendation service");
        } finally {
            setRecommendationLoading(false);
        }
    };

    // Fetch chat history for a patient from the backend
    const fetchPatientChatHistory = async (patientId: string) => {
        try {
            const response = await fetch(
                `${process.env.NEXT_PUBLIC_API_URL}/api/chat/${patientId}`
            );
            const data = await response.json();
            
            if (data.success) {
                setChatMessages(data.chatHistory || []);
            } else {
                setChatMessages([]);
            }
        } catch (error) {
            console.error("Error fetching chat history:", error);
            setChatMessages([]);
        }
    };

    const handlePatientSelect = (patient: Patient) => {
        setSelectedPatient(patient);
        setSelectedPatientId(patient.id);
        localStorage.setItem("pharmacist_selected_patient", patient.id);
        // Fetch AI recommendation for the selected patient
        fetchAIRecommendation(patient);
        // Fetch chat history for the selected patient
        fetchPatientChatHistory(patient.id);
    };

    const handleComplete = async () => {
        if (!selectedPatient) return;

        setCompleting(true);
        try {
            const response = await fetch(
                `${process.env.NEXT_PUBLIC_API_URL}/api/queue/${selectedPatient.id}/serve`,
                {
                    method: "PATCH",
                    headers: {
                        "Content-Type": "application/json",
                    },
                    body: JSON.stringify({
                        pharmacistEmail: user?.email || "unknown",
                    }),
                },
            );

            if (response.ok) {
                // Refresh patient list
                const patientsResponse = await fetch(
                    `${process.env.NEXT_PUBLIC_API_URL}/api/queue`,
                );
                const data = await patientsResponse.json();
                setPatients(data);

                // Select next patient or clear if none available
                if (data.length > 0) {
                    setSelectedPatient(data[0]);
                    setSelectedPatientId(data[0].id);
                    localStorage.setItem(
                        "pharmacist_selected_patient",
                        data[0].id,
                    );
                } else {
                    setSelectedPatient(null);
                    setSelectedPatientId(null);
                    localStorage.removeItem("pharmacist_selected_patient");
                }
                setShowCompleteModal(false);

                // Reset chat messages and AI recommendation (backend already cleared)
                setChatMessages([]);
                setAiRecommendation(null);
                setRecommendationError(null);
            }
        } catch (error) {
            console.error("Error completing patient:", error);
        } finally {
            setCompleting(false);
        }
    };

    const sendChatMessage = async (messageText: string) => {
        if (!messageText.trim() || !selectedPatient) return;

        // Add user message optimistically for immediate UI feedback
        const userMessage: ChatMessage = {
            role: "user",
            content: messageText,
            timestamp: Date.now(),
        };
        setChatMessages((prev) => [...prev, userMessage]);
        setIsChatLoading(true);

        try {
            const response = await fetch(
                `${process.env.NEXT_PUBLIC_API_URL}/api/chat`,
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                    },
                    body: JSON.stringify({
                        message: messageText,
                        patientId: selectedPatient.id,
                    }),
                },
            );

            const data = await response.json();

            if (data.success) {
                // Use the full chat history from the backend to stay in sync
                if (data.chatHistory) {
                    setChatMessages(data.chatHistory);
                } else {
                    // Fallback: add AI message manually
                    const aiMessage: ChatMessage = {
                        role: "assistant",
                        content: data.message,
                        timestamp: data.timestamp,
                    };
                    setChatMessages((prev) => [...prev, aiMessage]);
                }
            } else {
                // Check if quota exceeded
                if (data.quotaExceeded || response.status === 429) {
                    const quotaMessage: ChatMessage = {
                        role: "assistant",
                        content:
                            "Service quota exceeded. The limit has been reached. Please try again later.",
                        timestamp: Date.now(),
                    };
                    setChatMessages((prev) => [...prev, quotaMessage]);
                } else {
                    // Handle general error
                    const errorMessage: ChatMessage = {
                        role: "assistant",
                        content:
                            "Sorry, I couldn't process that request. Please try again.",
                        timestamp: Date.now(),
                    };
                    setChatMessages((prev) => [...prev, errorMessage]);
                }
            }
        } catch (error) {
            console.error("Chat error:", error);
            const errorMessage: ChatMessage = {
                role: "assistant",
                content:
                    "Sorry, I'm having trouble connecting. Please try again.",
                timestamp: Date.now(),
            };
            setChatMessages((prev) => [...prev, errorMessage]);
        } finally {
            setIsChatLoading(false);
        }
    };

    const handlePremadeQuestion = async (question: string) => {
        await sendChatMessage(question);
    };

    const handleSendMessage = async () => {
        if (!chatInput.trim() || isChatLoading) return;
        const message = chatInput;
        setChatInput("");
        await sendChatMessage(message);
    };

    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    };

    // Auto-scroll when new messages arrive
    useEffect(() => {
        if (chatMessages.length > 0 || isChatLoading) {
            scrollToBottom();
        }
    }, [chatMessages, isChatLoading]);

    // Fetch all patients (including completed) when settings modal opens on Patients tab
    useEffect(() => {
        if (showSettingsModal && selectedSettingsTab === "patients") {
            const fetchAllPatients = async () => {
                try {
                    const response = await fetch(
                        `${process.env.NEXT_PUBLIC_API_URL}/api/queue/all`,
                    );
                    const data = await response.json();
                    setAllPatients(data);
                } catch (error) {
                    console.error("Error fetching all patients:", error);
                }
            };
            fetchAllPatients();
        }
    }, [showSettingsModal, selectedSettingsTab]);

    // Check for end-of-shift reset and log out if needed
    useEffect(() => {
        const checkResetStatus = async () => {
            try {
                const response = await fetch(
                    `${process.env.NEXT_PUBLIC_API_URL}/api/reset-status`,
                );
                const data = await response.json();

                // Check if a reset has occurred since last check
                const lastCheck = localStorage.getItem("last_reset_check");
                const lastResetTime = data.lastResetTime;

                if (lastCheck && lastResetTime > parseInt(lastCheck)) {
                    // Reset occurred, log out
                    localStorage.removeItem("last_reset_check");
                    await supabase.auth.signOut();
                    router.push("/pharmacist/login");
                } else {
                    // Update last check time
                    localStorage.setItem(
                        "last_reset_check",
                        Date.now().toString(),
                    );
                }
            } catch (error) {
                console.error("Error checking reset status:", error);
            }
        };

        // Check on mount and every 5 minutes
        checkResetStatus();
        const interval = setInterval(checkResetStatus, 5 * 60 * 1000);
        return () => clearInterval(interval);
    }, [router, supabase]);

    // Periodic session validation - check if user is still logged in
    useEffect(() => {
        const checkSession = async () => {
            try {
                const {
                    data: { session },
                } = await supabase.auth.getSession();

                if (!session) {
                    console.log("Session expired - redirecting to login");
                    router.push("/pharmacist/login");
                }
            } catch (error) {
                console.error("Error checking session:", error);
                router.push("/pharmacist/login");
            }
        };

        // Check every 5 minutes
        const interval = setInterval(checkSession, 5 * 60 * 1000);
        return () => clearInterval(interval);
    }, [router, supabase]);

    if (loading || authLoading) {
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
        <div className="min-h-screen bg-white flex relative">
            {/* Patient Queue */}
            <div
                className={`border-r border-gray-300 flex flex-col fixed left-0 top-0 h-screen bg-white ${
                    isQueueOpen ? "w-64" : "w-24"
                }`}
            >
                {/* Header - Toggle Button and Title */}
                <div className="flex-shrink-0 p-6 pb-4 border-b border-gray-200">
                    <div className="flex items-center gap-3">
                        <button
                            onClick={() => setIsQueueOpen(!isQueueOpen)}
                            className="p-2 hover:bg-gray-200 rounded transition-colors flex-shrink-0 hover:cursor-pointer"
                            aria-label={
                                isQueueOpen ? "Close queue" : "Open queue"
                            }
                        >
                            {isQueueOpen ? (
                                <svg
                                    width="28px"
                                    height="28px"
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    xmlns="http://www.w3.org/2000/svg"
                                >
                                    <path
                                        d="M21.97 15V9C21.97 4 19.97 2 14.97 2H8.96997C3.96997 2 1.96997 4 1.96997 9V15C1.96997 20 3.96997 22 8.96997 22H14.97C19.97 22 21.97 20 21.97 15Z"
                                        stroke="#4B5563"
                                        strokeWidth="1.5"
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                    />
                                    <path
                                        d="M7.96997 2V22"
                                        stroke="#4B5563"
                                        strokeWidth="1.5"
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                    />
                                    <path
                                        d="M14.97 9.43994L12.41 11.9999L14.97 14.5599"
                                        stroke="#4B5563"
                                        strokeWidth="1.5"
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                    />
                                </svg>
                            ) : (
                                <svg
                                    width="28px"
                                    height="28px"
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    xmlns="http://www.w3.org/2000/svg"
                                >
                                    <path
                                        d="M21.97 15V9C21.97 4 19.97 2 14.97 2H8.96997C3.96997 2 1.96997 4 1.96997 9V15C1.96997 20 3.96997 22 8.96997 22H14.97C19.97 22 21.97 20 21.97 15Z"
                                        stroke="#4B5563"
                                        strokeWidth="1.5"
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                    />
                                    <path
                                        d="M7.96997 2V22"
                                        stroke="#4B5563"
                                        strokeWidth="1.5"
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                    />
                                    <path
                                        d="M12.5 9.43994L15.06 11.9999L12.5 14.5599"
                                        stroke="#4B5563"
                                        strokeWidth="1.5"
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                    />
                                </svg>
                            )}
                        </button>
                        {isQueueOpen && (
                            <h2 className="text-normal font-normal text-gray-800 whitespace-nowrap">
                                Patient Queue
                            </h2>
                        )}
                    </div>
                </div>

                {/* Patient List - Scrollable */}
                <div className="flex-1 overflow-y-auto">
                    {loading ? (
                        <div className="text-gray-500 text-sm text-center py-4">
                            {isQueueOpen ? "Loading..." : "..."}
                        </div>
                    ) : patients.length === 0 ? (
                        <div className="text-gray-500 text-sm text-center py-4">
                            {isQueueOpen ? "No patients in queue" : ""}
                        </div>
                    ) : (
                        (() => {
                            const startIndex =
                                (currentPage - 1) * patientsPerPage;
                            const endIndex = startIndex + patientsPerPage;
                            const patientsToShow = patients.slice(
                                startIndex,
                                endIndex,
                            );

                            return patientsToShow.map((patient) => (
                                <div
                                    key={patient.id}
                                    onClick={() => handlePatientSelect(patient)}
                                    className={`cursor-pointer hover:bg-gray-50 transition-colors border-b border-gray-200 py-3 ${
                                        selectedPatient?.id === patient.id
                                            ? "border-l-4 border-l-cyan-500 bg-blue-50"
                                            : "border-l-4 border-l-transparent"
                                    }`}
                                >
                                    <span className="text-gray-700 text-sm block ms-8">
                                        {patient.queueNumber < 10
                                            ? `0${patient.queueNumber}`
                                            : patient.queueNumber}
                                    </span>
                                </div>
                            ));
                        })()
                    )}
                </div>

                {/* Pagination */}
                {patients.length > patientsPerPage &&
                    (isQueueOpen ? (
                        <div className="flex-shrink-0 flex items-center justify-between px-1 border-t border-gray-200">
                            <button
                                onClick={() =>
                                    setCurrentPage((prev) =>
                                        Math.max(1, prev - 1),
                                    )
                                }
                                disabled={currentPage === 1}
                                className="p-2 rounded-lg hover:bg-gray-100 disabled:opacity-50 disabled:cursor-auto hover:cursor-pointer transition-colors"
                                aria-label="Previous page"
                            >
                                <svg
                                    className="w-5 h-5 text-gray-600"
                                    fill="none"
                                    stroke="currentColor"
                                    viewBox="0 0 24 24"
                                >
                                    <path
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        strokeWidth={2}
                                        d="M15 19l-7-7 7-7"
                                    />
                                </svg>
                            </button>

                            <span className="text-sm text-gray-600">
                                Page {currentPage} of{" "}
                                {Math.ceil(patients.length / patientsPerPage) ||
                                    1}
                            </span>

                            <button
                                onClick={() =>
                                    setCurrentPage((prev) =>
                                        Math.min(
                                            Math.ceil(
                                                patients.length /
                                                    patientsPerPage,
                                            ) || 1,
                                            prev + 1,
                                        ),
                                    )
                                }
                                disabled={
                                    currentPage ===
                                    (Math.ceil(
                                        patients.length / patientsPerPage,
                                    ) || 1)
                                }
                                className="p-2 rounded-lg hover:bg-gray-100 disabled:opacity-50 disabled:cursor-auto hover:cursor-pointer transition-colors"
                                aria-label="Next page"
                            >
                                <svg
                                    className="w-5 h-5 text-gray-600"
                                    fill="none"
                                    stroke="currentColor"
                                    viewBox="0 0 24 24"
                                >
                                    <path
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        strokeWidth={2}
                                        d="M9 5l7 7-7 7"
                                    />
                                </svg>
                            </button>
                        </div>
                    ) : (
                        <div className="flex-shrink-0 flex border-t border-gray-200">
                            <button
                                onClick={() =>
                                    setCurrentPage((prev) =>
                                        Math.max(1, prev - 1),
                                    )
                                }
                                disabled={currentPage === 1}
                                className="flex-1 py-2 hover:bg-gray-100 disabled:opacity-50 disabled:cursor-auto hover:cursor-pointer transition-colors border-r border-gray-200"
                                aria-label="Previous page"
                            >
                                <svg
                                    className="w-5 h-5 text-gray-600 mx-auto"
                                    fill="none"
                                    stroke="currentColor"
                                    viewBox="0 0 24 24"
                                >
                                    <path
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        strokeWidth={2}
                                        d="M15 19l-7-7 7-7"
                                    />
                                </svg>
                            </button>

                            <button
                                onClick={() =>
                                    setCurrentPage((prev) =>
                                        Math.min(
                                            Math.ceil(
                                                patients.length /
                                                    patientsPerPage,
                                            ) || 1,
                                            prev + 1,
                                        ),
                                    )
                                }
                                disabled={
                                    currentPage ===
                                    (Math.ceil(
                                        patients.length / patientsPerPage,
                                    ) || 1)
                                }
                                className="flex-1 py-2 hover:bg-gray-100 disabled:opacity-50 disabled:cursor-auto hover:cursor-pointer transition-colors"
                                aria-label="Next page"
                            >
                                <svg
                                    className="w-5 h-5 text-gray-600 mx-auto"
                                    fill="none"
                                    stroke="currentColor"
                                    viewBox="0 0 24 24"
                                >
                                    <path
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        strokeWidth={2}
                                        d="M9 5l7 7-7 7"
                                    />
                                </svg>
                            </button>
                        </div>
                    ))}

                {/* Footer - OTC Logo and Recommender Text */}
                <div className="flex-shrink-0 p-4 border-t border-gray-300">
                    <div className="flex items-center gap-3">
                        <button
                            onClick={() => setShowLogoPopover(!showLogoPopover)}
                            className="flex items-center relative"
                        >
                            <div className="w-16 h-16 bg-cyan-600 rounded-full flex items-center justify-center hover:bg-cyan-700 transition-colors cursor-pointer">
                                <span className="text-white text-sm font-bold">
                                    OTC
                                </span>
                            </div>
                        </button>

                        {isQueueOpen && (
                            <span className="text-xl font-normal text-gray-800 whitespace-nowrap">
                                Recommender
                            </span>
                        )}

                        {/* Logo Popover Menu */}
                        {showLogoPopover && (
                            <>
                                {/* Backdrop to close popover */}
                                <div
                                    className="fixed inset-0 z-40"
                                    onClick={() => setShowLogoPopover(false)}
                                />
                                <div className="absolute bottom-22 left-3 z-50 bg-white border border-gray-300 rounded-lg shadow-lg py-2 w-58 items-center flex flex-col">
                                    <div className="px-4 py-3 border-b border-gray-200 w-full">
                                        <p className="text-sm font-medium text-gray-700">
                                            {user?.email ||
                                                "User not logged in"}
                                        </p>
                                    </div>
                                    <button
                                        onClick={() => {
                                            setShowSettingsModal(true);
                                            setShowLogoPopover(false);
                                        }}
                                        className="w-full text-left px-4 py-2.5 hover:bg-gray-100 transition-colors text-sm text-gray-800 flex items-center gap-3 hover:cursor-pointer"
                                    >
                                        <svg
                                            className="w-4 h-4"
                                            fill="none"
                                            stroke="currentColor"
                                            viewBox="0 0 24 24"
                                        >
                                            <path
                                                strokeLinecap="round"
                                                strokeLinejoin="round"
                                                strokeWidth={2}
                                                d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"
                                            />
                                            <path
                                                strokeLinecap="round"
                                                strokeLinejoin="round"
                                                strokeWidth={2}
                                                d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
                                            />
                                        </svg>
                                        Settings
                                    </button>
                                    <button
                                        onClick={async () => {
                                            // Clear all localStorage
                                            localStorage.removeItem(
                                                "pharmacist_chat_open",
                                            );
                                            localStorage.removeItem(
                                                "pharmacist_queue_open",
                                            );
                                            localStorage.removeItem(
                                                "pharmacist_selected_patient",
                                            );
                                            await supabase.auth.signOut();
                                            router.push("/pharmacist/login");
                                        }}
                                        className="w-full text-left px-4 py-2.5 hover:bg-gray-100 transition-colors text-sm flex items-center text-gray-800 gap-3 border-t border-gray-200 hover:cursor-pointer"
                                    >
                                        <svg
                                            className="w-4 h-4"
                                            fill="none"
                                            stroke="currentColor"
                                            viewBox="0 0 24 24"
                                        >
                                            <path
                                                strokeLinecap="round"
                                                strokeLinejoin="round"
                                                strokeWidth={2}
                                                d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"
                                            />
                                        </svg>
                                        Log Out
                                    </button>
                                </div>
                            </>
                        )}
                    </div>
                </div>
            </div>

            {/* Main Content */}
            <div
                className={`flex-1 p-8 transition-all duration-150 ${
                    isQueueOpen ? "ml-64" : "ml-20"
                } ${isChatOpen ? "mr-96" : "mr-0"}`}
            >
                {selectedPatient ? (
                    <>
                        <div className="mb-8 flex items-center justify-between">
                            <h1 className="text-4xl font-normal text-gray-800">
                                <span className="bg-cyan-500 text-white px-4 py-2 mr-3">
                                    Ailment
                                </span>
                                {selectedPatient.symptom
                                    .charAt(0)
                                    .toUpperCase() +
                                    selectedPatient.symptom.slice(1)}
                            </h1>
                            {selectedPatient.age && (
                                <div className="text-4xl font-normal text-gray-800">
                                    <span className="bg-cyan-500 text-white px-4 py-2 mr-3">
                                        Age
                                    </span>
                                    {selectedPatient.age}
                                </div>
                            )}
                        </div>
                        <div className="mb-8">
                            <h2 className="text-2xl font-normal text-gray-800 mb-4 border-b-2 border-gray-300 pb-2">
                                Summary of Symptoms
                            </h2>
                            <table className="w-full">
                                <thead>
                                    <tr className="border-b-2 border-gray-300">
                                        <th className="text-left font-bold text-gray-800 py-2">
                                            Prompts
                                        </th>
                                        <th className="text-center font-bold text-gray-800 py-2 w-20">
                                            Yes
                                        </th>
                                        <th className="text-center font-bold text-gray-800 py-2 w-20">
                                            No
                                        </th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {/* Cold Questions */}
                                    {selectedPatient.symptom === "cold" && (
                                        <>
                                            <tr className="border-b border-gray-200">
                                                <td className="py-3 text-gray-700">
                                                    Have you been exposed to
                                                    COVID-19 recently?
                                                </td>
                                                <td className="text-center">
                                                    {selectedPatient.covidExposure ===
                                                        "yes" && (
                                                        <div className="inline-block w-8 h-8 bg-cyan-500"></div>
                                                    )}
                                                </td>
                                                <td className="text-center">
                                                    {selectedPatient.covidExposure ===
                                                        "no" && (
                                                        <div className="inline-block w-8 h-8 bg-cyan-500"></div>
                                                    )}
                                                </td>
                                            </tr>
                                            {selectedPatient.covidExposure ===
                                                "no" && (
                                                <>
                                                    <tr className="border-b border-gray-200">
                                                        <td className="py-3 text-gray-700">
                                                            Have you experienced
                                                            fever, muscle
                                                            soreness,
                                                            tiredness/exhaustion,
                                                            or sore throat?
                                                        </td>
                                                        <td className="text-center">
                                                            {selectedPatient.additionalSymptoms ===
                                                                "yes" && (
                                                                <div className="inline-block w-8 h-8 bg-cyan-500"></div>
                                                            )}
                                                        </td>
                                                        <td className="text-center">
                                                            {selectedPatient.additionalSymptoms ===
                                                                "no" && (
                                                                <div className="inline-block w-8 h-8 bg-cyan-500"></div>
                                                            )}
                                                        </td>
                                                    </tr>
                                                    {selectedPatient.additionalSymptoms ===
                                                        "yes" && (
                                                        <tr className="border-b border-gray-200">
                                                            <td className="py-3 text-gray-700">
                                                                Are they mild
                                                                and did they
                                                                develop
                                                                gradually?
                                                            </td>
                                                            <td className="text-center">
                                                                {selectedPatient.mildAndGradual ===
                                                                    "yes" && (
                                                                    <div className="inline-block w-8 h-8 bg-cyan-500"></div>
                                                                )}
                                                            </td>
                                                            <td className="text-center">
                                                                {selectedPatient.mildAndGradual ===
                                                                    "no" && (
                                                                    <div className="inline-block w-8 h-8 bg-cyan-500"></div>
                                                                )}
                                                            </td>
                                                        </tr>
                                                    )}
                                                    {selectedPatient.additionalSymptoms ===
                                                        "no" && (
                                                        <tr className="border-b border-gray-200">
                                                            <td className="py-3 text-gray-700">
                                                                Have you been
                                                                exposed to any
                                                                type of
                                                                allergen?
                                                            </td>
                                                            <td className="text-center">
                                                                {selectedPatient.allergenExposure ===
                                                                    "yes" && (
                                                                    <div className="inline-block w-8 h-8 bg-cyan-500"></div>
                                                                )}
                                                            </td>
                                                            <td className="text-center">
                                                                {selectedPatient.allergenExposure ===
                                                                    "no" && (
                                                                    <div className="inline-block w-8 h-8 bg-cyan-500"></div>
                                                                )}
                                                            </td>
                                                        </tr>
                                                    )}
                                                </>
                                            )}
                                        </>
                                    )}

                                    {/* Cough Questions */}
                                    {selectedPatient.symptom === "cough" && (
                                        <>
                                            {/* Cough type (phlegm) question */}
                                            {selectedPatient.coughType && (
                                                <tr className="border-b border-gray-200">
                                                    <td className="py-3 text-gray-700">
                                                        Cough with phlegm?
                                                    </td>
                                                    <td className="text-center">
                                                        {selectedPatient.coughType ===
                                                            "productive" && (
                                                            <div className="inline-block w-8 h-8 bg-cyan-500"></div>
                                                        )}
                                                    </td>
                                                    <td className="text-center">
                                                        {selectedPatient.coughType ===
                                                            "dry" && (
                                                            <div className="inline-block w-8 h-8 bg-cyan-500"></div>
                                                        )}
                                                    </td>
                                                </tr>
                                            )}
                                            <tr className="border-b border-gray-200">
                                                <td className="py-3 text-gray-700">
                                                    Have you been exposed to
                                                    COVID-19 recently?
                                                </td>
                                                <td className="text-center">
                                                    {selectedPatient.covidExposure ===
                                                        "yes" && (
                                                        <div className="inline-block w-8 h-8 bg-cyan-500"></div>
                                                    )}
                                                </td>
                                                <td className="text-center">
                                                    {selectedPatient.covidExposure ===
                                                        "no" && (
                                                        <div className="inline-block w-8 h-8 bg-cyan-500"></div>
                                                    )}
                                                </td>
                                            </tr>
                                            {selectedPatient.covidExposure ===
                                                "no" &&
                                                selectedPatient.dustFumesExposure && (
                                                    <>
                                                        <tr className="border-b border-gray-200">
                                                            <td className="py-3 text-gray-700">
                                                                Were you exposed
                                                                to or did you
                                                                inhale dust,
                                                                fumes, or
                                                                cigarette smoke?
                                                                Or did you
                                                                swallow small
                                                                objects or food
                                                                particles?
                                                            </td>
                                                            <td className="text-center">
                                                                {selectedPatient.dustFumesExposure ===
                                                                    "yes" && (
                                                                    <div className="inline-block w-8 h-8 bg-cyan-500"></div>
                                                                )}
                                                            </td>
                                                            <td className="text-center">
                                                                {selectedPatient.dustFumesExposure ===
                                                                    "no" && (
                                                                    <div className="inline-block w-8 h-8 bg-cyan-500"></div>
                                                                )}
                                                            </td>
                                                        </tr>
                                                        {selectedPatient.dustFumesExposure ===
                                                            "yes" &&
                                                            selectedPatient.sneezing && (
                                                                <>
                                                                    <tr className="border-b border-gray-200">
                                                                        <td className="py-3 text-gray-700">
                                                                            Is it
                                                                            accompanied
                                                                            by
                                                                            sneezing,
                                                                            runny
                                                                            nose, or
                                                                            nasal
                                                                            congestion?
                                                                        </td>
                                                                        <td className="text-center">
                                                                            {selectedPatient.sneezing ===
                                                                                "yes" && (
                                                                                <div className="inline-block w-8 h-8 bg-cyan-500"></div>
                                                                            )}
                                                                        </td>
                                                                        <td className="text-center">
                                                                            {selectedPatient.sneezing ===
                                                                                "no" && (
                                                                                <div className="inline-block w-8 h-8 bg-cyan-500"></div>
                                                                            )}
                                                                        </td>
                                                                    </tr>
                                                                    {selectedPatient.sneezing ===
                                                                        "yes" &&
                                                                        selectedPatient.asthmaHistory && (
                                                                            <tr className="border-b border-gray-200">
                                                                                <td className="py-3 text-gray-700">
                                                                                    Do you have a
                                                                                    family history
                                                                                    of asthma?
                                                                                </td>
                                                                                <td className="text-center">
                                                                                    {selectedPatient.asthmaHistory ===
                                                                                        "yes" && (
                                                                                        <div className="inline-block w-8 h-8 bg-cyan-500"></div>
                                                                                    )}
                                                                                </td>
                                                                                <td className="text-center">
                                                                                    {selectedPatient.asthmaHistory ===
                                                                                        "no" && (
                                                                                        <div className="inline-block w-8 h-8 bg-cyan-500"></div>
                                                                                    )}
                                                                                </td>
                                                                            </tr>
                                                                        )}
                                                                </>
                                                            )}
                                                        {/* Dry cough: fever/sore throat after no dust exposure */}
                                                        {selectedPatient.coughType ===
                                                            "dry" &&
                                                            selectedPatient.dustFumesExposure ===
                                                            "no" &&
                                                            selectedPatient.soreThroatFever && (
                                                                <tr className="border-b border-gray-200">
                                                                    <td className="py-3 text-gray-700">
                                                                        Do you have
                                                                        fever, runny
                                                                        nose, & sore
                                                                        throat?
                                                                    </td>
                                                                    <td className="text-center">
                                                                        {selectedPatient.soreThroatFever ===
                                                                            "yes" && (
                                                                            <div className="inline-block w-8 h-8 bg-cyan-500"></div>
                                                                        )}
                                                                    </td>
                                                                    <td className="text-center">
                                                                        {selectedPatient.soreThroatFever ===
                                                                            "no" && (
                                                                            <div className="inline-block w-8 h-8 bg-cyan-500"></div>
                                                                        )}
                                                                    </td>
                                                                </tr>
                                                            )}
                                                        {/* Dry cough: taking medication (last dry cough question) */}
                                                        {selectedPatient.coughType ===
                                                            "dry" &&
                                                            selectedPatient.takingMedication && (
                                                                <tr className="border-b border-gray-200">
                                                                    <td className="py-3 text-gray-700">
                                                                        Are you
                                                                        taking any
                                                                        medication?
                                                                    </td>
                                                                    <td className="text-center">
                                                                        {selectedPatient.takingMedication ===
                                                                            "yes" && (
                                                                            <div className="inline-block w-8 h-8 bg-cyan-500"></div>
                                                                        )}
                                                                    </td>
                                                                    <td className="text-center">
                                                                        {selectedPatient.takingMedication ===
                                                                            "no" && (
                                                                            <div className="inline-block w-8 h-8 bg-cyan-500"></div>
                                                                        )}
                                                                    </td>
                                                                </tr>
                                                            )}
                                                        {/* Productive cough path continues below */}
                                                        {selectedPatient.coughType !==
                                                            "dry" &&
                                                            selectedPatient.dustFumesExposure ===
                                                            "no" && (
                                                            <>
                                                                {selectedPatient.bloodSymptoms && (
                                                                    <tr className="border-b border-gray-200">
                                                                        <td className="py-3 text-gray-700">
                                                                            Was
                                                                            the
                                                                            coughing
                                                                            accompanied
                                                                            by
                                                                            blood
                                                                            and
                                                                            any
                                                                            of
                                                                            the
                                                                            following
                                                                            symptoms?
                                                                            (Sharp
                                                                            chest
                                                                            pains,
                                                                            Rapid
                                                                            heartbeat,
                                                                            Swelling
                                                                            of
                                                                            the
                                                                            legs,
                                                                            Sudden
                                                                            shortness
                                                                            of
                                                                            breath)
                                                                        </td>
                                                                        <td className="text-center">
                                                                            {selectedPatient.bloodSymptoms ===
                                                                                "yes" && (
                                                                                <div className="inline-block w-8 h-8 bg-cyan-500"></div>
                                                                            )}
                                                                        </td>
                                                                        <td className="text-center">
                                                                            {selectedPatient.bloodSymptoms ===
                                                                                "no" && (
                                                                                <div className="inline-block w-8 h-8 bg-cyan-500"></div>
                                                                            )}
                                                                        </td>
                                                                    </tr>
                                                                )}
                                                                {selectedPatient.bloodSymptoms ===
                                                                    "no" &&
                                                                    selectedPatient.heartConditions && (
                                                                        <tr className="border-b border-gray-200">
                                                                            <td className="py-3 text-gray-700">
                                                                                Are
                                                                                you
                                                                                suffering
                                                                                from
                                                                                any
                                                                                heart
                                                                                conditions,
                                                                                or
                                                                                did
                                                                                your
                                                                                cough
                                                                                produce
                                                                                pink
                                                                                mucus
                                                                                or
                                                                                phlegm?
                                                                            </td>
                                                                            <td className="text-center">
                                                                                {selectedPatient.heartConditions ===
                                                                                    "yes" && (
                                                                                    <div className="inline-block w-8 h-8 bg-cyan-500"></div>
                                                                                )}
                                                                            </td>
                                                                            <td className="text-center">
                                                                                {selectedPatient.heartConditions ===
                                                                                    "no" && (
                                                                                    <div className="inline-block w-8 h-8 bg-cyan-500"></div>
                                                                                )}
                                                                            </td>
                                                                        </tr>
                                                                    )}
                                                                {selectedPatient.heartConditions ===
                                                                    "no" &&
                                                                    selectedPatient.shortnessOfBreath && (
                                                                        <tr className="border-b border-gray-200">
                                                                            <td className="py-3 text-gray-700">
                                                                                Are
                                                                                your
                                                                                coughs
                                                                                accompanied
                                                                                by
                                                                                shortness
                                                                                of
                                                                                breath?
                                                                            </td>
                                                                            <td className="text-center">
                                                                                {selectedPatient.shortnessOfBreath ===
                                                                                    "yes" && (
                                                                                    <div className="inline-block w-8 h-8 bg-cyan-500"></div>
                                                                                )}
                                                                            </td>
                                                                            <td className="text-center">
                                                                                {selectedPatient.shortnessOfBreath ===
                                                                                    "no" && (
                                                                                    <div className="inline-block w-8 h-8 bg-cyan-500"></div>
                                                                                )}
                                                                            </td>
                                                                        </tr>
                                                                    )}
                                                                {selectedPatient.shortnessOfBreath ===
                                                                    "yes" &&
                                                                    selectedPatient.wheezing && (
                                                                        <tr className="border-b border-gray-200">
                                                                            <td className="py-3 text-gray-700">
                                                                                Are
                                                                                your
                                                                                coughs
                                                                                accompanied
                                                                                by
                                                                                wheezing?
                                                                            </td>
                                                                            <td className="text-center">
                                                                                {selectedPatient.wheezing ===
                                                                                    "yes" && (
                                                                                    <div className="inline-block w-8 h-8 bg-cyan-500"></div>
                                                                                )}
                                                                            </td>
                                                                            <td className="text-center">
                                                                                {selectedPatient.wheezing ===
                                                                                    "no" && (
                                                                                    <div className="inline-block w-8 h-8 bg-cyan-500"></div>
                                                                                )}
                                                                            </td>
                                                                        </tr>
                                                                    )}
                                                                {selectedPatient.wheezing ===
                                                                    "yes" &&
                                                                    selectedPatient.feverishChills && (
                                                                        <tr className="border-b border-gray-200">
                                                                            <td className="py-3 text-gray-700">
                                                                                Do
                                                                                you
                                                                                feel
                                                                                feverish,
                                                                                experience
                                                                                chills,
                                                                                or
                                                                                have
                                                                                malaise
                                                                                and
                                                                                discomfort?
                                                                            </td>
                                                                            <td className="text-center">
                                                                                {selectedPatient.feverishChills ===
                                                                                    "yes" && (
                                                                                    <div className="inline-block w-8 h-8 bg-cyan-500"></div>
                                                                                )}
                                                                            </td>
                                                                            <td className="text-center">
                                                                                {selectedPatient.feverishChills ===
                                                                                    "no" && (
                                                                                    <div className="inline-block w-8 h-8 bg-cyan-500"></div>
                                                                                )}
                                                                            </td>
                                                                        </tr>
                                                                    )}
                                                                {selectedPatient.wheezing ===
                                                                    "no" &&
                                                                    selectedPatient.chestPain && (
                                                                        <tr className="border-b border-gray-200">
                                                                            <td className="py-3 text-gray-700">
                                                                                Do
                                                                                you
                                                                                experience
                                                                                chest
                                                                                pain
                                                                                during
                                                                                coughing
                                                                                or
                                                                                when
                                                                                taking
                                                                                a
                                                                                deep
                                                                                breath?
                                                                            </td>
                                                                            <td className="text-center">
                                                                                {selectedPatient.chestPain ===
                                                                                    "yes" && (
                                                                                    <div className="inline-block w-8 h-8 bg-cyan-500"></div>
                                                                                )}
                                                                            </td>
                                                                            <td className="text-center">
                                                                                {selectedPatient.chestPain ===
                                                                                    "no" && (
                                                                                    <div className="inline-block w-8 h-8 bg-cyan-500"></div>
                                                                                )}
                                                                            </td>
                                                                        </tr>
                                                                    )}
                                                                {selectedPatient.chestPain ===
                                                                    "yes" &&
                                                                    selectedPatient.nightSweatsBlood && (
                                                                        <tr className="border-b border-gray-200">
                                                                            <td className="py-3 text-gray-700">
                                                                                Do
                                                                                you
                                                                                sweat
                                                                                excessively
                                                                                at
                                                                                night
                                                                                or
                                                                                cough
                                                                                up
                                                                                blood?
                                                                            </td>
                                                                            <td className="text-center">
                                                                                {selectedPatient.nightSweatsBlood ===
                                                                                    "yes" && (
                                                                                    <div className="inline-block w-8 h-8 bg-cyan-500"></div>
                                                                                )}
                                                                            </td>
                                                                            <td className="text-center">
                                                                                {selectedPatient.nightSweatsBlood ===
                                                                                    "no" && (
                                                                                    <div className="inline-block w-8 h-8 bg-cyan-500"></div>
                                                                                )}
                                                                            </td>
                                                                        </tr>
                                                                    )}
                                                                {selectedPatient.shortnessOfBreath ===
                                                                    "no" &&
                                                                    selectedPatient.soreThroatFever && (
                                                                        <tr className="border-b border-gray-200">
                                                                            <td className="py-3 text-gray-700">
                                                                                Do
                                                                                you
                                                                                have
                                                                                a
                                                                                sore
                                                                                throat,
                                                                                fever,
                                                                                runny
                                                                                nose,
                                                                                or
                                                                                headache?
                                                                            </td>
                                                                            <td className="text-center">
                                                                                {selectedPatient.soreThroatFever ===
                                                                                    "yes" && (
                                                                                    <div className="inline-block w-8 h-8 bg-cyan-500"></div>
                                                                                )}
                                                                            </td>
                                                                            <td className="text-center">
                                                                                {selectedPatient.soreThroatFever ===
                                                                                    "no" && (
                                                                                    <div className="inline-block w-8 h-8 bg-cyan-500"></div>
                                                                                )}
                                                                            </td>
                                                                        </tr>
                                                                    )}
                                                            </>
                                                        )}
                                                        {/* Productive cough: taking medication */}
                                                        {selectedPatient.coughType !==
                                                            "dry" &&
                                                            selectedPatient.takingMedication && (
                                                                <tr className="border-b border-gray-200">
                                                                    <td className="py-3 text-gray-700">
                                                                        Are you
                                                                        taking any
                                                                        medication?
                                                                    </td>
                                                                    <td className="text-center">
                                                                        {selectedPatient.takingMedication ===
                                                                            "yes" && (
                                                                            <div className="inline-block w-8 h-8 bg-cyan-500"></div>
                                                                        )}
                                                                    </td>
                                                                    <td className="text-center">
                                                                        {selectedPatient.takingMedication ===
                                                                            "no" && (
                                                                            <div className="inline-block w-8 h-8 bg-cyan-500"></div>
                                                                        )}
                                                                    </td>
                                                                </tr>
                                                            )}
                                                    </>
                                                )}
                                        </>
                                    )}
                                </tbody>
                            </table>
                        </div>
                        <div className="mb-6">
                            <h3 className="text-lg font-normal text-cyan-500 mb-2">
                                Recommended Medication
                            </h3>
                            {recommendationLoading ? (
                                <div className="flex items-center gap-2">
                                    <div className="animate-spin h-5 w-5 border-2 border-cyan-600 border-t-transparent rounded-full"></div>
                                    <span className="text-gray-500">Getting AI recommendation...</span>
                                </div>
                            ) : recommendationError ? (
                                <div className="text-red-500">
                                    <p>{recommendationError}</p>
                                    <button 
                                        onClick={() => fetchAIRecommendation(selectedPatient)}
                                        className="text-cyan-600 hover:underline mt-2"
                                    >
                                        Retry
                                    </button>
                                </div>
                            ) : aiRecommendation ? (
                                <>
                                    <h2 className="text-3xl font-bold text-cyan-600 mb-4">
                                        {aiRecommendation.referToDoctor 
                                            ? 'Refer to Physician'
                                            : aiRecommendation.recommendedMedication}
                                    </h2>
                                    {aiRecommendation.referToDoctor && aiRecommendation.referralReason && (
                                        <p className="text-base font-bold text-black mb-4">
                                            {aiRecommendation.referralReason}
                                        </p>
                                    )}
                                    <p className="text-gray-700 mb-4">
                                        • {aiRecommendation.medicationDetails}
                                    </p>
                                </>
                            ) : (
                                <p className="text-gray-500">Select a patient to see recommendations</p>
                            )}
                        </div>
                        <div className="mb-10">
                            <h3 className="text-lg font-normal text-cyan-500 mb-2">
                                Recommended Options
                            </h3>
                            {recommendationLoading ? (
                                <div className="h-12"></div>
                            ) : aiRecommendation && aiRecommendation.recommendedOptions?.length > 0 ? (
                                <>
                                    {aiRecommendation.referToDoctor && (
                                        <p className="text-amber-600 font-semibold mb-2">
                                            ⚠️ Referral recommended - Below are supportive options while awaiting consultation:
                                        </p>
                                    )}
                                    {aiRecommendation.recommendedOptions.map((option, index) => (
                                        <div key={index} className="mb-2">
                                            <p className="text-gray-700">
                                                • <span className="font-semibold">{option.name}</span>
                                            </p>
                                            <p className="text-gray-700 ml-4">
                                                • Dose: {option.dose}
                                            </p>
                                        </div>
                                    ))}
                                </>
                            ) : aiRecommendation?.referToDoctor ? (
                                <p className="text-gray-700">
                                    • <span className="font-semibold">Referral to Physician</span>
                                </p>
                            ) : null}
                        </div>
                        {/* Complete Button */}
                        <button
                            onClick={() => setShowCompleteModal(true)}
                            className="bg-cyan-600 hover:bg-cyan-700 text-white px-8 py-3 rounded-lg transition-colors font-medium hover:cursor-pointer"
                        >
                            Complete Consultation
                        </button>
                    </>
                ) : (
                    <div className="flex items-center justify-center h-96">
                        <p className="text-gray-500 text-xl">
                            {loading
                                ? "Loading patients..."
                                : "No patient selected"}
                        </p>
                    </div>
                )}
            </div>

            {/* Chat */}
            {isChatOpen && (
                <div className="w-96 border-l border-gray-300 p-6 flex flex-col fixed right-0 top-0 h-screen bg-white">
                    <div className="flex items-center justify-between mb-2">
                        <h2 className="text-xl font-normal text-gray-800">
                            OTC Assistant
                        </h2>
                        <button
                            onClick={() => setIsChatOpen(false)}
                            className="p-2 hover:bg-gray-100 rounded-lg transition-colors hover:cursor-pointer"
                            aria-label="Close chat"
                        >
                            <svg
                                className="w-5 h-5 text-gray-600"
                                fill="none"
                                stroke="currentColor"
                                viewBox="0 0 24 24"
                            >
                                <path
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    strokeWidth={2}
                                    d="M6 18L18 6M6 6l12 12"
                                />
                            </svg>
                        </button>
                    </div>

                    {/* Chat Messages */}
                    <div className="flex-1 overflow-y-auto mb-4 space-y-4 border-y border-gray-200 pt-4 scroll-smooth">
                        {/* Static Greeting Message */}
                        <div className="flex gap-3 justify-start">
                            <div className="w-8 h-8 bg-cyan-600 rounded-full flex items-center justify-center flex-shrink-0">
                                <span className="text-white text-xs font-bold">
                                    OTC
                                </span>
                            </div>
                            <div className="max-w-[75%] p-3 rounded-lg bg-gray-100 text-gray-800">
                                <p className="text-sm">
                                    Hello! I'm your OTC Assistant. I'm here to
                                    help you with medication recommendations,
                                    dosing information, and when to refer
                                    patients to a doctor. Select a question
                                    below or type your own!
                                </p>
                            </div>
                        </div>

                        {/* User Messages */}
                        {chatMessages.length > 0 &&
                            chatMessages.map((msg, idx) => (
                                <div
                                    key={idx}
                                    className={`flex gap-3 ${msg.role === "user" ? "justify-end" : "justify-start"}`}
                                >
                                    {msg.role === "assistant" && (
                                        <div className="w-8 h-8 bg-cyan-600 rounded-full flex items-center justify-center flex-shrink-0">
                                            <span className="text-white text-xs font-bold">
                                                OTC
                                            </span>
                                        </div>
                                    )}
                                    <div
                                        className={`max-w-[75%] p-3 rounded-lg me-2 ${
                                            msg.role === "user"
                                                ? "bg-cyan-500 text-white"
                                                : "bg-gray-100 text-gray-800"
                                        }`}
                                    >
                                        <p className="text-sm whitespace-pre-wrap">
                                            {msg.content}
                                        </p>
                                    </div>
                                </div>
                            ))}

                        {/* Typing Animation */}
                        {isChatLoading && (
                            <div className="flex gap-3 justify-start">
                                <div className="w-8 h-8 bg-cyan-600 rounded-full flex items-center justify-center flex-shrink-0">
                                    <span className="text-white text-xs font-bold">
                                        OTC
                                    </span>
                                </div>
                                <div className="bg-gray-100 p-3 rounded-lg">
                                    <div className="flex gap-1">
                                        <div
                                            className="w-2 h-2 bg-gray-400 rounded-full animate-bounce"
                                            style={{
                                                animationDelay: "0s",
                                            }}
                                        />
                                        <div
                                            className="w-2 h-2 bg-gray-400 rounded-full animate-bounce"
                                            style={{
                                                animationDelay: "0.2s",
                                            }}
                                        />
                                        <div
                                            className="w-2 h-2 bg-gray-400 rounded-full animate-bounce"
                                            style={{
                                                animationDelay: "0.4s",
                                            }}
                                        />
                                    </div>
                                </div>
                            </div>
                        )}
                        <div ref={messagesEndRef} />
                    </div>

                    {/* Premade Questions */}
                    <div className="space-y-2 mb-4">
                        {premadeQuestions.map((question, idx) => (
                            <button
                                key={`${selectedPatient?.symptom || "none"}-${idx}`}
                                onClick={() => handlePremadeQuestion(question)}
                                disabled={isChatLoading}
                                className="w-full text-left px-4 py-2 text-sm border border-gray-300 rounded-lg hover:border-cyan-500 disabled:hover:border-gray-300 transition-all disabled:opacity-50 disabled:hover:cursor-auto hover:cursor-pointer"
                            >
                                {question}
                            </button>
                        ))}
                    </div>

                    {/* Chat Input */}
                    <div className="flex items-center gap-3 border-2 border-cyan-500 rounded-full px-6 py-3 bg-white">
                        <input
                            type="text"
                            placeholder="Ask a question..."
                            value={chatInput}
                            onChange={(e) => setChatInput(e.target.value)}
                            onKeyPress={(e) => {
                                if (e.key === "Enter" && !isChatLoading) {
                                    handleSendMessage();
                                }
                            }}
                            className="flex-1 outline-none text-gray-600"
                        />
                        <button
                            onClick={handleSendMessage}
                            disabled={!chatInput.trim() || isChatLoading}
                            className="text-cyan-500 hover:text-cyan-600 disabled:opacity-50 transition-colors hover:cursor-pointer disabled:hover:cursor-auto"
                        >
                            <svg
                                xmlns="http://www.w3.org/2000/svg"
                                fill="none"
                                viewBox="0 0 24 24"
                                strokeWidth={1.5}
                                stroke="currentColor"
                                className="w-6 h-6"
                            >
                                <path
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    d="M6 12 3.269 3.125A59.769 59.769 0 0 1 21.485 12 59.768 59.768 0 0 1 3.27 20.875L5.999 12Zm0 0h7.5"
                                />
                            </svg>
                        </button>
                    </div>
                </div>
            )}

            {/* Chat Toggle Button */}
            {!isChatOpen && (
                <button
                    onClick={() => setIsChatOpen(true)}
                    className="fixed bottom-6 right-8 shadow-2xl transition-all duration-300 z-20 bg-cyan-500 hover:bg-cyan-600 p-4 rounded-full hover:cursor-pointer"
                    aria-label="Open Chat"
                >
                    <div className="relative">
                        <svg
                            className="w-7 h-7 text-white"
                            fill="none"
                            stroke="currentColor"
                            viewBox="0 0 24 24"
                        >
                            <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={2}
                                d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z"
                            />
                        </svg>
                        {/* Pulse animation */}
                        <span className="absolute inset-0 rounded-full bg-cyan-400 animate-ping opacity-20" />
                    </div>
                </button>
            )}

            {/* Settings Modal */}
            {showSettingsModal && (
                <div
                    className="fixed inset-0 backdrop-blur-xs flex items-center justify-center z-50"
                    onClick={() => setShowSettingsModal(false)}
                >
                    <div
                        className="bg-white rounded-2xl max-w-3xl w-full mx-4 shadow-2xl border border-gray-200 h-[600px] flex"
                        onClick={(e) => e.stopPropagation()}
                    >
                        {/* Left Column - Navigation */}
                        <div className="w-50 border-r border-gray-200 px-2 py-4">
                            <div className="flex items-center gap-3 mb-2">
                                <button
                                    onClick={() => setShowSettingsModal(false)}
                                    className="p-1.5 hover:bg-gray-100 rounded-lg transition-colors hover:cursor-pointer"
                                    aria-label="Close settings"
                                >
                                    <svg
                                        className="w-5 h-5 text-gray-600"
                                        fill="none"
                                        stroke="currentColor"
                                        viewBox="0 0 24 24"
                                    >
                                        <path
                                            strokeLinecap="round"
                                            strokeLinejoin="round"
                                            strokeWidth={2}
                                            d="M6 18L18 6M6 6l12 12"
                                        />
                                    </svg>
                                </button>
                            </div>
                            <nav className="space-y-1">
                                <button
                                    onClick={() =>
                                        setSelectedSettingsTab("patients")
                                    }
                                    className={`w-full flex items-center gap-3 px-2 py-3 rounded-lg transition-colors hover:cursor-pointer ${
                                        selectedSettingsTab === "patients"
                                            ? "bg-cyan-100 text-cyan-600 font-medium"
                                            : "text-gray-700 hover:bg-gray-100"
                                    }`}
                                >
                                    <svg
                                        className="w-5 h-5 flex-shrink-0"
                                        fill="none"
                                        stroke="currentColor"
                                        viewBox="0 0 24 24"
                                    >
                                        <path
                                            strokeLinecap="round"
                                            strokeLinejoin="round"
                                            strokeWidth={2}
                                            d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z"
                                        />
                                    </svg>
                                    <span className="leading-none">
                                        Patients
                                    </span>
                                </button>
                                <button
                                    onClick={() => setSelectedSettingsTab("ai")}
                                    className={`w-full flex items-center gap-3 px-2 py-3 rounded-lg transition-colors hover:cursor-pointer ${
                                        selectedSettingsTab === "ai"
                                            ? "bg-cyan-100 text-cyan-600 font-medium"
                                            : "text-gray-700 hover:bg-gray-100"
                                    }`}
                                >
                                    <svg
                                        className="w-5 h-5 flex-shrink-0"
                                        fill="none"
                                        stroke="currentColor"
                                        viewBox="0 0 24 24"
                                    >
                                        <path
                                            strokeLinecap="round"
                                            strokeLinejoin="round"
                                            strokeWidth={2}
                                            d="M9 3v2m6-2v2M9 19v2m6-2v2M5 9H3m2 6H3m18-6h-2m2 6h-2M7 19h10a2 2 0 002-2V7a2 2 0 00-2-2H7a2 2 0 00-2 2v10a2 2 0 002 2zM9 9h6v6H9V9z"
                                        />
                                    </svg>
                                    <span className="leading-none">
                                        Assistant
                                    </span>
                                </button>
                                <button
                                    onClick={() =>
                                        setSelectedSettingsTab("account")
                                    }
                                    className={`w-full flex items-center gap-3 px-2 py-3 rounded-lg transition-colors hover:cursor-pointer ${
                                        selectedSettingsTab === "account"
                                            ? "bg-cyan-100 text-cyan-600 font-medium"
                                            : "text-gray-700 hover:bg-gray-100"
                                    }`}
                                >
                                    <svg
                                        className="w-5 h-5 flex-shrink-0"
                                        fill="none"
                                        stroke="currentColor"
                                        viewBox="0 0 24 24"
                                    >
                                        <path
                                            strokeLinecap="round"
                                            strokeLinejoin="round"
                                            strokeWidth={2}
                                            d="M5.121 17.804A13.937 13.937 0 0112 16c2.5 0 4.847.655 6.879 1.804M15 10a3 3 0 11-6 0 3 3 0 016 0zm6 2a9 9 0 11-18 0 9 9 0 0118 0z"
                                        />
                                    </svg>
                                    <span className="leading-none">
                                        Account
                                    </span>
                                </button>
                            </nav>
                        </div>

                        {/* Right Column - Content */}
                        <div className="flex-1 p-8 overflow-y-auto">
                            {/* Patients Tab */}
                            {selectedSettingsTab === "patients" && (
                                <div className="h-full flex flex-col">
                                    <h3 className="text-xl font-semibold text-gray-800 mb-2">
                                        Patient Queue History
                                    </h3>

                                    {/* Scrollable List */}
                                    <div className="flex-1 bg-gray-50 rounded-lg p-3 overflow-y-auto max-h-[400px] border border-gray-200">
                                        {allPatients.length === 0 ? (
                                            <div className="text-gray-500 text-center py-8">
                                                No patients in queue history
                                            </div>
                                        ) : (
                                            <div className="space-y-2">
                                                {allPatients.map((patient) => (
                                                    <div
                                                        key={patient.id}
                                                        className="bg-white border border-gray-200 rounded-lg p-2.5 hover:shadow-md transition-shadow"
                                                    >
                                                        {/* Display all available fields */}
                                                        <div className="space-y-0.5 text-xs">
                                                            {Object.entries(
                                                                patient,
                                                            ).map(
                                                                ([
                                                                    key,
                                                                    value,
                                                                ]) => {
                                                                    // Skip the ID field
                                                                    if (
                                                                        key ===
                                                                        "id"
                                                                    )
                                                                        return null;

                                                                    // Format the key to be readable
                                                                    const formattedKey =
                                                                        key
                                                                            .replace(
                                                                                /([A-Z])/g,
                                                                                " $1",
                                                                            )
                                                                            .replace(
                                                                                /^./,
                                                                                (
                                                                                    str,
                                                                                ) =>
                                                                                    str.toUpperCase(),
                                                                            );

                                                                    // Format the value
                                                                    let formattedValue =
                                                                        value;

                                                                    // Format timestamp
                                                                    if (
                                                                        key ===
                                                                            "timestamp" ||
                                                                        key ===
                                                                            "completedAt"
                                                                    ) {
                                                                        formattedValue =
                                                                            new Date(
                                                                                value as number,
                                                                            ).toLocaleString(
                                                                                "en-US",
                                                                                {
                                                                                    month: "short",
                                                                                    day: "numeric",
                                                                                    year: "numeric",
                                                                                    hour: "2-digit",
                                                                                    minute: "2-digit",
                                                                                },
                                                                            );
                                                                    }

                                                                    // Skip if value is undefined or null
                                                                    if (
                                                                        formattedValue ===
                                                                            undefined ||
                                                                        formattedValue ===
                                                                            null
                                                                    ) {
                                                                        return null;
                                                                    }

                                                                    return (
                                                                        <div
                                                                            key={
                                                                                key
                                                                            }
                                                                            className="flex"
                                                                        >
                                                                            <span className="font-medium text-gray-700 w-32 text-xs">
                                                                                {
                                                                                    formattedKey
                                                                                }

                                                                                :
                                                                            </span>
                                                                            <span
                                                                                className={`flex-1 text-xs ${
                                                                                    key ===
                                                                                    "status"
                                                                                        ? formattedValue ===
                                                                                          "served"
                                                                                            ? "text-green-600 font-medium"
                                                                                            : "text-yellow-600 font-medium"
                                                                                        : "text-gray-600"
                                                                                }`}
                                                                            >
                                                                                {String(
                                                                                    formattedValue,
                                                                                )}
                                                                            </span>
                                                                        </div>
                                                                    );
                                                                },
                                                            )}
                                                        </div>
                                                    </div>
                                                ))}
                                            </div>
                                        )}
                                    </div>

                                    {/* Disclaimer */}
                                    <div className="mt-4 bg-amber-50 border border-amber-200 rounded-lg p-3">
                                        <p className="text-xs text-amber-800 leading-relaxed">
                                            <span className="font-semibold">
                                                Note:
                                            </span>{" "}
                                            Patient queue history automatically
                                            resets at the end of each shift
                                            (12:00 AM Philippine time). The
                                            button below clears all historical
                                            records immediately.
                                        </p>
                                    </div>

                                    {/* Clear History Button */}
                                    <button
                                        onClick={async () => {
                                            if (
                                                window.confirm(
                                                    "Are you sure you want to clear all patient queue history? This action cannot be undone.",
                                                )
                                            ) {
                                                try {
                                                    const response =
                                                        await fetch(
                                                            `${process.env.NEXT_PUBLIC_API_URL}/api/queue/reset`,
                                                            {
                                                                method: "POST",
                                                                headers: {
                                                                    "Content-Type":
                                                                        "application/json",
                                                                },
                                                            },
                                                        );

                                                    if (response.ok) {
                                                        // Refresh the patient list
                                                        setAllPatients([]);
                                                    } else {
                                                        alert(
                                                            "Failed to clear queue history. Please try again.",
                                                        );
                                                    }
                                                } catch (error) {
                                                    console.error(
                                                        "Error clearing queue:",
                                                        error,
                                                    );
                                                    alert(
                                                        "An error occurred while clearing the queue.",
                                                    );
                                                }
                                            }
                                        }}
                                        className="mt-4 bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-lg transition-colors font-medium text-sm w-full hover:cursor-pointer"
                                    >
                                        Clear Patient Queue History
                                    </button>
                                </div>
                            )}

                            {/* Assistant Tab */}
                            {selectedSettingsTab === "ai" && (
                                <div>
                                    <h3 className="text-xl font-semibold text-gray-800 mb-4">
                                        Assistant Settings
                                    </h3>

                                    {/* Chat History Info */}
                                    <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 mb-4">
                                        <p className="text-xs text-amber-800 leading-relaxed">
                                            <span className="font-semibold">
                                                Note:
                                            </span>{" "}
                                            Chat history is stored per patient
                                            on the server and automatically
                                            cleared when the patient is
                                            completed or at the end of each
                                            shift (12:00 AM Philippine time).
                                        </p>
                                    </div>

                                    {/* Clear Current Patient Chat Button */}
                                    <button
                                        onClick={() => {
                                            if (!selectedPatient) {
                                                alert(
                                                    "No patient selected. Please select a patient first.",
                                                );
                                                return;
                                            }
                                            if (
                                                window.confirm(
                                                    "Are you sure you want to clear chat history for the current patient? This action cannot be undone.",
                                                )
                                            ) {
                                                setChatMessages([]);
                                            }
                                        }}
                                        className="bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-lg transition-colors font-medium text-sm w-full hover:cursor-pointer"
                                    >
                                        Clear Current Patient Chat
                                    </button>
                                </div>
                            )}

                            {/* Account Tab */}
                            {selectedSettingsTab === "account" && (
                                <div>
                                    {/* Main Account View */}
                                    {accountView === "main" && (
                                        <>
                                            <h3 className="text-xl font-semibold text-gray-800 mb-6">
                                                Account Information
                                            </h3>

                                            <div className="space-y-6 mb-8">
                                                <div>
                                                    <label className="block text-sm font-medium text-gray-700 mb-2">
                                                        Email
                                                    </label>
                                                    <div className="bg-gray-100 px-4 py-3 rounded-lg text-gray-600">
                                                        {user?.email ||
                                                            "Loading..."}
                                                    </div>
                                                </div>
                                            </div>

                                            <div className="space-y-3">
                                                <button
                                                    onClick={() => {
                                                        setAccountView("email");
                                                        setAccountError(null);
                                                        setAccountSuccess(null);
                                                    }}
                                                    className="w-full bg-cyan-600 hover:bg-cyan-700 text-white px-6 py-3 rounded-lg transition-colors font-medium hover:cursor-pointer"
                                                >
                                                    Update Email
                                                </button>
                                                <button
                                                    onClick={() => {
                                                        setAccountView(
                                                            "password",
                                                        );
                                                        setAccountError(null);
                                                        setAccountSuccess(null);
                                                    }}
                                                    className="w-full bg-cyan-600 hover:bg-cyan-700 text-white px-6 py-3 rounded-lg transition-colors font-medium hover:cursor-pointer"
                                                >
                                                    Update Password
                                                </button>
                                            </div>
                                        </>
                                    )}

                                    {/* Update Email View */}
                                    {accountView === "email" && (
                                        <>
                                            <button
                                                onClick={() => {
                                                    setAccountView("main");
                                                    setNewEmail("");
                                                    setAccountError(null);
                                                    setAccountSuccess(null);
                                                }}
                                                className="flex items-center text-gray-600 hover:text-gray-800 mb-4 hover:cursor-pointer"
                                            >
                                                <svg
                                                    className="w-5 h-5 mr-1"
                                                    fill="none"
                                                    stroke="currentColor"
                                                    viewBox="0 0 24 24"
                                                >
                                                    <path
                                                        strokeLinecap="round"
                                                        strokeLinejoin="round"
                                                        strokeWidth={2}
                                                        d="M15 19l-7-7 7-7"
                                                    />
                                                </svg>
                                            </button>
                                            <h3 className="text-xl font-semibold text-gray-800 mb-6">
                                                Update Email
                                            </h3>

                                            {accountError && (
                                                <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg mb-4">
                                                    {accountError}
                                                </div>
                                            )}
                                            {accountSuccess && (
                                                <div className="bg-green-50 border border-green-200 text-green-700 px-4 py-3 rounded-lg mb-4">
                                                    {accountSuccess}
                                                </div>
                                            )}

                                            <div className="space-y-4">
                                                <div>
                                                    <label className="block text-sm font-medium text-gray-700 mb-2">
                                                        Current Email
                                                    </label>
                                                    <div className="bg-gray-100 px-4 py-3 rounded-lg text-gray-600">
                                                        {user?.email ||
                                                            "Loading..."}
                                                    </div>
                                                </div>
                                                <div>
                                                    <label className="block text-sm font-medium text-gray-700 mb-2">
                                                        New Email
                                                    </label>
                                                    <input
                                                        type="email"
                                                        value={newEmail}
                                                        onChange={(e) =>
                                                            setNewEmail(
                                                                e.target.value,
                                                            )
                                                        }
                                                        className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-cyan-500 focus:border-transparent"
                                                        placeholder="Enter new email"
                                                    />
                                                </div>
                                                <p className="text-sm text-gray-500">
                                                    A confirmation link will be
                                                    sent to your new email
                                                    address.
                                                </p>
                                                <button
                                                    onClick={async () => {
                                                        if (!newEmail.trim()) {
                                                            setAccountError(
                                                                "Please enter a new email address",
                                                            );
                                                            return;
                                                        }
                                                        const emailRegex =
                                                            /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
                                                        if (
                                                            !emailRegex.test(
                                                                newEmail,
                                                            )
                                                        ) {
                                                            setAccountError(
                                                                "Please enter a valid email address",
                                                            );
                                                            return;
                                                        }
                                                        if (
                                                            newEmail ===
                                                            user?.email
                                                        ) {
                                                            setAccountError(
                                                                "New email must be different from current email",
                                                            );
                                                            return;
                                                        }

                                                        setAccountLoading(true);
                                                        setAccountError(null);

                                                        try {
                                                            const { error } =
                                                                await supabase.auth.updateUser(
                                                                    {
                                                                        email: newEmail,
                                                                    },
                                                                );

                                                            if (error) {
                                                                setAccountError(
                                                                    error.message,
                                                                );
                                                            } else {
                                                                setAccountSuccess(
                                                                    "Confirmation email sent! Please check your new email to confirm the change.",
                                                                );
                                                                setNewEmail("");
                                                            }
                                                        } catch (err) {
                                                            setAccountError(
                                                                "An unexpected error occurred",
                                                            );
                                                        } finally {
                                                            setAccountLoading(
                                                                false,
                                                            );
                                                        }
                                                    }}
                                                    disabled={accountLoading}
                                                    className="w-full bg-cyan-600 hover:bg-cyan-700 text-white px-6 py-3 rounded-lg transition-colors font-medium disabled:opacity-50 hover:cursor-pointer"
                                                >
                                                    {accountLoading
                                                        ? "Updating..."
                                                        : "Update Email"}
                                                </button>
                                            </div>
                                        </>
                                    )}

                                    {/* Update Password View */}
                                    {accountView === "password" && (
                                        <>
                                            <button
                                                onClick={() => {
                                                    setAccountView("main");
                                                    setCurrentPassword("");
                                                    setNewPassword("");
                                                    setConfirmPassword("");
                                                    setAccountError(null);
                                                    setAccountSuccess(null);
                                                }}
                                                className="flex items-center text-gray-600 hover:text-gray-800 mb-4 hover:cursor-pointer"
                                            >
                                                <svg
                                                    className="w-5 h-5 mr-1"
                                                    fill="none"
                                                    stroke="currentColor"
                                                    viewBox="0 0 24 24"
                                                >
                                                    <path
                                                        strokeLinecap="round"
                                                        strokeLinejoin="round"
                                                        strokeWidth={2}
                                                        d="M15 19l-7-7 7-7"
                                                    />
                                                </svg>
                                            </button>
                                            <h3 className="text-xl font-semibold text-gray-800 mb-6">
                                                Update Password
                                            </h3>

                                            {accountError && (
                                                <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg mb-4">
                                                    {accountError}
                                                </div>
                                            )}
                                            {accountSuccess && (
                                                <div className="bg-green-50 border border-green-200 text-green-700 px-4 py-3 rounded-lg mb-4">
                                                    {accountSuccess}
                                                </div>
                                            )}

                                            <div className="space-y-4">
                                                <div>
                                                    <label className="block text-sm font-medium text-gray-700 mb-2">
                                                        New Password
                                                    </label>
                                                    <input
                                                        type="password"
                                                        value={newPassword}
                                                        onChange={(e) =>
                                                            setNewPassword(
                                                                e.target.value,
                                                            )
                                                        }
                                                        className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-cyan-500 focus:border-transparent"
                                                        placeholder="Enter new password"
                                                    />
                                                </div>
                                                <div>
                                                    <label className="block text-sm font-medium text-gray-700 mb-2">
                                                        Confirm New Password
                                                    </label>
                                                    <input
                                                        type="password"
                                                        value={confirmPassword}
                                                        onChange={(e) =>
                                                            setConfirmPassword(
                                                                e.target.value,
                                                            )
                                                        }
                                                        className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-cyan-500 focus:border-transparent"
                                                        placeholder="Confirm new password"
                                                    />
                                                </div>
                                                <button
                                                    onClick={async () => {
                                                        if (
                                                            !newPassword ||
                                                            !confirmPassword
                                                        ) {
                                                            setAccountError(
                                                                "Please fill in all fields",
                                                            );
                                                            return;
                                                        }
                                                        if (
                                                            newPassword !==
                                                            confirmPassword
                                                        ) {
                                                            setAccountError(
                                                                "New passwords do not match",
                                                            );
                                                            return;
                                                        }
                                                        if (
                                                            newPassword.length <
                                                            6
                                                        ) {
                                                            setAccountError(
                                                                "Password must be at least 6 characters",
                                                            );
                                                            return;
                                                        }

                                                        setAccountLoading(true);
                                                        setAccountError(null);

                                                        try {
                                                            const { error } =
                                                                await supabase.auth.updateUser(
                                                                    {
                                                                        password:
                                                                            newPassword,
                                                                    },
                                                                );

                                                            if (error) {
                                                                setAccountError(
                                                                    error.message,
                                                                );
                                                            } else {
                                                                setAccountSuccess(
                                                                    "Password updated successfully!",
                                                                );
                                                                setCurrentPassword(
                                                                    "",
                                                                );
                                                                setNewPassword(
                                                                    "",
                                                                );
                                                                setConfirmPassword(
                                                                    "",
                                                                );
                                                            }
                                                        } catch (err) {
                                                            setAccountError(
                                                                "An unexpected error occurred",
                                                            );
                                                        } finally {
                                                            setAccountLoading(
                                                                false,
                                                            );
                                                        }
                                                    }}
                                                    disabled={accountLoading}
                                                    className="w-full bg-cyan-600 hover:bg-cyan-700 text-white px-6 py-3 rounded-lg transition-colors font-medium disabled:opacity-50 hover:cursor-pointer"
                                                >
                                                    {accountLoading
                                                        ? "Updating..."
                                                        : "Update Password"}
                                                </button>
                                            </div>
                                        </>
                                    )}
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}

            {/* Complete Confirmation Modal */}
            {showCompleteModal && (
                <div
                    className="fixed inset-0 backdrop-blur-xs flex items-center justify-center z-50"
                    onClick={() => setShowCompleteModal(false)}
                >
                    <div
                        className="bg-white rounded-2xl p-8 max-w-md w-full mx-4 shadow-2xl border border-gray-200"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <h2 className="text-2xl font-bold text-gray-800 mb-4">
                            Complete Consultation?
                        </h2>
                        <p className="text-gray-600 mb-6">
                            Are you sure you want to mark this patient as
                            completed? This will remove them from the active
                            queue.
                        </p>
                        <div className="flex gap-3 justify-end">
                            <button
                                onClick={() => setShowCompleteModal(false)}
                                disabled={completing}
                                className="px-6 py-2.5 border-2 border-gray-300 rounded-lg text-gray-700 font-medium hover:bg-gray-50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed hover:cursor-pointer"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleComplete}
                                disabled={completing}
                                className="px-6 py-2.5 bg-cyan-600 hover:bg-cyan-700 text-white font-medium rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed shadow-md hover:shadow-lg hover:cursor-pointer"
                            >
                                {completing ? "Completing..." : "Complete"}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
