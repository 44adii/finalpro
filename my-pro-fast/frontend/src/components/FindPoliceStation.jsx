import React, { useState, useCallback } from "react";
import { MapPin, Navigation, Star, Clock, Search, Loader2, AlertCircle, ExternalLink, ChevronRight, MapPinOff } from "lucide-react";
import { findNearbyPoliceStations } from "../services/mapsService";

// ─── Sub-components ────────────────────────────────────────────────────────

// StatusBadge and StarRating removed as backend strict JSON output no longer provides this data.

const StationCard = ({ station, rank }) => (
  <div
    className="group relative flex flex-col sm:flex-row gap-4 bg-gray-900/60 hover:bg-gray-800/80 border border-gray-700/60 hover:border-indigo-500/40 p-4 rounded-xl transition-all duration-300 overflow-hidden"
    style={{ animationDelay: `${rank * 80}ms` }}
  >
    {/* Subtle gradient accent */}
    <div className="absolute inset-0 bg-gradient-to-r from-indigo-600/0 via-indigo-600/0 to-indigo-600/0 group-hover:from-indigo-600/5 group-hover:to-cyan-600/5 transition-all duration-500 pointer-events-none rounded-xl" />

    {/* Rank badge */}
    <div className="shrink-0 h-10 w-10 rounded-full bg-indigo-600/20 border border-indigo-500/30 flex items-center justify-center text-indigo-300 font-bold text-sm">
      {rank}
    </div>

    {/* Details */}
    <div className="flex-grow min-w-0">
      <div className="flex flex-wrap items-start justify-between gap-2 mb-1.5">
        <h4 className="font-bold text-white text-sm leading-tight truncate max-w-[200px] sm:max-w-none">
          {station.name}
        </h4>
      </div>

      <p className="text-gray-400 text-xs mb-2 leading-relaxed">{station.address}</p>

      <div className="flex flex-wrap items-center gap-3">
        <span className="flex items-center gap-1 text-xs text-cyan-400 font-semibold">
          <Navigation className="w-3 h-3" />
          {station.distance_km} km away
        </span>
      </div>
    </div>

    {/* Directions CTA */}
    <a
      href={station.maps_link}
      target="_blank"
      rel="noopener noreferrer"
      id={`directions-${rank}`}
      className="shrink-0 self-center flex items-center gap-1.5 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold px-3 py-2 rounded-lg transition-colors shadow-lg shadow-indigo-500/20 whitespace-nowrap"
    >
      <ExternalLink className="w-3.5 h-3.5" />
      Get Directions
    </a>
  </div>
);

// ─── Main Component ────────────────────────────────────────────────────────

