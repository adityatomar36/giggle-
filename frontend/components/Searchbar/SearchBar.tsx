"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

interface SearchBarProps {
  onDropdownChange?: (isOpen: boolean) => void;
}

const BACKEND_URL =
  process.env.NEXT_PUBLIC_BACKEND_URL || "http://localhost:8000";

const TRENDING_TOPICS = [
  "Trending AI News",
  "Latest Space Updates",
  "Top Tech Gadgets",
  "Cosmic Wallpapers",
  "World News Today",
];

function renderHighlightedText(text: string, query: string) {
  const q = query.trim();
  if (!q) return <span>{text}</span>;

  const index = text.toLowerCase().indexOf(q.toLowerCase());
  if (index === -1) return <span>{text}</span>;

  return (
    <span>
      {text.slice(0, index)}
      <strong className="font-bold text-[#db2777]">
        {text.slice(index, index + q.length)}
      </strong>
      {text.slice(index + q.length)}
    </span>
  );
}

export default function SearchBar({ onDropdownChange }: SearchBarProps) {
  const router = useRouter();

  const boxRef = useRef<HTMLDivElement>(null);
  const searchBarRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [query, setQuery] = useState("");
  const [showTrending, setShowTrending] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [voiceNotice, setVoiceNotice] = useState("");
  const [dropdownMaxHeight, setDropdownMaxHeight] = useState(290);

  // Live Camera state
  const [isCameraOpen, setIsCameraOpen] = useState(false);
  const [cameraError, setCameraError] = useState("");

  // Separate workable Gemini AI panel state
  const [isAiOpen, setIsAiOpen] = useState(false);
  const [aiPrompt, setAiPrompt] = useState("");
  const [aiReply, setAiReply] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [capturedImageFile, setCapturedImageFile] = useState<File | null>(null);
  const [capturedImagePreview, setCapturedImagePreview] = useState("");

  const visibleTrends = query.trim()
    ? TRENDING_TOPICS.filter((item) =>
        item.toLowerCase().includes(query.trim().toLowerCase())
      )
    : TRENDING_TOPICS;

  const isDropdownOpen =
    showTrending && visibleTrends.length > 0 && !isAiOpen && !isCameraOpen;

  useEffect(() => {
    onDropdownChange?.(isDropdownOpen);
  }, [isDropdownOpen, onDropdownChange]);

  const stopCameraStream = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  };

  const closeCamera = () => {
    stopCameraStream();
    setIsCameraOpen(false);
    setCameraError("");
  };

  const openLiveCamera = async () => {
    setShowTrending(false);
    setVoiceNotice("");
    setCameraError("");
    setIsCameraOpen(true);

    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices ||
      !navigator.mediaDevices.getUserMedia
    ) {
      setCameraError("Camera access is not supported in this browser.");
      return;
    }

    stopCameraStream();

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
        audio: false,
      });
      streamRef.current = stream;

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
    } catch {
      try {
        const fallbackStream = await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: false,
        });
        streamRef.current = fallbackStream;

        if (videoRef.current) {
          videoRef.current.srcObject = fallbackStream;
          await videoRef.current.play();
        }
      } catch (err) {
        setCameraError(
          `Unable to access camera. Please check your camera permissions in your browser settings.(${String(err)})`
        );
      }
    }
  };

  const capturePhotoFromCamera = () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;

    const width = video.videoWidth || 640;
    const height = video.videoHeight || 480;

    canvas.width = width;
    canvas.height = height;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.drawImage(video, 0, 0, width, height);

    canvas.toBlob((blob) => {
      if (!blob) return;

      if (capturedImagePreview) {
        URL.revokeObjectURL(capturedImagePreview);
      }

      const file = new File([blob], `camera-${Date.now()}.jpg`, {
        type: "image/jpeg",
      });
      const previewUrl = URL.createObjectURL(file);

      setCapturedImageFile(file);
      setCapturedImagePreview(previewUrl);
      if (!aiPrompt.trim() && query.trim()) {
        setAiPrompt(query.trim());
      }

      stopCameraStream();
      setIsCameraOpen(false);
      setIsAiOpen(true);
    }, "image/jpeg", 0.92);
  };

  const clearCapturedPhoto = () => {
    if (capturedImagePreview) {
      URL.revokeObjectURL(capturedImagePreview);
    }
    setCapturedImageFile(null);
    setCapturedImagePreview("");
  };

  useEffect(() => {
    return () => {
      stopCameraStream();
      if (capturedImagePreview) {
        URL.revokeObjectURL(capturedImagePreview);
      }
    };
  }, [capturedImagePreview]);

  const updateDropdownHeight = () => {
    if (!searchBarRef.current) return;
    const rect = searchBarRef.current.getBoundingClientRect();
    const availableSpace = window.innerHeight - rect.bottom - 16;
    setDropdownMaxHeight(Math.max(190, Math.min(300, availableSpace)));
  };

  useEffect(() => {
    if (!showTrending) return;
    updateDropdownHeight();
    window.addEventListener("resize", updateDropdownHeight);
    window.addEventListener("scroll", updateDropdownHeight, true);
    return () => {
      window.removeEventListener("resize", updateDropdownHeight);
      window.removeEventListener("scroll", updateDropdownHeight, true);
    };
  }, [showTrending]);

  const runSearch = (text: string, category?: string) => {
    const cleaned = text.trim();
    if (!cleaned) return;
    setShowTrending(false);
    setVoiceNotice("");
    const url = category
      ? `/search?q=${encodeURIComponent(cleaned)}&category=${encodeURIComponent(category)}`
      : `/search?q=${encodeURIComponent(cleaned)}`;
    router.push(url);
  };

  const openGeminiPanel = (initialText?: string) => {
    setShowTrending(false);
    setIsAiOpen(true);
    setAiPrompt((prev) =>
      initialText && initialText.trim() ? initialText.trim() : prev
    );
  };

  const sendToGemini = async (customPrompt?: string) => {
    const promptToSend = (customPrompt ?? aiPrompt).trim();
    if (!promptToSend && !capturedImageFile) {
      setAiReply("please ask a question or take a photo first.");
      return;
    }

    setAiLoading(true);
    setAiReply("");

    try {
      let response: Response;

      if (capturedImageFile) {
        const formData = new FormData();
        formData.append(
          "prompt",
          promptToSend || "Analyze this captured image clearly and explain what is in it."
        );
        formData.append("file", capturedImageFile);

        response = await fetch(`${BACKEND_URL}/api/ai/vision`, {
          method: "POST",
          body: formData,
        });
      } else {
        response = await fetch(`${BACKEND_URL}/api/ai/chat`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ prompt: promptToSend }),
        });
      }

      const data = await response.json();
      if (!response.ok) {
        setAiReply(data?.detail || "No response from backend.");
      } else {
        setAiReply(data?.reply || "No response from AI.");
      }
    } catch (err) {
      setAiReply(
        `Connection error: Backend (${BACKEND_URL}) check karein. (${String(err)})`
      );
    } finally {
      setAiLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    runSearch(query);
  };

  const handleVoiceInput = () => {
    if (typeof window === "undefined") return;

    const win = window as unknown as {
      SpeechRecognition?: SpeechRecognitionCtor;
      webkitSpeechRecognition?: SpeechRecognitionCtor;
    };

    const Recognition = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!Recognition) {
      setVoiceNotice("Voice search is not supported in this browser.");
      return;
    }

    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListening(false);
      return;
    }

    setVoiceNotice("");
    const recognition = new Recognition();
    recognition.lang = "en-US";
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    recognition.onresult = (event: SpeechRecognitionEventLike) => {
      const spoken = event.results?.[0]?.[0]?.transcript?.trim() || "";
      if (spoken) {
        setQuery(spoken);
        setShowTrending(false);
      }
    };

    recognition.onerror = () => {
      setIsListening(false);
      setVoiceNotice("Please allow microphone access and try again.");
    };

    recognition.onend = () => {
      setIsListening(false);
    };

    recognitionRef.current = recognition;
    setIsListening(true);
    recognition.start();
  };

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) {
        setShowTrending(false);
      }
    };

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setShowTrending(false);
        setIsAiOpen(false);
        closeCamera();
      }
    };

    document.addEventListener("mousedown", onDocClick);
    document.addEventListener("keydown", onKey);

    return () => {
      document.removeEventListener("mousedown", onDocClick);
      document.removeEventListener("keydown", onKey);
      recognitionRef.current?.stop();
    };
  }, []);

  return (
    <div ref={boxRef} className="relative z-40 w-full max-w-xl mx-auto">
      <canvas ref={canvasRef} className="hidden" />

      <form onSubmit={handleSubmit} className="w-full">
        <div className="relative w-full">
          <div
            ref={searchBarRef}
            className={`relative z-50 flex items-center gap-2 w-full bg-white text-[#202124] px-4 py-2.5 ${
              isDropdownOpen
                ? "rounded-t-3xl rounded-b-none shadow-[0_4px_16px_rgba(0,0,0,0.28)]"
                : "rounded-full shadow-[0_6px_24px_rgba(0,0,0,0.35)] hover:shadow-[0_8px_28px_rgba(0,0,0,0.45)]"
            }`}
          >
            <svg
              className="w-4 h-4 text-[#9aa0a6] shrink-0"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-3.5-3.5" />
            </svg>

            <input
              type="text"
              value={query}
              onFocus={() => setShowTrending(true)}
              onChange={(e) => {
                setQuery(e.target.value);
                setShowTrending(true);
              }}
              placeholder={
                isListening ? "Listening..." : "Search Giggle or ask AI..."
              }
              aria-label="Search Giggle"
              className="flex-1 min-w-0 bg-transparent outline-none text-sm sm:text-[15px] text-[#202124] placeholder:text-[#70757a]"
            />

            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Clear search"
                className="px-1.5 py-0.5 text-sm text-[#70757a] hover:text-[#202124] cursor-pointer"
              >
                ✕
              </button>
            )}

            <span className="h-5 w-[1px] bg-gray-200 mx-0.5" />

            {/* LIVE CAMERA ICON BUTTON */}
            <button
              type="button"
              onClick={openLiveCamera}
              title="Open Live Camera"
              aria-label="Open Live Camera"
              className="w-8 h-8 rounded-full flex items-center justify-center text-[#374151] hover:bg-gray-100 transition cursor-pointer"
            >
              <svg
                className="w-4 h-4"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
                <circle cx="12" cy="13" r="4" />
              </svg>
            </button>

            {/* VOICE BUTTON */}
            <button
              type="button"
              onClick={handleVoiceInput}
              title="Voice search"
              aria-label="Voice search"
              className={`w-8 h-8 rounded-full flex items-center justify-center transition cursor-pointer ${
                isListening
                  ? "bg-red-100 text-red-600 animate-pulse"
                  : "text-[#4285f4] hover:bg-gray-100"
              }`}
            >
              <svg
                className="w-4 h-4"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <rect x="9" y="2" width="6" height="12" rx="3" />
                <path d="M5 10v1a7 7 0 0 0 14 0v-1" />
                <path d="M12 18v4" />
                <path d="M8 22h8" />
              </svg>
            </button>

            {/* SEPARATE GEMINI AI BUTTON */}
            <button
              type="button"
              onClick={() => openGeminiPanel(query)}
              title="Open Separate Giggle AI Panel"
              aria-label="Ask Giggle AI"
              className="px-2.5 h-8 rounded-full flex items-center gap-1 text-xs font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200 hover:bg-indigo-100 transition cursor-pointer shrink-0"
            >
              <span>✦</span>
              <span>AI</span>
            </button>
          </div>

          {isDropdownOpen && (
            <div
              className="giggle-dropdown absolute top-full left-0 right-0 z-50 flex flex-col"
              style={{ maxHeight: `${dropdownMaxHeight}px` }}
            >
              <div className="giggle-header flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 shrink-0 border-b border-[#c7cce5]">
                <div className="flex items-center gap-2">
                  <button
                    type="submit"
                    className="giggle-btn-primary px-3.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer"
                  >
                    Giggle Search
                  </button>

                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => openGeminiPanel(query)}
                    className="giggle-btn-secondary px-3.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer"
                  >
                    ✦ Open Giggle AI
                  </button>
                </div>

                <span className="text-[10px] font-semibold tracking-[1.5px]">
                  {query.trim() ? "SUGGESTIONS" : "TRENDING"}
                </span>
              </div>

              <div className="giggle-scroll flex-1 min-h-0 overflow-y-auto px-2.5 py-1.5">
                {visibleTrends.map((topic) => (
                  <button
                    key={topic}
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      setQuery(topic);
                      runSearch(topic);
                    }}
                    className="giggle-suggestion w-full flex items-center gap-3 px-4 py-2.5 text-left rounded-xl group cursor-pointer"
                  >
                    <svg
                      className="w-4 h-4 shrink-0"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                    >
                      <circle cx="11" cy="11" r="7" />
                      <path d="m20 20-3.5-3.5" />
                    </svg>

                    <span className="flex-1 min-w-0 text-sm font-medium">
                      {renderHighlightedText(topic, query)}
                    </span>

                    <svg
                      className="w-4 h-4 shrink-0 transition-all duration-200 group-hover:translate-x-1"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M5 12h14" />
                      <path d="m13 6 6 6-6 6" />
                    </svg>
                  </button>
                ))}
              </div>

              <div className="h-[2px] shrink-0 bg-gradient-to-r from-transparent via-[#db2777] to-transparent" />
            </div>
          )}
        </div>

        {/* BOTTOM ACTION BUTTONS */}
        <div
          aria-hidden={isDropdownOpen}
          className={`mt-5 flex flex-wrap items-center justify-center gap-3 ${
            isDropdownOpen ? "invisible pointer-events-none" : "visible"
          }`}
        >
          <button
            type="submit"
            className="px-4 py-2 rounded-md bg-[#f8f9fa] text-[#202124] text-sm font-medium hover:bg-white transition shadow-sm cursor-pointer"
          >
            Giggle Search
          </button>

          <button
            type="button"
            onClick={() => openGeminiPanel(query)}
            className="px-4 py-2 rounded-md bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-500 transition shadow-sm cursor-pointer"
          >
            ✦ Giggle AI
          </button>

          <button
            type="button"
            onClick={openLiveCamera}
            className="px-4 py-2 rounded-md bg-[#f8f9fa] text-[#202124] text-sm font-medium hover:bg-white transition shadow-sm cursor-pointer"
          >
            📷 Camera
          </button>
        </div>
      </form>

      {voiceNotice && (
        <p className="mt-2 text-center text-xs text-amber-300">{voiceNotice}</p>
      )}

      {/* LIVE CAMERA MODAL */}
      {isCameraOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-xl rounded-2xl bg-[#11152b] text-white border border-pink-400/30 shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-3.5 bg-gradient-to-r from-indigo-950 via-[#1b1f45] to-pink-950/60 border-b border-white/10">
              <div className="flex items-center gap-2">
                <span>📷</span>
                <h2 className="text-sm sm:text-base font-semibold">Live Camera
                </h2>
              </div>

              <button
                type="button"
                onClick={closeCamera}
                className="px-2.5 py-1 rounded-md text-xs bg-white/10 hover:bg-white/20 transition cursor-pointer"
              >
                ✕ Close
              </button>
            </div>

            <div className="p-4 space-y-4">
              {cameraError ? (
                <div className="rounded-xl bg-red-500/15 border border-red-400/30 p-4 text-xs sm:text-sm text-red-200">
                  {cameraError}
                </div>
              ) : (
                <div className="relative rounded-xl overflow-hidden bg-black aspect-video border border-white/10">
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    className="w-full h-full object-cover"
                  />
                </div>
              )}

              <div className="flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={closeCamera}
                  className="px-4 py-2 rounded-lg text-xs sm:text-sm bg-white/10 hover:bg-white/15 transition cursor-pointer"
                >
                  Cancel
                </button>

                <button
                  type="button"
                  disabled={Boolean(cameraError)}
                  onClick={capturePhotoFromCamera}
                  className="px-5 py-2 rounded-lg text-xs sm:text-sm font-semibold bg-pink-600 hover:bg-pink-500 disabled:opacity-40 transition cursor-pointer"
                >
                  Capture Photo
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SEPARATE WORKABLE GEMINI AI PANEL */}
      {isAiOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="w-full max-w-2xl rounded-2xl bg-[#11152b] text-white border border-indigo-400/30 shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-3.5 bg-gradient-to-r from-indigo-950 via-[#1b1f45] to-pink-950/60 border-b border-white/10">
              <div className="flex items-center gap-2">
                <span className="text-pink-400 text-base">✦</span>
                <h2 className="text-sm sm:text-base font-semibold">
                  Giggle AI
                </h2>
              </div>

              <button
                type="button"
                onClick={() => setIsAiOpen(false)}
                className="px-2.5 py-1 rounded-md text-xs bg-white/10 hover:bg-white/20 transition cursor-pointer"
              >
                ✕ Close
              </button>
            </div>

            <div className="p-5 space-y-4 max-h-[80vh] overflow-y-auto">
              {capturedImagePreview && (
                <div className="flex items-center justify-between gap-3 p-3 rounded-xl bg-white/5 border border-white/10">
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src={capturedImagePreview}
                      alt="Captured camera photo"
                      className="w-14 h-14 rounded-lg object-cover shrink-0 border border-white/20"
                    />
                    <span className="text-xs text-gray-200 truncate">
                      {capturedImageFile?.name}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={clearCapturedPhoto}
                    className="text-xs px-2.5 py-1 rounded bg-red-500/20 text-red-200 hover:bg-red-500/30 cursor-pointer shrink-0"
                  >
                    Remove
                  </button>
                </div>
              )}

              <div className="space-y-2">
                <textarea
                  rows={3}
                  value={aiPrompt}
                  onChange={(e) => setAiPrompt(e.target.value)}
                  placeholder="Ask anything to Giggle AI or take a photo from the camera above."
                  className="w-full rounded-xl bg-white/10 border border-white/15 px-3.5 py-2.5 text-sm text-white placeholder:text-gray-400 outline-none focus:border-indigo-400"
                />

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={openLiveCamera}
                    className="px-3.5 py-2 rounded-lg text-xs font-medium bg-white/10 hover:bg-white/15 border border-white/15 transition cursor-pointer"
                  >
                    📷 Open Live Camera
                  </button>

                  <button
                    type="button"
                    disabled={aiLoading}
                    onClick={() => sendToGemini()}
                    className="px-5 py-2 rounded-lg text-xs sm:text-sm font-semibold bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 transition cursor-pointer"
                  >
                    {aiLoading ? "Thinking..." : "Ask Giggle AI"}
                  </button>
                </div>
              </div>

              <div className="rounded-xl bg-black/35 border border-white/10 p-4 min-h-[120px]">
                <div className="text-[11px] uppercase tracking-wider text-indigo-300 font-semibold mb-2">
                  Giggle AI Response
                </div>
                {aiLoading ? (
                  <p className="text-sm text-gray-300 animate-pulse">
                    Giggle AI is responsing...
                  </p>
                ) : aiReply ? (
                  <div className="text-sm text-gray-100 whitespace-pre-wrap leading-relaxed">
                    {aiReply}
                  </div>
                ) : (
                  <p className="text-xs text-gray-400">
                    Your AI response will appear here.
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      <style jsx>{`
        .giggle-dropdown {
          background: linear-gradient(
            135deg,
            #e8edff 0%,
            #f4eafa 55%,
            #fce7f3 100%
          );
          border: 1px solid #c7cce5;
          border-top: 0;
          border-radius: 0 0 24px 24px;
          overflow: hidden;
          box-shadow: 0 18px 45px rgba(15, 23, 42, 0.35);
        }

        .giggle-header span {
          color: #334155;
        }

        .giggle-btn-primary {
          background: #172554;
          color: #ffffff;
          transition: background 180ms ease;
        }

        .giggle-btn-primary:hover {
          background: #1e3a8a;
        }

        .giggle-btn-secondary {
          background: #eef2ff;
          color: #3730a3;
          border: 1px solid #c7d2fe;
          transition: all 180ms ease;
        }

        .giggle-btn-secondary:hover {
          background: #e0e7ff;
        }

        .giggle-suggestion {
          color: #111827;
          transition: background 180ms ease;
        }

        .giggle-suggestion:hover {
          background: rgba(219, 39, 119, 0.12);
        }

        .giggle-suggestion svg:first-child {
          color: #334e83;
        }

        .giggle-suggestion svg:last-child {
          color: #db2777;
        }

        .giggle-suggestion:hover svg:last-child {
          color: #be185d;
        }

        .giggle-scroll {
          scrollbar-width: thin;
          scrollbar-color: #db6a9e #e8edff;
          overscroll-behavior: contain;
        }

        .giggle-scroll::-webkit-scrollbar {
          width: 5px;
        }

        .giggle-scroll::-webkit-scrollbar-track {
          background: #e8edff;
        }

        .giggle-scroll::-webkit-scrollbar-thumb {
          background: #db6a9e;
          border-radius: 20px;
        }

        .giggle-scroll::-webkit-scrollbar-thumb:hover {
          background: #be185d;
        }
      `}</style>
    </div>
  );
}