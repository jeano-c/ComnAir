import { getAqiCategory } from "../utils/aqiCalculations";

export interface HealthConditionTips {
  asthma: string;
  copd: string;
  heartDisease: string;
  pregnancyOrDiabetes: string;
  elderly: string;
  children: string;
}

export type GeneralActionIconKey =
  | "outdoor"
  | "window"
  | "mask"
  | "activity"
  | "ventilation"
  | "check";

export interface GeneralActionItem {
  label: string;
  icon: GeneralActionIconKey;
}

export interface ConditionProfileAdvice {
  action: string;
  detail: string;
}

export type ConditionProfileTips = Record<
  keyof HealthConditionTips,
  ConditionProfileAdvice
>;

export interface GenericAiTipResult {
  headline: string;
  summary: string;
  withoutHealthProblems: string; // Generic tip for the general, healthy public
  withHealthProblems: string; // Sensitive groups aggregate summary
  generalActions: GeneralActionItem[]; // 3 concise bullet actions for "For everyone right now"
  conditionTips: HealthConditionTips; // Flat strings kept for backward compatibility
  conditionProfiles: ConditionProfileTips; // Structured headline + detail per health profile
  dominantPollutantKey: string; // e.g., "PM2.5", "Ozone", "CO", etc.
  dominantPollutantDescription: string; // Short 1-sentence harm summary
  dominantPollutantMitigationLead: string; // Bold action lead-in
  dominantPollutantMitigationRest: string; // Remainder of mitigation sentence
  dominantPollutantAdvisory: string; // Full combined pollutant tip
  isFallback?: boolean;
}

const CANDIDATE_MODELS = [
  "gemini-2.5-flash",
  "gemini-2.0-flash",
  "gemini-1.5-flash",
];

function getPollutantMetadata(dominantPollutant: string): {
  description: string;
  mitigationLead: string;
  mitigationRest: string;
  advisory: string;
} {
  switch (dominantPollutant.toUpperCase()) {
    case "PM2.5":
      return {
        description:
          "Fine particles that reach deep into the lungs and bloodstream.",
        mitigationLead: "Run a HEPA purifier",
        mitigationRest: "in the room you spend the most time in.",
        advisory:
          "Fine particulate matter (PM2.5) penetrates deeply into lungs and enters bloodstream. Use HEPA indoor air filtration and seal drafty doors/windows.",
      };
    case "O3":
    case "OZONE":
      return {
        description:
          "Ground-level gas that irritates airways and worsens during sunny afternoons.",
        mitigationLead: "Shift outdoor workouts",
        mitigationRest: "to early morning hours when ozone levels are lowest.",
        advisory:
          "Ground-level ozone spikes during warm, sunny hours and irritates respiratory pathways. Reschedule strenuous outdoor workouts away from peak afternoon hours.",
      };
    case "CO":
    case "CARBON MONOXIDE":
      return {
        description:
          "Colorless gas that reduces how much oxygen your bloodstream carries.",
        mitigationLead: "Avoid heavy traffic corridors",
        mitigationRest: "and keep indoor combustion appliances well ventilated.",
        advisory:
          "Carbon monoxide reduces oxygen delivery in the bloodstream. Avoid heavy traffic congestion and ensure combustion sources are well ventilated.",
      };
    case "SO2":
    case "SULFUR DIOXIDE":
      return {
        description:
          "Reactive gas that quickly tightens airways and triggers coughing.",
        mitigationLead: "Stay away from industrial zones",
        mitigationRest: "and keep indoor air filtered during wind shifts.",
        advisory:
          "Sulfur dioxide constricts airways rapidly. Asthmatics and individuals with lung sensitivity should avoid outdoor exposure near industrial zones.",
      };
    case "NO2":
    case "NITROGEN DIOXIDE":
      return {
        description:
          "Traffic-related gas that inflames lung linings and aggravates asthma.",
        mitigationLead: "Limit time near busy roads",
        mitigationRest: "and use recirculated cabin air while commuting.",
        advisory:
          "Nitrogen dioxide exacerbates asthma and bronchial symptoms. Limit time spent alongside high-traffic roadways.",
      };
    default:
      return {
        description:
          "Airborne pollutant levels are elevated around this monitoring zone.",
        mitigationLead: "Keep indoor air clean",
        mitigationRest: "and adjust outdoor exertion as local readings change.",
        advisory:
          "Monitor local air sensor changes and adjust outdoor physical exertion accordingly.",
      };
  }
}

