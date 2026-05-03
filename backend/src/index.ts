import express, { Request, Response } from "express";
import cors from "cors";
import dotenv from "dotenv";
import * as fs from "fs";
import * as path from "path";
import { getCoughFlowchartResult, getColdFlowchartResult, type CoughAnswers, type ColdAnswers } from "./lib/flowchart";

// eslint-disable-next-line @typescript-eslint/no-var-requires
const pdfParse = require("pdf-parse");
// eslint-disable-next-line @typescript-eslint/no-var-requires
const XLSX = require("xlsx");

dotenv.config();

const app = express();

/**
 * REFERENCE DOCUMENT STORAGE
 * Stores parsed content from reference PDFs and Excel dosage files for AI context
 */
interface ReferenceContent {
    mims: {
        colds: string;
        cough: string;
    };
    dosageReferences: string;
    // Package information indexed by medication keyword for quick lookup
    packageInfo: Map<string, { fileName: string; content: string }>;
}

let referenceContent: ReferenceContent = {
    mims: {
        colds: "",
        cough: ""
    },
    dosageReferences: "",
    packageInfo: new Map()
};

/**
 * STRUCTURED DOSAGE REFERENCE DATA
 * Parsed from Excel files in reference-dosages/ folder.
 * Organized by symptom category for targeted AI context injection.
 */
interface DosageEntry {
    genericName: string;
    genericDosage: string;
    brandName: string;
    brandDosage: string;
}

interface DosageReferences {
    /** Colds: Cough-Cold Preparations (combination oral products) */
    coldPreparations: DosageEntry[];
    /** Colds: Nasal Decongestants & Other Nasal Preparations */
    nasalDecongestants: DosageEntry[];
    /** Dry Cough: Antitussives (cough suppressants) */
    dryCoughAntitussives: DosageEntry[];
    /** Productive Cough: Expectorants */
    productiveCoughExpectorants: DosageEntry[];
    /** Productive Cough: Mucolytics */
    productiveCoughMucolytics: DosageEntry[];
    /** Counseling tips parsed from Excel files */
    counselingTips: string[];
}

let dosageReferences: DosageReferences = {
    coldPreparations: [],
    nasalDecongestants: [],
    dryCoughAntitussives: [],
    productiveCoughExpectorants: [],
    productiveCoughMucolytics: [],
    counselingTips: []
};

/**
 * DRUG INDEX REFERENCE DATA
 * Parsed from PDFs in reference-drug-index/ folder (MIMS Philippines monographs).
 * Contains full drug profiles: interactions, contraindications, side effects, precautions, etc.
 * Organized by symptom category and generic drug class.
 */
interface DrugIndexEntry {
    /** Brand name extracted from filename (e.g., "Solmux Advance") */
    brandName: string;
    /** Generic drug class from subfolder (e.g., "Carbocysteine") */
    genericCategory: string;
    /** Top-level symptom category: "Colds" or "Cough" */
    symptomCategory: string;
    /** Sub-category path (e.g., "Nasal Decongestants & Other Nasal Preparations/Oxymetazoline") */
    subCategory: string;
    /** Full parsed PDF content (interactions, side effects, dosing, etc.) */
    content: string;
}

/** All drug index entries, keyed by lowercase brand name for fast lookup */
const drugIndex: Map<string, DrugIndexEntry> = new Map();
/** All drug index entries grouped by symptom+generic for category-based fallback */
const drugIndexByCategory: Map<string, DrugIndexEntry[]> = new Map();

/**
 * Parse PDF file and extract text content
 */
async function parsePDF(filePath: string): Promise<string> {
    try {
        const dataBuffer = fs.readFileSync(filePath);
        const data = await pdfParse(dataBuffer);
        return data.text;
    } catch (error) {
        console.error(`Error parsing PDF ${filePath}:`, error);
        return "";
    }
}

/**
 * Parse an Excel file from reference-dosages/ and return structured DosageEntry[]
 * Each Excel has columns: Generic Name | Adult Dosage (Oral) | Brand Name | Adult Dosage (Oral)
 * Rows may span multiple lines (merged cells) — we carry forward the last generic name.
 */
function parseExcelDosages(filePath: string): { entries: DosageEntry[]; tips: string[] } {
    const entries: DosageEntry[] = [];
    const tips: string[] = [];

    try {
        const workbook = XLSX.readFile(filePath);
        const sheetName = workbook.SheetNames[0];
        const rows: any[][] = XLSX.utils.sheet_to_json(workbook.Sheets[sheetName], { header: 1 });

        let currentGenericName = "";
        let currentGenericDosage = "";

        for (let i = 1; i < rows.length; i++) { // skip header row
            const row = rows[i];
            if (!row || row.every((cell: any) => cell == null || String(cell).trim() === "")) continue;

            const col0 = row[0] != null ? String(row[0]).trim() : "";
            const col1 = row[1] != null ? String(row[1]).trim() : "";
            const col2 = row[2] != null ? String(row[2]).trim() : "";
            const col3 = row[3] != null ? String(row[3]).trim() : "";

            // Detect counseling tips (usually at the bottom of the file)
            const combined = (col0 + " " + col1 + " " + col2 + " " + col3).toLowerCase();
            if (combined.includes("counseling tip") || combined.includes("preparations for colds") ||
                combined.includes("oral decongestants") || combined.includes("analgesics & antipyretics") ||
                combined.includes("antihistamines") || combined.includes("pelargonium") ||
                combined.includes("essential oils") || combined.includes("nasal decongestants") ||
                combined.includes("sodium chloride solution") || combined.includes("supplements &")) {
                const tipText = [col0, col1, col2, col3].filter(Boolean).join(" ");
                if (tipText.length > 10) tips.push(tipText);
                continue;
            }

            // If col0 has content, it's a new generic name
            if (col0) currentGenericName = col0;
            if (col1) currentGenericDosage = col1;

            // If there's a brand name, this is a medication entry
            if (col2) {
                entries.push({
                    genericName: currentGenericName,
                    genericDosage: currentGenericDosage,
                    brandName: col2,
                    brandDosage: col3
                });
            }
        }
    } catch (error) {
        console.error(`   ❌ Error parsing Excel ${filePath}:`, error);
    }

    return { entries, tips };
}

/**
 * Load all dosage Excel files from reference-dosages/ folder
 * Maps each file to the correct symptom category based on filename
 */
