import Link from "next/link";

export default function NotFound() {
    return (
        <div className="min-h-screen bg-gradient-to-b from-blue-100 via-white to-white relative">
            {/* Bottom Left - Logo Placeholder */}
            <div className="absolute bottom-10 left-10">
                <Link
                    href="/"
                    className="w-16 h-16 bg-cyan-600 rounded-full flex items-center justify-center"
                >
                    <span className="text-white text-xs">OTC</span>
                </Link>
            </div>

            {/* Main Content */}
            <div className="flex flex-col items-center justify-center min-h-screen px-8">
                <div className="text-center">
                    <h1 className="text-8xl font-bold text-cyan-600 mb-4">
                        404
                    </h1>
                    <h2 className="text-4xl font-normal text-cyan-600 mb-4">
                        Wala Makit-i ang Pahina
                    </h2>
                    <p className="text-xl text-cyan-600 italic mb-12">
                        Page Not Found
                    </p>
                    <Link
                        href="/"
                        className="inline-block border-2 border-cyan-500 text-cyan-600 font-normal text-lg px-12 py-4 rounded-full hover:bg-cyan-50 transition-colors"
                    >
                        <div className="text-center">
                            <div className="text-xl">Balik sa Sinugdanan</div>
                            <div className="text-sm">(Return Home)</div>
                        </div>
                    </Link>
                </div>
            </div>
        </div>
    );
}
