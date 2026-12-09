import React, { useEffect, useState, useMemo, useCallback, useRef } from "react";
import { socket } from "../api/socket";
import { useReadingsSocket } from "../hooks/useReadingsSocket";
import {
  calculatePM25AQI,
  calculateO3AQI,
  calculateCOAQI,
  calculateSO2AQI,
  calculateNO2AQI,
  calculateOverallAQI,
  getAqiCategory,
} from "../utils/aqiCalculations";
import {
  generateGenericAiTip,
  getGenericFallbackTip,
  type GenericAiTipResult,
  type GeneralActionIconKey,
  type HealthConditionTips,
} from "../services/genericAiTipService";
import {
  LuMapPin,
  LuChevronDown,
  LuRefreshCw,
  LuBan,
  LuHeart,
  LuSmile,
  LuActivity,
  LuWind,
  LuCheck,
} from "react-icons/lu";
import { MdElderly, MdPregnantWoman, MdMasks, MdWindow } from "react-icons/md";
import { FaLungs } from "react-icons/fa";

type ProfileFilter = "All" | "Respiratory" | "Cardio" | "Vulnerable";

interface HealthProfileConfig {
  id: keyof HealthConditionTips;
  name: string;
  subtitle: string;
  filterGroup: Exclude<ProfileFilter, "All">;
  icon: React.ComponentType<{ className?: string }>;
}

const PROFILE_FILTERS: ProfileFilter[] = [
  "All",
  "Respiratory",
  "Cardio",
  "Vulnerable",
];

// All distinct health profiles matching ComnAir & reference layout
const HEALTH_PROFILES: HealthProfileConfig[] = [
  {
    id: "asthma",
    name: "Asthma",
    subtitle: "Respiratory",
    filterGroup: "Respiratory",
    icon: FaLungs,
  },
  {
    id: "copd",
    name: "COPD & chronic lung",
    subtitle: "Respiratory",
    filterGroup: "Respiratory",
    icon: FaLungs,
  },
  {
    id: "heartDisease",
    name: "Heart disease",
    subtitle: "Cardiovascular",
    filterGroup: "Cardio",
    icon: LuHeart,
  },
  {
    id: "pregnancyOrDiabetes",
    name: "Pregnancy & diabetes",
    subtitle: "Prenatal and metabolic",
    filterGroup: "Vulnerable",
    icon: MdPregnantWoman,
  },
  {
    id: "elderly",
    name: "Older adults 65+",
    subtitle: "Reduced reserve",
    filterGroup: "Vulnerable",
    icon: MdElderly,
  },
  {
    id: "children",
    name: "Children & youth",
    subtitle: "Developing lungs",
    filterGroup: "Vulnerable",
    icon: LuSmile,
  },
];

// Fallback monitoring stations matching Dashboard mockup
const DEFAULT_LOCATIONS = [
  {
    id: 1,
    name: "Valenzuela City",
    status: "ACTIVE",
    latestAQI: 23,
    sensorHealth: {
      pm25: { connected: true, value: 14 },
      so2: { connected: true, value: 14, source: "OPEN_METEO_FALLBACK" },
      co: { connected: false, value: 14 },
      o3: { connected: false, value: 14 },
      no2: { connected: true, value: 14, source: "OPEN_METEO_FALLBACK" },
    },
  },
  {
    id: 2,
    name: "Quezon City",
    status: "ACTIVE",
    latestAQI: 45,
    sensorHealth: {
      pm25: { connected: true, value: 25 },
      so2: { connected: true, value: 18, source: "OPEN_METEO_FALLBACK" },
      co: { connected: false, value: 10 },
      o3: { connected: false, value: 20 },
      no2: { connected: true, value: 15, source: "OPEN_METEO_FALLBACK" },
    },
  },
  {
    id: 3,
    name: "Manila",
    status: "ACTIVE",
    latestAQI: 164,
    sensorHealth: {
      pm25: { connected: true, value: 82 },
      so2: { connected: true, value: 22, source: "OPEN_METEO_FALLBACK" },
      co: { connected: true, value: 8 },
      o3: { connected: true, value: 30 },
      no2: { connected: true, value: 25, source: "OPEN_METEO_FALLBACK" },
    },
  },
];

