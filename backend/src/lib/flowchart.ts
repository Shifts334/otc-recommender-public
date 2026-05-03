/**
 * DETERMINISTIC MIMS FLOWCHART ENGINE
 * 
 * Hardcoded decision trees based on MIMS OTC Guide flowcharts:
 * - Colds: B72-B75 (MIMS Colds)
 * - Cough: B107-B114 (MIMS Cough)
 * 
 * These flowcharts guarantee correct recommendations by following
 * the exact MIMS decision paths, rather than relying on AI interpretation.
 */

// ============================================================
// TYPES
// ============================================================

export interface FlowchartResult {
    /** The recommended medication category from MIMS */
    recommendedMedication: string;
    /** Explanation citing the MIMS reference */
    medicationDetails: string;
    /** Specific OTC medication options with dosages */
    recommendedOptions: Array<{ name: string; dose: string }>;
    /** Whether the patient should be referred to a doctor */
    referToDoctor: boolean;
    /** Reason for referral if applicable */
    referralReason: string;
    /** The MIMS reference code for traceability */
    mimsReference: string;
}

export interface CoughAnswers {
    covidExposure?: string;
    dustFumesExposure?: string;
    sneezing?: string;
    bloodSymptoms?: string;
    heartConditions?: string;
    shortnessOfBreath?: string;
    wheezing?: string;
    feverishChills?: string;
    chestPain?: string;
    soreThroatFever?: string;
    nightSweatsBlood?: string;
    takingMedication?: string;
    coughType?: "dry" | "productive";
    asthmaHistory?: string;
    age?: number;
}

export interface ColdAnswers {
    covidExposure?: string;
    additionalSymptoms?: string;
    mildAndGradual?: string;
    allergenExposure?: string;
    age?: number;
}

// ============================================================
// HELPER: Age-appropriate dosage selection
// ============================================================

function isChild(age?: number): boolean {
    return age !== undefined && age < 12;
}

function isPediatric(age?: number): boolean {
    return age !== undefined && age < 18;
}

function isAdult(age?: number): boolean {
    return age === undefined || age >= 12;
}

function getDoseLabel(age?: number): string {
    if (age === undefined) return "adult";
    if (age < 2) return "infant";
    if (age < 6) return "young child (2-5)";
    if (age < 12) return "child (6-11)";
    return "adult";
}

// ============================================================
// COUGH FLOWCHART
// ============================================================

/**
 * Dry Cough flowchart based on Synthera MIMS Dry Cough data sheet.
 *
 * Decision tree:
 *
 * Q1: COVID exposure? → Yes: REFER
 * Q2: Dust/fumes/smoke exposure? → Yes: Q3, No: Q4
 * Q3: Sneezing/runny nose/nasal congestion? → Yes: Q3a, No: Pharmacist
 * Q3a: Family history of asthma? → Both: Pharmacist (Oral Antihistamines / Intranasal Corticosteroids)
 * Q4: Fever, runny nose, & sore throat? → Yes: Pharmacist, No: Q5
 * Q5: Taking medication? → Yes: Pharmacist (drug-induced), No: Butamirate citrate
 */