/**
 * Built-in deterministic fallback generator based on EPA standard public health guidelines.
 * Used instantly if Gemini API is offline, loading, rate-limited, or not configured.
 */
export function getGenericFallbackTip(
  aqi: number,
  dominantPollutant: string = "PM2.5",
  isSpike: boolean = false,
  locationName: string = "All Monitored Zones"
): GenericAiTipResult {
  const category = getAqiCategory(aqi);
  const cleanAqi = Math.max(0, Math.round(aqi || 0));

  const headline = isSpike
    ? `Sudden AQI Spike at ${locationName} (${cleanAqi} AQI)`
    : `Air Quality Advisory: ${locationName} (${cleanAqi} AQI)`;

  let summary = `At ${locationName}, Air Quality Index is currently ${cleanAqi} (${category.fullName}). Primary contributor is ${dominantPollutant}.`;
  let withoutHealthProblems = "";
  let withHealthProblems = "";
  let generalActions: GeneralActionItem[] = [];

  const pollutantMeta = getPollutantMetadata(dominantPollutant);

  let conditionProfiles: ConditionProfileTips;

  if (cleanAqi <= 50) {
    // Good (0 - 50)
    summary = `Air quality is satisfactory with little to no risk (${cleanAqi} AQI).`;
    withoutHealthProblems =
      "Conditions are ideal for all outdoor activities, running, sports, and natural home ventilation.";
    withHealthProblems =
      "Air is clean and poses no restrictions. Safe for individuals with asthma, heart conditions, elderly, and children.";
    generalActions = [
      { label: "Safe for all outdoor activities", icon: "activity" },
      { label: "Open windows for fresh ventilation", icon: "ventilation" },
      { label: "No protective mask required", icon: "check" },
    ];
    conditionProfiles = {
      asthma: {
        action: "Enjoy normal outdoor routines",
        detail:
          "Clean air poses minimal bronchospasm risk; keep maintenance medications on schedule.",
      },
      copd: {
        action: "Comfortable conditions for light walks",
        detail:
          "Low particulate load supports easy outdoor breathing without airway strain.",
      },
      heartDisease: {
        action: "Safe for regular cardio routines",
        detail:
          "Minimal particulate stress on blood pressure and vascular recovery.",
      },
      pregnancyOrDiabetes: {
        action: "Great air for daily outdoor walks",
        detail:
          "Fresh, low-pollutant airflow supports healthy oxygen levels outdoors.",
      },
      elderly: {
        action: "Ideal time for morning walks",
        detail:
          "Open windows to refresh indoor spaces and enjoy gentle outdoor movement.",
      },
      children: {
        action: "Full outdoor play and sports",
        detail:
          "Completely safe for playground time, recess, and athletic practice.",
      },
    };
  } else if (cleanAqi <= 100) {
    // Moderate (51 - 100)
    summary = `Air quality is acceptable (${cleanAqi} AQI). Pollutant levels are safe for most people.`;
    withoutHealthProblems =
      "Normal outdoor recreation and work can continue without precautions.";
    withHealthProblems =
      "Unusually sensitive individuals with pre-existing respiratory or cardiac conditions should monitor for mild cough or breathing changes.";
    generalActions = [
      { label: "Normal outdoor activity is safe", icon: "activity" },
      { label: "Ventilate rooms away from traffic", icon: "ventilation" },
      { label: "Watch for mild cough if sensitive", icon: "check" },
    ];
    conditionProfiles = {
      asthma: {
        action: "Keep your rescue inhaler handy",
        detail:
          "Generally safe outdoors, though sensitive asthmatics should pace intense cardio.",
      },
      copd: {
        action: "Take breaks during longer outings",
        detail:
          "Air is acceptable, but watch for mild chest heaviness or shortness of breath.",
      },
      heartDisease: {
        action: "Pace prolonged heavy exertion",
        detail:
          "Routine activity is fine; ease intensity if unusual fatigue or tightness starts.",
      },
      pregnancyOrDiabetes: {
        action: "Stick to lower-traffic routes",
        detail:
          "Safe for daily errands and walking; stay hydrated and avoid busy roadsides.",
      },
      elderly: {
        action: "Take shaded rests on long walks",
        detail:
          "Typical outdoor routines remain safe; pause indoors if fatigue builds up.",
      },
      children: {
        action: "Outdoor recess can continue",
        detail:
          "Monitor children with allergies or asthma for occasional coughing after active play.",
      },
    };
  } else if (cleanAqi <= 150) {
    // Unhealthy for Sensitive Groups (101 - 150)
    summary = `Air quality has degraded to ${cleanAqi} AQI. Members of sensitive groups may experience health effects.`;
    withoutHealthProblems =
      "General healthy individuals are less likely to be affected. Take occasional rest breaks during prolonged or heavy outdoor workouts.";
    withHealthProblems =
      "People with asthma, COPD, cardiovascular conditions, older adults, and children should reduce heavy outdoor exertion and keep rescue inhalers accessible.";
    generalActions = [
      { label: "Take breaks during heavy workouts", icon: "outdoor" },
      { label: "Close windows facing busy roads", icon: "window" },
      { label: "Consider a mask if sensitive", icon: "mask" },
    ];
    conditionProfiles = {
      asthma: {
        action: "Cut back prolonged outdoor cardio",
        detail:
          "Keep your quick-relief inhaler within reach and move workouts indoors if wheezing starts.",
      },
      copd: {
        action: "Limit extended outdoor exposure",
        detail:
          "Shift strenuous effort indoors to prevent particulate airway resistance.",
      },
      heartDisease: {
        action: "Reduce strenuous outdoor effort",
        detail:
          "Elevated particles increase cardiac workload and can push blood pressure higher.",
      },
      pregnancyOrDiabetes: {
        action: "Prefer clean indoor walking spaces",
        detail:
          "Avoid walking near congested traffic and opt for filtered indoor environments.",
      },
      elderly: {
        action: "Keep outdoor errands brief",
        detail:
          "Close windows during peak traffic hours and spend more time in filtered rooms.",
      },
      children: {
        action: "Shorten high-intensity outdoor play",
        detail:
          "Shift energetic sports drills indoors so developing lungs inhale fewer particles.",
      },
    };
  } else if (cleanAqi <= 200) {
    // Unhealthy (151 - 200)
    summary = `Unhealthy air quality detected (${cleanAqi} AQI). Everyone may begin to experience adverse health effects.`;
    withoutHealthProblems =
      "Move strenuous workouts indoors. If spending extended time outside, consider wearing a snug-fitting N95/KN95 mask and keep windows closed.";
    withHealthProblems =
      "High health risk: Sensitive groups should avoid all outdoor physical activity, remain in clean indoor air, and consult a physician if chest tightness or wheezing occurs.";
    generalActions = [
      { label: "Move strenuous workouts indoors", icon: "outdoor" },
      { label: "Keep doors and windows closed", icon: "window" },
      { label: "Wear an N95 mask for long trips", icon: "mask" },
    ];
    conditionProfiles = {
      asthma: {
        action: "Avoid outdoor exertion completely",
        detail:
          "Run indoor air filtration, keep your rescue inhaler close, and track any chest tightness.",
      },
      copd: {
        action: "Stay in HEPA-filtered indoor rooms",
        detail:
          "Avoid all outdoor exertion and stay strictly on your maintenance medication plan.",
      },
      heartDisease: {
        action: "Skip outdoor physical exertion",
        detail:
          "Fine particles inflame arteries and strain your heart; seek care if chest pressure occurs.",
      },
      pregnancyOrDiabetes: {
        action: "Stay indoors with closed windows",
        detail:
          "Wear a certified N95 respirator if stepping outside cannot be delayed.",
      },
      elderly: {
        action: "Rest indoors in purified air",
        detail:
          "Keep windows closed and postpone outdoor errands until air quality improves.",
      },
      children: {
        action: "Cancel outdoor sports and recess",
        detail:
          "Keep children inside filtered spaces; faster breathing pulls in more particles.",
      },
    };
  } else if (cleanAqi <= 300) {
    // Very Unhealthy (201 - 300)
    summary = `Health alert: Serious air degradation (${cleanAqi} AQI). Increased risk of adverse effects for everyone.`;
    withoutHealthProblems =
      "Avoid prolonged outdoor exertion. Keep indoor air filtered and wear N95/KN95 respirators if traveling outdoors is necessary.";
    withHealthProblems =
      "Critical warning: People with heart or lung disease, elderly, and children should remain strictly indoors in air-purified rooms. Minimize physical effort.";
    generalActions = [
      { label: "Avoid outdoor activity", icon: "outdoor" },
      { label: "Keep windows sealed", icon: "window" },
      { label: "Wear a fitted N95 if you go out", icon: "mask" },
    ];
    conditionProfiles = {
      asthma: {
        action: "Keep your inhaler within reach",
        detail:
          "Stop all outdoor cardio at the first sign of wheezing or chest tightness.",
      },
      copd: {
        action: "Rest indoors with filtered air",
        detail:
          "Use a HEPA purifier to lower the effort of each breath.",
      },
      heartDisease: {
        action: "Skip strenuous exertion",
        detail:
          "Fine particles raise blood pressure and strain your arteries.",
      },
      pregnancyOrDiabetes: {
        action: "Stay in filtered air",
        detail:
          "Cleaner indoor air protects your oxygen levels and your baby's.",
      },
      elderly: {
        action: "Stay indoors and keep cool",
        detail:
          "Rest in an air-conditioned room with the windows closed.",
      },
      children: {
        action: "Move recess and sports indoors",
        detail:
          "Children breathe faster per pound, so they take in more particles.",
      },
    };
  } else {
    // Hazardous (301+)
    summary = `Emergency health warning: Hazardous air conditions (${cleanAqi} AQI). Everyone is seriously affected.`;
    withoutHealthProblems =
      "Avoid all outdoor physical activity. Keep windows and doors sealed with indoor air purifiers running on high.";
    withHealthProblems =
      "Severe emergency: Vulnerable individuals must remain in tightly sealed, filtered environments. Strictly avoid outdoor exposure.";
    generalActions = [
      { label: "Avoid all outdoor exposure", icon: "outdoor" },
      { label: "Seal windows and run purifiers high", icon: "window" },
      { label: "Wear a tight N95 if evacuation needed", icon: "mask" },
    ];
    conditionProfiles = {
      asthma: {
        action: "Stay in a sealed HEPA safe room",
        detail:
          "Keep rescue inhalers beside you and seek urgent care immediately if wheezing worsens.",
      },
      copd: {
        action: "Strictly avoid ambient outdoor air",
        detail:
          "Run continuous indoor filtration and keep rescue oxygen or inhalers ready.",
      },
      heartDisease: {
        action: "Avoid all physical strain",
        detail:
          "Remain in filtered indoor shelter and get medical help for palpitations or chest pain.",
      },
      pregnancyOrDiabetes: {
        action: "Shelter in sealed, cooled air",
        detail:
          "Avoid all non-essential outdoor travel and keep indoor filtration running continuously.",
      },
      elderly: {
        action: "Remain confined to filtered spaces",
        detail:
          "Avoid housework or physical effort and monitor breathing and vitals closely.",
      },
      children: {
        action: "Keep children strictly indoors",
        detail:
          "Seal doors and windows and run indoor air purifiers continuously at all times.",
      },
    };
  }

  const conditionTips: HealthConditionTips = {
    asthma: `${conditionProfiles.asthma.action}. ${conditionProfiles.asthma.detail}`,
    copd: `${conditionProfiles.copd.action}. ${conditionProfiles.copd.detail}`,
    heartDisease: `${conditionProfiles.heartDisease.action}. ${conditionProfiles.heartDisease.detail}`,
    pregnancyOrDiabetes: `${conditionProfiles.pregnancyOrDiabetes.action}. ${conditionProfiles.pregnancyOrDiabetes.detail}`,
    elderly: `${conditionProfiles.elderly.action}. ${conditionProfiles.elderly.detail}`,
    children: `${conditionProfiles.children.action}. ${conditionProfiles.children.detail}`,
  };

  return {
    headline,
    summary,
    withoutHealthProblems,
    withHealthProblems,
    generalActions,
    conditionTips,
    conditionProfiles,
    dominantPollutantKey: dominantPollutant,
    dominantPollutantDescription: pollutantMeta.description,
    dominantPollutantMitigationLead: pollutantMeta.mitigationLead,
    dominantPollutantMitigationRest: pollutantMeta.mitigationRest,
    dominantPollutantAdvisory: pollutantMeta.advisory,
    isFallback: true,
  };
}

