"use client";

import Link from "next/link";

export default function HowToUsePage() {
    return (
        <div className="min-h-screen bg-gradient-to-b from-blue-100 via-white to-white relative">
            {/* Bottom Left - Logo */}
            <div className="absolute bottom-10 left-10">
                <Link
                    href="/"
                    className="w-16 h-16 bg-cyan-600 rounded-full flex items-center justify-center"
                >
                    <span className="text-white text-sm font-bold">OTC</span>
                </Link>
            </div>

            {/* Main Content */}
            <div className="flex flex-col items-center min-h-screen px-8 py-16">
                <div className="w-full max-w-4xl">
                    {/* Header */}
                    <div className="text-center mb-12">
                        <h1 className="text-5xl font-normal text-cyan-600 mb-4">
                            Giunsa Paggamit
                        </h1>
                        <p className="text-xl text-cyan-600 italic">
                            (How to Use)
                        </p>
                    </div>

                    {/* Patient Instructions */}
                    <div className="space-y-8">
                        <div className="bg-white rounded-2xl p-8 shadow-lg border border-cyan-100">
                            <div className="flex items-start gap-6">
                                <div className="w-12 h-12 bg-cyan-600 rounded-full flex items-center justify-center flex-shrink-0">
                                    <span className="text-white text-xl font-bold">
                                        1
                                    </span>
                                </div>
                                <div>
                                    <h3 className="text-2xl font-medium text-cyan-600 mb-2">
                                        Pilia ang Inyong Gipamati
                                    </h3>
                                    <p className="text-lg text-gray-600 italic mb-4">
                                        (Select Your Ailment)
                                    </p>
                                    <p className="text-gray-700">
                                        Sa home page, i-click ang "Start"
                                        button. Pilia kung unsa ang inyong
                                        gipamati - Sip-on (Cold) o Ubo
                                        (Cough).
                                    </p>
                                    <p className="text-gray-500 italic mt-2">
                                        On the home page, click the "Start"
                                        button. Select your ailment - Cold
                                        or Cough.
                                    </p>
                                </div>
                            </div>
                        </div>

                        <div className="bg-white rounded-2xl p-8 shadow-lg border border-cyan-100">
                            <div className="flex items-start gap-6">
                                <div className="w-12 h-12 bg-cyan-600 rounded-full flex items-center justify-center flex-shrink-0">
                                    <span className="text-white text-xl font-bold">
                                        2
                                    </span>
                                </div>
                                <div>
                                    <h3 className="text-2xl font-medium text-cyan-600 mb-2">
                                        Tubaga ang mga Pangutana
                                    </h3>
                                    <p className="text-lg text-gray-600 italic mb-4">
                                        (Answer the Questions)
                                    </p>
                                    <p className="text-gray-700">
                                        Tubaga ang mga pangutana bahin sa
                                        inyong mga sintomas. I-click ang
                                        "Oo" (Yes) o "Dili" (No) para sa
                                        matag pangutana.
                                    </p>
                                    <p className="text-gray-500 italic mt-2">
                                        Answer the questions about your
                                        symptoms. Click "Oo" (Yes) or "Dili"
                                        (No) for each question.
                                    </p>
                                </div>
                            </div>
                        </div>

                        <div className="bg-white rounded-2xl p-8 shadow-lg border border-cyan-100">
                            <div className="flex items-start gap-6">
                                <div className="w-12 h-12 bg-cyan-600 rounded-full flex items-center justify-center flex-shrink-0">
                                    <span className="text-white text-xl font-bold">
                                        3
                                    </span>
                                </div>
                                <div>
                                    <h3 className="text-2xl font-medium text-cyan-600 mb-2">
                                        Kuhaa ang Inyong Queue Number
                                    </h3>
                                    <p className="text-lg text-gray-600 italic mb-4">
                                        (Get Your Queue Number)
                                    </p>
                                    <p className="text-gray-700">
                                        Human matubag ang mga pangutana,
                                        makadawat kamo ug queue number.
                                        Hinumdumi kini nga numero.
                                    </p>
                                    <p className="text-gray-500 italic mt-2">
                                        After answering the questions, you
                                        will receive a queue number.
                                        Remember this number.
                                    </p>
                                </div>
                            </div>
                        </div>

                        <div className="bg-white rounded-2xl p-8 shadow-lg border border-cyan-100">
                            <div className="flex items-start gap-6">
                                <div className="w-12 h-12 bg-cyan-600 rounded-full flex items-center justify-center flex-shrink-0">
                                    <span className="text-white text-xl font-bold">
                                        4
                                    </span>
                                </div>
                                <div>
                                    <h3 className="text-2xl font-medium text-cyan-600 mb-2">
                                        Hulata ang Inyong Tawag
                                    </h3>
                                    <p className="text-lg text-gray-600 italic mb-4">
                                        (Wait to Be Called)
                                    </p>
                                    <p className="text-gray-700">
                                        Duol sa pharmacist counter ug hulata
                                        nga tawagon ang inyong numero.
                                        Andam na ang pharmacist sa pagtabang
                                        ninyo.
                                    </p>
                                    <p className="text-gray-500 italic mt-2">
                                        Proceed to the pharmacist counter
                                        and wait for your number to be
                                        called. The pharmacist is ready to
                                        assist you.
                                    </p>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Back Button */}
                    <div className="flex justify-center mt-12">
                        <Link
                            href="/"
                            className="border-2 border-cyan-500 text-cyan-600 font-normal text-lg px-12 py-4 rounded-full text-center hover:bg-cyan-50 transition-colors"
                        >
                            <div className="text-center">
                                <div>Balik sa Sinugdanan</div>
                                <div className="text-sm">(Return Home)</div>
                            </div>
                        </Link>
                    </div>
                </div>
            </div>
        </div>
    );
}