function getDryCoughFlowchartResult(answers: CoughAnswers): FlowchartResult {
    const age = answers.age;

    // ── Q1: COVID exposure ──────────────────────────────────
    if (answers.covidExposure === "yes") {
        return {
            recommendedMedication: "Referral Required",
            medicationDetails:
                "The patient has a dry cough and has been recently exposed to someone with COVID-19. " +
                "Advise the patient to get tested for COVID-19 at least 5 days after the last contact, " +
                "isolate from others at home, & take precautions (e.g., wear a mask when around others, " +
                "do not travel, & avoid people who are at high risk for severe illness e.g., the elderly, " +
                "people with chronic diseases, & pregnant women) for at least 5 days regardless of vaccination status. " +
                "Add 5 more days if tested positive on the 5th day & if symptoms persist. " +
                "Guidelines may vary per country; always check with local health authorities. " +
                "Refer to a physician for further assessment.",
            recommendedOptions: [],
            referToDoctor: true,
            referralReason: "Recent COVID-19 exposure with dry cough. Patient needs testing and physician assessment.",
            mimsReference: "Dry Cough Step 2",
        };
    }

    // ── Q2: Dust/fumes/smoke exposure ───────────────────────
    if (answers.dustFumesExposure === "yes") {
        // ── Q3: Sneezing/runny nose/nasal congestion ────────
        if (answers.sneezing === "yes") {
            // ── Q3a: Family history of asthma ───────────────
            if (answers.asthmaHistory === "yes") {
                return {
                    recommendedMedication: "Oral Antihistamines or Intranasal Corticosteroids",
                    medicationDetails:
                        "The patient has a dry cough after exposure to dust, fumes, or smoke, accompanied by " +
                        "sneezing, runny nose, or nasal congestion, and has a family history of asthma. " +
                        "Recommend oral antihistamines or intranasal corticosteroids for symptom relief. " +
                        "Advise the patient to avoid known allergens. " +
                        "Note: Patient has a family history of asthma — pharmacist should consider this during consultation.",
                    recommendedOptions: getCoughAllergyMedications(age),
                    referToDoctor: false,
                    referralReason: "",
                    mimsReference: "Dry Cough Step 3.2",
                };
            } else {
                return {
                    recommendedMedication: "Oral Antihistamines or Intranasal Corticosteroids",
                    medicationDetails:
                        "The patient has a dry cough after exposure to dust, fumes, or smoke, accompanied by " +
                        "sneezing, runny nose, or nasal congestion. No family history of asthma. " +
                        "Recommend oral antihistamines or intranasal corticosteroids for symptom relief. " +
                        "Advise the patient to avoid known allergens.",
                    recommendedOptions: getCoughAllergyMedications(age),
                    referToDoctor: false,
                    referralReason: "",
                    mimsReference: "Dry Cough Step 3.2",
                };
            }
        } else {
            // No sneezing → Pharmacist consultation
            return {
                recommendedMedication: "Pharmacist Consultation",
                medicationDetails:
                    "The patient has a dry cough after exposure to dust, fumes, or smoke (or swallowed small objects/food particles) " +
                    "but does not have sneezing, runny nose, or nasal congestion. " +
                    "Coughing is a response of the body in an attempt to clear the object or irritation out of the airway. " +
                    "If cough persists or worsens, advise the patient to consult a physician.",
                recommendedOptions: [],
                referToDoctor: false,
                referralReason: "",
                mimsReference: "Dry Cough Step 3.1",
            };
        }
    }

    // ── Q4: Fever, runny nose, & sore throat ────────────────
    if (answers.soreThroatFever === "yes") {
        return {
            recommendedMedication: "Pharmacist Consultation",
            medicationDetails:
                "The patient has a dry cough accompanied by fever, runny nose, and/or sore throat. " +
                "Symptoms presented may suggest a respiratory tract infection or COVID-19. " +
                "Advise the patient to get tested for COVID-19, isolate from others at home, " +
                "& take precautions for at least 5 days regardless of vaccination status. " +
                "Refer to the pharmacist for further assessment and symptomatic treatment.",
            recommendedOptions: [],
            referToDoctor: true,
            referralReason: "Dry cough with fever/runny nose/sore throat. Possible respiratory infection or COVID-19.",
            mimsReference: "Dry Cough Step 4",
        };
    }

    // ── Q5: Taking medication ───────────────────────────────
    if (answers.takingMedication === "yes") {
        return {
            recommendedMedication: "Referral Required",
            medicationDetails:
                "The patient has a dry cough without other respiratory symptoms and is currently taking medication. " +
                "Some medications e.g., ACE inhibitors, β-blockers, or aspirin, can cause a persistent " +
                "dry cough that usually does not stop unless the medication is discontinued. " +
                "Advise the patient to see a physician if coughing becomes bothersome " +
                "& prior to discontinuing intake of any medication.",
            recommendedOptions: [],
            referToDoctor: true,
            referralReason: "Possible drug-induced dry cough. Patient should consult physician before discontinuing any medication.",
            mimsReference: "Dry Cough Step 5",
        };
    }

    // ── Q5 = No: Non-specific dry cough → Butamirate citrate
    return {
        recommendedMedication: "Cough Suppressant (Butamirate Citrate)",
        medicationDetails:
            "The patient has a dry cough without serious symptoms (no dust/fumes exposure, " +
            "no fever/sore throat, and not currently taking medication). " +
            "Recommend butamirate citrate as a cough suppressant to help relieve the dry cough.",
        recommendedOptions: getDryCoughReliefMedications(age),
        referToDoctor: false,
        referralReason: "",
        mimsReference: "Dry Cough Step 5",
    };
}

/**
 * Main cough flowchart router and Productive Cough path (MIMS B107-B114).
 * Routes to dry cough path if coughType is "dry", otherwise follows productive cough path.
 *
 * Productive cough decision tree mirrors the exact MIMS flowchart:
 * 
 * Q1: COVID exposure? → Yes: REFER (B107)
 * Q2: Dust/fumes/smoke exposure? → Yes: Q3
 * Q3: Sneezing/runny nose/nasal congestion?
 *     → Yes: Allergic Rhinitis (B107)
 *     → No: Airway irritation (B107)
 * Q4: Blood + symptoms (chest pain, rapid heartbeat, leg swelling, SOB)?
 *     → Yes: Pulmonary Embolism → REFER (B108)
 * Q5: Heart conditions / pink mucus?
 *     → Yes: Heart Failure with Pulmonary Edema → REFER (B108)
 * Q6: Shortness of breath?
 *     → Yes: Q7
 *     → No: Q10 (node A)
 * Q7: Wheezing?
 *     → Yes: Q8
 *     → No: Q9 (node B)
 * Q8: Feverish/chills/malaise?
 *     → Yes: Acute Bronchitis → REFER (B108)
 *     → No: Asthma → REFER (B108)
 * Q9: Chest pain during coughing/deep breaths? (node B, B109)
 *     → Yes: Q11
 *     → No: Other illness → REFER (B109)
 * Q10: Sore throat/fever/runny nose/headache? (node A, B109)
 *     → Yes: Respiratory Tract Infection / Common Cold → OTC (B109)
 *     → No: Q12
 * Q11: Night sweats / coughing up blood?
 *     → Yes: Pulmonary TB → REFER (B109)
 *     → No: Pneumonia → REFER (B109)
 * Q12: Taking medication?
 *     → Yes: Drug-induced dry cough → REFER (B109)
 *     → No: Non-specific cough → OTC (B109)
 */