function loadDosageExcelFiles(): void {
    const dosagePath = path.join(__dirname, "../reference-dosages");
    if (!fs.existsSync(dosagePath)) {
        console.log("   ⚠️ reference-dosages folder not found");
        return;
    }

    const files = fs.readdirSync(dosagePath).filter(f => f.toLowerCase().endsWith(".xlsx"));
    console.log(`   📊 Loading ${files.length} dosage Excel files...`);

    for (const file of files) {
        const filePath = path.join(dosagePath, file);
        const { entries, tips } = parseExcelDosages(filePath);
        const lowerFile = file.toLowerCase();

        // Route to the correct category based on filename
        if (lowerFile.includes("colds") && lowerFile.includes("cough-cold")) {
            dosageReferences.coldPreparations.push(...entries);
            console.log(`   ✅ ${file} → coldPreparations (${entries.length} entries)`);
        } else if (lowerFile.includes("colds") && lowerFile.includes("nasal")) {
            dosageReferences.nasalDecongestants.push(...entries);
            console.log(`   ✅ ${file} → nasalDecongestants (${entries.length} entries)`);
        } else if (lowerFile.includes("dry cough") || lowerFile.includes("anitussive") || lowerFile.includes("antitussive")) {
            dosageReferences.dryCoughAntitussives.push(...entries);
            console.log(`   ✅ ${file} → dryCoughAntitussives (${entries.length} entries)`);
        } else if (lowerFile.includes("productive") && lowerFile.includes("expectorant")) {
            dosageReferences.productiveCoughExpectorants.push(...entries);
            console.log(`   ✅ ${file} → productiveCoughExpectorants (${entries.length} entries)`);
        } else if (lowerFile.includes("productive") && lowerFile.includes("mucolytic")) {
            dosageReferences.productiveCoughMucolytics.push(...entries);
            console.log(`   ✅ ${file} → productiveCoughMucolytics (${entries.length} entries)`);
        } else {
            console.log(`   ⚠️ ${file} — could not determine category, skipping`);
        }

        if (tips.length > 0) {
            dosageReferences.counselingTips.push(...tips);
        }
    }

    const totalEntries = dosageReferences.coldPreparations.length +
        dosageReferences.nasalDecongestants.length +
        dosageReferences.dryCoughAntitussives.length +
        dosageReferences.productiveCoughExpectorants.length +
        dosageReferences.productiveCoughMucolytics.length;
    console.log(`   📊 Dosage Excel loading complete: ${totalEntries} total medication entries, ${dosageReferences.counselingTips.length} counseling tips`);
}

/**
 * Format DosageEntry[] into a readable text table for AI context
 */
function formatDosageEntries(entries: DosageEntry[], categoryLabel: string): string {
    if (entries.length === 0) return "";

    const lines: string[] = [`\n=== ${categoryLabel} ===`];
    for (const entry of entries) {
        lines.push(`• Brand: ${entry.brandName}`);
        lines.push(`  Generic: ${entry.genericName}`);
        if (entry.genericDosage) lines.push(`  Standard Dosage: ${entry.genericDosage}`);
        if (entry.brandDosage) lines.push(`  Brand-Specific Dosage: ${entry.brandDosage}`);
        lines.push("");
    }
    return lines.join("\n");
}

/**
 * Get the relevant dosage reference text based on patient symptom and cough type.
 * Returns ONLY the dosage tables relevant to this patient's condition.
 */
function getRelevantDosageContext(symptom: string, coughType?: string): string {
    const parts: string[] = [];

    if (symptom === "cold") {
        parts.push(formatDosageEntries(dosageReferences.coldPreparations, "COLDS — Cough-Cold Preparations (Oral)"));
        parts.push(formatDosageEntries(dosageReferences.nasalDecongestants, "COLDS — Nasal Decongestants & Other Nasal Preparations"));
    } else if (symptom === "cough") {
        if (coughType === "dry") {
            parts.push(formatDosageEntries(dosageReferences.dryCoughAntitussives, "DRY COUGH — Antitussives (Cough Suppressants)"));
        } else if (coughType === "productive") {
            parts.push(formatDosageEntries(dosageReferences.productiveCoughExpectorants, "PRODUCTIVE COUGH — Expectorants"));
            parts.push(formatDosageEntries(dosageReferences.productiveCoughMucolytics, "PRODUCTIVE COUGH — Mucolytics"));
        } else {
            // Cough type unknown — include all cough references
            parts.push(formatDosageEntries(dosageReferences.dryCoughAntitussives, "DRY COUGH — Antitussives (Cough Suppressants)"));
            parts.push(formatDosageEntries(dosageReferences.productiveCoughExpectorants, "PRODUCTIVE COUGH — Expectorants"));
            parts.push(formatDosageEntries(dosageReferences.productiveCoughMucolytics, "PRODUCTIVE COUGH — Mucolytics"));
        }
    }

    // Always include counseling tips if available
    if (dosageReferences.counselingTips.length > 0) {
        parts.push("\n=== COUNSELING TIPS ===");
        dosageReferences.counselingTips.forEach(tip => parts.push(`• ${tip}`));
    }

    return parts.filter(Boolean).join("\n");
}

/**
 * Recursively find all PDF files in a directory
 */
function findAllPdfs(dir: string): string[] {
    let results: string[] = [];
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const fullPath = path.join(dir, entry.name);
        if (entry.isDirectory()) {
            results = results.concat(findAllPdfs(fullPath));
        } else if (entry.name.toLowerCase().endsWith('.pdf')) {
            results.push(fullPath);
        }
    }
    return results;
}

/**
 * Extract brand name from a drug index PDF filename.
 * e.g., "Solmux Advance_ Dosage & Side Effects _ MIMS Philippines_(OCR-ed).pdf" → "Solmux Advance"
 * e.g., "Neozep Z+ Forte_Neozep Z+ Non-Drowsy_ Dosage & Side Effects..." → "Neozep Z+ Forte / Neozep Z+ Non-Drowsy"
 */
function extractBrandNameFromFilename(fileName: string): string {
    // Remove .pdf and _(OCR-ed) suffix
    let cleaned = fileName.replace(/\.pdf$/i, '').replace(/_\(OCR-ed\)/gi, '').trim();
    // Split on "_ Dosage" or "_ Side Effects" or "_ Uses" to get the brand portion
    const splitPatterns = /_ (?:Dosage|Side Effects|Uses)/i;
    const parts = cleaned.split(splitPatterns);
    let brandPart = (parts[0] || cleaned).trim();
    // Replace underscores used as separators between multiple brands with " / "
    brandPart = brandPart.replace(/_/g, ' / ');
    return brandPart;
}

/**
 * Load all drug index PDFs from reference-drug-index/ folder recursively.
 * Parses each PDF, extracts brand name from filename, and categorizes by folder structure.
 */
async function loadDrugIndexDocuments(): Promise<void> {
    const indexPath = path.join(__dirname, "../reference-drug-index");
    if (!fs.existsSync(indexPath)) {
        console.log("   ⚠️ reference-drug-index folder not found");
        return;
    }

    const pdfFiles = findAllPdfs(indexPath);
    console.log(`   📖 Loading ${pdfFiles.length} drug index monographs...`);

    let loaded = 0;
    for (const filePath of pdfFiles) {
        try {
            const content = await parsePDF(filePath);
            if (!content || content.trim().length === 0) continue;

            // Derive categorization from folder path
            const relativePath = path.relative(indexPath, filePath);
            const pathParts = relativePath.split(path.sep);
            // pathParts example: ["Cough", "Carbocysteine", "Solmux Advance_ Dosage...pdf"]
            const symptomCategory = pathParts[0] || "Unknown"; // "Colds" or "Cough"
            const fileName = pathParts[pathParts.length - 1] || "";
            // Everything between symptom and filename is the sub-category
            const subCategory = pathParts.length > 2
                ? pathParts.slice(1, -1).join("/")
                : pathParts[1] || "";
            // The immediate parent folder is usually the generic drug class
            const genericCategory: string = pathParts.length > 2
                ? (pathParts[pathParts.length - 2] || "General")
                : (pathParts[1] || "General");

            const brandName = extractBrandNameFromFilename(fileName);

            const entry: DrugIndexEntry = {
                brandName,
                genericCategory,
                symptomCategory,
                subCategory,
                content
            };

            // Index by lowercase brand name (handle multi-brand filenames like "Neozep Z+ Forte / Neozep Z+ Non-Drowsy")
            const brandVariants = brandName.split(" / ");
            for (const variant of brandVariants) {
                const key = variant.trim().toLowerCase();
                if (key) drugIndex.set(key, entry);
            }

            // Index by category key for fallback lookup
            const catKey = `${symptomCategory.toLowerCase()}:${genericCategory.toLowerCase()}`;
            if (!drugIndexByCategory.has(catKey)) {
                drugIndexByCategory.set(catKey, []);
            }
            drugIndexByCategory.get(catKey)!.push(entry);

            loaded++;
        } catch (error) {
            console.error(`   ❌ Failed to load drug index: ${filePath}`, error);
        }
    }

    console.log(`   📖 Drug index loading complete: ${loaded} monographs loaded, ${drugIndex.size} brand lookups indexed`);
}