export default function FindPoliceStation() {
  const [phase, setPhase] = useState("idle"); // idle | locating | loading | results | fallback | error
  const [stations, setStations] = useState([]);
  const [errorMsg, setErrorMsg] = useState("");
  const [manualAddress, setManualAddress] = useState("");
  const [geocoding, setGeocoding] = useState(false);

  // ── Auto-detect location ─────────────────────────────────────────────────
  const handleAutoDetect = useCallback(() => {
    if (!navigator.geolocation) {
      setErrorMsg("Your browser does not support Geolocation. Please enter your address manually.");
      setPhase("fallback");
      return;
    }
    setPhase("locating");
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        await fetchStations(pos.coords.latitude, pos.coords.longitude);
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          setPhase("fallback");
        } else {
          setErrorMsg("Location error: " + err.message);
          setPhase("error");
        }
      },
      { timeout: 10000 }
    );
  }, []);

  // ── Geocode manual address then fetch ────────────────────────────────────
  const handleManualSearch = useCallback(async () => {
    if (!manualAddress.trim()) return;
    setGeocoding(true);
    setErrorMsg("");
    try {
      // Use browser's free Nominatim geocoder (no key needed)
      const encoded = encodeURIComponent(manualAddress.trim());
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?q=${encoded}&format=json&limit=1`,
        { headers: { "Accept-Language": "en" } }
      );
      const data = await res.json();
      if (!data || data.length === 0) {
        throw new Error("Address not found. Please try a more specific address.");
      }
      const { lat, lon } = data[0];
      await fetchStations(parseFloat(lat), parseFloat(lon));
    } catch (e) {
      setErrorMsg(e.message || "Geocoding failed. Try again.");
      setPhase("error");
    } finally {
      setGeocoding(false);
    }
  }, [manualAddress]);

  // ── Core API call ─────────────────────────────────────────────────────────
  const fetchStations = async (lat, lng) => {
    setPhase("loading");
    setErrorMsg("");
    try {
      const results = await findNearbyPoliceStations(lat, lng);
      setStations(results);
      setPhase("results");
    } catch (e) {
      setErrorMsg(e.message || "Failed to fetch stations.");
      setPhase("error");
    }
  };

  const reset = () => {
    setPhase("idle");
    setStations([]);
    setErrorMsg("");
    setManualAddress("");
  };

  // ─── Render ───────────────────────────────────────────────────────────────
  return (
    <div className="w-full mt-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      {/* Section header */}
      <div className="flex items-center gap-3 mb-4">
        <div className="h-9 w-9 rounded-xl bg-cyan-600/20 border border-cyan-500/30 flex items-center justify-center">
          <MapPin className="w-5 h-5 text-cyan-400" />
        </div>
        <div>
          <h3 className="text-lg font-bold text-white leading-none">Find Nearest Police Station</h3>
          <p className="text-xs text-gray-500 mt-0.5">Locate your 5 nearest stations to file your FIR in person</p>
        </div>
      </div>

      {/* ── Search UI (Always available in idle/results/error/fallback) ── */}
      {(phase === "idle" || phase === "results" || phase === "fallback" || phase === "error") && (
        <div className="flex flex-col gap-3 bg-gray-900/40 p-4 rounded-xl border border-gray-700/50 mb-6">
          <div className="flex gap-2">
            <div className="relative flex-grow">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
              <input
                id="manual-address-input"
                type="text"
                value={manualAddress}
                onChange={(e) => setManualAddress(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleManualSearch()}
                placeholder="Enter area (e.g. Kharghar, Navi Mumbai)"
                className="w-full bg-gray-800 border border-gray-700 focus:border-indigo-500 outline-none text-white placeholder-gray-500 text-sm pl-10 pr-4 py-2.5 rounded-lg transition"
              />
            </div>
            <button
              id="manual-address-search-btn"
              onClick={handleManualSearch}
              disabled={geocoding || !manualAddress.trim()}
              className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-bold px-4 py-2.5 rounded-lg transition shadow-lg shadow-indigo-600/20"
            >
              {geocoding ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
              Search
            </button>
          </div>
          
          <div className="flex items-center gap-4 px-2">
            <div className="h-[1px] bg-gray-700/50 flex-grow" />
            <span className="text-[10px] text-gray-500 uppercase font-bold tracking-widest">OR</span>
            <div className="h-[1px] bg-gray-700/50 flex-grow" />
          </div>

          <button
            id="find-police-station-btn"
            onClick={handleAutoDetect}
            className="flex items-center justify-center gap-2 text-xs font-bold text-cyan-400 hover:text-cyan-300 transition-all hover:gap-3"
          >
            <Navigation className="w-3.5 h-3.5" />
            Use my current live location
          </button>
          
          {phase === "error" && (
            <p className="text-red-400 text-[10px] text-center mt-1 font-medium">{errorMsg}</p>
          )}
        </div>
      )}

      {/* ── Locating / Loading states ── */}
      {phase === "locating" && (
        <div className="flex items-center gap-3 text-cyan-300 bg-cyan-500/10 border border-cyan-500/20 px-5 py-4 rounded-xl w-full justify-center animate-pulse">
          <Loader2 className="w-5 h-5 animate-spin" />
          <span className="text-sm font-bold tracking-wide">Detecting your location…</span>
        </div>
      )}

      {phase === "loading" && (
        <div className="flex items-center gap-3 text-indigo-300 bg-indigo-500/10 border border-indigo-500/20 px-5 py-4 rounded-xl w-full justify-center animate-pulse">
          <Loader2 className="w-5 h-5 animate-spin" />
          <span className="text-sm font-bold tracking-wide">Searching nearby police stations…</span>
        </div>
      )}


      {/* ── results ── */}
      {phase === "results" && (
        <div className="space-y-3">
          {stations.length === 0 ? (
            <div className="flex flex-col items-center gap-3 py-8 text-gray-500">
              <MapPinOff className="w-10 h-10 opacity-50" />
              <p className="text-sm">No police stations found within 50 km.</p>
            </div>
          ) : (
            <>
              <p className="text-xs text-gray-500 mb-1">
                Showing {stations.length} nearest police station{stations.length !== 1 ? "s" : ""} — click <strong className="text-indigo-400">Get Directions</strong> to open in Google Maps.
              </p>
              {stations.map((s, i) => (
                <StationCard key={i} station={s} rank={i + 1} />
              ))}
              <button onClick={reset} className="mt-2 text-xs text-gray-500 hover:text-gray-300 underline transition block">
                Search a different location
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