export function getCoughFlowchartResult(answers: CoughAnswers): FlowchartResult {
    // Branch based on cough type (dry vs productive)
    if (answers.coughType === "dry") {
        return getDryCoughFlowchartResult(answers);
    }

    // ── PRODUCTIVE COUGH PATH ───────────────────────────────
    const age = answers.age;

    // ── Q1: COVID exposure ──────────────────────────────────
    if (answers.covidExposure === "yes") {
        return {
            recommendedMedication: "Referral Required",
            medicationDetails:
                "The patient has been recently exposed to someone with COVID-19. " +
                "Advise the patient to get tested for COVID-19 at least 5 days after the last contact, " +
                "isolate from others at home, & take precautions (e.g., wear a mask when around others, " +
                "do not travel, & avoid people who are at high risk for severe illness e.g., the elderly, " +
                "people with chronic diseases, & pregnant women) for at least 5 days regardless of vaccination status. " +
                "Add 5 more days if tested positive on the 5th day & if symptoms persist. " +
                "Guidelines may vary per country; always check with local health authorities. " +
                "Refer to a physician for further assessment. (MIMS Reference B107)",
            recommendedOptions: [],
            referToDoctor: true,
            referralReason: "Recent COVID-19 exposure. Patient needs testing and physician assessment.",
            mimsReference: "B107",
        };
    }

    // ── Q2 → Q3: Dust/fumes exposure branch ────────────────
    if (answers.dustFumesExposure === "yes") {
        if (answers.sneezing === "yes") {
            // Allergic Rhinitis from irritant triggers
            return {
                recommendedMedication: "Antihistamines & Decongestants",
                medicationDetails:
                    "The patient was exposed to dust, fumes, or smoke and presents with sneezing, runny nose, " +
                    "or nasal congestion, suggesting Allergic Rhinitis caused by inhaling irritant triggers. " +
                    "Recommend oral antihistamines or intranasal corticosteroid to relieve symptoms. " +
                    "Advise the patient to avoid known allergens. (MIMS Reference B107)",
                recommendedOptions: getCoughAllergyMedications(age),
                referToDoctor: false,
                referralReason: "",
                mimsReference: "B107",
            };
        } else {
            // Airway irritation from foreign body/irritant
            return {
                recommendedMedication: "Airway Irritation Advisory",
                medicationDetails:
                    "The patient was exposed to dust, fumes, or smoke (or swallowed small objects/food particles) " +
                    "but does not have sneezing, runny nose, or nasal congestion. " +
                    "Coughing is a response of the body in an attempt to clear the object or irritation out of the airway. " +
                    "If cough persists or worsens, advise the patient to consult a physician. (MIMS Reference B107)",
                recommendedOptions: [],
                referToDoctor: false,
                referralReason: "",
                mimsReference: "B107",
            };
        }
    }

    // ── Q4: Blood + symptoms ────────────────────────────────
    if (answers.bloodSymptoms === "yes") {
        return {
            recommendedMedication: "Referral Required",
            medicationDetails:
                "The patient's coughing is accompanied by blood along with symptoms such as sharp chest pains, " +
                "rapid heartbeat, swelling of the legs, or sudden shortness of breath. " +
                "Patient could be suffering from Pulmonary Embolism, a blood clot that blocks blood flow to the lungs. " +
                "Refer to a physician immediately. (MIMS Reference B108)",
            recommendedOptions: [],
            referToDoctor: true,
            referralReason: "Possible Pulmonary Embolism. Immediate physician referral required.",
            mimsReference: "B108",
        };
    }

    // ── Q5: Heart conditions / pink mucus ───────────────────
    if (answers.heartConditions === "yes") {
        return {
            recommendedMedication: "Referral Required",
            medicationDetails:
                "The patient is suffering from heart conditions, or their cough produces pink, frothy mucus or phlegm. " +
                "Patient could be suffering from Heart Failure with Pulmonary Edema, the buildup of fluid in the lungs. " +
                "Refer to a physician immediately. (MIMS Reference B108)",
            recommendedOptions: [],
            referToDoctor: true,
            referralReason: "Possible Heart Failure with Pulmonary Edema. Immediate physician referral required.",
            mimsReference: "B108",
        };
    }

    // ── Q6: Shortness of breath ─────────────────────────────
    if (answers.shortnessOfBreath === "yes") {

        // ── Q7: Wheezing ────────────────────────────────────
        if (answers.wheezing === "yes") {

            // ── Q8: Feverish/chills/malaise ─────────────────
            if (answers.feverishChills === "yes") {
                // Acute Bronchitis
                return {
                    recommendedMedication: "Referral Required",
                    medicationDetails:
                        "The patient presents with cough accompanied by shortness of breath, wheezing, " +
                        "and fever/chills/malaise. Patient probably has Acute Bronchitis, " +
                        "an inflammation of the bronchial tubes. " +
                        "Refer to a physician for proper diagnosis and treatment. (MIMS Reference B108)",
                    recommendedOptions: [],
                    referToDoctor: true,
                    referralReason: "Possible Acute Bronchitis with fever. Physician referral required.",
                    mimsReference: "B108",
                };
            } else {
                // Asthma
                return {
                    recommendedMedication: "Referral Required",
                    medicationDetails:
                        "The patient presents with cough accompanied by shortness of breath and wheezing, " +
                        "but without fever. Patient probably has Asthma, a non-contagious respiratory condition " +
                        "characterized by narrowing of air passages making breathing difficult. " +
                        "Refer to a physician for proper diagnosis and treatment. (MIMS Reference B108)",
                    recommendedOptions: [],
                    referToDoctor: true,
                    referralReason: "Possible Asthma. Physician referral required for proper diagnosis.",
                    mimsReference: "B108",
                };
            }
        }

        // ── Q7 = No → Q9: Chest pain (Node B, B109) ────────
        if (answers.chestPain === "yes") {

            // ── Q11: Night sweats / coughing up blood ───────
            if (answers.nightSweatsBlood === "yes") {
                // Pulmonary Tuberculosis
                return {
                    recommendedMedication: "Referral Required",
                    medicationDetails:
                        "The patient presents with cough, shortness of breath, chest pain during coughing or deep breaths, " +
                        "and excessive night sweats or coughing up blood. " +
                        "Patient probably has Pulmonary Tuberculosis, a highly infectious bacterial infection that affects the lungs. " +
                        "Refer to a physician immediately. (MIMS Reference B109)",
                    recommendedOptions: [],
                    referToDoctor: true,
                    referralReason: "Possible Pulmonary Tuberculosis. Immediate physician referral required.",
                    mimsReference: "B109",
                };
            } else {
                // Pneumonia / possible COVID-19
                return {
                    recommendedMedication: "Referral Required",
                    medicationDetails:
                        "The patient presents with cough, shortness of breath, and chest pain during coughing or deep breaths, " +
                        "but without night sweats or coughing up blood. " +
                        "Patient probably has a serious respiratory tract infection e.g., Pneumonia, " +
                        "that causes inflammation of the tissues of the lungs. Symptoms presented may also suggest COVID-19. " +
                        "Advise the patient to get tested for COVID-19, isolate, & refer to a physician. (MIMS Reference B109)",
                    recommendedOptions: [],
                    referToDoctor: true,
                    referralReason: "Possible Pneumonia or COVID-19. Physician referral and COVID-19 testing required.",
                    mimsReference: "B109",
                };
            }
        }

        // ── Q9 = No (or Q7 = No, Q9 = No): SOB but no wheezing, no chest pain
        return {
            recommendedMedication: "Referral Required",
            medicationDetails:
                "The patient presents with cough and shortness of breath, but without wheezing or chest pain. " +
                "Advise the patient to consult a physician. Symptoms may be caused by another illness. " +
                "Symptoms presented may also suggest COVID-19. " +
                "Advise the patient to get tested for COVID-19, isolate from others at home, " +
                "& take precautions for at least 5 days regardless of vaccination status. (MIMS Reference B109)",
            recommendedOptions: [],
            referToDoctor: true,
            referralReason: "Shortness of breath with cough requires physician assessment. Possible COVID-19.",
            mimsReference: "B109",
        };
    }

    // ── Q6 = No → Q10: Sore throat/fever/runny nose/headache (Node A, B109)
    if (answers.soreThroatFever === "yes") {
        // Respiratory Tract Infection / Common Cold → OTC recommended
        return {
            recommendedMedication: "Cough & Cold Preparations",
            medicationDetails:
                "The patient presents with a cough and sore throat, fever, runny nose, or headache, " +
                "suggesting a Respiratory Tract Infection e.g., Common Cold. " +
                "Symptoms presented may also suggest COVID-19. " +
                "Advise the patient to get tested for COVID-19, isolate from others at home, " +
                "& take precautions for at least 5 days regardless of vaccination status. " +
                "For symptomatic treatment, recommend supportive care with rest & adequate hydration " +
                "& use of cough & cold preparations containing analgesics & antipyretics " +
                "or oral decongestants, or nasal decongestants. (MIMS Reference B109)",
            recommendedOptions: getCoughColdMedications(age),
            referToDoctor: false,
            referralReason: "",
            mimsReference: "B109",
        };
    }

    // ── Q10 = No → Q12: Taking medication ──────────────────
    if (answers.takingMedication === "yes") {
        // Drug-induced dry cough
        return {
            recommendedMedication: "Referral Required",
            medicationDetails:
                "The patient presents with a cough without other respiratory symptoms and is currently taking medication. " +
                "Some medications e.g., ACE inhibitors, β-blockers, or aspirin, can cause a persistent " +
                "Dry Cough that usually does not stop unless the medication is discontinued. " +
                "Advise the patient to see a physician if coughing becomes bothersome " +
                "& prior to discontinuing intake of any medication. (MIMS Reference B109)",
            recommendedOptions: [],
            referToDoctor: true,
            referralReason: "Possible drug-induced dry cough. Patient should consult physician before discontinuing any medication.",
            mimsReference: "B109",
        };
    }

    // ── Q12 = No: Non-specific cough, no red flags → OTC ───
    return {
        recommendedMedication: "Cough & Cold Preparations",
        medicationDetails:
            "The patient presents with a cough without serious symptoms (no shortness of breath, " +
            "no blood symptoms, no heart conditions, no fever/sore throat, and not currently taking medication). " +
            "Recommend cough & cold preparations to help relieve the cough. (MIMS Reference B109)",
        recommendedOptions: getCoughReliefMedications(age),
        referToDoctor: false,
        referralReason: "",
        mimsReference: "B109",
    };
}