/**
 * Get relevant drug index monograph content for the current patient's recommended medications.
 * 
 * Strategy:
 * 1. Try to match specific brand names from the recommendation options
 * 2. Fall back to matching by generic drug category + symptom
 * 3. Return formatted monograph text for AI context
 */
function getRelevantDrugIndexContent(symptom: string, coughType?: string, recommendedOptions?: Array<{ name: string; dose: string }>): string {
    const matchedEntries: Map<string, DrugIndexEntry> = new Map(); // keyed by brandName to deduplicate

    // 1. Try to match by specific brand names from recommended options
    if (recommendedOptions && recommendedOptions.length > 0) {
        for (const option of recommendedOptions) {
            // Extract brand name from option.name — format is usually "Generic (Brand)" or "Brand"
            const parenMatch = option.name.match(/\(([^)]+)\)/);
            const brandSearch = parenMatch ? (parenMatch[1] || "").trim() : option.name.trim();

            // Try exact lowercase match
            const exactMatch = drugIndex.get(brandSearch.toLowerCase());
            if (exactMatch) {
                matchedEntries.set(exactMatch.brandName, exactMatch);
                continue;
            }

            // Try partial match — search all keys for substring
            for (const [key, entry] of drugIndex.entries()) {
                if (key.includes(brandSearch.toLowerCase()) || brandSearch.toLowerCase().includes(key)) {
                    matchedEntries.set(entry.brandName, entry);
                    break;
                }
            }
        }
    }

    // 2. Lightweight fallback: if no brand matches found, pick ONE representative
    //    monograph per relevant generic class (not all brands in the category).
    //    This keeps context small (~5K per generic) instead of injecting all brands (~140K+).
    if (matchedEntries.size === 0) {
        const relevantGenerics: string[] = [];

        if (symptom === "cold") {
            // For colds, pick representative generics
            relevantGenerics.push("phenylephrine", "cetirizine", "oxymetazoline");
        } else if (symptom === "cough") {
            if (coughType === "dry") {
                relevantGenerics.push("butamirate", "dextromethorphan");
            } else if (coughType === "productive") {
                relevantGenerics.push("carbocysteine", "ambroxol", "guaifenesen");
            } else {
                relevantGenerics.push("carbocysteine", "ambroxol", "butamirate");
            }
        }

        // Pick only the FIRST monograph per generic class
        for (const generic of relevantGenerics) {
            const symptomKey = symptom === "cold" ? "colds" : "cough";
            const catKey = `${symptomKey}:${generic}`;
            const entries = drugIndexByCategory.get(catKey);
            if (entries && entries.length > 0) {
                const first = entries[0];
                if (first) matchedEntries.set(first.brandName, first);
            }
        }
    }

    if (matchedEntries.size === 0) return "";

    // Format matched monographs for AI context
    const parts: string[] = ["\n=== DRUG INDEX MONOGRAPHS (Contraindications, Precautions, Interactions, Side Effects) ==="];
    let totalChars = 0;
    for (const [brand, entry] of matchedEntries.entries()) {
        // Truncate very long monographs to keep context manageable
        const maxContentLen = 5000;
        const truncated = entry.content.length > maxContentLen
            ? entry.content.substring(0, maxContentLen) + "\n[...truncated — refer to full monograph...]"
            : entry.content;
        parts.push(`\n--- ${brand} (${entry.genericCategory}) ---`);
        parts.push(truncated);
        totalChars += truncated.length;
    }

    console.log(`   📖 Drug index context: ${matchedEntries.size} monographs injected (${totalChars.toLocaleString()} chars)`);
    return parts.join("\n");
}

/**
 * Load all reference documents at startup
 */
async function loadReferenceDocuments(): Promise<void> {
    console.log("📚 Loading reference documents...");
    
    // Load MIMS references
    const mimsPath = path.join(__dirname, "../reference-mims");
    if (fs.existsSync(mimsPath)) {
        // Find MIMS files (support both original and OCR-ed versions)
        const mimsFiles = fs.readdirSync(mimsPath);
        const coldsFile = mimsFiles.find(f => f.toLowerCase().includes('colds') && f.endsWith('.pdf'));
        const coughFile = mimsFiles.find(f => f.toLowerCase().includes('cough') && f.endsWith('.pdf'));
        
        if (coldsFile) {
            const coldsPath = path.join(mimsPath, coldsFile);
            console.log(`   📄 Loading ${coldsFile}...`);
            referenceContent.mims.colds = await parsePDF(coldsPath);
            console.log(`   ✅ MIMS-Colds loaded (${referenceContent.mims.colds.length} chars)`);
        } else {
            console.log("   ⚠️ MIMS-Colds.pdf not found");
        }
        
        if (coughFile) {
            const coughPath = path.join(mimsPath, coughFile);
            console.log(`   📄 Loading ${coughFile}...`);
            referenceContent.mims.cough = await parsePDF(coughPath);
            console.log(`   ✅ MIMS-Cough loaded (${referenceContent.mims.cough.length} chars)`);
        } else {
            console.log("   ⚠️ MIMS-Cough.pdf not found");
        }
    } else {
        console.log("   ⚠️ reference-mims folder not found");
    }
    
    // Load dosage reference documents (Package Information Leaflets)
    const docsPath = path.join(__dirname, "../reference-docs");
    if (fs.existsSync(docsPath)) {
        const files = fs.readdirSync(docsPath);
        const pdfFiles = files.filter(f => f.toLowerCase().endsWith('.pdf'));
        
        console.log(`   📄 Loading ${pdfFiles.length} package information PDFs...`);
        
        const dosageTexts: string[] = [];
        for (const file of pdfFiles) {
            try {
                const filePath = path.join(docsPath, file);
                const content = await parsePDF(filePath);
                if (content) {
                    // Add file name as header for context
                    const cleanFileName = file.replace('.pdf', '').replace('_(OCR-ed)', '').replace(/_/g, ' ');
                    dosageTexts.push(`\n=== PACKAGE INFO: ${cleanFileName} ===\n${content}`);
                    
                    // Index by medication keywords for quick lookup
                    const lowerFile = file.toLowerCase();
                    const keywords = extractMedicationKeywords(lowerFile);
                    keywords.forEach(keyword => {
                        referenceContent.packageInfo.set(keyword, { fileName: cleanFileName, content });
                    });
                }
            } catch (error) {
                console.error(`   ❌ Failed to load ${file}:`, error);
            }
        }
        
        referenceContent.dosageReferences = dosageTexts.join("\n\n");
        console.log(`   ✅ Loaded ${pdfFiles.length} package information documents (${referenceContent.dosageReferences.length} chars)`);
        console.log(`   📦 Indexed ${referenceContent.packageInfo.size} medication keywords for quick lookup`);
    } else {
        console.log("   ⚠️ reference-docs folder not found");
    }

    // Load structured dosage data from Excel files
    loadDosageExcelFiles();

    // Load drug index monographs (interactions, side effects, contraindications)
    await loadDrugIndexDocuments();
    
    console.log("📚 Reference documents loaded successfully!");
}