const EPA_SCALE_SEGMENTS = [
  { color: "#22c55e", min: 0, max: 50 },
  { color: "#eab308", min: 50, max: 100 },
  { color: "#f97316", min: 100, max: 150 },
  { color: "#ef4444", min: 150, max: 200 },
  { color: "#a855f7", min: 200, max: 300 },
  { color: "#7f1d1d", min: 300, max: 500 },
];

const EPA_SCALE_TICKS = [0, 50, 100, 150, 200, 300, 500];

// Piecewise-linear marker position across the 6 equal-width EPA scale bands
function getScaleIndicatorPercent(aqi: number): number {
  const val = Math.max(0, Math.min(500, Number(aqi) || 0));
  const segWidth = 100 / EPA_SCALE_SEGMENTS.length;

  for (let i = 0; i < EPA_SCALE_SEGMENTS.length; i++) {
    const seg = EPA_SCALE_SEGMENTS[i];
    if (val <= seg.max || i === EPA_SCALE_SEGMENTS.length - 1) {
      const ratio = (val - seg.min) / (seg.max - seg.min);
      const rawPct = (i + Math.max(0, Math.min(1, ratio))) * segWidth;
      return Math.max(1.5, Math.min(98.5, rawPct));
    }
  }
  return 98.5;
}

// Dynamic AQI hero card theme (preserves high text contrast per EPA band)
function getHeroCardTheme(aqi: number): {
  background: string;
  isDarkText: boolean;
} {
  const val = Number(aqi) || 0;
  if (val <= 50) {
    return {
      background: "linear-gradient(135deg, #16a34a 0%, #15803d 100%)",
      isDarkText: false,
    };
  }
  if (val <= 100) {
    return {
      background: "linear-gradient(135deg, #facc15 0%, #eab308 100%)",
      isDarkText: true,
    };
  }
  if (val <= 150) {
    return {
      background: "linear-gradient(135deg, #f97316 0%, #c2410c 100%)",
      isDarkText: false,
    };
  }
  if (val <= 200) {
    return {
      background: "linear-gradient(135deg, #ef4444 0%, #b91c1c 100%)",
      isDarkText: false,
    };
  }
  if (val <= 300) {
    return {
      background: "linear-gradient(135deg, #5b21b6 0%, #3b0764 100%)",
      isDarkText: false,
    };
  }
  return {
    background: "linear-gradient(135deg, #881337 0%, #4c0519 100%)",
    isDarkText: false,
  };
}

function renderGeneralActionIcon(icon: GeneralActionIconKey) {
  switch (icon) {
    case "outdoor":
      return <LuBan className="w-4 h-4" />;
    case "window":
      return <MdWindow className="w-4 h-4" />;
    case "mask":
      return <MdMasks className="w-4 h-4" />;
    case "activity":
      return <LuActivity className="w-4 h-4" />;
    case "ventilation":
      return <LuWind className="w-4 h-4" />;
    case "check":
    default:
      return <LuCheck className="w-4 h-4" />;
  }
}