// ============================================================
// COLD FLOWCHART (MIMS B72-B75)
// ============================================================

/**
 * Deterministic cold recommendation based on MIMS Colds flowchart (B72-B75).
 * 
 * Decision tree mirrors the exact MIMS flowchart:
 * 
 * Q1: COVID exposure? → Yes: REFER (B72)
 * Q2: Additional symptoms (fever ≥38°C, muscle aches, tiredness, sore throat)?
 *     → Yes: Q3
 *     → No: Q4
 * Q3: Are symptoms mild & developed gradually?
 *     → Yes: Common Cold → OTC (B72)
 *     → No: Influenza → REFER (B72)
 * Q4: Exposed to allergens (pollen, dust, chemicals, animal dander)?
 *     → Yes: Allergic Rhinitis → OTC (B73)
 *     → No: Other illness → REFER (B73)
 */
export function getColdFlowchartResult(answers: ColdAnswers): FlowchartResult {
    const age = answers.age;

    // ── Q1: COVID exposure ──────────────────────────────────
    if (answers.covidExposure === "yes") {
        return {
            recommendedMedication: "Referral Required",
            medicationDetails:
                "The patient has been recently exposed to someone with COVID-19. " +
                "Advise the patient to get tested for COVID-19 at least 5 days after the last contact, " +
                "isolate from others at home, & take precautions (e.g., wear a mask when around others, " +
                "do not travel, & avoid people who are at high risk for severe illness e.g., the elderly, " +
                "people with chronic diseases, & pregnant women) for at least 5 days regardless of vaccination status. " +
                "Add 5 more days if tested positive on the 5th day & if symptoms persist. " +
                "Guidelines may vary per country; always check with local health authorities. " +
                "Refer to a physician for further assessment. (MIMS Reference B72)",
            recommendedOptions: [],
            referToDoctor: true,
            referralReason: "Recent COVID-19 exposure. Patient needs testing and physician assessment.",
            mimsReference: "B72",
        };
    }

    // ── Q2: Additional symptoms (fever, muscle aches, tiredness, sore throat)
    if (answers.additionalSymptoms === "yes") {

        // ── Q3: Mild and gradual? ───────────────────────────
        if (answers.mildAndGradual === "yes") {
            // Common Cold → OTC treatment
            return {
                recommendedMedication: "Cough & Cold Preparations",
                medicationDetails:
                    "The patient presents with cold symptoms (cough, runny/stuffy nose, sneezing, itchy/sore throat) " +
                    "accompanied by fever, muscle aches, tiredness, or sore throat, and these symptoms are mild " +
                    "and developed gradually. Patient may be suffering from a Common Cold. " +
                    "Symptoms presented may also suggest COVID-19. " +
                    "Advise the patient to get tested for COVID-19, isolate from others at home, " +
                    "& take precautions for at least 5 days regardless of vaccination status. " +
                    "For symptomatic treatment, recommend supportive care with rest & adequate hydration " +
                    "& use of cough & cold preparations containing analgesics & antipyretics " +
                    "or oral decongestants, or nasal decongestants. (MIMS Reference B72)",
                recommendedOptions: getColdMedications(age),
                referToDoctor: false,
                referralReason: "",
                mimsReference: "B72",
            };
        } else {
            // Influenza → Refer (symptoms are severe/sudden onset)
            return {
                recommendedMedication: "Referral Required",
                medicationDetails:
                    "The patient presents with cold symptoms accompanied by fever, muscle aches, tiredness, or sore throat, " +
                    "but these symptoms are NOT mild or did NOT develop gradually — suggesting more severe or sudden onset. " +
                    "Patient may be suffering from Influenza, a viral infection affecting the upper respiratory tract " +
                    "with more severe symptoms than the common cold. Symptoms presented may also suggest COVID-19. " +
                    "Advise the patient to get tested for COVID-19, isolate from others at home, " +
                    "& take precautions for at least 5 days regardless of vaccination status. " +
                    "Refer to a physician for further assessment. " +
                    "For symptomatic treatment, recommend supportive care with rest & adequate hydration. (MIMS Reference B72)",
                recommendedOptions: [],
                referToDoctor: true,
                referralReason: "Possible Influenza with severe/sudden onset symptoms. Physician referral required. Possible COVID-19.",
                mimsReference: "B72",
            };
        }
    }

    // ── Q2 = No → Q4: Allergen exposure ─────────────────────
    if (answers.allergenExposure === "yes") {
        // Allergic Rhinitis
        return {
            recommendedMedication: "Antihistamines & Nasal Preparations",
            medicationDetails:
                "The patient presents with cold symptoms (runny/stuffy nose, sneezing) without fever, " +
                "muscle aches, or tiredness, and has been exposed to allergens (e.g., pollen, dust, chemicals, or animal dander). " +
                "Patient may be suffering from Allergic Rhinitis. " +
                "Advise the patient to avoid known allergens & recommend an intranasal corticosteroid " +
                "with or without an intranasal antihistamine for mild perennial allergic rhinitis, " +
                "or an oral antihistamine or intranasal corticosteroid or an intranasal corticosteroid " +
                "with an intranasal antihistamine for mild seasonal allergic rhinitis. (MIMS Reference B73)",
            recommendedOptions: getColdAllergyMedications(age),
            referToDoctor: false,
            referralReason: "",
            mimsReference: "B73",
        };
    }

    // ── Q4 = No: No additional symptoms, no allergen exposure → OTC (filtered)
    // Provide cold medications but EXCLUDE phenylephrine & phenylpropanolamine
    // (these oral decongestants raise blood pressure and are contraindicated in hypertensive patients)
    return {
        recommendedMedication: "Cough & Cold Preparations (Decongestant-Free)",
        medicationDetails:
            "The patient presents with cold symptoms (e.g., nasal congestion, runny nose) without fever, " +
            "muscle aches, tiredness, or sore throat, and has not been exposed to known allergens. " +
            "For symptomatic relief, recommend supportive care with rest & adequate hydration " +
            "& use of cold preparations. " +
            "NOTE: Medications containing phenylephrine or phenylpropanolamine (oral decongestants) are EXCLUDED " +
            "from the options below because these active ingredients can raise blood pressure " +
            "and are contraindicated in patients with hypertension. (MIMS Reference B73)",
        recommendedOptions: getColdMedicationsFiltered(age),
        referToDoctor: false,
        referralReason: "",
        mimsReference: "B73",
    };
}