/**
 * Extract medication keywords from filename for indexing
 */
function extractMedicationKeywords(fileName: string): string[] {
    const keywords: string[] = [];
    
    // Common medication names to look for
    const medicationPatterns = [
        'paracetamol', 'biogesic', 'bioflu',
        'phenylephrine', 'neozep',
        'carbocisteine', 'solmux',
        'cetirizine', 'zyrtec',
        'loratadine', 'claritin',
        'diphenhydramine', 'benadryl',
        'guaifenesin', 'robitussin',
        'dextromethorphan', 'sinecod',
        'oxymetazoline', 'vicks',
        'sinupret', 'tuseran',
        'vitex', 'lagundi',
        'decolgen'
    ];
    
    medicationPatterns.forEach(pattern => {
        if (fileName.includes(pattern)) {
            keywords.push(pattern);
        }
    });
    
    // Also add the full filename as a keyword (cleaned)
    const cleanName = fileName.replace(/[_\-()]/g, ' ').replace(/ocr.*ed/gi, '').trim();
    keywords.push(cleanName);
    
    return keywords;
}

/**
 * Get relevant package information for common OTC medications based on symptom
 * Returns package insert content for medications commonly used for the symptom
 */
function getRelevantPackageInfo(symptom: string): string {
    const relevantMeds: string[] = [];
    
    if (symptom === "cold") {
        // Common cold medications
        relevantMeds.push('paracetamol', 'phenylephrine', 'neozep', 'bioflu', 'decolgen', 
                         'cetirizine', 'loratadine', 'diphenhydramine', 'oxymetazoline');
    } else if (symptom === "cough") {
        // Common cough medications
        relevantMeds.push('carbocisteine', 'guaifenesin', 'dextromethorphan', 'sinecod',
                         'tuseran', 'vicks', 'vitex', 'lagundi', 'sinupret', 'diphenhydramine');
    }
    
    const packageInfoParts: string[] = [];
    const addedFiles = new Set<string>();
    
    for (const med of relevantMeds) {
        const info = referenceContent.packageInfo.get(med);
        if (info && !addedFiles.has(info.fileName)) {
            packageInfoParts.push(`\n=== PACKAGE INSERT: ${info.fileName} ===\n${info.content}`);
            addedFiles.add(info.fileName);
        }
    }
    
    return packageInfoParts.join("\n\n");
}

/**
 * AI CONFIGURATION
 * Using OpenRouter for unified LLM access
 * Provides access to multiple models including Gemini, Claude, GPT, etc.
 *
 * Default Model: google/gemini-2.0-flash-exp:free (Free tier)
 * API Key from environment variable OPENROUTER_API_KEY
 */
const OPENROUTER_API_URL = "https://openrouter.ai/api/v1/chat/completions";
const DEFAULT_MODEL = "google/gemini-2.0-flash-001"; // Gemini 2.0 Flash

/**
 * Helper function to call OpenRouter API
 * Includes detailed logging of inputs and outputs
 */
async function callOpenRouter(
    messages: Array<{ role: string; content: string }>,
    model: string = DEFAULT_MODEL
): Promise<string> {
    // Log API Input
    console.log("\n" + "=".repeat(80));
    console.log("🤖 AI API REQUEST");
    console.log("=".repeat(80));
    console.log(`📤 Model: ${model}`);
    console.log(`📤 Messages (${messages.length} total):`);
    messages.forEach((msg, i) => {
        const preview = msg.content.length > 500 
            ? msg.content.substring(0, 500) + `... [${msg.content.length} chars total]`
            : msg.content;
        console.log(`   [${i + 1}] ${msg.role.toUpperCase()}: ${preview}`);
    });
    console.log("-".repeat(80));

    const startTime = Date.now();
    
    const response = await fetch(OPENROUTER_API_URL, {
        method: "POST",
        headers: {
            "Authorization": `Bearer ${process.env.OPENROUTER_API_KEY}`,
            "Content-Type": "application/json",
            "HTTP-Referer": process.env.APP_URL || "http://localhost:3000",
            "X-Title": "OTC Recommender"
        },
        body: JSON.stringify({
            model,
            messages,
            max_tokens: 2048,
            temperature: 0.7
        })
    });

    const elapsed = Date.now() - startTime;

    if (!response.ok) {
        const errorData: any = await response.json();
        console.log("❌ AI API ERROR");
        console.log(`   Status: ${response.status}`);
        console.log(`   Error: ${JSON.stringify(errorData)}`);
        console.log("=".repeat(80) + "\n");
        throw { status: response.status, message: errorData?.error?.message || "OpenRouter API error", error: errorData };
    }

    const data: any = await response.json();
    const outputContent = data.choices?.[0]?.message?.content || "";
    
    // Log API Output
    console.log("🤖 AI API RESPONSE");
    console.log(`⏱️  Response time: ${elapsed}ms`);
    console.log(`📥 Output (${outputContent.length} chars):`);
    const outputPreview = outputContent.length > 1000 
        ? outputContent.substring(0, 1000) + `... [${outputContent.length} chars total]`
        : outputContent;
    console.log(outputPreview);
    console.log("=".repeat(80) + "\n");
    
    return outputContent;
}

/* ############################################################
// Store uploaded file references for use in chat
let uploadedFiles: Array<{ uri: string; mimeType: string }> = [];
############################################################*/

/**
 * Upload reference documents from the reference-docs folder to Gemini
 * These files will be used as context for all chat responses
 */

/* #################################################################
async function uploadReferenceDocuments() {
    const docsPath = path.join(__dirname, "../reference-docs");
    
    // Check if directory exists
    if (!fs.existsSync(docsPath)) {
        console.log("📁 No reference-docs folder found, creating one...");
        fs.mkdirSync(docsPath, { recursive: true });
        return;
    }

    const files = fs.readdirSync(docsPath);
    const supportedExtensions = [".pdf", ".txt", ".md", ".doc", ".docx"];
    
    const docsToUpload = files.filter(file => 
        supportedExtensions.some(ext => file.toLowerCase().endsWith(ext))
    );

    if (docsToUpload.length === 0) {
        console.log("📄 No reference documents found in reference-docs folder");
        return;
    }

    console.log(`📚 Found ${docsToUpload.length} reference document(s) to upload...`);

    for (const fileName of docsToUpload) {
        try {
            const filePath = path.join(docsPath, fileName);
            const mimeType = getMimeType(fileName);
            
            console.log(`   ⬆️  Uploading: ${fileName}`);
            
            const uploadResult = await ai.files.upload({
                file: filePath,
                config: { mimeType }
            });

            if (uploadResult.uri) {
                uploadedFiles.push({
                    uri: uploadResult.uri,
                    mimeType: mimeType
                });
                console.log(`   ✅ Uploaded: ${fileName}`);
            }
        } catch (error) {
            console.error(`   ❌ Failed to upload ${fileName}:`, error);
        }
    }

    console.log(`📚 Successfully uploaded ${uploadedFiles.length} reference document(s)`);
}
############################################################*/

/**
 * Get MIME type based on file extension
 */
function getMimeType(fileName: string): string {
    const ext = path.extname(fileName).toLowerCase();
    const mimeTypes: Record<string, string> = {
        ".pdf": "application/pdf",
        ".txt": "text/plain",
        ".md": "text/markdown",
        ".doc": "application/msword",
        ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    };
    return mimeTypes[ext] || "application/octet-stream";
}