function cleanStr(val: unknown): string {
  if (typeof val !== "string") return "";
  return val.replace(/\*/g, "").trim();
}

/**
 * Calls Google Gemini REST endpoint directly to generate generic, context-aware
 * health advice tailored to both general populations and sensitive health groups.
 */
export async function generateGenericAiTip(params: {
  aqi: number;
  dominantPollutant?: string;
  dominantValue?: number;
  oldAqi?: number;
  isSpike?: boolean;
  locationName?: string;
}): Promise<GenericAiTipResult> {
  const {
    aqi,
    dominantPollutant = "PM2.5",
    dominantValue,
    oldAqi,
    isSpike = false,
    locationName = "Monitored Zone",
  } = params;

  const fallback = getGenericFallbackTip(
    aqi,
    dominantPollutant,
    isSpike,
    locationName
  );

  const apiKey = (import.meta.env.VITE_GEMINI_API_KEY as string) || "";

  if (!apiKey) {
    console.info(
      "Gemini API key not found in env, using standard EPA generic fallback."
    );
    return fallback;
  }

  const category = getAqiCategory(aqi);

  const prompt = `
You are an expert Air Quality & Public Health AI Communicator following EPA standards.
A real-time air quality event has been detected:
- Event: ${isSpike ? `Sudden AQI Spike from ${oldAqi ?? "baseline"} to ${aqi}` : `Current Air Quality Reading`}
- Current AQI: ${aqi} (${category.fullName})
- Primary Pollutant: ${dominantPollutant} ${dominantValue ? `(${dominantValue})` : ""}
- Location: ${locationName}

TASK:
Produce a concise, scannable public health advisory matching this exact JSON structure:
1. "generalActions": Exactly 3 very short imperative action phrases (3 to 7 words each) for the general public right now, matching [outdoor activity, windows/ventilation, mask/precaution].
2. "conditionProfiles": For EACH of the 6 health profiles ("asthma", "copd", "heartDisease", "pregnancyOrDiabetes", "elderly", "children"), return:
   - "action": Short 3 to 6 word imperative headline (e.g. "Keep your inhaler within reach")
   - "detail": 1 crisp explanatory sentence (10 to 16 words max) tailored to AQI ${aqi} and ${dominantPollutant}.
3. "dominantPollutantDescription": 1 very short sentence (8 to 14 words) explaining how ${dominantPollutant} affects the body.
4. "dominantPollutantMitigationLead": Short 3 to 5 word bold lead-in action (e.g. "Run a HEPA purifier").
5. "dominantPollutantMitigationRest": Short continuation phrase (5 to 10 words, e.g. "in the room you spend the most time in.").

CRITICAL GUIDELINES:
- Tone: Clear, calm, authoritative, concise, and immediately scannable.
- No markdown formatting (no asterisks, bolding, backticks, or bullet symbols).
- Return ONLY valid raw JSON with these exact keys:
{
  "headline": "Short 4-8 word alert headline for ${locationName}",
  "summary": "1 sentence summarizing the current reading",
  "withoutHealthProblems": "1-2 sentence summary for general public",
  "withHealthProblems": "1-2 sentence summary for sensitive groups",
  "generalActions": [
    "Short outdoor activity action",
    "Short windows/ventilation action",
    "Short mask/protection action"
  ],
  "dominantPollutantDescription": "Short 1-sentence harm summary for ${dominantPollutant}",
  "dominantPollutantMitigationLead": "Short bold action lead-in",
  "dominantPollutantMitigationRest": "Short continuation of action sentence",
  "conditionProfiles": {
    "asthma": { "action": "...", "detail": "..." },
    "copd": { "action": "...", "detail": "..." },
    "heartDisease": { "action": "...", "detail": "..." },
    "pregnancyOrDiabetes": { "action": "...", "detail": "..." },
    "elderly": { "action": "...", "detail": "..." },
    "children": { "action": "...", "detail": "..." }
  }
}
`.trim();

  for (const model of CANDIDATE_MODELS) {
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
      const response = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          contents: [
            {
              parts: [{ text: prompt }],
            },
          ],
          generationConfig: {
            temperature: 0.35,
            maxOutputTokens: 900,
          },
        }),
      });

      if (!response.ok) {
        throw new Error(`Gemini API error status: ${response.status}`);
      }

      const json = await response.json();
      const rawText =
        json?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || "";

      if (!rawText) throw new Error("Empty response from Gemini");

      const cleanedJsonStr = rawText
        .replace(/^```[a-z]*\s*/i, "")
        .replace(/```$/g, "")
        .trim();

      const parsed = JSON.parse(cleanedJsonStr);

      const parseProfile = (
        key: keyof HealthConditionTips
      ): ConditionProfileAdvice => {
        const p = parsed.conditionProfiles?.[key];
        const action = cleanStr(p?.action);
        const detail = cleanStr(p?.detail);
        if (action && detail) {
          return { action, detail };
        }
        return fallback.conditionProfiles[key];
      };

      const conditionProfiles: ConditionProfileTips = {
        asthma: parseProfile("asthma"),
        copd: parseProfile("copd"),
        heartDisease: parseProfile("heartDisease"),
        pregnancyOrDiabetes: parseProfile("pregnancyOrDiabetes"),
        elderly: parseProfile("elderly"),
        children: parseProfile("children"),
      };

      const conditionTips: HealthConditionTips = {
        asthma: `${conditionProfiles.asthma.action}. ${conditionProfiles.asthma.detail}`,
        copd: `${conditionProfiles.copd.action}. ${conditionProfiles.copd.detail}`,
        heartDisease: `${conditionProfiles.heartDisease.action}. ${conditionProfiles.heartDisease.detail}`,
        pregnancyOrDiabetes: `${conditionProfiles.pregnancyOrDiabetes.action}. ${conditionProfiles.pregnancyOrDiabetes.detail}`,
        elderly: `${conditionProfiles.elderly.action}. ${conditionProfiles.elderly.detail}`,
        children: `${conditionProfiles.children.action}. ${conditionProfiles.children.detail}`,
      };

      const parsedActions: GeneralActionItem[] =
        Array.isArray(parsed.generalActions) && parsed.generalActions.length >= 3
          ? [0, 1, 2].map((idx) => ({
              label:
                cleanStr(parsed.generalActions[idx]) ||
                fallback.generalActions[idx].label,
              icon: fallback.generalActions[idx].icon,
            }))
          : fallback.generalActions;

      const domDesc =
        cleanStr(parsed.dominantPollutantDescription) ||
        fallback.dominantPollutantDescription;
      const domLead =
        cleanStr(parsed.dominantPollutantMitigationLead) ||
        fallback.dominantPollutantMitigationLead;
      const domRest =
        cleanStr(parsed.dominantPollutantMitigationRest) ||
        fallback.dominantPollutantMitigationRest;

      return {
        headline: cleanStr(parsed.headline) || fallback.headline,
        summary: cleanStr(parsed.summary) || fallback.summary,
        withoutHealthProblems:
          cleanStr(parsed.withoutHealthProblems) ||
          fallback.withoutHealthProblems,
        withHealthProblems:
          cleanStr(parsed.withHealthProblems) || fallback.withHealthProblems,
        generalActions: parsedActions,
        conditionTips,
        conditionProfiles,
        dominantPollutantKey: dominantPollutant,
        dominantPollutantDescription: domDesc,
        dominantPollutantMitigationLead: domLead,
        dominantPollutantMitigationRest: domRest,
        dominantPollutantAdvisory: `${domDesc} ${domLead} ${domRest}`.trim(),
        isFallback: false,
      };
    } catch (err: any) {
      console.warn(
        `Gemini model (${model}) call failed, trying next candidate or fallback:`,
        err?.message || err
      );
    }
  }

  return fallback;
}