// ============================================================
// MEDICATION OPTIONS
// Based on MIMS Treatment Options sections and available
// package inserts in the reference-docs folder
// ============================================================

/**
 * Cough & Cold medications for Respiratory Tract Infection path
 * (Cough with sore throat/fever = Common Cold, MIMS B109)
 */
function getCoughColdMedications(age?: number): Array<{ name: string; dose: string }> {
    const meds: Array<{ name: string; dose: string }> = [];

    if (isAdult(age)) {
        meds.push(
            {
                name: "Phenylephrine HCl + Chlorphenamine Maleate + Paracetamol (Neozep Non-Drowsy)",
                dose: "Adults & Children 12 years and older: 15 mL (3 teaspoonfuls) every 6 hours. Tablet: 1 tablet every 6 hours. Route: Oral. Duration: Use only while symptoms persist; do not exceed 7 days without consulting a doctor."
            },
            {
                name: "Paracetamol (Biogesic)",
                dose: "Adults: 500 mg to 1 g every 4-6 hours as needed. Max: 4 g/day. Route: Oral. Duration: Use only while symptoms persist; do not exceed 10 days without consulting a doctor."
            },
            {
                name: "Carbocisteine (Solmux)",
                dose: "Adults: Initial 2,250 mg/day in divided doses, reduced to 1,500 mg/day when satisfactory response is met. Take with food. Route: Oral. Duration: Continue until symptoms resolve; consult a doctor if cough persists beyond 7 days. (MIMS B112)"
            }
        );
    } else {
        meds.push(
            {
                name: "Paracetamol (Biogesic)",
                dose: "Children 6-12 years: 250-500 mg every 4-6 hours as needed. Max: 2 g/day. Children under 6: Dose based on weight; consult dosing table. Route: Oral. Duration: Use only while symptoms persist; do not exceed 5 days without consulting a doctor."
            },
            {
                name: "Carbocisteine (Solmux/Robikids)",
                dose: "Children 2-5 years: 2.5 mL (1/2 tsp) every 8 hours. Children 6-12 years: 5 mL (1 tsp) every 8 hours. Route: Oral. Duration: Continue until symptoms resolve; consult a doctor if cough persists beyond 7 days. (MIMS B112)"
            }
        );
    }

    return meds;
}