/**
 * PHARMACY KNOWLEDGE BASE
 * This context acts as guardrails for the AI responses.
 * The AI can ONLY provide information within this scope.
 * 
 * Dynamically includes STRUCTURED dosage references from Excel files,
 * filtered by the current patient's symptom (cold/cough) and cough type (dry/productive).
 * This ensures the AI receives only the relevant medication tables.
 */
function getPharmacyContext(symptom?: string, coughType?: string): string {
    const baseContext = `
You are a pharmacy assistant AI helping pharmacists with OTC medication guidance for cold and cough symptoms.
You have access to the CURRENT PATIENT'S information (symptom, age, assessment answers) and the MIMS flowchart recommendation.
Your responses MUST be based on the structured dosage reference tables provided below when answering about specific medications or dosages.

IMPORTANT CONTEXT AWARENESS:
- You already know which patient the pharmacist is consulting about. Their details are in the CURRENT PATIENT CONTEXT below.
- You already know what medications were recommended by the MIMS flowchart. Those are in the CURRENT RECOMMENDATION below.
- When the pharmacist asks a question like "what's the dose?" or "any interactions?", answer for the RECOMMENDED medications for THIS patient.
- The pharmacist should NOT need to repeat the medication name — you should infer it from context.

ALLOWED TOPICS - You CAN help with:
- Common cold symptoms and OTC treatments
- Cough symptoms and OTC treatments
- Dosing information for OTC cold/cough medications including:
  * Pediatric doses (children's dosing)
  * Adult doses
  * Maximum daily doses
  * Dosing frequency and intervals
- Drug interactions with OTC cold/cough medications
- Food and beverage interactions with OTC medications
- Contraindications and warnings for OTC cold/cough medications
- When to refer patients to doctors
- Side effects of OTC cold/cough medications
- Special populations (elderly, pregnant, nursing mothers) guidance for OTC medications

MANDATORY RULES:
1. Never diagnose medical conditions
2. Never recommend prescription medications
3. Always suggest doctor consultation for serious symptoms
4. Keep responses brief, direct, and professional
5. When asked about dosing, interactions, or precautions, PREFER the structured dosage reference tables provided. If the references contain the answer, use them.
6. If the specific information is NOT in the provided references, you MAY still answer using your general pharmaceutical knowledge about OTC medications — but clearly note that the information is based on general pharmaceutical knowledge and the pharmacist should use professional judgment.
7. NEVER refuse to answer a dosing question about a common OTC medication. Pharmacists need this information to do their job.
8. When the pharmacist asks a vague question (e.g., "what's the pediatric dose?"), answer for the medications that were RECOMMENDED for the current patient.
9. Do not include Dextromethorphan in Cough Ailments that have "yes" for "Cough with Phlegm". In short, Dextromethorphan is NOT recommended for productive coughs.

RESPONSE FORMATTING RULES:
- Respond in PLAIN TEXT only. Do NOT use markdown formatting.
- Do NOT use asterisks (*) for bold or emphasis. Do NOT use hashtags (#) for headings.
- Use simple dashes (-) for lists if needed.
- Be straight to the point. Do NOT start with filler phrases like "Here's what the monographs say", "Based on the references", "According to the data", or "Let me explain".
- Jump directly into the answer. For example, if asked about drug interactions, start with the medication name and its interactions right away.
- Use line breaks to separate different medications or topics for readability.

BASIC TREATMENT GUIDELINES:
- Fever/pain: Consider OTC analgesics (e.g., Paracetamol, Ibuprofen)
- Dry cough: Consider cough suppressants (e.g., Butamirate Citrate, Dextromethorphan)
- Productive cough: Consider expectorants (e.g., Guaifenesin) or mucolytics (e.g., Carbocisteine, Ambroxol)
- Nasal congestion: Consider decongestants (e.g., Pseudoephedrine, Phenylephrine, Oxymetazoline)
- Allergies/runny nose: Consider antihistamines (e.g., Diphenhydramine, Loratadine, Cetirizine)
- Sore throat: Consider lozenges, throat sprays, or mild analgesics
- Serious symptoms (blood, chest pain, breathing difficulty): IMMEDIATE doctor referral

Always remind pharmacists to verify patient allergies and contraindications.

OUT OF SCOPE - Only respond with "OUT_OF_SCOPE" if the question is CLEARLY unrelated to:
- OTC cold/cough medications
- Dosing of OTC medications (pediatric, adult, maximum)
- Drug/food interactions for OTC medications
- When to refer patients to doctors

Examples of OUT OF SCOPE topics:
- Prescription-only medications
- Chronic disease management (diabetes, hypertension, etc.)
- Surgical procedures
- Mental health conditions
- Topics completely unrelated to pharmacy or healthcare
`;

    // Inject structured dosage references filtered by patient symptom
    if (symptom) {
        const dosageContext = getRelevantDosageContext(symptom, coughType);
        if (dosageContext) {
            return `${baseContext}

=== STRUCTURED DOSAGE REFERENCE TABLES ===
The following are OFFICIAL medication dosage references filtered for this patient's condition.
Use these to answer questions about specific brands, generic names, dosages (adult & pediatric), and formulations.

${dosageContext}
`;
        }
    }
    
    return baseContext;
}

/**
 * PORT CONFIGURATION
 * Railway will provide the PORT variable automatically.
 */
const PORT = Number(process.env.PORT) || 3001;

/**
 * CORS CONFIGURATION
 * Allow all origins for development and deployment flexibility.
 */