function formatRelativeTime(date: Date, nowMs: number): string {
  const diffSec = Math.max(0, Math.floor((nowMs - date.getTime()) / 1000));
  if (diffSec < 45) return "Updated just now";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `Updated ${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  return `Updated ${diffHr}h ago`;
}

// Helper to reliably extract sensor value across all backend data formats
function extractSensorValue(station: any, key: string): number {
  if (!station) return 0;
  if (
    station.sensorHealth?.[key]?.value !== undefined &&
    station.sensorHealth?.[key]?.value !== null
  ) {
    return Number(station.sensorHealth[key].value);
  }
  if (
    station.latestReading?.[key] !== undefined &&
    station.latestReading?.[key] !== null
  ) {
    return Number(station.latestReading[key]);
  }
  if (
    station.readings?.[0]?.[key] !== undefined &&
    station.readings?.[0]?.[key] !== null
  ) {
    return Number(station.readings[0][key]);
  }
  if (station[key] !== undefined && station[key] !== null) {
    return Number(station[key]);
  }
  return 0;
}

export default function GenericAqiAiTipCard() {
  const { latestSpike } = useReadingsSocket();

  // Dashboard stations & UI state
  const [dashboardStations, setDashboardStations] = useState<any[]>([]);
  const [selectedStationId, setSelectedStationId] = useState<number | string>(1);
  const [activeFilter, setActiveFilter] = useState<ProfileFilter>("All");
  const [isStationMenuOpen, setIsStationMenuOpen] = useState<boolean>(false);

  const [tipResult, setTipResult] = useState<GenericAiTipResult | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isSocketConnected, setIsSocketConnected] = useState<boolean>(
    socket.connected
  );
  const [lastRefreshed, setLastRefreshed] = useState<Date>(new Date());
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  const genSeqRef = useRef<number>(0);
  const stationMenuRef = useRef<HTMLDivElement>(null);

  // Refresh relative timestamp display every 30s
  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 30000);
    return () => clearInterval(timer);
  }, []);

  // Close station dropdown when clicking outside or pressing Escape
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        stationMenuRef.current &&
        !stationMenuRef.current.contains(e.target as Node)
      ) {
        setIsStationMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsStationMenuOpen(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  // --- Real-time Socket Subscriptions ---
  useEffect(() => {
    if (!socket.connected) socket.connect();

    const onConnect = () => setIsSocketConnected(true);
    const onDisconnect = () => setIsSocketConnected(false);

    socket.on("connect", onConnect);
    socket.on("disconnect", onDisconnect);

    socket.emit("getDashboardData", (response: any) => {
      if (
        response &&
        !response.error &&
        Array.isArray(response) &&
        response.length > 0
      ) {
        setDashboardStations(response);
      }
    });

    const handleDashboardUpdated = (updatedData: any) => {
      if (Array.isArray(updatedData) && updatedData.length > 0) {
        setDashboardStations(updatedData);
      }
    };

    const handleNewReading = (newReading: any) => {
      if (!newReading) return;
      const targetLocationId = Number(
        newReading.locationId || newReading.location?.id
      );

      setDashboardStations((prev) => {
        const list = prev.length > 0 ? prev : DEFAULT_LOCATIONS;
        return list.map((st) => {
          if (
            Number(st.id) === targetLocationId ||
            (targetLocationId === 0 && Number(st.id) === 1)
          ) {
            const calculatedAqi =
              calculateOverallAQI(newReading) ||
              newReading.overallAQI ||
              newReading.aqi;
            return {
              ...st,
              latestAQI: calculatedAqi || st.latestAQI,
              latestReading: newReading,
              sensorHealth: {
                ...st.sensorHealth,
                pm25: {
                  connected: true,
                  value: newReading.pm25 ?? st.sensorHealth?.pm25?.value,
                },
                co: {
                  connected: true,
                  value: newReading.co ?? st.sensorHealth?.co?.value,
                },
                o3: {
                  connected: true,
                  value: newReading.o3 ?? st.sensorHealth?.o3?.value,
                },
                so2: {
                  connected: true,
                  value: newReading.so2 ?? st.sensorHealth?.so2?.value,
                },
                no2: {
                  connected: true,
                  value: newReading.no2 ?? st.sensorHealth?.no2?.value,
                },
              },
              lastUpdated: new Date().toISOString(),
            };
          }
          return st;
        });
      });
    };

    socket.on("dashboardUpdated", handleDashboardUpdated);
    socket.on("onNewReading", handleNewReading);

    return () => {
      socket.off("connect", onConnect);
      socket.off("disconnect", onDisconnect);
      socket.off("dashboardUpdated", handleDashboardUpdated);
      socket.off("onNewReading", handleNewReading);
    };
  }, []);

  const stations = useMemo(() => {
    if (dashboardStations && dashboardStations.length > 0) {
      return dashboardStations;
    }
    return DEFAULT_LOCATIONS;
  }, [dashboardStations]);

  useEffect(() => {
    if (stations.length > 0) {
      const exists = stations.some(
        (s) => String(s.id) === String(selectedStationId)
      );
      if (!exists) {
        setSelectedStationId(stations[0].id);
      }
    }
  }, [stations, selectedStationId]);

  // Auto-switch to station experiencing a live spike
  useEffect(() => {
    if (latestSpike?.location?.id) {
      const spikeStationId = latestSpike.location.id;
      const found = stations.find(
        (s) =>
          String(s.id) === String(spikeStationId) ||
          s.name?.toLowerCase() === latestSpike.location?.name?.toLowerCase()
      );
      if (found) {
        setSelectedStationId(found.id);
      }
    }
  }, [latestSpike, stations]);

  const activeStation = useMemo(() => {
    const found = stations.find(
      (s) => String(s.id) === String(selectedStationId)
    );
    return found || stations[0] || DEFAULT_LOCATIONS[0];
  }, [stations, selectedStationId]);

  const stationMetrics = useMemo(() => {
    const pm25Val = extractSensorValue(activeStation, "pm25");
    const coVal = extractSensorValue(activeStation, "co");
    const o3Val = extractSensorValue(activeStation, "o3");
    const so2Val = extractSensorValue(activeStation, "so2");
    const no2Val = extractSensorValue(activeStation, "no2");

    const pm25AQI = calculatePM25AQI(pm25Val);
    const coAQI = calculateCOAQI(coVal);
    const o3AQI = calculateO3AQI(o3Val);
    const so2AQI = calculateSO2AQI(so2Val);
    const no2AQI = calculateNO2AQI(no2Val);

    const subAqis = [
      { key: "PM2.5", val: pm25AQI, raw: pm25Val, unit: "µg/m³" },
      { key: "CO", val: coAQI, raw: coVal, unit: "ppm" },
      { key: "Ozone", val: o3AQI, raw: o3Val, unit: "ppm" },
      { key: "SO2", val: so2AQI, raw: so2Val, unit: "ppb" },
      { key: "NO2", val: no2AQI, raw: no2Val, unit: "ppb" },
    ];
    subAqis.sort((a, b) => b.val - a.val);
    const leading = subAqis[0];

    const currentAqi = Number(
      activeStation?.latestAQI ??
        activeStation?.latestReading?.overallAQI ??
        leading.val ??
        25
    );

    const hasSpike = Boolean(
      (latestSpike &&
        (String(latestSpike.location?.id) === String(activeStation.id) ||
          latestSpike.location?.name === activeStation.name)) ||
        currentAqi > 100
    );

    return {
      stationId: activeStation.id,
      stationName: activeStation.name,
      aqi: currentAqi,
      oldAqi: latestSpike?.oldAqi,
      dominantPollutant: leading.key,
      dominantValue: leading.raw,
      dominantUnit: leading.unit,
      isSpike: hasSpike,
    };
  }, [activeStation, latestSpike]);

  // Two-tier real-time advisory updater (instant EPA + background Gemini)
  const fetchAiTip = useCallback(async () => {
    const seq = ++genSeqRef.current;

    const instantTip = getGenericFallbackTip(
      stationMetrics.aqi,
      stationMetrics.dominantPollutant,
      stationMetrics.isSpike,
      stationMetrics.stationName
    );
    setTipResult(instantTip);
    const now = new Date();
    setLastRefreshed(now);
    setNowMs(now.getTime());

    setIsLoading(true);
    try {
      const result = await generateGenericAiTip({
        aqi: stationMetrics.aqi,
        dominantPollutant: stationMetrics.dominantPollutant,
        dominantValue: stationMetrics.dominantValue,
        oldAqi: stationMetrics.oldAqi,
        isSpike: stationMetrics.isSpike,
        locationName: stationMetrics.stationName,
      });

      if (seq === genSeqRef.current) {
        setTipResult(result);
        const updatedAt = new Date();
        setLastRefreshed(updatedAt);
        setNowMs(updatedAt.getTime());
      }
    } catch {
      // Retain instant EPA tip on error
    } finally {
      if (seq === genSeqRef.current) {
        setIsLoading(false);
      }
    }
  }, [stationMetrics]);

  useEffect(() => {
    fetchAiTip();
  }, [fetchAiTip]);

  const category = getAqiCategory(stationMetrics.aqi);
  const heroTheme = getHeroCardTheme(stationMetrics.aqi);
  const scaleIndicatorPct = getScaleIndicatorPercent(stationMetrics.aqi);

  const filteredProfiles = useMemo(() => {
    if (activeFilter === "All") return HEALTH_PROFILES;
    return HEALTH_PROFILES.filter((p) => p.filterGroup === activeFilter);
  }, [activeFilter]);

  const profileGridColsClass =
    filteredProfiles.length === 1
      ? "grid-cols-1"
      : filteredProfiles.length === 2
      ? "grid-cols-1 md:grid-cols-2"
      : "grid-cols-1 md:grid-cols-2 lg:grid-cols-3";

  const formattedUpdatedTime = lastRefreshed.toLocaleTimeString([], {
    hour: "numeric",
    minute: "2-digit",
  });

  return (
    <section className="w-full font-sans">
      {/* --- Top Control Bar: Station Selector (left) | Status & Refresh (right) --- */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        {/* Station Selector Dropdown */}
        <div className="relative" ref={stationMenuRef}>
          <button
            type="button"
            onClick={() => setIsStationMenuOpen((prev) => !prev)}
            className="inline-flex items-center gap-2 bg-white border border-gray-200 hover:border-gray-300 text-gray-900 rounded-xl px-3.5 py-2 text-xs sm:text-sm font-semibold shadow-2xs transition cursor-pointer"
            aria-haspopup="listbox"
            aria-expanded={isStationMenuOpen}
            title="Select Monitoring Station"
          >
            <LuMapPin className="w-4 h-4 text-gray-500 shrink-0" />
            <span>{stationMetrics.stationName}</span>
            <LuChevronDown
              className={`w-4 h-4 text-gray-400 transition-transform ${
                isStationMenuOpen ? "rotate-180" : ""
              }`}
            />
          </button>

          {isStationMenuOpen && (
            <div
              role="listbox"
              className="absolute left-0 mt-2 w-72 bg-white border border-gray-200 rounded-xl shadow-lg py-1.5 z-30"
            >
              {stations.map((st) => {
                const stCat = getAqiCategory(st.latestAQI);
                const isSelected = String(st.id) === String(selectedStationId);
                const isSpiking =
                  (latestSpike &&
                    (String(latestSpike.location?.id) === String(st.id) ||
                      latestSpike.location?.name === st.name)) ||
                  Number(st.latestAQI) > 100;

                return (
                  <button
                    key={st.id}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => {
                      setSelectedStationId(st.id);
                      setIsStationMenuOpen(false);
                    }}
                    className={`w-full px-3.5 py-2.5 text-left flex items-center justify-between gap-2 transition cursor-pointer ${
                      isSelected
                        ? "bg-gray-100 text-gray-900"
                        : "text-gray-700 hover:bg-gray-50"
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: stCat.color }}
                      />
                      <span className="text-xs font-semibold truncate">
                        {st.name}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {isSpiking && (
                        <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-red-50 text-red-600 border border-red-200">
                          Spike
                        </span>
                      )}
                      <span className="text-xs font-bold text-gray-900 tabular-nums">
                        {st.latestAQI} AQI
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Right: Updated Status + Refresh Button */}
        <div className="flex items-center gap-3">
          <span className="text-xs text-gray-500 font-medium">
            {isLoading
              ? "Updating advisory..."
              : formatRelativeTime(lastRefreshed, nowMs)}
          </span>
          <button
            type="button"
            onClick={fetchAiTip}
            disabled={isLoading}
            className="inline-flex items-center gap-1.5 bg-white border border-gray-200 hover:bg-gray-50 hover:border-gray-300 text-gray-900 rounded-xl px-3.5 py-2 text-xs font-semibold shadow-2xs transition cursor-pointer disabled:opacity-50"
            title="Refresh Air Quality Advisory"
          >
            <LuRefreshCw
              className={`w-3.5 h-3.5 text-gray-700 ${
                isLoading ? "animate-spin" : ""
              }`}
            />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* --- Top Row: 3-Column Bento Grid (5 / 4 / 3) --- */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Card 1 (Left, 5 cols): Dynamic AQI Severity Hero Card */}
        <div
          className={`lg:col-span-5 rounded-2xl p-6 sm:p-7 flex flex-col justify-between min-h-[250px] shadow-xs transition-colors duration-300 ${
            heroTheme.isDarkText ? "text-gray-950" : "text-white"
          }`}
          style={{ background: heroTheme.background }}
        >
          {/* Top Badge */}
          <div>
            {stationMetrics.isSpike ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#dc2626] text-white text-[11px] font-bold uppercase tracking-wider shadow-xs">
                <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                SPIKE DETECTED
              </span>
            ) : (
              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider ${
                  heroTheme.isDarkText
                    ? "bg-black/10 text-gray-950"
                    : "bg-white/15 text-white"
                }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    isSocketConnected
                      ? heroTheme.isDarkText
                        ? "bg-gray-950 animate-pulse"
                        : "bg-white animate-pulse"
                      : "bg-amber-300"
                  }`}
                />
                {isSocketConnected ? "LIVE READING" : "STATION READING"}
              </span>
            )}

            {/* Giant AQI Metric */}
            <div className="mt-5 flex items-baseline gap-2.5">
              <span className="text-6xl sm:text-[68px] font-extrabold tracking-tight leading-none tabular-nums">
                {stationMetrics.aqi}
              </span>
              <span
                className={`text-lg font-semibold ${
                  heroTheme.isDarkText ? "text-gray-950/75" : "text-white/80"
                }`}
              >
                AQI
              </span>
            </div>

            {/* Category Label */}
            <p className="text-lg sm:text-xl font-bold mt-2 tracking-tight">
              {category.fullName}
            </p>
          </div>

          {/* Segmented 6-Band EPA Scale Bar */}
          <div className="mt-7">
            <div className="relative flex items-center">
              <div className="w-full h-2 rounded-full overflow-hidden flex shadow-inner">
                {EPA_SCALE_SEGMENTS.map((seg, idx) => (
                  <div
                    key={idx}
                    className="flex-1 h-full"
                    style={{ backgroundColor: seg.color }}
                  />
                ))}
              </div>
              {/* Marker Thumb */}
              <div
                className={`absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-1.5 h-5 rounded-full shadow-md transition-all duration-500 ${
                  heroTheme.isDarkText
                    ? "bg-gray-950 ring-2 ring-white/80"
                    : "bg-white ring-1 ring-black/25"
                }`}
                style={{ left: `${scaleIndicatorPct}%` }}
                aria-hidden="true"
              />
            </div>

            {/* Scale Labels */}
            <div
              className={`flex items-center justify-between text-[11px] font-medium mt-2.5 tabular-nums ${
                heroTheme.isDarkText ? "text-gray-950/75" : "text-white/80"
              }`}
            >
              {EPA_SCALE_TICKS.map((tick) => (
                <span key={tick}>{tick}</span>
              ))}
            </div>
          </div>
        </div>

        {/* Card 2 (Middle, 4 cols): "For everyone right now" */}
        <div className="lg:col-span-4 bg-white border border-gray-200 rounded-2xl p-6 flex flex-col justify-between shadow-2xs">
          <div>
            <h2 className="text-[15px] font-bold text-gray-900">
              For everyone right now
            </h2>
            <p className="text-xs text-gray-500 mt-1">
              Applies to commuting, work and recreation.
            </p>
          </div>

          <div className="mt-6 space-y-3.5 flex-1 flex flex-col justify-center">
            {(tipResult?.generalActions || []).map((item, idx) => (
              <div key={idx} className="flex items-center gap-3.5">
                <div className="w-9 h-9 rounded-lg bg-gray-100 border border-gray-200/80 text-gray-700 flex items-center justify-center shrink-0">
                  {renderGeneralActionIcon(item.icon)}
                </div>
                <span className="text-[13px] font-semibold text-gray-900 leading-snug">
                  {item.label}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Card 3 (Right, 3 cols): "Primary pollutant" */}
        <div className="lg:col-span-3 bg-white border border-gray-200 rounded-2xl p-6 flex flex-col justify-between shadow-2xs">
          <div>
            <h2 className="text-[15px] font-bold text-gray-900">
              Primary pollutant
            </h2>
            <div className="text-4xl font-extrabold tracking-tight text-gray-900 mt-3 leading-none">
              {stationMetrics.dominantPollutant}
            </div>
            <p className="text-xs text-gray-500 leading-relaxed mt-3">
              {tipResult?.dominantPollutantDescription ||
                "Monitor local air sensor changes and adjust outdoor exertion."}
            </p>
          </div>

          <p className="text-xs text-gray-600 leading-relaxed mt-6">
            <strong className="font-bold text-gray-900">
              {tipResult?.dominantPollutantMitigationLead ||
                "Keep indoor air filtered"}
            </strong>{" "}
            {tipResult?.dominantPollutantMitigationRest ||
              "in the room you spend the most time in."}
          </p>
        </div>
      </div>

      {/* --- Main Card: "Guidance by health profile" Unified 3x2 Divided Grid --- */}
      <div className="mt-4 bg-white border border-gray-200 rounded-2xl overflow-hidden shadow-2xs">
        {/* Card Header + Filter Pills */}
        <div className="px-6 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-gray-200">
          <div>
            <h2 className="text-[15px] font-bold text-gray-900">
              Guidance by health profile
            </h2>
            <p className="text-xs text-gray-500 mt-0.5">
              Precautions for people more sensitive to{" "}
              {stationMetrics.dominantPollutant}.
            </p>
          </div>

          <div
            className="flex flex-wrap items-center gap-1.5"
            role="tablist"
            aria-label="Filter health profiles"
          >
            {PROFILE_FILTERS.map((filter) => {
              const isActive = activeFilter === filter;
              return (
                <button
                  key={filter}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setActiveFilter(filter)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition cursor-pointer ${
                    isActive
                      ? "bg-gray-900 text-white border-gray-900"
                      : "bg-white text-gray-600 border-gray-200 hover:bg-gray-50 hover:text-gray-900"
                  }`}
                >
                  {filter}
                </button>
              );
            })}
          </div>
        </div>

        {/* Hairline-Divided Profile Grid */}
        <div className="overflow-hidden">
          <div className={`grid ${profileGridColsClass} -mb-px -mr-px`}>
            {filteredProfiles.map((profile) => {
              const Icon = profile.icon;
              const advice = tipResult?.conditionProfiles?.[profile.id];

              return (
                <div
                  key={profile.id}
                  className="bg-white p-6 border-b border-r border-gray-200 flex flex-col gap-4"
                >
                  {/* Profile Header */}
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-lg bg-gray-100 border border-gray-200/80 text-gray-700 flex items-center justify-center shrink-0">
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-sm font-bold text-gray-900 leading-tight truncate">
                        {profile.name}
                      </h3>
                      <p className="text-xs text-gray-500 mt-0.5 truncate">
                        {profile.subtitle}
                      </p>
                    </div>
                  </div>

                  {/* Actionable Advice */}
                  <div>
                    <p className="text-sm font-bold text-gray-900 leading-snug">
                      {advice?.action || "Follow standard precautions"}
                    </p>
                    <p className="text-xs text-gray-500 leading-relaxed mt-1.5">
                      {advice?.detail ||
                        tipResult?.conditionTips?.[profile.id] ||
                        "Monitor local air quality updates closely."}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* --- Centered Footer Metadata Line --- */}
      <div className="mt-4 text-center text-xs text-gray-500">
        {stationMetrics.stationName} station ·{" "}
        {isLoading
          ? "Updating AI advisory"
          : tipResult?.isFallback
          ? "EPA advisory"
          : "AI advisory"}
        , updated {formattedUpdatedTime}
      </div>
    </section>
  );
}