/**
 * Cough relief medications for non-specific cough path
 * (No red flags, no medication = basic cough relief, MIMS B109)
 */
function getCoughReliefMedications(age?: number): Array<{ name: string; dose: string }> {
    const meds: Array<{ name: string; dose: string }> = [];

    if (isAdult(age)) {
        meds.push(
            {
                name: "Carbocisteine (Solmux)",
                dose: "Adults: Initial 2,250 mg/day in divided doses, reduced to 1,500 mg/day when satisfactory response is met. Take with food. Route: Oral. Duration: Continue until symptoms resolve; consult a doctor if cough persists beyond 7 days. (MIMS B112)"
            },
            {
                name: "Ambroxol (Mucosolvan)",
                dose: "Adults: 30 mg 2-3 times a day. Route: Oral. Duration: Continue until symptoms resolve; do not exceed 5 days without consulting a doctor. (MIMS B112)"
            },
            {
                name: "Guaifenesin (Robitussin)",
                dose: "Adults: 200-400 mg every 4 hours. Max: 2,400 mg/day. Route: Oral. Duration: Continue until symptoms resolve; consult a doctor if cough persists beyond 7 days. (MIMS B112)"
            }
        );
    } else {
        meds.push(
            {
                name: "Carbocisteine (Solmux/Robikids)",
                dose: "Children 2-5 years: 2.5 mL (1/2 tsp) every 8 hours. Children 6-12 years: 5 mL (1 tsp) every 8 hours. Route: Oral. Duration: Continue until symptoms resolve; consult a doctor if cough persists beyond 7 days. (MIMS B112)"
            },
            {
                name: "Ambroxol (Mucosolvan)",
                dose: "Children 1-2 years: 2.5 mL (1/2 tsp) twice daily. Children 2-5 years: 2.5 mL (1/2 tsp) 3 times daily. Children 6-12 years: 5 mL (1 tsp) 2-3 times daily. Route: Oral. Duration: Continue until symptoms resolve; do not exceed 5 days without consulting a doctor. (MIMS B112)"
            },
            {
                name: "Lagundi / Vitex negundo (Ascof for Kids)",
                dose: "Children: Age 3-6: 5 mL (1/3 tbsp) 3 times a day. Age 7-12: 10 mL (2/3 tbsp) 3 times a day. Route: Oral. Duration: Continue until symptoms resolve; consult a doctor if cough persists beyond 7 days. (MIMS B113)"
            }
        );
    }

    return meds;
}