app.use(
    cors({
        origin: "*",
        methods: ["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
        allowedHeaders: ["Content-Type", "Authorization"],
        credentials: true,
    }),
);

app.use(express.json());

// Patient Queue Interface
interface PatientQueue {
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
    status: "waiting" | "served";
    pharmacistEmail?: string;
    completedAt?: number;
}

// In-memory storage (Resets on server restart/redeploy)
let patientQueue: PatientQueue[] = [];
let queueCounter = 0;
let lastResetTime = 0; // Track when last reset occurred

// Cache for AI recommendations (keyed by patient ID)
const recommendationCache: Map<string, {
    recommendation: any;
    timestamp: number;
}> = new Map();

// Chat history storage per patient (keyed by patient ID)
// Stores the full conversation history for each patient
interface ChatMessage {
    role: "user" | "assistant";
    content: string;
    timestamp: number;
}
const patientChatHistory: Map<string, ChatMessage[]> = new Map();

/**
 * Get chat history for a specific patient
 */
function getPatientChatHistory(patientId: string): ChatMessage[] {
    return patientChatHistory.get(patientId) || [];
}

/**
 * Add a message to patient's chat history
 */
function addToPatientChatHistory(patientId: string, message: ChatMessage): void {
    if (!patientChatHistory.has(patientId)) {
        patientChatHistory.set(patientId, []);
    }
    patientChatHistory.get(patientId)!.push(message);
    console.log(`💬 Added ${message.role} message to patient ${patientId}'s chat history`);
}

/**
 * Clear chat history for a specific patient
 */
function clearPatientChatHistory(patientId: string): void {
    if (patientChatHistory.has(patientId)) {
        const historySize = patientChatHistory.get(patientId)?.length || 0;
        patientChatHistory.delete(patientId);
        console.log(`🧹 Cleared ${historySize} chat messages for patient ${patientId}`);
    }
}

// Submit patient to queue
app.post("/api/queue/submit", (req: Request, res: Response) => {
    const {
        symptom,
        age,
        // Cold fields
        covidExposure,
        additionalSymptoms,
        mildAndGradual,
        allergenExposure,
        // Cough fields
        coughType,
        dustFumesExposure,
        sneezing,
        asthmaHistory,
        bloodSymptoms,
        heartConditions,
        shortnessOfBreath,
        wheezing,
        feverishChills,
        chestPain,
        soreThroatFever,
        nightSweatsBlood,
        takingMedication,
    } = req.body;

    queueCounter++;

    const newPatient: PatientQueue = {
        id: `${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
        queueNumber: queueCounter,
        symptom,
        age,
        covidExposure,
        additionalSymptoms,
        mildAndGradual,
        allergenExposure,
        coughType,
        dustFumesExposure,
        sneezing,
        asthmaHistory,
        bloodSymptoms,
        heartConditions,
        shortnessOfBreath,
        wheezing,
        feverishChills,
        chestPain,
        soreThroatFever,
        nightSweatsBlood,
        takingMedication,
        timestamp: Date.now(),
        status: "waiting",
    };

    patientQueue.push(newPatient);

    console.log(`New patient added: #${queueCounter} - ${symptom}`);

    res.json({
        success: true,
        queueNumber: newPatient.queueNumber,
        patientId: newPatient.id,
    });
});

// Get all waiting patients (Pharmacist Dashboard)
app.get("/api/queue", (req: Request, res: Response) => {
    const waitingPatients = patientQueue.filter((p) => p.status === "waiting");
    res.json(waitingPatients);
});

// Get all patients (including completed) - for history view
app.get("/api/queue/all", (req: Request, res: Response) => {
    // Return all patients sorted by timestamp (newest first)
    const allPatients = [...patientQueue].sort(
        (a, b) => b.timestamp - a.timestamp,
    );
    res.json(allPatients);
});

// Manual Queue Reset (End of shift)
app.post("/api/queue/reset", (req: Request, res: Response) => {
    patientQueue = [];
    queueCounter = 0;
    recommendationCache.clear(); // Clear all cached recommendations
    patientChatHistory.clear(); // Clear all patient chat histories
    console.log("🧹 Queue, recommendation cache, and chat histories cleared, counter reset to 0.");
    res.json({ success: true, message: "Queue reset successfully" });
});

// Get last reset time (for frontend to check if logout needed)
app.get("/api/reset-status", (req: Request, res: Response) => {
    res.json({ lastResetTime });
});

// Mark patient as served
app.patch("/api/queue/:id/serve", (req: Request, res: Response) => {
    // Find the patient object directly first
    const patient = patientQueue.find((p) => p.id === req.params.id);

    // Guard clause: Check if the patient exists before accessing 'status'
    if (!patient) {
        return res.status(404).json({ error: "Patient not found" });
    }

    const { pharmacistEmail } = req.body;

    patient.status = "served";
    patient.pharmacistEmail = pharmacistEmail;
    patient.completedAt = Date.now();
    
    // Clear cached recommendation for this patient
    recommendationCache.delete(patient.id);
    
    // Clear chat history for this patient
    clearPatientChatHistory(patient.id);
    
    console.log(
        `Patient #${patient.queueNumber} marked as served by ${pharmacistEmail || "unknown"}`,
    );

    return res.json({ success: true });
});

/**
 * Build patient context string for AI recommendation
 */
function buildPatientContext(patient: PatientQueue): string {
    const lines: string[] = [];
    
    lines.push(`- Symptom: ${patient.symptom}`);
    if (patient.age) lines.push(`- Age: ${patient.age} years old`);
    
    // COVID exposure applies to both cold and cough
    if (patient.covidExposure) lines.push(`- COVID Exposure: ${patient.covidExposure}`);
    
    // Cold-specific fields
    if (patient.symptom === "cold") {
        if (patient.additionalSymptoms) lines.push(`- Has fever, body pain, or headache: ${patient.additionalSymptoms}`);
        if (patient.mildAndGradual) lines.push(`- Symptoms mild and gradual: ${patient.mildAndGradual}`);
        if (patient.allergenExposure) lines.push(`- Allergen exposure: ${patient.allergenExposure}`);
    }
    
    // Cough-specific fields
    if (patient.symptom === "cough") {
        if (patient.coughType) lines.push(`- Cough type: ${patient.coughType}`);
        if (patient.dustFumesExposure) lines.push(`- Dust/fumes exposure: ${patient.dustFumesExposure}`);
        if (patient.sneezing) lines.push(`- Sneezing/runny nose/nasal congestion: ${patient.sneezing}`);
        if (patient.asthmaHistory) lines.push(`- Family history of asthma: ${patient.asthmaHistory}`);
        if (patient.bloodSymptoms) lines.push(`- Blood symptoms: ${patient.bloodSymptoms}`);
        if (patient.heartConditions) lines.push(`- Heart conditions: ${patient.heartConditions}`);
        if (patient.shortnessOfBreath) lines.push(`- Shortness of breath: ${patient.shortnessOfBreath}`);
        if (patient.wheezing) lines.push(`- Wheezing: ${patient.wheezing}`);
        if (patient.feverishChills) lines.push(`- Feverish/chills: ${patient.feverishChills}`);
        if (patient.chestPain) lines.push(`- Chest pain: ${patient.chestPain}`);
        if (patient.soreThroatFever) lines.push(`- Sore throat/fever: ${patient.soreThroatFever}`);
        if (patient.nightSweatsBlood) lines.push(`- Night sweats/blood: ${patient.nightSweatsBlood}`);
        if (patient.takingMedication) lines.push(`- Taking medication: ${patient.takingMedication}`);
    }
    
    return lines.join("\n");
}

/**
 * RECOMMENDATION ENDPOINT
 * Uses deterministic MIMS flowchart logic to generate OTC medication recommendations.
 * The flowchart faithfully follows the MIMS decision trees (Colds B72-B75, Cough B107-B114)
 * to guarantee correct recommendations based on patient symptom answers.
 * Results are cached per patient to avoid redundant processing.
 */
app.post("/api/queue/recommend", async (req: Request, res: Response) => {
    try {
        const { patient } = req.body;

        if (!patient || !patient.id) {
            return res.status(400).json({
                success: false,
                error: "Patient information is required",
            });
        }

        // Check if recommendation is already cached for this patient
        const cached = recommendationCache.get(patient.id);
        if (cached) {
            console.log(`💊 Returning cached recommendation for patient #${patient.queueNumber}`);
            return res.json({
                success: true,
                recommendation: cached.recommendation,
                timestamp: cached.timestamp,
                cached: true,
            });
        }

        // Use deterministic MIMS flowchart to generate recommendation
        let flowchartResult;

        if (patient.symptom === "cough") {
            const coughAnswers: CoughAnswers = {
                coughType: patient.coughType as "dry" | "productive" | undefined,
                covidExposure: patient.covidExposure,
                dustFumesExposure: patient.dustFumesExposure,
                sneezing: patient.sneezing,
                asthmaHistory: patient.asthmaHistory,
                bloodSymptoms: patient.bloodSymptoms,
                heartConditions: patient.heartConditions,
                shortnessOfBreath: patient.shortnessOfBreath,
                wheezing: patient.wheezing,
                feverishChills: patient.feverishChills,
                chestPain: patient.chestPain,
                soreThroatFever: patient.soreThroatFever,
                nightSweatsBlood: patient.nightSweatsBlood,
                takingMedication: patient.takingMedication,
                age: patient.age,
            };
            flowchartResult = getCoughFlowchartResult(coughAnswers);
            console.log(`📋 MIMS Cough flowchart result for patient #${patient.queueNumber}: ${flowchartResult.mimsReference} | referToDoctor=${flowchartResult.referToDoctor}`);
        } else if (patient.symptom === "cold") {
            const coldAnswers: ColdAnswers = {
                covidExposure: patient.covidExposure,
                additionalSymptoms: patient.additionalSymptoms,
                mildAndGradual: patient.mildAndGradual,
                allergenExposure: patient.allergenExposure,
                age: patient.age,
            };
            flowchartResult = getColdFlowchartResult(coldAnswers);
            console.log(`📋 MIMS Cold flowchart result for patient #${patient.queueNumber}: ${flowchartResult.mimsReference} | referToDoctor=${flowchartResult.referToDoctor}`);
        } else {
            return res.status(400).json({
                success: false,
                error: `Unknown symptom type: ${patient.symptom}`,
            });
        }

        // Build the recommendation in the expected format
        const recommendation = {
            recommendedMedication: flowchartResult.recommendedMedication,
            medicationDetails: flowchartResult.medicationDetails,
            recommendedOptions: flowchartResult.recommendedOptions,
            referToDoctor: flowchartResult.referToDoctor,
            referralReason: flowchartResult.referralReason,
        };

        // Cache the recommendation for this patient
        const timestamp = Date.now();
        recommendationCache.set(patient.id, {
            recommendation,
            timestamp,
        });

        console.log(`💊 MIMS Flowchart recommendation generated and cached for patient #${patient.queueNumber}`);

        res.json({
            success: true,
            recommendation,
            timestamp,
            cached: false,
        });
    } catch (error: any) {
        console.error("❌ Recommendation Error:", error);
        res.status(500).json({
            success: false,
            error: "Unable to generate recommendation at this time.",
        });
    }
});

/**
 * AI CHAT ENDPOINT
 * Handles pharmacist questions with guardrailed AI responses
 * Chat history is stored per patient - when switching patients, their conversation is preserved
 *
 * Request body:
 * - message: The pharmacist's question (required)
 * - patientId: The ID of the patient being consulted (required for history storage)
 *
 * Response:
 * - success: Boolean indicating if request succeeded
 * - message: AI response text
 * - timestamp: When response was generated
 * - chatHistory: Full conversation history for this patient
 */
app.post("/api/chat", async (req: Request, res: Response) => {
    try {
        const { message, patientId } = req.body;

        // Validate input
        if (!message || typeof message !== "string") {
            return res.status(400).json({
                success: false,
                error: "Please provide a valid question to proceed with the consultation assistance.",
            });
        }

        // Validate message length (prevent abuse)
        if (message.length > 1000) {
            return res.status(400).json({
                success: false,
                error: "Your question is too long. Please keep it under 1000 characters for optimal assistance.",
            });
        }

        // Validate patientId
        if (!patientId) {
            return res.status(400).json({
                success: false,
                error: "Patient ID is required for chat.",
            });
        }

        // Check if AI service is configured
        if (!process.env.OPENROUTER_API_KEY) {
            console.error("⚠️ OPENROUTER_API_KEY not configured");
            return res.status(503).json({
                success: false,
                error: "AI consultation service is currently unavailable. Please contact technical support.",
            });
        }

        // Add user message to patient's chat history
        const userMessage: ChatMessage = {
            role: "user",
            content: message,
            timestamp: Date.now()
        };
        addToPatientChatHistory(patientId, userMessage);

        // Get patient's conversation history for context
        const patientHistory = getPatientChatHistory(patientId);
        const recentHistory = patientHistory.slice(-6); // Last 6 messages for API context

        // Generate AI response using OpenRouter API with timeout handling
        let aiMessage;
        try {
            // Look up the current patient to determine symptom context for dosage references
            const currentPatient = patientQueue.find(p => p.id === patientId);
            const patientSymptom = currentPatient?.symptom || "";
            const patientCoughType = currentPatient?.coughType || undefined;

            // Build messages array for OpenRouter (OpenAI-compatible format)
            // System context includes pharmacy rules + STRUCTURED dosage tables filtered by this patient's condition
            const messages: Array<{ role: "system" | "user" | "assistant"; content: string }> = [
                { role: "system", content: getPharmacyContext(patientSymptom, patientCoughType) }
            ];

            // Inject patient context so the AI knows who they're consulting about and what was recommended
            if (currentPatient) {
                const patientContext = buildPatientContext(currentPatient);
                const cachedRec = recommendationCache.get(patientId);
                let recContext = "";
                if (cachedRec) {
                    const rec = cachedRec.recommendation;
                    recContext = `\n\nCURRENT RECOMMENDATION for this patient (from MIMS flowchart):\n` +
                        `- Recommended Medication Category: ${rec.recommendedMedication}\n` +
                        `- Clinical Details: ${rec.medicationDetails}\n` +
                        (rec.recommendedOptions?.length > 0
                            ? `- Specific Medication Options:\n${rec.recommendedOptions.map((o: any) => `  • ${o.name}: ${o.dose}`).join("\n")}\n`
                            : "") +
                        (rec.referToDoctor ? `- Doctor Referral: Yes — ${rec.referralReason}\n` : "");
                }
                messages.push({
                    role: "system",
                    content: `CURRENT PATIENT CONTEXT:\n${patientContext}${recContext}\n\nINSTRUCTIONS FOR ANSWERING:\n- You know exactly which patient the pharmacist is consulting about (above).
- You know which medications were recommended by the MIMS flowchart (above).
- The STRUCTURED DOSAGE REFERENCE TABLES in the system prompt contain the full brand-specific dosing details for medications relevant to this patient's condition.
- When the pharmacist asks "what's the dose?", "pediatric dose?", "maximum dose?", or "what are the options?" — answer using the recommended medications AND the dosage tables. Do NOT ask the pharmacist to specify which medication unless the question is truly ambiguous.
- If the patient is a child (age < 12), prioritize pediatric dosing from the reference tables.
- If the patient is an adult (age >= 12), provide adult dosing.
- Always cross-reference the patient's age with the dosage tables to give the most specific answer possible.`
                });

                // Inject drug index monographs for drug interaction / side effect / contraindication questions
                const recOptions = cachedRec?.recommendation?.recommendedOptions || [];
                const drugIndexContent = getRelevantDrugIndexContent(patientSymptom, patientCoughType, recOptions);
                if (drugIndexContent) {
                    messages.push({
                        role: "system",
                        content: `DETAILED DRUG MONOGRAPHS FOR RECOMMENDED MEDICATIONS:\nThe following are full MIMS Philippines drug monographs for the medications relevant to this patient.

PRIMARY USE: Answer questions about CONTRAINDICATIONS, PRECAUTIONS, DRUG INTERACTIONS, SIDE EFFECTS, ADVERSE REACTIONS, and WARNINGS from these monographs.

IMPORTANT RULES FOR CONTRAINDICATIONS & PRECAUTIONS:
- When the pharmacist asks about contraindications or precautions for a specific drug, list ALL contraindications and precautions from the monograph.
- Include special precautions such as pregnancy/lactation warnings, severe skin reaction risks (e.g., Stevens-Johnson Syndrome), renal/hepatic impairment, and drug co-administration warnings.
- If a monograph warns against combining with another drug class (e.g., ambroxol should NOT be combined with antitussives), always mention this.
- When asked "what food and other drugs should be avoided?", answer with BOTH drug interactions AND relevant contraindications/precautions from the monograph.\n${drugIndexContent}`
                    });
                }
            }
            
            // Add conversation history (excluding the message we just added)
            for (const msg of recentHistory.slice(0, -1)) {
                messages.push({
                    role: msg.role,
                    content: msg.content
                });
            }
            
            // Add current user message
            messages.push({ role: "user", content: message });

            // Log total context size for monitoring
            const totalContextChars = messages.reduce((sum, m) => sum + m.content.length, 0);
            const estimatedTokens = Math.round(totalContextChars / 4);
            console.log(`📊 Context size: ${messages.length} messages, ${totalContextChars.toLocaleString()} chars (~${estimatedTokens.toLocaleString()} tokens)`);

            aiMessage = await Promise.race([
                callOpenRouter(messages),
                new Promise<string>((_, reject) =>
                    setTimeout(() => reject(new Error("TIMEOUT")), 45000),
                ), // 45 second timeout
            ]);
        } catch (timeoutError: any) {
            if (timeoutError.message === "TIMEOUT") {
                console.error("⏱️ AI request timeout");
                return res.status(504).json({
                    success: false,
                    error: "The AI assistant is taking longer than expected to respond. Please try asking your question again.",
                });
            }
            throw timeoutError;
        }

        // Check for empty response
        if (!aiMessage || aiMessage.trim().length === 0) {
            console.error("⚠️ Empty AI response");
            return res.status(500).json({
                success: false,
                error: "Unable to generate a response at this time. Please try again.",
            });
        }

        // Check if response is out of scope
        if (aiMessage.includes("OUT_OF_SCOPE")) {
            aiMessage =
                "I'm sorry, but I can only assist with questions about OTC medications for cold and cough symptoms. Please ask me about medication recommendations, dosing information, or when to refer patients to a doctor.";
        }

        // Add AI response to patient's chat history
        const assistantMessage: ChatMessage = {
            role: "assistant",
            content: aiMessage,
            timestamp: Date.now()
        };
        addToPatientChatHistory(patientId, assistantMessage);

        // Log for debugging (truncate long messages)
        console.log(
            `💬 AI Chat | Patient: ${patientId} | Q: "${message.substring(0, 50)}${message.length > 50 ? "..." : ""}"`,
        );
        console.log(
            `💬 AI Chat | A: "${aiMessage.substring(0, 50)}${aiMessage.length > 50 ? "..." : ""}"`,
        );

        // Return response with full chat history
        res.json({
            success: true,
            message: aiMessage,
            timestamp: Date.now(),
            chatHistory: getPatientChatHistory(patientId),
        });
    } catch (error: any) {
        console.error("❌ AI Chat Error:", error);

        // Handle specific error types with professional pharmacist-context messages
        
        // Quota/Rate limit errors
        if (
            error?.message?.includes("quota") ||
            error?.message?.includes("RESOURCE_EXHAUSTED") ||
            error?.status === 429 ||
            error?.code === 429
        ) {
            console.error("⚠️ Gemini API quota exceeded");
            return res.status(429).json({
                success: false,
                error: "Daily AI consultation limit reached. Please contact technical support for assistance.",
                quotaExceeded: true,
            });
        }

        // API Key errors
        if (
            error?.message?.includes("API key") ||
            error?.message?.includes("PERMISSION_DENIED") ||
            error?.status === 401 ||
            error?.code === 401
        ) {
            console.error("⚠️ API authentication error");
            return res.status(503).json({
                success: false,
                error: "AI service authentication failed. Please contact technical support to restore consultation assistance.",
            });
        }

        // Network/Connection errors
        if (
            error?.code === "ENOTFOUND" ||
            error?.code === "ECONNREFUSED" ||
            error?.code === "ETIMEDOUT" ||
            error?.message?.includes("network") ||
            error?.message?.includes("fetch")
        ) {
            console.error("⚠️ Network connectivity error");
            return res.status(503).json({
                success: false,
                error: "Unable to connect to service. Please check your internet connection and try again.",
            });
        }

        // Content filter/Safety errors
        if (
            error?.message?.includes("SAFETY") ||
            error?.message?.includes("blocked") ||
            error?.message?.includes("content policy")
        ) {
            console.error("⚠️ Content safety filter triggered");
            return res.status(400).json({
                success: false,
                error: "Your question couldn't be processed due to content guidelines. Please rephrase and focus on OTC medication guidance.",
            });
        }

        // Invalid model errors
        if (
            error?.message?.includes("model") ||
            error?.message?.includes("NOT_FOUND") ||
            error?.status === 404
        ) {
            console.error("⚠️ AI model error");
            return res.status(503).json({
                success: false,
                error: "Service is temporarily unavailable. Please try again or contact technical support.",
            });
        }

        // Generic error response with professional context
        res.status(500).json({
            success: false,
            error: "Unable to process your consultation request at this time. Please try again later.",
        });
    }
});

/**
 * GET PATIENT CHAT HISTORY ENDPOINT
 * Returns the stored chat history for a specific patient
 * Used when switching between patients to restore their conversation
 *
 * Response:
 * - success: Boolean indicating if request succeeded
 * - chatHistory: Array of chat messages for the patient
 */
app.get("/api/chat/:patientId", (req: Request, res: Response) => {
    const { patientId } = req.params;
    
    if (!patientId) {
        return res.status(400).json({
            success: false,
            error: "Patient ID is required.",
        });
    }

    const chatHistory = getPatientChatHistory(patientId);
    
    console.log(`📋 Retrieved chat history for patient ${patientId}: ${chatHistory.length} messages`);
    
    return res.json({
        success: true,
        chatHistory,
    });
});

// Health check for Railway/Vercel
app.get("/api/health", (req: Request, res: Response) => {
    res.json({ status: "ok", timestamp: Date.now() });
});

/**
 * AUTOMATIC QUEUE RESET AT MIDNIGHT (Philippine Time - UTC+8)
 * Resets the patient queue at 12:00 AM Philippine time daily
 */
function schedulePhilippineMidnightReset() {
    const checkAndReset = () => {
        // Get current time in Philippine timezone (UTC+8)
        const now = new Date();
        const philippineTime = new Date(now.getTime() + 8 * 60 * 60 * 1000); // Add 8 hours for UTC+8

        const hours = philippineTime.getUTCHours();
        const minutes = philippineTime.getUTCMinutes();

        // Check if it's midnight (00:00) in Philippine time
        if (hours === 0 && minutes === 0) {
            console.log(
                "🕛 Midnight in Philippine time - Resetting patient queue...",
            );
            patientQueue = [];
            queueCounter = 0;
            recommendationCache.clear(); // Clear cached recommendations
            lastResetTime = Date.now();
            console.log("✅ Automatic end-of-shift reset completed");
            console.log(
                "🔐 All active sessions will be logged out on next check",
            );
        }
    };

    // Check every minute
    setInterval(checkAndReset, 60 * 1000);
    console.log(
        "⏰ Automatic midnight reset scheduler started (Philippine Time - UTC+8)",
    );
}

/**
 * RAILWAY DEPLOYMENT SETTING
 * Explicitly listening on 0.0.0.0 is best practice for cloud hosting.
 */
app.listen(PORT, "0.0.0.0", async () => {
    console.log(`🚀 Server running on port ${PORT}`);
    console.log(`✅ Ready for Pharmacy deployment`);
    console.log(
        `🤖 AI Chat ${process.env.OPENROUTER_API_KEY ? "enabled (OpenRouter)" : "DISABLED - Add OPENROUTER_API_KEY to .env"}`,
    );

    // Load reference documents for AI context
    await loadReferenceDocuments();

    // Start the automatic reset scheduler
    schedulePhilippineMidnightReset();
});