/**
 * Dry cough relief medications (Butamirate citrate)
 * (Non-specific dry cough, Synthera MIMS Dry Cough Step 5)
 */
function getDryCoughReliefMedications(age?: number): Array<{ name: string; dose: string }> {
    const meds: Array<{ name: string; dose: string }> = [];

    if (isAdult(age)) {
        meds.push(
            {
                name: "Dextromethorphan (Strepsils Dry Cough)",
                dose: "Adults: 10-20 mg every 4 hours, or 30 mg every 6-8 hours. Max: 120 mg/day. Route: Oral (lozenge). Duration: Use only while symptoms persist; consult a doctor if cough persists beyond 7 days. (MIMS B111)"
            },
            {
                name: "Butamirate Citrate (Sinecod Forte)",
                dose: "Adults: 100-150 mg/day every 8-12 hours. Route: Oral. Duration: Use only while symptoms persist; consult a doctor if cough persists beyond 7 days. (MIMS B111)"
            }
        );
    } else {
        meds.push(
            {
                name: "Dextromethorphan (Strepsils Dry Cough)",
                dose: "Children 12 years and above: 2 lozenges dissolved in the mouth every 4 hours as needed. Max: 12 lozenges/24 hours. Not recommended for children under 12. Route: Oral (lozenge). Duration: Use only while symptoms persist; consult a doctor if cough persists beyond 7 days. (MIMS B111)"
            },
            {
                name: "Butamirate Citrate (Sinecod)",
                dose: "Children 3-6 years: 5 mL (1 tsp) 3 times daily. Max: 15 mL/day. Children 6-12 years: 10 mL (2 tsp) 3 times daily. Max: 30 mL/day. Route: Oral. Duration: Use only while symptoms persist; consult a doctor if cough persists beyond 7 days. (MIMS B111)"
            }
        );
    }

    return meds;
}

/**
 * Allergy medications for cough with allergic rhinitis
 * (Dust/fumes + sneezing = Allergic Rhinitis, MIMS B107)
 */
function getCoughAllergyMedications(age?: number): Array<{ name: string; dose: string }> {
    const meds: Array<{ name: string; dose: string }> = [];

    meds.push(
        {
            name: "Cetirizine (Zyrtec)",
            dose: isAdult(age)
                ? "Adults: 10 mg once daily. Route: Oral. Duration: Use only while symptoms persist; consult a doctor if symptoms last more than 7 days."
                : "Children 2-5 years: 2.5 mg once daily. Children 6-12 years: 5 mg once daily (or 2.5 mg twice daily). Route: Oral. Duration: Use only while symptoms persist; consult a doctor if symptoms last more than 7 days."
        },
        {
            name: "Loratadine (Claritin)",
            dose: isAdult(age)
                ? "Adults: 10 mg once daily. Route: Oral. Duration: Use only while symptoms persist; consult a doctor if symptoms last more than 7 days."
                : "Children 2-5 years: 5 mg (5 mL syrup) once daily. Children 6-12 years: 10 mg once daily. Route: Oral. Duration: Use only while symptoms persist; consult a doctor if symptoms last more than 7 days."
        },
        {
            name: "Diphenhydramine (Benadryl)",
            dose: isAdult(age)
                ? "Adults: 25-50 mg every 6-8 hours. Max: 300 mg/day. Route: Oral. Duration: Use only while symptoms persist; do not exceed 7 days without consulting a doctor. Note: May cause drowsiness."
                : "Children 6-12 years: 12.5-25 mg every 6-8 hours. Max: 150 mg/day. Route: Oral. Duration: Use only while symptoms persist; do not exceed 7 days without consulting a doctor. Note: May cause drowsiness."
        }
    );

    return meds;
}

/**
 * Cold medications WITHOUT phenylephrine/phenylpropanolamine
 * Used for the Q4=No path where oral decongestants are excluded
 * because they raise blood pressure (contraindicated in hypertensive patients).
 * Keeps: Acetylcysteine (mucolytic), Oxymetazoline nasal spray (topical decongestant,
 * lower systemic absorption), Chlorphenamine (antihistamine for runny nose).
 */
function getColdMedicationsFiltered(age?: number): Array<{ name: string; dose: string }> {
    const meds: Array<{ name: string; dose: string }> = [];

    if (isAdult(age)) {
        meds.push(
            {
                name: "Acetylcysteine (Fluimucil)",
                dose: "Adults: 200 mg 3 times daily or 600 mg once daily. Route: Oral. Duration: Use only while symptoms persist; do not exceed 5 days without consulting a doctor."
            },
            {
                name: "Chlorphenamine Maleate (Allerkid/generic)",
                dose: "Adults: 4 mg every 4-6 hours. Max: 24 mg/day. Route: Oral. Duration: Use only while symptoms persist; do not exceed 7 days without consulting a doctor. Note: May cause drowsiness."
            },
            {
                name: "Oxymetazoline nasal spray (Clariclear/Nasofree)",
                dose: "Adults: 2-3 sprays per nostril every 10-12 hours. Route: Intranasal. Duration: Do not use for more than 3 days. (MIMS B75)"
            }
        );
    } else {
        meds.push(
            {
                name: "Acetylcysteine (Fluimucil)",
                dose: "Children 2-6 years: 100 mg 2-3 times daily. Children 6-12 years: 200 mg 2 times daily. Route: Oral. Duration: Use only while symptoms persist; do not exceed 5 days without consulting a doctor."
            },
            {
                name: "Chlorphenamine Maleate (Allerkid/generic)",
                dose: "Children 2-5 years: 1 mg every 4-6 hours. Max: 6 mg/day. Children 6-12 years: 2 mg every 4-6 hours. Max: 12 mg/day. Route: Oral. Duration: Use only while symptoms persist; do not exceed 7 days without consulting a doctor. Note: May cause drowsiness."
            }
        );
    }

    return meds;
}

/**
 * Cold medications for Common Cold path
 * (Mild/gradual symptoms = Common Cold, MIMS B72)
 */
function getColdMedications(age?: number): Array<{ name: string; dose: string }> {
    const meds: Array<{ name: string; dose: string }> = [];

    if (isAdult(age)) {
        meds.push(
            {
                name: "Paracetamol (Biogesic)",
                dose: "Adults: 500 mg to 1 g every 4-6 hours as needed. Max: 4 g/day. Route: Oral. Duration: Use only while symptoms persist; do not exceed 10 days without consulting a doctor."
            },
            {
                name: "Phenylephrine HCl + Chlorphenamine Maleate + Paracetamol (Neozep Non-Drowsy)",
                dose: "Adults & Children 12 years and older: 15 mL (3 teaspoonfuls) every 6 hours. Tablet: 1 tablet every 6 hours. Route: Oral. Duration: Use only while symptoms persist; do not exceed 7 days without consulting a doctor."
            },
            {
                name: "Oxymetazoline nasal spray (Clariclear/Nasofree)",
                dose: "Adults: 2-3 sprays per nostril every 10-12 hours. Route: Intranasal. Duration: Do not use for more than 3 days. (MIMS B75)"
            }
        );
    } else {
        meds.push(
            {
                name: "Paracetamol (Biogesic)",
                dose: "Children 6-12 years: 250-500 mg every 4-6 hours as needed. Max: 2 g/day. Children under 6: Dose based on weight; consult dosing table. Route: Oral. Duration: Use only while symptoms persist; do not exceed 5 days without consulting a doctor."
            },
            {
                name: "Phenylephrine HCl + Chlorphenamine Maleate (Neozep/Disudrin)",
                dose: "Children 2-6 years: 2.5 mL (1/2 tsp) every 6 hours. Children 7-12 years: 5 mL (1 tsp) every 6 hours. Route: Oral. Duration: Use only while symptoms persist; do not exceed 7 days without consulting a doctor."
            }
        );
    }

    return meds;
}

/**
 * Allergy medications for cold with allergic rhinitis
 * (Allergen exposure = Allergic Rhinitis, MIMS B73)
 */
function getColdAllergyMedications(age?: number): Array<{ name: string; dose: string }> {
    const meds: Array<{ name: string; dose: string }> = [];

    meds.push(
        {
            name: "Cetirizine (Zyrtec)",
            dose: isAdult(age)
                ? "Adults: 10 mg once daily. Route: Oral. Duration: Use only while symptoms persist; consult a doctor if symptoms last more than 7 days."
                : "Children 2-5 years: 2.5 mg once daily. Children 6-12 years: 5 mg once daily (or 2.5 mg twice daily). Route: Oral. Duration: Use only while symptoms persist; consult a doctor if symptoms last more than 7 days."
        },
        {
            name: "Loratadine (Claritin)",
            dose: isAdult(age)
                ? "Adults: 10 mg once daily. Route: Oral. Duration: Use only while symptoms persist; consult a doctor if symptoms last more than 7 days."
                : "Children 2-5 years: 5 mg (5 mL syrup) once daily. Children 6-12 years: 10 mg once daily. Route: Oral. Duration: Use only while symptoms persist; consult a doctor if symptoms last more than 7 days."
        },
        {
            name: "Oxymetazoline nasal spray (Clariclear/Nasofree)",
            dose: isAdult(age)
                ? "Adults: 2-3 sprays per nostril every 10-12 hours. Route: Intranasal. Duration: Do not use for more than 3 days. (MIMS B75)"
                : "Children over 10 years: 2 sprays per nostril. Do not repeat at intervals less than 12 hours. Route: Intranasal. Duration: Do not use for more than 7 days. (MIMS B75)"
        }
    );

    return meds;
}
